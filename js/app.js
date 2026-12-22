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
  setLayerVisibility,
  focusStore,
  fitToUnit,
  resetMapView,
} from './mapLayers.js';
import {
  initUI,
  renderFilters,
  renderStoreList,
  renderDataBanners,
  setChoroplethModeUI,
  clearSearchInput,
  showMessage,
  setLoading,
} from './uiController.js';

const state = {
  data: { districts: null, stores: [], issues: [], brandCatalog: [] },
  filters: { brandIds: new Set(), unitId: null, query: '' },
  derived: { visibleStores: [], valuesForMap: new Map(), breaks: [], outside: 0, assignment: new Map() },
  ui: {
    layers: { choropleth: true, markers: true, heatmap: false },
    choroplethMode: 'count',
    heatmap: { ...HEATMAP_DEFAULT },
  },
};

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

  // Bước 2: lọc thêm theo phường/xã để đồng bộ Marker, Heatmap (P3-T4), danh sách & tìm đường
  const selectedUnitId = state.filters.unitId;
  state.derived.visibleStores = selectedUnitId
    ? storesByBrand.filter((s) => state.derived.assignment.get(s.properties.id) === selectedUnitId)
    : storesByBrand;

  renderChoropleth(districts, valuesForMap, breaks, mode, handleUnitClick, {
    selectedUnitId,
  });
  renderHeatmap(state.derived.visibleStores, state.ui.heatmap);
  renderMarkers(state.derived.visibleStores, { brandCatalog });
  setChoroplethModeUI(mode);
  renderFilters(brandCatalog, districts.features, counts, selectedUnitId, state.filters.brandIds);
  renderStoreList(state.derived.visibleStores, state);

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
