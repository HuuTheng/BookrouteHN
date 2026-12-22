/**
 * Quản lý bản đồ Leaflet và các lớp hiển thị cho BookRouteHN.
 * Mọi thao tác Leaflet nằm trong module này (theo docs/ARCHITECTURE.md §3–4, §6–7).
 */

import {
  HANOI_CENTER_LATLNG,
  DEFAULT_ZOOM,
  OSM_TILE_URL,
  OSM_ATTRIBUTION,
  MAP_PANES,
} from './config.js';

/**
 * Chuyển tọa độ từ GeoJSON/Turf ([kinh độ, vĩ độ]) sang Leaflet ([vĩ độ, kinh độ]).
 * @param {[number, number]} lngLat Điểm dạng [lng, lat]
 * @returns {[number, number]} Điểm dạng [lat, lng]
 */
export const toLatLng = ([lng, lat]) => [lat, lng];

/**
 * Chuyển tọa độ từ Leaflet ([vĩ độ, kinh độ]) sang GeoJSON/Turf ([kinh độ, vĩ độ]).
 * @param {[number, number]} latLng Điểm dạng [lat, lng]
 * @returns {[number, number]} Điểm dạng [lng, lat]
 */
export const toLngLat = ([lat, lng]) => [lng, lat];

let mapInstance = null;

/**
 * Khởi tạo bản đồ Leaflet tại tâm Hà Nội với nền OpenStreetMap và các pane theo thứ tự lớp.
 * @param {string} containerId Id phần tử chứa bản đồ (mặc định 'map')
 * @returns {object} Thực thể L.Map
 */
export function initMap(containerId = 'map') {
  const L = window.L;
  if (!L) {
    throw new Error('Không tìm thấy thư viện Leaflet (window.L).');
  }

  // preferCanvas: true giúp vẽ 126 polygon và nhiều marker mượt hơn
  const map = L.map(containerId, {
    center: HANOI_CENTER_LATLNG,
    zoom: DEFAULT_ZOOM,
    preferCanvas: true,
    zoomControl: false,
  });

  // Đưa nút zoom sang góc trên phải để không bị nút drawer mobile góc trái che
  L.control.zoom({ position: 'topright' }).addTo(map);

  // Tạo pane riêng theo docs/ARCHITECTURE.md §7 để lớp không đè sai thứ tự
  for (const [paneName, zIndex] of Object.entries(MAP_PANES)) {
    const pane = map.createPane(paneName);
    pane.style.zIndex = String(zIndex);
  }

  // Nền bản đồ OSM — giữ nguyên dòng bản quyền © OpenStreetMap contributors theo giấy phép ODbL
  L.tileLayer(OSM_TILE_URL, {
    attribution: OSM_ATTRIBUTION,
    maxZoom: 19,
  }).addTo(map);

  mapInstance = map;
  return map;
}

/**
 * Lấy thực thể bản đồ hiện tại (dùng nội bộ giữa các hàm của mapLayers).
 * @returns {object|null}
 */
export function getMap() {
  return mapInstance;
}
