/**
 * Điểm vào (entry point) của BookRouteHN.
 * Kiểm tra môi trường chạy (file://, thư viện vendor) và khởi tạo bản đồ nền.
 */

import { DATA_URLS, HEATMAP_DEFAULT, UI_MESSAGES } from './config.js';
import { loadAll, buildBrandCatalog, resolveBrandId } from './dataLoader.js';
import { assignUnits, countByUnit, densityByUnit, classBreaks, foldVietnamese } from './spatialAnalysis.js';
import {
  initMap,
  renderChoropleth,
  renderMarkers,
  renderHeatmap,
  refreshPopupDistance,
  setLayerVisibility,
  setPickHandlers,
  setPickMode,
  setStartEnd,
  drawRoute,
  clearRoute,
  focusStore,
  fitToUnit,
  resetMapView,
} from './mapLayers.js';
import { fetchDistancesFromStart, solveRoute } from './routing.js';
import {
  initUI,
  renderFilters,
  renderStoreList,
  renderRoutePanel,
  renderRouteResult,
  renderDataBanners,
  setChoroplethModeUI,
  clearSearchInput,
  showMessage,
  setLoading,
} from './uiController.js';

const coordFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

const formatCoordsLabel = ([lng, lat]) =>
  `Điểm đã chọn (${coordFmt.format(lat)}; ${coordFmt.format(lng)})`;

const makeStorePoint = (store) => ({
  type: 'store',
  id: store.properties.id,
  label: store.properties.name ?? 'Nhà sách (chưa rõ tên)',
  coords: [...store.geometry.coordinates],
});

const makeCustomPoint = (coords) => ({
  type: 'point',
  id: null,
  label: formatCoordsLabel(coords),
  coords: [...coords],
});

const state = {
  data: { districts: null, stores: [], issues: [], brandCatalog: [] },
  filters: { brandIds: new Set(), unitId: null, query: '' },
  derived: { visibleStores: [], valuesForMap: new Map(), breaks: [], outside: 0, assignment: new Map() },
  routing: {
    start: null,
    end: null,
    roundTrip: false,
    mode: 'many',
    stopIds: new Set(),
    pickMode: 'none',
    status: 'idle',
    result: null,
    routeNotice: null,
    startDistances: new Map(),
    routePopupStats: new Map(),
  },
  ui: {
    layers: { choropleth: true, markers: true, heatmap: false },
    choroplethMode: 'count',
    heatmap: { ...HEATMAP_DEFAULT },
  },
};

const getStartKey = (start) =>
  start?.coords ? `${start.coords[1].toFixed(5)},${start.coords[0].toFixed(5)}` : null;

let startDistanceController = null;
let routeController = null;
let routeRequestId = 0;

function getPopupDistance(storeId) {
  const start = state.routing.start;
  const startKey = getStartKey(start);
  if (!startKey) return { status: 'none' };
  const routeLeg = state.routing.routePopupStats.get(storeId);
  if (routeLeg && state.routing.result?.mode === 'road') {
    return { status: 'ready', ...routeLeg };
  }
  if (start?.type === 'store' && start.id === storeId) {
    return { status: 'ready', km: 0, minutes: 0 };
  }
  const cached = state.routing.startDistances.get(`${startKey}|${storeId}`);
  if (cached) return cached;
  return { status: 'loading' };
}

function prefetchStartDistances(priorityStoreId = null) {
  const start = state.routing.start;
  const startKey = getStartKey(start);
  if (!startKey) {
    if (startDistanceController) {
      startDistanceController.abort();
      startDistanceController = null;
    }
    return;
  }

  const missing = state.derived.visibleStores.filter((store) => {
    const id = store?.properties?.id;
    if (!id) return false;
    if (start?.type === 'store' && start.id === id) return false;
    const cached = state.routing.startDistances.get(`${startKey}|${id}`);
    return !cached || cached.status === 'loading';
  });
  if (missing.length === 0) return;

  if (startDistanceController) startDistanceController.abort();
  const controller = new AbortController();
  startDistanceController = controller;

  fetchDistancesFromStart(start, missing, {
    signal: controller.signal,
    priorityStoreId,
    onProgress: (chunkMap, err, chunkIds) => {
      if (getStartKey(state.routing.start) !== startKey) return;
      for (const id of chunkIds) {
        const val = chunkMap ? chunkMap.get(id) : null;
        const entry = !err && val
          ? { status: 'ready', km: val.km, minutes: val.minutes }
          : { status: 'error' };
        state.routing.startDistances.set(`${startKey}|${id}`, entry);
        refreshPopupDistance(id, entry);
      }
    },
  }).catch((err) => {
    if (err?.code !== 'ABORTED') {
      console.warn('[BookRouteHN] Lỗi prefetch khoảng cách từ Start:', err?.message ?? err);
    }
  });
}

