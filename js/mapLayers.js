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
  HEATMAP_DEFAULT,
  CHOROPLETH_OPACITY,
} from './config.js';
import { classOf } from './spatialAnalysis.js';
import { resolveBrandId } from './dataLoader.js';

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

/**
 * Escape ký tự đặc biệt trước khi đưa chuỗi dữ liệu vào HTML (chống XSS).
 * @param {*} value Giá trị bất kỳ
 * @returns {string}
 */
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);

const kmFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Định dạng quãng đường đường bộ (km) theo chuẩn vi-VN (2 chữ số thập phân).
 * CẤM truyền khoảng cách đường chim bay / Haversine vào hàm này.
 * @param {number} km Quãng đường đường bộ tính bằng km
 * @returns {string}
 */
export const fmtKm = (km) => `${kmFmt.format(km)} km`;

/**
 * Xác định trạng thái mở cửa thông thường theo giờ của thiết bị (không xử lý múi giờ/ngày lễ).
 * Hỗ trợ ca qua nửa đêm (vd. 18:00 → 02:00) và closeTime = "24:00".
 * @param {string|null|undefined} openTime "HH:mm"
 * @param {string|null|undefined} closeTime "HH:mm" hoặc "24:00"
 * @param {Date} [now=new Date()] Cho phép truyền thời gian giả để unit test
 * @returns {'open'|'closed'|'unknown'}
 */
export function openStatus(openTime, closeTime, now = new Date()) {
  if (typeof openTime !== 'string' || typeof closeTime !== 'string' || !openTime || !closeTime) {
    return 'unknown';
  }
  const toMin = (t) => {
    const m = /^(\d{2}):(\d{2})$/.exec(t.trim());
    if (!m) return NaN;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 24 || min > 59 || (h === 24 && min > 0)) return NaN;
    return h * 60 + min;
  };
  const o = toMin(openTime);
  const c = toMin(closeTime);
  const n = now.getHours() * 60 + now.getMinutes();
  if (Number.isNaN(o) || Number.isNaN(c) || o === c) return 'unknown';
  const isOpen = o < c ? (n >= o && n < c) : (n >= o || n < c);
  return isOpen ? 'open' : 'closed';
}

const OPEN_STATUS_META = {
  open: { label: 'Đang mở', cls: 'badge--open' },
  closed: { label: 'Đã đóng', cls: 'badge--closed' },
  unknown: { label: 'Không rõ giờ', cls: 'badge--unknown' },
};

function formatDistanceText(distance) {
  if (!distance || distance.status === 'none') return 'Chưa chọn điểm bắt đầu';
  if (distance.status === 'loading') return 'Đang tính khoảng cách đường bộ…';
  if (distance.status === 'error') return 'Chưa tính được khoảng cách đường bộ';
  if (distance.status === 'ready') {
    if (!Number.isFinite(distance.km)) return '—';
    if (Number.isFinite(distance.legIndex) && Number.isFinite(distance.cumulativeKm)) {
      return `Chặng ${distance.legIndex}: ${fmtKm(distance.km)} · Tích lũy: ${fmtKm(distance.cumulativeKm)} (đường bộ)`;
    }
    return `${fmtKm(distance.km)} (đường bộ, xe máy)`;
  }
  return '—';
}

/**
 * Dựng HTML Popup chi tiết một nhà sách (đã escapeHtml toàn bộ chuỗi dữ liệu).
 * Không hiển thị nhãn verified/unverified (FR-D4). Không bao giờ hiện undefined/null/NaN.
 * @param {object} store Feature GeoJSON nhà sách
 * @param {object} [ctx] { brandCatalog, isStop, isStart, isEnd, distance, now }
 * @returns {string} Chuỗi HTML an toàn
 */
