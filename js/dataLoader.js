/**
 * Đọc, chuẩn hóa và kiểm tra dữ liệu GeoJSON cho BookRouteHN.
 * Phần validateStores / normalizeStore / buildBrandCatalog là hàm thuần
 * (không chạm DOM/Leaflet) để dùng chung trong tests/data_check.html.
 */

// shortcut: giữ hằng mặc định nội bộ cho đến khi tạo js/config.js ở P2-T2
const DEFAULT_URLS = {
  districts: 'data/hanoi_districts.geojson',
  stores: 'data/bookstores.geojson',
};
const DEFAULT_BRAND_COLORS = ['#D55E00', '#009E73', '#E69F00', '#CC79A7', '#7B3294', '#A0522D'];
const DEFAULT_BRAND_OTHER = { id: 'khac', name: 'Nhà sách khác/độc lập', color: '#666666' };
const DEFAULT_BRAND_MIN_STORES = 3;
const DEFAULT_MAX_BRANDS = 6;

const REQUIRED_STORE_FIELDS = [
  'id',
  'name',
  'brand',
  'district_id',
  'district_name',
  'address',
  'open_time',
  'close_time',
  'hours_note',
  'data_status',
  'source',
];

const VALID_DATA_STATUSES = new Set(['verified', 'unverified', 'sample_mock']);
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const CLOSE_TIME_RE = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const HANOI_FALLBACK_BBOX = [105.0, 20.5, 106.2, 21.5];

const normalizeText = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return value;
  const cleaned = value.trim().normalize('NFC');
  return cleaned === '' ? null : cleaned;
};

const toBrandSlug = (name) =>
  String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const computeDistrictsBbox = (districts) => {
  if (!districts || !Array.isArray(districts.features) || districts.features.length === 0) {
    return HANOI_FALLBACK_BBOX;
  }
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const visitRing = (ring) => {
    if (!Array.isArray(ring)) return;
    for (const pt of ring) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const [lng, lat] = pt;
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };

  for (const feat of districts.features) {
    const geom = feat?.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(visitRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(visitRing));
    }
  }

  if (!Number.isFinite(minLng)) return HANOI_FALLBACK_BBOX;
  // Mở rộng nhẹ ±0,05° để không báo nhầm các điểm sát biên
  const pad = 0.05;
  return [minLng - pad, minLat - pad, maxLng + pad, maxLat + pad];
};

const hasValidPointCoords = (feature) => {
  const geom = feature?.geometry;
  if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates) || geom.coordinates.length < 2) {
    return false;
  }
  const [lng, lat] = geom.coordinates;
  return typeof lng === 'number' && typeof lat === 'number' && Number.isFinite(lng) && Number.isFinite(lat);
};

/**
 * Chuẩn hóa một Feature nhà sách: trim, Unicode NFC và đổi chuỗi rỗng '' thành null.
 * Không làm biến đổi đối tượng đầu vào.
 * @param {object} feature Feature GeoJSON nhà sách
 * @returns {object} Feature đã chuẩn hóa
 */
export function normalizeStore(feature) {
  const srcProps = feature?.properties && typeof feature.properties === 'object' ? feature.properties : {};
  const properties = {};
  for (const [key, value] of Object.entries(srcProps)) {
    properties[key] = normalizeText(value);
  }
  const geometry = feature?.geometry
    ? {
        ...feature.geometry,
        coordinates: Array.isArray(feature.geometry.coordinates)
          ? [...feature.geometry.coordinates]
          : feature.geometry.coordinates,
      }
    : null;
  return { type: 'Feature', geometry, properties };
}

/**
 * Kiểm tra FeatureCollection nhà sách và gom mọi vấn đề vào mảng issues (không ném lỗi).
 * Bản ghi lỗi nặng (sai geometry, thiếu/trùng id) sẽ bị loại khỏi danh sách stores trả về.
 * @param {object} fc FeatureCollection nhà sách
 * @param {object|null} [districts] FeatureCollection ranh giới để đối chiếu bbox và mã phường/xã
 * @returns {{ stores: object[], issues: Array<{level: 'error'|'warn', code: string, id?: string, message: string}> }}
 */