function handlePopupOpen(storeId) {
  const startKey = getStartKey(state.routing.start);
  if (!startKey) return;
  const entry = getPopupDistance(storeId);
  if (entry.status === 'loading') {
    prefetchStartDistances(storeId);
  }
}

function getMarkerRenderContext() {
  return {
    brandCatalog: state.data.brandCatalog,
    selectedIds: state.routing.stopIds,
    startId: state.routing.start?.type === 'store' ? state.routing.start.id : null,
    endId: state.routing.end?.type === 'store' ? state.routing.end.id : null,
    startKey: getStartKey(state.routing.start),
    getDistance: getPopupDistance,
    onPopupOpen: handlePopupOpen,
    onAction: handlePopupAction,
  };
}

function filterStoresByBrandAndQuery(stores, brandIds, brandCatalog, query) {
  const foldedQuery = foldVietnamese(query).trim();
  return stores.filter((store) => {
    const brandId = resolveBrandId(store?.properties?.brand, brandCatalog);
    if (!brandIds.has(brandId)) return false;
    if (!foldedQuery) return true;
    const name = foldVietnamese(store?.properties?.name);
    const addr = foldVietnamese(store?.properties?.address);
    return name.includes(foldedQuery) || addr.includes(foldedQuery);
  });
}

function recomputeAndRender(shouldFit = false) {
  const { districts, stores, brandCatalog } = state.data;
  if (!districts) return;

  // Pipeline theo docs/ARCHITECTURE.md §5:
  // Bước 1: lọc thương hiệu + từ khóa (CHƯA áp lọc đơn vị) để tô Choropleth & cập nhật Legend
  const storesByBrand = filterStoresByBrandAndQuery(
    stores,
    state.filters.brandIds,
    brandCatalog,
    state.filters.query
  );
  const { counts, outside } = countByUnit(storesByBrand, state.derived.assignment, districts);
  const mode = state.ui.choroplethMode;
  const valuesForMap = mode === 'density' ? densityByUnit(counts, districts) : counts;
  const breaks = classBreaks([...valuesForMap.values()], 4, 'equal');
  state.derived.valuesForMap = valuesForMap;
  state.derived.breaks = breaks;
  state.derived.outside = outside;

  // Bước 2: lọc thêm theo phường/xã để đồng bộ Marker, Heatmap, danh sách & tìm đường
  const selectedUnitId = state.filters.unitId;
  state.derived.visibleStores = selectedUnitId
    ? storesByBrand.filter((s) => state.derived.assignment.get(s.properties.id) === selectedUnitId)
    : storesByBrand;

  // Khi bộ lọc thay đổi: dọn các stopIds không còn hiển thị và xóa lộ trình cũ (UI-18)
  const visibleIdSet = new Set(state.derived.visibleStores.map((s) => s.properties.id));
  let removedStops = 0;
  for (const id of [...state.routing.stopIds]) {
    if (!visibleIdSet.has(id)) {
      state.routing.stopIds.delete(id);
      removedStops++;
    }
  }
  if (removedStops > 0 || (state.routing.result && shouldFit)) {
    cancelActiveRoute();
    state.routing.result = null;
    state.routing.routePopupStats.clear();
    state.routing.routeNotice = 'Bộ lọc đã thay đổi nên lộ trình cũ được xóa.';
  } else if (state.routing.routeNotice && removedStops === 0 && !state.routing.result) {
    // Giữ nguyên thông báo UI-18 cho tới thao tác tìm đường tiếp theo
  }

  renderChoropleth(districts, valuesForMap, breaks, mode, handleUnitClick, {
    selectedUnitId,
  });
  renderHeatmap(state.derived.visibleStores, state.ui.heatmap);
  renderMarkers(state.derived.visibleStores, getMarkerRenderContext());
  setStartEnd(state.routing.start, state.routing.end);
  if (state.routing.result) {
    drawRoute(state.routing.result);
  } else {
    clearRoute();
  }
  prefetchStartDistances();
  setChoroplethModeUI(mode);
  renderFilters(brandCatalog, districts.features, counts, selectedUnitId, state.filters.brandIds);
  renderStoreList(state.derived.visibleStores, state);
  renderRoutePanel(state);

  if (shouldFit) {
    if (selectedUnitId) {
      const target = districts.features.find((f) => f.properties.district_id === selectedUnitId);
      if (target) fitToUnit(target);
    } else {
      resetMapView();
    }
  }
}