export function buildPopupHtml(store, ctx = {}) {
  const props = store?.properties ?? {};
  const id = props.id ?? '';
  const name = props.name || 'Nhà sách (chưa rõ tên)';
  const brand = resolveBrand(props.brand, ctx.brandCatalog);
  const brandLabel = props.brand ? brand.name : 'Nhà sách độc lập/khác';
  const address = props.address || 'Chưa có thông tin địa chỉ';
  const district = props.district_name || 'Chưa xác định';

  const statusKey = openStatus(props.open_time, props.close_time, ctx.now ?? new Date());
  const statusMeta = OPEN_STATUS_META[statusKey];
  const hoursText = props.open_time && props.close_time
    ? `${props.open_time} – ${props.close_time}`
    : 'Chưa có thông tin giờ mở cửa';
  const hoursNoteHtml = props.hours_note
    ? `<div class="popup__hours-note">${escapeHtml(props.hours_note)}</div>`
    : '';

  const distanceText = formatDistanceText(ctx.distance);
  const stopBtnLabel = ctx.isStop ? 'Bỏ khỏi điểm đi qua' : 'Chọn làm điểm đi qua';
  const startDisabled = ctx.isStart ? ' disabled' : '';
  const endDisabled = ctx.isEnd ? ' disabled' : '';

  return [
    `<div class="popup" data-popup-store-id="${escapeHtml(id)}">`,
    `<h3 class="popup__title">${escapeHtml(name)}</h3>`,
    `<div class="popup__brand"><span class="popup__brand-dot" style="background:${escapeHtml(brand.color)}" aria-hidden="true"></span><span>${escapeHtml(brandLabel)}</span></div>`,
    '<div class="popup__meta">',
    `<div class="popup__row"><strong>Địa chỉ:</strong> <span>${escapeHtml(address)}</span></div>`,
    `<div class="popup__row"><strong>Giờ:</strong> <span>${escapeHtml(hoursText)}</span> <span class="badge ${statusMeta.cls}">${statusMeta.label}</span>${hoursNoteHtml}</div>`,
    `<div class="popup__row"><strong>Khu vực:</strong> <span>${escapeHtml(district)}</span></div>`,
    `<div class="popup__row"><strong>Cách điểm bắt đầu:</strong> <span data-role="popup-distance">${escapeHtml(distanceText)}</span></div>`,
    '</div>',
    '<div class="popup__actions">',
    `<button type="button" class="btn btn--block" data-action="toggle-stop" data-store-id="${escapeHtml(id)}">${stopBtnLabel}</button>`,
    '<div class="popup__actions-row">',
    `<button type="button" class="btn" data-action="set-start" data-store-id="${escapeHtml(id)}"${startDisabled}>Đặt làm điểm bắt đầu</button>`,
    `<button type="button" class="btn" data-action="set-end" data-store-id="${escapeHtml(id)}"${endDisabled}>Đặt làm điểm kết thúc</button>`,
    '</div>',
    '</div>',
    '</div>',
  ].join('');
}

/**
 * Cập nhật nhanh dòng khoảng cách đường bộ trong Popup đang mở (không đóng/mở lại Popup).
 * @param {string} storeId Mã nhà sách
 * @param {{ status: 'none'|'loading'|'ready'|'error', km?: number, legIndex?: number, cumulativeKm?: number }} distance
 */
export function refreshPopupDistance(storeId, distance) {
  if (!mapInstance || !storeId) return;
  const root = mapInstance.getContainer();
  const safeId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(storeId)
    : storeId;
  const target = root.querySelector(`[data-popup-store-id="${safeId}"] [data-role="popup-distance"]`);
  if (target) {
    target.textContent = formatDistanceText(distance);
  }
}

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
let heatLayer = null;
let routeLayer = null;
let startMarker = null;
let endMarker = null;
let legendControl = null;
let popupActionHandler = null;
let pickHandler = null;
let startEndDragHandler = null;
let pickMode = 'none';
const markerById = new Map();
const layerVisibility = { choropleth: true, markers: true, heatmap: false };

