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
  BRAND_OTHER,
  MARKER_STYLE,
} from './config.js';
import { classOf, foldVietnamese } from './spatialAnalysis.js';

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

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);

const densityFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function readThemeVar(name, fallback) {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function getChoroPalette() {
  return [
    readThemeVar('--choro-0', '#f0f0f0'),
    readThemeVar('--choro-1', '#eff3ff'),
    readThemeVar('--choro-2', '#bdd7e7'),
    readThemeVar('--choro-3', '#6baed6'),
    readThemeVar('--choro-4', '#3182bd'),
    readThemeVar('--choro-5', '#08519c'),
  ];
}

function pickChoroColor(cls, totalClasses, palette) {
  if (cls <= 0 || totalClasses <= 0) return palette[0];
  // Khi số cấp động < 4 (dữ liệu ít giá trị phân biệt), chọn sắc độ trải đều ở dải Blues
  const ramp = palette.slice(1);
  if (totalClasses === 1) return ramp[2];
  if (totalClasses === 2) return [ramp[1], ramp[3]][cls - 1] ?? ramp[3];
  if (totalClasses === 3) return [ramp[0], ramp[2], ramp[4]][cls - 1] ?? ramp[4];
  if (totalClasses === 4) return [ramp[1], ramp[2], ramp[3], ramp[4]][cls - 1] ?? ramp[4];
  return ramp[Math.min(ramp.length - 1, cls - 1)];
}

function formatTooltipText(name, value, mode) {
  const safeName = name || 'Chưa xác định';
  if (mode === 'density') {
    if (!Number.isFinite(value)) return `${safeName} — —`;
    return `${safeName} — ${densityFmt.format(value)} nhà sách/km²`;
  }
  const n = Number.isFinite(value) ? value : 0;
  return `${safeName} — ${n} nhà sách`;
}

function buildLegendElement(breaks, mode, palette) {
  const wrap = document.createElement('div');
  wrap.className = 'legend';

  const title = document.createElement('h3');
  title.className = 'legend__title';
  title.textContent = mode === 'density' ? 'Mật độ (nhà sách/km²)' : 'Số nhà sách';
  wrap.appendChild(title);

  const list = document.createElement('ul');
  list.className = 'legend__list';

  const appendRow = (color, label) => {
    const li = document.createElement('li');
    li.className = 'legend__item';
    const swatch = document.createElement('span');
    swatch.className = 'legend__swatch';
    swatch.style.backgroundColor = color;
    const text = document.createElement('span');
    text.textContent = label;
    li.append(swatch, text);
    list.appendChild(li);
  };

  appendRow(palette[0], '0 (không có)');

  if (Array.isArray(breaks) && breaks.length > 0) {
    let prev = mode === 'count' ? 1 : 0;
    for (let i = 0; i < breaks.length; i++) {
      const upper = breaks[i];
      let label = '';
      if (mode === 'count') {
        const hi = Math.floor(upper);
        const lo = Math.max(1, prev);
        if (hi < lo) continue;
        label = lo === hi ? `${lo}` : `${lo} – ${hi}`;
        prev = hi + 1;
      } else {
        label = i === 0
          ? `> 0 – ${densityFmt.format(upper)}`
          : `> ${densityFmt.format(prev)} – ${densityFmt.format(upper)}`;
        prev = upper;
      }
      appendRow(pickChoroColor(i + 1, breaks.length, palette), label);
    }
    wrap.appendChild(list);
  } else {
    wrap.appendChild(list);
    const empty = document.createElement('p');
    empty.className = 'legend__note';
    empty.textContent = 'Không có nhà sách nào theo bộ lọc hiện tại.';
    wrap.appendChild(empty);
  }

  const note = document.createElement('p');
  note.className = 'legend__note';
  note.textContent = 'Đếm theo vị trí nhà sách nằm trong ranh giới (Point-in-Polygon).';
  wrap.appendChild(note);

  return wrap;
}

let mapInstance = null;
let choroplethLayer = null;
let markerLayer = null;
let legendControl = null;
const layerVisibility = { choropleth: true, markers: true, heatmap: false };

function toBrandId(name) {
  return foldVietnamese(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function resolveBrand(brandName, brandCatalog) {
  if (!brandName) return BRAND_OTHER;
  const slug = toBrandId(brandName);
  const found = (brandCatalog ?? []).find((item) => item.id === slug);
  return found ?? BRAND_OTHER;
}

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
 * Vẽ lớp Choropleth 5 cấp (cấp 0 + tối đa 4 cấp động) kèm hover tooltip và Legend góc dưới phải.
 * @param {object} districts FeatureCollection ranh giới phường/xã
 * @param {Map<string, number|null>} valuesByUnit Giá trị số lượng hoặc mật độ theo district_id
 * @param {number[]} breaks Ngưỡng phân cấp tăng dần từ classBreaks
 * @param {'count'|'density'} [mode='count'] Chế độ hiển thị
 * @param {Function} [onUnitClick] Callback khi click vào một phường/xã
 * @param {{fillOpacity?: number, selectedUnitId?: string|null}} [options] Tùy chọn hiển thị
 */
export function renderChoropleth(
  districts,
  valuesByUnit,
  breaks,
  mode = 'count',
  onUnitClick = null,
  options = {}
) {
  const L = window.L;
  if (!L || !mapInstance) return;

  if (choroplethLayer) {
    mapInstance.removeLayer(choroplethLayer);
    choroplethLayer = null;
  }
  if (legendControl) {
    mapInstance.removeControl(legendControl);
    legendControl = null;
  }

  const palette = getChoroPalette();
  const borderColor = readThemeVar('--color-text-muted', '#52606d');
  const hoverBorderColor = readThemeVar('--color-text', '#1f2933');
  const fillOpacity = options.fillOpacity ?? 0.65;
  const selectedUnitId = options.selectedUnitId ?? null;

  const styleFeature = (feature) => {
    const id = feature?.properties?.district_id;
    const value = valuesByUnit?.get(id);
    const cls = classOf(value, breaks);
    const isSelected = selectedUnitId !== null && id === selectedUnitId;
    return {
      color: isSelected ? hoverBorderColor : borderColor,
      weight: isSelected ? 3 : 1,
      opacity: 0.9,
      fillColor: pickChoroColor(cls, breaks.length, palette),
      fillOpacity,
    };
  };

  choroplethLayer = L.geoJSON(districts, {
    pane: 'districtsPane',
    style: styleFeature,
    onEachFeature: (feature, layer) => {
      const id = feature?.properties?.district_id;
      const name = feature?.properties?.district_name;
      const value = valuesByUnit?.get(id);
      const tooltipHtml = escapeHtml(formatTooltipText(name, value, mode));
      layer.bindTooltip(tooltipHtml, {
        sticky: true,
        direction: 'top',
        className: 'choro-tooltip',
      });

      layer.on({
        mouseover: () => {
          layer.setStyle({ weight: 3, color: hoverBorderColor });
          if (typeof layer.bringToFront === 'function') layer.bringToFront();
        },
        mouseout: () => {
          choroplethLayer?.resetStyle(layer);
          if (selectedUnitId !== null && id === selectedUnitId && typeof layer.bringToFront === 'function') {
            layer.bringToFront();
          }
        },
        click: (ev) => {
          if (typeof onUnitClick === 'function') onUnitClick(feature, ev);
        },
      });
    },
  });

  legendControl = L.control({ position: 'bottomright' });
  legendControl.onAdd = () => buildLegendElement(breaks, mode, palette);

  if (layerVisibility.choropleth) {
    choroplethLayer.addTo(mapInstance);
    legendControl.addTo(mapInstance);
  }
}

/**
 * Vẽ các marker nhà sách tô màu theo thương hiệu (nhóm "khác" màu xám), có viền trắng.
 * Luôn clearLayers() trước khi vẽ lại để không bao giờ nhân đôi marker khi lọc.
 * @param {object[]} stores Mảng Feature Point nhà sách đang hiển thị
 * @param {{ brandCatalog?: Array, selectedIds?: Set<string> }} [ctx]
 */
export function renderMarkers(stores, ctx = {}) {
  const L = window.L;
  if (!L || !mapInstance) return;

  if (!markerLayer) {
    markerLayer = L.layerGroup();
  }
  markerLayer.clearLayers();

  const brandCatalog = ctx.brandCatalog ?? [];
  const selectedIds = ctx.selectedIds ?? null;

  for (const store of stores ?? []) {
    const coords = store?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const props = store?.properties ?? {};
    const brand = resolveBrand(props.brand, brandCatalog);
    const isSelected = Boolean(selectedIds && selectedIds.has(props.id));

    const marker = L.circleMarker(toLatLng(coords), {
      pane: 'markerPane',
      radius: isSelected ? MARKER_STYLE.radiusSelected : MARKER_STYLE.radius,
      fillColor: brand.color,
      color: MARKER_STYLE.color,
      weight: MARKER_STYLE.weight,
      opacity: MARKER_STYLE.opacity,
      fillOpacity: MARKER_STYLE.fillOpacity,
    });

    // Tooltip nhẹ tạm thời; Popup đầy đủ với escapeHtml & 3 nút sẽ nối ở P3-T2
    const safeName = escapeHtml(props.name ?? 'Nhà sách (chưa rõ tên)');
    marker.bindTooltip(safeName, { direction: 'top', className: 'choro-tooltip' });
    marker.addTo(markerLayer);
  }

  if (layerVisibility.markers) {
    if (!mapInstance.hasLayer(markerLayer)) markerLayer.addTo(mapInstance);
  } else if (mapInstance.hasLayer(markerLayer)) {
    mapInstance.removeLayer(markerLayer);
  }
}

/**
 * Bật/tắt độc lập từng lớp bản đồ (choropleth kèm legend, marker nhà sách).
 * @param {'choropleth'|'markers'|'heatmap'} layerName Tên lớp
 * @param {boolean} isVisible Trạng thái hiển thị
 */
export function setLayerVisibility(layerName, isVisible) {
  if (!mapInstance || !(layerName in layerVisibility)) return;
  layerVisibility[layerName] = Boolean(isVisible);

  if (layerName === 'choropleth') {
    if (isVisible) {
      if (choroplethLayer && !mapInstance.hasLayer(choroplethLayer)) choroplethLayer.addTo(mapInstance);
      if (legendControl) legendControl.addTo(mapInstance);
    } else {
      if (choroplethLayer && mapInstance.hasLayer(choroplethLayer)) mapInstance.removeLayer(choroplethLayer);
      if (legendControl) mapInstance.removeControl(legendControl);
    }
  }

  if (layerName === 'markers' && markerLayer) {
    if (isVisible) {
      if (!mapInstance.hasLayer(markerLayer)) markerLayer.addTo(mapInstance);
    } else if (mapInstance.hasLayer(markerLayer)) {
      mapInstance.removeLayer(markerLayer);
    }
  }
}

/**
 * Phóng bản đồ vừa khít ranh giới một phường/xã.
 * @param {object} feature Feature GeoJSON của phường/xã cần phóng tới
 */
export function fitToUnit(feature) {
  const L = window.L;
  if (!L || !mapInstance || !feature) return;
  const bounds = L.geoJSON(feature).getBounds();
  if (bounds.isValid()) {
    mapInstance.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
  }
}

/**
 * Đưa bản đồ về góc nhìn mặc định toàn Hà Nội.
 */
export function resetMapView() {
  if (!mapInstance) return;
  mapInstance.setView(HANOI_CENTER_LATLNG, DEFAULT_ZOOM);
}

/**
 * Lấy thực thể bản đồ hiện tại (dùng nội bộ giữa các hàm của mapLayers).
 * @returns {object|null}
 */
export function getMap() {
  return mapInstance;
}