function handleBrandToggle(brandId, isChecked) {
  if (!brandId) return;
  if (isChecked) state.filters.brandIds.add(brandId);
  else state.filters.brandIds.delete(brandId);
  recomputeAndRender(false);
}

function handleUnitClick(feature) {
  const clickedId = feature?.properties?.district_id ?? null;
  if (!clickedId) return;
  // Click lại chính đơn vị đang chọn → hủy lọc
  state.filters.unitId = state.filters.unitId === clickedId ? null : clickedId;
  recomputeAndRender(true);
}

function handleUnitSelect(unitId) {
  state.filters.unitId = unitId || null;
  recomputeAndRender(true);
}

function handleResetFilters() {
  state.filters.unitId = null;
  state.filters.query = '';
  state.filters.brandIds = new Set(state.data.brandCatalog.map((b) => b.id));
  clearSearchInput();
  recomputeAndRender(true);
}

function handleSearchChange(query) {
  state.filters.query = String(query ?? '');
  recomputeAndRender(false);
}

function handleStoreClick(storeId) {
  focusStore(storeId);
}

function handleChoroplethModeChange(mode) {
  const nextMode = mode === 'density' ? 'density' : 'count';
  if (state.ui.choroplethMode === nextMode) return;
  state.ui.choroplethMode = nextMode;
  recomputeAndRender(false);
}

function handleLayerToggle(layerName, isVisible) {
  if (!(layerName in state.ui.layers)) return;
  state.ui.layers[layerName] = Boolean(isVisible);
  setLayerVisibility(layerName, isVisible);
}

function handleHeatmapOptionsChange(options) {
  state.ui.heatmap = { ...state.ui.heatmap, ...options };
  renderHeatmap(state.derived.visibleStores, state.ui.heatmap);
}

function setRoutingPoint(role, point) {
  if (role === 'start') {
    state.routing.start = point;
    if (state.routing.roundTrip) {
      state.routing.end = point ? { ...point } : null;
    }
  } else if (role === 'end') {
    state.routing.end = point;
  }
  // Tự loại điểm dừng trùng Start/End dạng nhà sách (UI-11)
  if (point?.type === 'store' && state.routing.stopIds.has(point.id)) {
    state.routing.stopIds.delete(point.id);
    state.routing.routeNotice = `${point.label} đã là điểm bắt đầu/kết thúc nên được bỏ khỏi danh sách đi qua.`;
  }
}

function handleRoundTripToggle(isChecked) {
  state.routing.roundTrip = Boolean(isChecked);
  if (state.routing.roundTrip) {
    state.routing.end = state.routing.start ? { ...state.routing.start } : null;
    if (state.routing.pickMode === 'end') state.routing.pickMode = 'none';
  }
  updateRoutingUI();
}

function handleRouteModeChange(mode) {
  const next = mode === 'single' || mode === 'all' ? mode : 'many';
  state.routing.mode = next;
  if (next === 'single' && state.routing.stopIds.size > 1) {
    const first = state.routing.stopIds.values().next().value;
    state.routing.stopIds = new Set([first]);
  }
  state.routing.routeNotice = null;
  updateRoutingUI();
}

