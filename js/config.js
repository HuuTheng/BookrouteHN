/**
 * Hằng số cấu hình dùng chung cho BookRouteHN.
 * Không chứa logic hay side-effect (theo docs/ARCHITECTURE.md §4, §8).
 */

export const HANOI_CENTER_LATLNG = [21.0285, 105.8542]; // [lat, lng] — dùng cho Leaflet
export const DEFAULT_ZOOM = 11;
export const UNIT_LABEL = 'Phường/Xã';

export const DATA_URLS = {
  districts: 'data/hanoi_districts.geojson',
  stores: 'data/bookstores.geojson',
};

// Nền bản đồ sáng CARTO Positron dùng dữ liệu OpenStreetMap (giữ nguyên attribution ODbL)
export const OSM_TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>';

// Bảng màu thương hiệu (không dùng xanh dương để khỏi lẫn Choropleth Blues)
export const BRAND_COLORS = ['#D55E00', '#009E73', '#E69F00', '#CC79A7', '#7B3294', '#A0522D'];
export const BRAND_OTHER = { id: 'khac', name: 'Nhà sách khác/độc lập', color: '#666666' };
export const BRAND_MIN_STORES = 3;

// Kiểu marker nhà sách (viền trắng 2 px để nổi trên nền Choropleth)
export const MARKER_STYLE = {
  radius: 7,
  radiusSelected: 9,
  color: '#ffffff',
  weight: 2,
  opacity: 1,
  fillOpacity: 0.92,
};

// Cấu hình dịch vụ chỉ đường xe máy (Valhalla demo FOSSGIS — đã kiểm chứng spike P4-T4 ngày 2026-12-22)
export const ROUTER = {
  provider: 'valhalla',
  baseUrl: 'https://valhalla1.openstreetmap.de',
  costing: 'motorcycle',
  timeoutMs: 15000,
  minIntervalMs: 1100,
  maxLocationsPerRoute: 10,
  maxMatrixPairs: 100,
};

export const ROUTING = {
  exactMaxStops: 9,
  maxStops: 48,
  twoOptMaxPasses: 50,
  duplicateMeters: 5,
};

export const HEATMAP_DEFAULT = {
  radius: 25,
  blur: 15,
  maxZoom: 17,
  minOpacity: 0.35,
  gradient: { 0.2: '#fee08b', 0.5: '#fdae61', 0.8: '#f46d43', 1.0: '#d73027' },
};

export const CHOROPLETH_OPACITY = {
  default: 0.65,
  withHeatmap: 0.35,
};

// Thứ tự lớp bản đồ (z-index theo docs/ARCHITECTURE.md §7)
export const MAP_PANES = {
  districtsPane: 350,
  heatPane: 380,
  routePane: 450,
  startEndPane: 650,
};

// Thông điệp giao diện dùng sớm (docs/UI_UX_SPEC.md §8)
export const UI_MESSAGES = {
  fileProtocol:
    'Trang cần chạy qua máy chủ cục bộ. Hãy chạy python -m http.server 8000 trong thư mục dự án rồi mở http://localhost:8000 (xem README).',
  missingVendor:
    'Không tải được thư viện bản đồ. Hãy kiểm tra thư mục assets/vendor (xem README) rồi tải lại trang.',
};