function resolveBrand(brandName, brandCatalog) {
  const id = resolveBrandId(brandName, brandCatalog);
  return (brandCatalog ?? []).find((item) => item.id === id) ?? BRAND_OTHER;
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

  // Delegation duy nhất cho 3 nút trong Popup (không dùng onclick nội tuyến)
  map.getContainer().addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('[data-action][data-store-id]');
    if (!btn || btn.disabled) return;
    if (typeof popupActionHandler === 'function') {
      popupActionHandler(btn.dataset.action, btn.dataset.storeId);
    }
  });

  // Khi đang ở chế độ pickMode, bấm lên nền bản đồ để đặt Start/End
  map.on('click', (ev) => {
    if (pickMode === 'none' || typeof pickHandler !== 'function') return;
    pickHandler(pickMode, {
      type: 'point',
      coords: toLngLat([ev.latlng.lat, ev.latlng.lng]),
    });
  });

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
  const fillOpacity = options.fillOpacity
    ?? (layerVisibility.heatmap ? CHOROPLETH_OPACITY.withHeatmap : CHOROPLETH_OPACITY.default);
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
          if (pickMode !== 'none' && typeof pickHandler === 'function') {
            L.DomEvent.stopPropagation(ev);
            pickHandler(pickMode, {
              type: 'point',
              coords: toLngLat([ev.latlng.lat, ev.latlng.lng]),
            });
            return;
          }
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
  markerById.clear();

  const brandCatalog = ctx.brandCatalog ?? [];
  const selectedIds = ctx.selectedIds ?? null;
  if (typeof ctx.onAction === 'function') {
    popupActionHandler = ctx.onAction;
  }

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

    const safeName = escapeHtml(props.name ?? 'Nhà sách (chưa rõ tên)');
    marker.bindTooltip(safeName, { direction: 'top', className: 'choro-tooltip' });
    marker.bindPopup(
      () => {
        const distance = typeof ctx.getDistance === 'function'
          ? ctx.getDistance(props.id)
          : { status: ctx.startKey ? 'loading' : 'none' };
        return buildPopupHtml(store, {
          brandCatalog,
          isStop: Boolean(selectedIds && selectedIds.has(props.id)),
          isStart: Boolean(ctx.startId && ctx.startId === props.id),
          isEnd: Boolean(ctx.endId && ctx.endId === props.id),
          distance,
        });
      },
      { maxWidth: 300, className: 'br-popup' }
    );
    marker.on('popupopen', () => {
      if (pickMode !== 'none') {
        marker.closePopup();
        return;
      }
      if (typeof ctx.onPopupOpen === 'function' && props.id) {
        ctx.onPopupOpen(props.id);
      }
    });
    marker.on('click', (ev) => {
      if (pickMode !== 'none' && typeof pickHandler === 'function') {
        L.DomEvent.stopPropagation(ev);
        marker.closePopup();
        pickHandler(pickMode, { type: 'store', store });
      }
    });
    marker.addTo(markerLayer);
    if (props.id) markerById.set(props.id, marker);
  }

  if (layerVisibility.markers) {
    if (!mapInstance.hasLayer(markerLayer)) markerLayer.addTo(mapInstance);
  } else if (mapInstance.hasLayer(markerLayer)) {
    mapInstance.removeLayer(markerLayer);
  }
}

/**
 * Vẽ lớp Heatmap từ mảng nhà sách đang lọc (dữ liệu [lat, lng, cường độ]).
 * Khi 0 điểm hoặc tắt lớp sẽ gỡ bỏ gọn gàng, không gây lỗi.
 * @param {object[]} stores Mảng Feature Point nhà sách
 * @param {{ radius?: number, blur?: number, maxZoom?: number, minOpacity?: number, gradient?: object }} [options]
 */
export function renderHeatmap(stores, options = {}) {
  const L = window.L;
  if (!L || !mapInstance || typeof L.heatLayer !== 'function') return;

  const points = [];
  for (const store of stores ?? []) {
    const coords = store?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const [lat, lng] = toLatLng(coords);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    points.push([lat, lng, 1]);
  }

  if (heatLayer && mapInstance.hasLayer(heatLayer)) {
    mapInstance.removeLayer(heatLayer);
  }
  heatLayer = null;

  if (points.length === 0) return;

  const cfg = {
    radius: options.radius ?? HEATMAP_DEFAULT.radius,
    blur: options.blur ?? HEATMAP_DEFAULT.blur,
    maxZoom: options.maxZoom ?? HEATMAP_DEFAULT.maxZoom,
    minOpacity: options.minOpacity ?? HEATMAP_DEFAULT.minOpacity,
    gradient: options.gradient ?? HEATMAP_DEFAULT.gradient,
  };
  heatLayer = L.heatLayer(points, cfg);

  if (layerVisibility.heatmap) {
    heatLayer.addTo(mapInstance);
  }
}