function handleStopToggle(stopId, isChecked) {
  if (!stopId) return;
  if (state.routing.mode === 'single') {
    state.routing.stopIds = isChecked ? new Set([stopId]) : new Set();
  } else if (isChecked) {
    state.routing.stopIds.add(stopId);
  } else {
    state.routing.stopIds.delete(stopId);
  }
  state.routing.routeNotice = null;
  updateRoutingUI();
}

function cancelActiveRoute() {
  routeRequestId++;
  if (routeController) {
    routeController.abort();
    routeController = null;
  }
}

function buildRoutePopupStats(result) {
  const stats = new Map();
  if (!result || result.mode !== 'road' || !Array.isArray(result.order) || !Array.isArray(result.legs)) {
    return stats;
  }
  let cumulativeKm = 0;
  for (let i = 0; i < result.order.length; i++) {
    const leg = result.legs[i];
    if (leg && Number.isFinite(leg.km)) {
      cumulativeKm += leg.km;
    }
    const id = result.order[i]?.properties?.id ?? null;
    if (id && leg && Number.isFinite(leg.km)) {
      stats.set(id, {
        legIndex: i + 1,
        km: leg.km,
        cumulativeKm,
      });
    }
  }
  return stats;
}

async function handleFindRoute() {
  const { start, end, roundTrip, mode, stopIds } = state.routing;
  const stops = mode === 'all'
    ? state.derived.visibleStores
    : state.data.stores.filter((s) => stopIds.has(s.properties.id));

  cancelActiveRoute();
  const reqId = routeRequestId;
  const controller = new AbortController();
  routeController = controller;

  state.routing.status = 'loading';
  state.routing.routeNotice = null;
  renderRoutePanel(state);
  setLoading(true, 'Đang tìm lộ trình đường bộ (xe máy)…');

  try {
    const result = await solveRoute({
      start,
      stops,
      end: roundTrip ? start : end,
      signal: controller.signal,
    });
    if (reqId !== routeRequestId) return;

    state.routing.result = result;
    state.routing.routePopupStats = buildRoutePopupStats(result);
    drawRoute(result);
    renderRouteResult(result);
    renderMarkers(state.derived.visibleStores, getMarkerRenderContext());
  } catch (err) {
    if (reqId !== routeRequestId || err?.code === 'ABORTED') return;
    state.routing.result = null;
    state.routing.routePopupStats.clear();
    clearRoute();
    state.routing.routeNotice = err?.message || 'Không thể tìm lộ trình. Vui lòng thử lại.';
    renderRoutePanel(state);
  } finally {
    if (reqId === routeRequestId) {
      routeController = null;
      state.routing.status = 'idle';
      setLoading(false);
      renderRoutePanel(state);
    }
  }
}

function handleClearRoute() {
  cancelActiveRoute();
  state.routing.stopIds.clear();
  state.routing.result = null;
  state.routing.routePopupStats.clear();
  state.routing.routeNotice = null;
  clearRoute();
  updateRoutingUI();
}

function updateRoutingUI() {
  setPickMode(state.routing.pickMode);
  setStartEnd(state.routing.start, state.routing.end);
  renderMarkers(state.derived.visibleStores, getMarkerRenderContext());
  renderRoutePanel(state);
  prefetchStartDistances();
}

function handleStartEndSelect(role, value) {
  if (!value) {
    setRoutingPoint(role, null);
  } else if (value === '__custom__') {
    return;
  } else {
    const store = state.data.stores.find((s) => s.properties.id === value);
    if (store) setRoutingPoint(role, makeStorePoint(store));
  }
  updateRoutingUI();
}

function handlePickModeChange(mode) {
  state.routing.pickMode = state.routing.pickMode === mode ? 'none' : mode;
  updateRoutingUI();
}

function handleMapPick(role, payload) {
  const point = payload.type === 'store'
    ? makeStorePoint(payload.store)
    : makeCustomPoint(payload.coords);
  setRoutingPoint(role, point);
  state.routing.pickMode = 'none';
  updateRoutingUI();
}

function handlePinDragEnd(role, coords) {
  setRoutingPoint(role, makeCustomPoint(coords));
  updateRoutingUI();
}

function handleClearStartEnd(role) {
  setRoutingPoint(role, null);
  if (state.routing.pickMode === role) state.routing.pickMode = 'none';
  updateRoutingUI();
}

