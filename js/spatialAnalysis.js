/**
 * Các hàm thuần phân tích không gian (GIS) cho BookRouteHN.
 * Không chạm DOM, Leaflet hay fetch — chỉ dùng Turf.js (window.turf).
 * Mọi tọa độ đầu vào tuân chuẩn GeoJSON [kinh độ, vĩ độ] (EPSG:4326).
 */

function requireTurf() {
  const turf = typeof window !== 'undefined' ? window.turf : globalThis.turf;
  if (!turf) {
    throw new Error('Không tìm thấy thư viện Turf.js (window.turf).');
  }
  return turf;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm/so khớp không phân biệt dấu.
 * Tách dấu tổ hợp bằng NFD và thay riêng đ/Đ vì NFD không tách được chữ đ.
 * @param {string|null|undefined} text Chuỗi đầu vào
 * @returns {string} Chuỗi không dấu, chữ thường
 */
export function foldVietnamese(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * [CHỈ DÙNG NỘI BỘ — không hiển thị ra giao diện] Khoảng cách trắc địa giữa hai điểm
 * trên mặt cầu (công thức Haversine):
 *   a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
 *   c = 2 · atan2(√a, √(1−a))
 *   d = R · c   (R ≈ 6371,0088 km — bán kính Trái Đất trung bình mà Turf sử dụng)
 * @param {[number, number]} a Điểm A dạng [kinh độ, vĩ độ]
 * @param {[number, number]} b Điểm B dạng [kinh độ, vĩ độ]
 * @returns {number} Khoảng cách tính bằng km
 */
export function distanceKm(a, b) {
  return requireTurf().distance(a, b, { units: 'kilometers' });
}

/**
 * Tính diện tích một đơn vị hành chính (Polygon/MultiPolygon) bằng km².
 * turf.area tính diện tích trắc địa trên mặt cầu WGS84 (m²), chia 1e6 để đổi ra km².
 * @param {object} district Feature GeoJSON của phường/xã
 * @returns {number} Diện tích (km²); trả 0 nếu hình học thiếu hoặc không hợp lệ
 */
export function unitAreaKm2(district) {
  const geom = district?.geometry;
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) {
    return 0;
  }
  try {
    const areaM2 = requireTurf().area(district);
    return Number.isFinite(areaM2) && areaM2 > 0 ? areaM2 / 1e6 : 0;
  } catch {
    return 0;
  }
}

/**
 * Gán mỗi nhà sách vào đúng một phường/xã bằng thuật toán Point-in-Polygon (PIP).
 * Cache bbox của từng đơn vị để loại nhanh các điểm nằm ngoài hộp bao trước khi chạy PIP.
 * Sắp xếp đơn vị theo diện tích giảm dần rồi áp dụng first-match-wins: nếu điểm nằm
 * trên biên chung giữa hai xã/phường thì ưu tiên gán cho đơn vị có diện tích lớn hơn.
 * @param {object[]} stores Mảng Feature Point nhà sách
 * @param {object} districts FeatureCollection ranh giới phường/xã
 * @returns {Map<string, string|null>} Ánh xạ storeId → district_id (hoặc null nếu ngoài ranh giới)
 */
export function assignUnits(stores, districts) {
  const turf = requireTurf();
  const features = Array.isArray(districts?.features) ? districts.features : [];

  const indexed = features
    .map((feature) => ({
      id: feature?.properties?.district_id ?? null,
      areaKm2: unitAreaKm2(feature),
      bbox: turf.bbox(feature),
      feature,
    }))
    .filter((item) => item.id !== null)
    .sort((a, b) => b.areaKm2 - a.areaKm2);

  const assignment = new Map();
  for (const store of stores ?? []) {
    const storeId = store?.properties?.id;
    const coords = store?.geometry?.coordinates;
    if (!storeId || !Array.isArray(coords) || coords.length < 2) continue;

    const [lng, lat] = coords;
    const pt = turf.point([lng, lat]);
    let matchedId = null;

    for (const unit of indexed) {
      const [minX, minY, maxX, maxY] = unit.bbox;
      if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue;
      if (turf.booleanPointInPolygon(pt, unit.feature)) {
        matchedId = unit.id;
        break;
      }
    }
    assignment.set(storeId, matchedId);
  }
  return assignment;
}

/**
 * Đếm số nhà sách theo từng phường/xã từ bảng ánh xạ của assignUnits.
 * Đảm bảo bất biến: Σ counts + outside = tổng số nhà sách hợp lệ trong stores.
 * @param {object[]} stores Mảng Feature nhà sách
 * @param {Map<string, string|null>} assignment Kết quả từ assignUnits
 * @param {object} districts FeatureCollection ranh giới phường/xã
 * @returns {{ counts: Map<string, number>, outside: number }}
 */
export function countByUnit(stores, assignment, districts) {
  const counts = new Map();
  const features = Array.isArray(districts?.features) ? districts.features : [];
  for (const feature of features) {
    const id = feature?.properties?.district_id;
    if (id !== undefined && id !== null) {
      counts.set(id, 0);
    }
  }

  let outside = 0;
  for (const store of stores ?? []) {
    const storeId = store?.properties?.id;
    const unitId = assignment?.get(storeId) ?? null;
    if (unitId !== null && counts.has(unitId)) {
      counts.set(unitId, counts.get(unitId) + 1);
    } else {
      outside++;
    }
  }
  return { counts, outside };
}

/**
 * Tính mật độ nhà sách trên mỗi km² cho từng phường/xã.
 * Công thức: mật độ = số nhà sách ÷ diện tích (km²).
 * Nếu diện tích <= 0 hoặc thiếu dữ liệu thì trả null (UI hiển thị "—", tránh Infinity/NaN).
 * @param {Map<string, number>} counts Kết quả đếm theo unitId
 * @param {object} districts FeatureCollection ranh giới phường/xã
 * @returns {Map<string, number|null>}
 */
export function densityByUnit(counts, districts) {
  const densities = new Map();
  const features = Array.isArray(districts?.features) ? districts.features : [];
  for (const feature of features) {
    const id = feature?.properties?.district_id;
    if (id === undefined || id === null) continue;
    const area = unitAreaKm2(feature);
    if (area <= 0) {
      densities.set(id, null);
      continue;
    }
    const count = counts?.get(id) ?? 0;
    densities.set(id, count / area);
  }
  return densities;
}

/**
 * Tính các ngưỡng phân cấp động cho bản đồ Choropleth (chỉ xét giá trị > 0; cấp 0 tách riêng).
 * - method = 'equal': chia đều khoảng [min, max] thành k khoảng bằng nhau.
 * - method = 'quantile': chia theo phân vị (mỗi cấp xấp xỉ cùng số đơn vị).
 * Luôn khử trùng và đảm bảo thứ tự tăng dần nghiêm ngặt.
 * @param {number[]} values Danh sách giá trị số lượng hoặc mật độ
 * @param {number} [k=4] Số cấp động tối đa (không tính cấp 0)
 * @param {'equal'|'quantile'} [method='equal'] Phương pháp phân cấp
 * @returns {number[]} Mảng ngưỡng tăng dần
 */
export function classBreaks(values, k = 4, method = 'equal') {
  const positives = (values ?? [])
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);

  if (positives.length === 0 || k <= 0) return [];

  const min = positives[0];
  const max = positives[positives.length - 1];
  if (min === max) return [max];

  const raw = [];
  if (method === 'quantile') {
    for (let i = 1; i <= k; i++) {
      const idx = Math.min(positives.length - 1, Math.ceil((i / k) * positives.length) - 1);
      raw.push(positives[idx]);
    }
  } else {
    const step = (max - min) / k;
    for (let i = 1; i <= k; i++) {
      raw.push(i === k ? max : min + step * i);
    }
  }

  const deduped = [];
  for (const val of raw) {
    if (deduped.length === 0 || val > deduped[deduped.length - 1] + 1e-12) {
      deduped.push(val);
    }
  }
  return deduped;
}

/**
 * Xác định cấp màu (0..breaks.length) cho một giá trị dựa trên mảng ngưỡng từ classBreaks.
 * Giá trị null, <= 0 hoặc không hữu hạn luôn thuộc cấp 0.
 * @param {number|null|undefined} value Giá trị cần phân cấp
 * @param {number[]} breaks Mảng ngưỡng tăng dần
 * @returns {number} Chỉ số cấp màu (0 = không có)
 */
export function classOf(value, breaks) {
  if (!Number.isFinite(value) || value <= 0 || !Array.isArray(breaks) || breaks.length === 0) {
    return 0;
  }
  for (let i = 0; i < breaks.length; i++) {
    if (value <= breaks[i] + 1e-12) return i + 1;
  }
  return breaks.length;
}