export function validateStores(fc, districts = null) {
  const issues = [];
  if (!fc || fc.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
    issues.push({
      level: 'error',
      code: 'INVALID_FC',
      message: 'Dữ liệu nhà sách không phải FeatureCollection hợp lệ.',
    });
    return { stores: [], issues };
  }

  const bbox = computeDistrictsBbox(districts);
  const districtIds = new Set(
    Array.isArray(districts?.features)
      ? districts.features.map((f) => normalizeText(f?.properties?.district_id)).filter(Boolean)
      : []
  );
  const seenIds = new Set();
  const stores = [];

  for (let i = 0; i < fc.features.length; i++) {
    const store = normalizeStore(fc.features[i]);
    const props = store.properties;
    const rawId = props.id;
    const label = rawId ?? `#${i + 1}`;
    let hasFatal = false;

    if (!rawId) {
      issues.push({ level: 'error', code: 'MISSING_ID', id: label, message: `Bản ghi ${label} thiếu trường id.` });
      hasFatal = true;
    } else if (seenIds.has(rawId)) {
      issues.push({ level: 'error', code: 'DUP_ID', id: rawId, message: `Trùng mã id: ${rawId}.` });
      hasFatal = true;
    } else {
      seenIds.add(rawId);
    }

    if (!hasValidPointCoords(store)) {
      issues.push({
        level: 'error',
        code: 'INVALID_GEOM',
        id: label,
        message: `Nhà sách ${label} thiếu hoặc sai tọa độ Point [lng, lat].`,
      });
      hasFatal = true;
    } else {
      const [lng, lat] = store.geometry.coordinates;
      if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
        issues.push({
          level: 'warn',
          code: 'OUT_OF_BOUNDS',
          id: label,
          message: `Tọa độ [${lng}, ${lat}] ngoài vùng Hà Nội (có thể đảo lat/lng).`,
        });
      }
    }

    for (const field of REQUIRED_STORE_FIELDS) {
      if (!(field in props)) {
        issues.push({
          level: 'warn',
          code: 'MISSING_FIELD',
          id: label,
          message: `Nhà sách ${label} thiếu trường bắt buộc "${field}".`,
        });
      }
    }

    if (props.open_time !== null && props.open_time !== undefined && !TIME_RE.test(props.open_time)) {
      issues.push({
        level: 'warn',
        code: 'BAD_TIME',
        id: label,
        message: `Giờ mở cửa không hợp lệ ở ${label}: "${props.open_time}".`,
      });
    }
    if (props.close_time !== null && props.close_time !== undefined && !CLOSE_TIME_RE.test(props.close_time)) {
      issues.push({
        level: 'warn',
        code: 'BAD_TIME',
        id: label,
        message: `Giờ đóng cửa không hợp lệ ở ${label}: "${props.close_time}".`,
      });
    }
    if (!VALID_DATA_STATUSES.has(props.data_status)) {
      issues.push({
        level: 'warn',
        code: 'BAD_STATUS',
        id: label,
        message: `data_status không hợp lệ ở ${label}: "${props.data_status}".`,
      });
    }
    if (districtIds.size > 0 && props.district_id && !districtIds.has(props.district_id)) {
      issues.push({
        level: 'warn',
        code: 'UNKNOWN_DISTRICT',
        id: label,
        message: `district_id "${props.district_id}" của ${label} không khớp ranh giới đã nạp.`,
      });
    }

    if (!hasFatal) stores.push(store);
  }

  return { stores, issues };
}

/**
 * Dựng danh mục thương hiệu tự động từ mảng nhà sách.
 * Thương hiệu có >= minStores cửa hàng (tối đa maxBrands) tách mục & màu riêng;
 * phần còn lại và brand = null gộp vào nhóm "Nhà sách khác/độc lập".
 * @param {object[]} stores Mảng Feature nhà sách
 * @param {object} [options] Tùy chọn ghi đè cấu hình mặc định
 * @returns {Array<{id: string, name: string, color: string, count: number}>}
 */