function handleSwapStartEnd() {
  const tmp = state.routing.start;
  state.routing.start = state.routing.end;
  state.routing.end = tmp;
  updateRoutingUI();
}

function handleEscape() {
  if (state.routing.pickMode === 'none') return;
  state.routing.pickMode = 'none';
  updateRoutingUI();
}

function handlePopupAction(action, storeId) {
  const store = state.data.stores.find((s) => s.properties.id === storeId);
  if (!store) return;
  if (action === 'set-start') {
    setRoutingPoint('start', makeStorePoint(store));
    state.routing.pickMode = 'none';
    updateRoutingUI();
  } else if (action === 'set-end') {
    setRoutingPoint('end', makeStorePoint(store));
    state.routing.pickMode = 'none';
    updateRoutingUI();
  } else if (action === 'toggle-stop') {
    if (state.routing.mode === 'all') state.routing.mode = 'many';
    if (state.routing.mode === 'single') {
      state.routing.stopIds = state.routing.stopIds.has(storeId) ? new Set() : new Set([storeId]);
    } else if (state.routing.stopIds.has(storeId)) {
      state.routing.stopIds.delete(storeId);
    } else {
      state.routing.stopIds.add(storeId);
    }
    state.routing.routeNotice = null;
    updateRoutingUI();
  }
}

/**
 * Khởi động ứng dụng: kiểm tra môi trường, nạp dữ liệu GeoJSON và gắn tương tác lọc phường/xã.
 */
export async function init() {
  initUI({
    onBrandToggle: handleBrandToggle,
    onUnitSelect: handleUnitSelect,
    onResetFilters: handleResetFilters,
    onSearchChange: handleSearchChange,
    onStoreClick: handleStoreClick,
    onChoroplethModeChange: handleChoroplethModeChange,
    onLayerToggle: handleLayerToggle,
    onHeatmapOptionsChange: handleHeatmapOptionsChange,
    onStartEndSelect: handleStartEndSelect,
    onPickModeChange: handlePickModeChange,
    onClearStartEnd: handleClearStartEnd,
    onSwapStartEnd: handleSwapStartEnd,
    onRoundTripToggle: handleRoundTripToggle,
    onRouteModeChange: handleRouteModeChange,
    onStopToggle: handleStopToggle,
    onFindRoute: handleFindRoute,
    onClearRoute: handleClearRoute,
    onEscape: handleEscape,
  });

  if (window.location.protocol === 'file:') {
    showMessage('error', UI_MESSAGES.fileProtocol);
    return;
  }

  if (!window.L || !window.turf || typeof window.L.heatLayer !== 'function') {
    console.error('[BookRouteHN] Thiếu thư viện UMD trong assets/vendor/.');
    showMessage('error', UI_MESSAGES.missingVendor);
    return;
  }

  initMap('map');
  setPickHandlers({ onPick: handleMapPick, onDragEnd: handlePinDragEnd });

  setLoading(true, 'Đang tải dữ liệu bản đồ…');
  try {
    const { districts, stores, issues } = await loadAll(DATA_URLS);
    state.data.districts = districts;
    state.data.stores = stores;
    state.data.issues = issues;
    state.data.brandCatalog = buildBrandCatalog(stores);
    state.filters.brandIds = new Set(state.data.brandCatalog.map((b) => b.id));
    state.derived.assignment = assignUnits(stores, districts);
    recomputeAndRender(false);

    // Đếm bản ghi sample_mock, bản ghi bị loại (lỗi nặng) và điểm ngoài ranh giới (UI-04/05/19)
    const hasSampleMock = stores.some((s) => s?.properties?.data_status === 'sample_mock');
    const skippedIds = new Set(
      (issues ?? [])
        .filter((i) => i.level === 'error' && i.code !== 'INVALID_FC')
        .map((i) => i.id)
    );
    renderDataBanners({
      hasSampleMock,
      skippedCount: skippedIds.size,
      outsideCount: state.derived.outside,
    });
  } catch (err) {
    console.error('[BookRouteHN] Lỗi nạp dữ liệu:', err);
    showMessage('error', err.message || 'Không tải được dữ liệu bản đồ. Hãy thử tải lại trang.');
  } finally {
    setLoading(false);
  }
}

init();
