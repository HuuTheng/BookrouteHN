/**
 * Điểm vào (entry point) của BookRouteHN.
 * Kiểm tra môi trường chạy (file://, thư viện vendor) và khởi tạo bản đồ nền.
 */

import { DATA_URLS, UI_MESSAGES } from './config.js';
import { loadAll, buildBrandCatalog } from './dataLoader.js';
import { assignUnits, countByUnit, densityByUnit, classBreaks } from './spatialAnalysis.js';
import {
  initMap,
  renderChoropleth,
  renderMarkers,
  setLayerVisibility,
  fitToUnit,
  resetMapView,
} from './mapLayers.js';
import {
  initUI,
  renderFilters,
  renderStoreList,
  renderDataBanners,
  setChoroplethModeUI,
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
  },
};

function recomputeAndRender(shouldFit = false) {
  const { districts, stores } = state.data;
  if (!districts) return;

  // Choropleth KHÔNG áp bộ lọc đơn vị để click 1 phường/xã không làm đơn vị khác về 0
  const { counts, outside } = countByUnit(stores, state.derived.assignment, districts);
  const mode = state.ui.choroplethMode;
  const valuesForMap = mode === 'density' ? densityByUnit(counts, districts) : counts;
  const breaks = classBreaks([...valuesForMap.values()], 4, 'equal');
  state.derived.valuesForMap = valuesForMap;
  state.derived.breaks = breaks;
  state.derived.outside = outside;

  const selectedUnitId = state.filters.unitId;
  state.derived.visibleStores = selectedUnitId
    ? stores.filter((s) => state.derived.assignment.get(s.properties.id) === selectedUnitId)
    : stores;

  renderChoropleth(districts, valuesForMap, breaks, mode, handleUnitClick, {
    selectedUnitId,
  });
  renderMarkers(state.derived.visibleStores, { brandCatalog: state.data.brandCatalog });
  setChoroplethModeUI(mode);
  renderFilters(state.data.brandCatalog, districts.features, counts, selectedUnitId);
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
  recomputeAndRender(true);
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

/**
 * Khởi động ứng dụng: kiểm tra môi trường, nạp dữ liệu GeoJSON và gắn tương tác lọc phường/xã.
 */
export async function init() {
  initUI({
    onUnitSelect: handleUnitSelect,
    onResetFilters: handleResetFilters,
    onChoroplethModeChange: handleChoroplethModeChange,
    onLayerToggle: handleLayerToggle,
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