export function buildBrandCatalog(stores, options = {}) {
  const colors = options.colors ?? DEFAULT_BRAND_COLORS;
  const other = options.other ?? DEFAULT_BRAND_OTHER;
  const minStores = options.minStores ?? DEFAULT_BRAND_MIN_STORES;
  const maxBrands = options.maxBrands ?? DEFAULT_MAX_BRANDS;

  const groups = new Map();
  let otherCount = 0;

  for (const store of stores ?? []) {
    const brand = normalizeText(store?.properties?.brand);
    if (!brand) {
      otherCount++;
      continue;
    }
    const id = toBrandSlug(brand);
    if (!groups.has(id)) {
      groups.set(id, { id, name: brand, count: 0 });
    }
    groups.get(id).count++;
  }

  const sorted = [...groups.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi')
  );

  const catalog = [];
  for (const item of sorted) {
    if (item.count >= minStores && catalog.length < maxBrands) {
      catalog.push({
        id: item.id,
        name: item.name,
        color: colors[catalog.length % colors.length],
        count: item.count,
      });
    } else {
      otherCount += item.count;
    }
  }

  if (otherCount > 0) {
    catalog.push({ id: other.id, name: other.name, color: other.color, count: otherCount });
  }
  return catalog;
}

/**
 * Ánh xạ tên thương hiệu của một nhà sách sang id trong danh mục brandCatalog.
 * Thương hiệu null hoặc không đủ ngưỡng tách riêng sẽ thuộc nhóm "Nhà sách khác/độc lập" (khac).
 * @param {string|null|undefined} brandName Giá trị properties.brand
 * @param {Array<{id: string}>} [brandCatalog] Danh mục từ buildBrandCatalog
 * @returns {string}
 */
export function resolveBrandId(brandName, brandCatalog = []) {
  const cleaned = normalizeText(brandName);
  if (!cleaned) return DEFAULT_BRAND_OTHER.id;
  const slug = toBrandSlug(cleaned);
  return brandCatalog.some((item) => item.id === slug) ? slug : DEFAULT_BRAND_OTHER.id;
}

const fetchJson = async (url, label) => {
  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    const error = new Error(`Không tải được ${label} (lỗi mạng). Hãy kiểm tra máy chủ cục bộ.`);
    error.code = 'NETWORK_ERROR';
    error.cause = err;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(`Không tải được ${label} (HTTP ${response.status}).`);
    error.code = 'HTTP_ERROR';
    error.status = response.status;
    throw error;
  }
  try {
    return await response.json();
  } catch (err) {
    const error = new Error(`File ${label} không phải JSON hợp lệ.`);
    error.code = 'JSON_ERROR';
    error.cause = err;
    throw error;
  }
};

/**
 * Tải song song ranh giới 126 phường/xã và nhà sách, chuẩn hóa và kiểm tra dữ liệu.
 * Phát hiện mở trực tiếp bằng file:// và ném lỗi với mã FILE_PROTOCOL để UI hiển thị hướng dẫn.
 * @param {{districts?: string, stores?: string}} [urls] Đường dẫn hai file GeoJSON
 * @returns {Promise<{districts: object, stores: object[], issues: object[]}>}
 */
export async function loadAll(urls = DEFAULT_URLS) {
  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    const error = new Error(
      'Trang cần chạy qua máy chủ cục bộ. Hãy chạy python -m http.server 8000 trong thư mục dự án rồi mở http://localhost:8000.'
    );
    error.code = 'FILE_PROTOCOL';
    throw error;
  }

  const targetUrls = { ...DEFAULT_URLS, ...urls };
  const [districts, rawStores] = await Promise.all([
    fetchJson(targetUrls.districts, 'dữ liệu ranh giới'),
    fetchJson(targetUrls.stores, 'dữ liệu nhà sách'),
  ]);

  if (!districts || districts.type !== 'FeatureCollection' || !Array.isArray(districts.features)) {
    const error = new Error('Dữ liệu ranh giới không phải FeatureCollection hợp lệ.');
    error.code = 'INVALID_DISTRICTS';
    throw error;
  }

  const { stores, issues } = validateStores(rawStores, districts);
  if (issues.length > 0) {
    console.warn(`[BookRouteHN] Phát hiện ${issues.length} vấn đề khi kiểm tra dữ liệu nhà sách.`, issues);
  }
  return { districts, stores, issues };
}