/**
 * Bật/tắt độc lập từng lớp bản đồ (choropleth kèm legend, marker nhà sách, heatmap).
 * Khi bật Heatmap tự động giảm fillOpacity của Choropleth để dễ quan sát.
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

  if (layerName === 'heatmap') {
    if (heatLayer) {
      if (isVisible) {
        if (!mapInstance.hasLayer(heatLayer)) heatLayer.addTo(mapInstance);
      } else if (mapInstance.hasLayer(heatLayer)) {
        mapInstance.removeLayer(heatLayer);
      }
    }
    if (choroplethLayer) {
      choroplethLayer.setStyle({
        fillOpacity: isVisible ? CHOROPLETH_OPACITY.withHeatmap : CHOROPLETH_OPACITY.default,
      });
    }
  }
}

/**
 * Đăng ký callback khi người dùng chọn hoặc kéo thả marker Start/End trên bản đồ.
 * @param {{ onPick?: Function, onDragEnd?: Function }} [handlers]
 */
export function setPickHandlers(handlers = {}) {
  if (typeof handlers.onPick === 'function') pickHandler = handlers.onPick;
  if (typeof handlers.onDragEnd === 'function') startEndDragHandler = handlers.onDragEnd;
}

/**
 * Bật/tắt chế độ chọn điểm trên bản đồ ('none' | 'start' | 'end').
 * Đổi con trỏ thành crosshair để báo rõ đang ở chế độ chọn điểm.
 * @param {'none'|'start'|'end'} mode
 */
export function setPickMode(mode) {
  pickMode = mode === 'start' || mode === 'end' ? mode : 'none';
  if (!mapInstance) return;
  const container = mapInstance.getContainer();
  container.classList.toggle('map-container--picking', pickMode !== 'none');
  if (pickMode !== 'none') {
    mapInstance.closePopup();
  }
}

function createPinIcon(L, label, variant, isOverlapping = false) {
  return L.divIcon({
    className: 'route-pin-wrapper',
    html: `<span class="route-pin route-pin--${variant}${isOverlapping ? ' route-pin--shifted' : ''}" aria-hidden="true">${escapeHtml(label)}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/**
 * Hiển thị marker Start (A) và End (B) kéo thả được trên pane startEndPane.
 * @param {{ coords: [number, number], label?: string }|null} start Điểm bắt đầu ([lng, lat])
 * @param {{ coords: [number, number], label?: string }|null} end Điểm kết thúc ([lng, lat])
 */
export function setStartEnd(start, end) {
  const L = window.L;
  if (!L || !mapInstance) return;

  if (startMarker) {
    mapInstance.removeLayer(startMarker);
    startMarker = null;
  }
  if (endMarker) {
    mapInstance.removeLayer(endMarker);
    endMarker = null;
  }

  const isSamePos = Boolean(
    start?.coords && end?.coords
    && Math.abs(start.coords[0] - end.coords[0]) < 1e-5
    && Math.abs(start.coords[1] - end.coords[1]) < 1e-5
  );

  const addPin = (role, point, label, variant, shift) => {
    if (!point?.coords || point.coords.length < 2) return null;
    const marker = L.marker(toLatLng(point.coords), {
      pane: 'startEndPane',
      draggable: true,
      icon: createPinIcon(L, label, variant, shift),
    });
    const titlePrefix = role === 'start' ? 'Điểm bắt đầu' : 'Điểm kết thúc';
    marker.bindTooltip(escapeHtml(`${titlePrefix}: ${point.label ?? ''}`.trim()), {
      direction: 'top',
      className: 'choro-tooltip',
    });
    marker.on('dragend', () => {
      const ll = marker.getLatLng();
      if (typeof startEndDragHandler === 'function') {
        startEndDragHandler(role, toLngLat([ll.lat, ll.lng]));
      }
    });
    return marker.addTo(mapInstance);
  };

  if (start) startMarker = addPin('start', start, 'A', 'start', false);
  if (end) endMarker = addPin('end', end, 'B', 'end', isSamePos);
}

/**
 * Xóa lớp lộ trình hiện tại khỏi bản đồ (cả đường bộ lẫn đường nét đứt fallback).
 */
export function clearRoute() {
  if (!mapInstance || !routeLayer) return;
  routeLayer.clearLayers();
  if (mapInstance.hasLayer(routeLayer)) {
    mapInstance.removeLayer(routeLayer);
  }
}

/**
 * Vẽ lộ trình trên pane routePane:
 *  - mode = 'road': nét liền bám đường phố thực tế (xe máy).
 *  - mode = 'fallback': đường nối thẳng nét đứt cảnh báo (KHÔNG phải đường đi thực tế).
 * @param {{ mode?: 'road'|'fallback', geometryLatLng?: [number, number][] }|null} result
 */
export function drawRoute(result) {
  const L = window.L;
  if (!L || !mapInstance) return;

  clearRoute();
  const coords = result?.geometryLatLng;
  if (!Array.isArray(coords) || coords.length < 2) return;

  if (!routeLayer) {
    routeLayer = L.layerGroup();
  }

  const isFallback = result.mode === 'fallback';
  const strokeColor = isFallback
    ? readThemeVar('--color-warn', '#b45309')
    : readThemeVar('--color-route', readThemeVar('--color-primary', '#1d4ed8'));

  const polyline = L.polyline(coords, {
    pane: 'routePane',
    color: strokeColor,
    weight: isFallback ? 3 : 4.5,
    opacity: isFallback ? 0.85 : 0.9,
    dashArray: isFallback ? '8 8' : null,
  });

  if (isFallback) {
    polyline.bindTooltip(
      escapeHtml('Đường nối thẳng dự phòng — KHÔNG phải đường đi thực tế'),
      { sticky: true, className: 'choro-tooltip' }
    );
  }

  polyline.addTo(routeLayer);

  // Đánh số thứ tự các nhà sách theo lộ trình trên pane startEndPane (cùng layerGroup để xóa gọn)
  if (Array.isArray(result.order)) {
    result.order.forEach((store, idx) => {
      const pt = store?.geometry?.coordinates ?? store?.coords;
      if (!Array.isArray(pt) || pt.length < 2) return;
      const stopName = store?.properties?.name ?? store?.label ?? `Điểm ${idx + 1}`;
      const badge = L.marker(toLatLng(pt), {
        pane: 'startEndPane',
        interactive: true,
        icon: L.divIcon({
          className: 'route-pin-wrapper',
          html: `<span class="route-pin route-pin--stop" aria-hidden="true">${idx + 1}</span>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      });
      badge.bindTooltip(escapeHtml(`${idx + 1}. ${stopName}`), {
        direction: 'top',
        className: 'choro-tooltip',
      });
      badge.addTo(routeLayer);
    });
  }

  routeLayer.addTo(mapInstance);

  const bounds = polyline.getBounds();
  if (bounds.isValid()) {
    mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }
}

/**
 * Phóng tới một nhà sách trên bản đồ và mở Popup chi tiết (nếu lớp marker đang bật).
 * @param {string} storeId Mã nhà sách
 */
export function focusStore(storeId) {
  if (!mapInstance || !storeId) return;
  const marker = markerById.get(storeId);
  if (!marker) return;
  const targetZoom = Math.max(mapInstance.getZoom(), 15);
  mapInstance.flyTo(marker.getLatLng(), targetZoom, { duration: 0.5 });
  if (markerLayer && mapInstance.hasLayer(markerLayer)) {
    marker.openPopup();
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
