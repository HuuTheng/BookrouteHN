/**
 * Thuật toán sắp xếp thứ tự ghé thăm (TSP đường mở, đầu–cuối cố định) và
 * giao tiếp dịch vụ chỉ đường xe máy cho BookRouteHN.
 * Không chạm DOM hay Leaflet (theo docs/ARCHITECTURE.md §3–4, docs/ROUTING_SPEC.md).
 */

import { ROUTER, ROUTING } from './config.js';
import { distanceKm } from './spatialAnalysis.js';

const EPS = 1e-9;
const PRIORITY_RANK = { high: 0, normal: 1, low: 2 };
const responseCache = new Map();
const requestQueue = [];
let isQueueRunning = false;
let lastRequestTime = 0;

/**
 * Giải mã chuỗi polyline độ chính xác 6 của Valhalla thành mảng [lat, lng] (đúng thứ tự Leaflet).
 * Valhalla mã hóa delta tọa độ nhân 1e6 bằng thuật toán zigzag + varint 5-bit.
 * @param {string} str Chuỗi shape polyline6 từ API Valhalla
 * @returns {[number, number][]} Mảng tọa độ [lat, lng]
 */
export function decodePolyline6(str) {
  if (typeof str !== 'string' || str.length === 0) return [];
  const out = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  while (i < str.length) {
    for (const axis of ['lat', 'lng']) {
      let result = 0;
      let shift = 0;
      let byte;
      do {
        byte = str.charCodeAt(i++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && i <= str.length);
      const delta = (result & 1) ? ~(result >> 1) : (result >> 1);
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatPointKey = ([lng, lat]) => `${lat.toFixed(6)},${lng.toFixed(6)}`;

function makeAbortError() {
  const err = new Error('Yêu cầu chỉ đường đã bị hủy.');
  err.name = 'AbortError';
  err.code = 'ABORTED';
  return err;
}

function enqueueRequest(taskFn, { priority = 'normal', signal = null } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(makeAbortError());
      return;
    }
    const item = {
      taskFn,
      priority: PRIORITY_RANK[priority] ?? PRIORITY_RANK.normal,
      signal,
      resolve,
      reject,
    };
    requestQueue.push(item);
    // Ưu tiên: route (high) > ma trận tối ưu (normal) > prefetch popup (low)
    requestQueue.sort((a, b) => a.priority - b.priority);
    processQueue();
  });
}

async function processQueue() {
  if (isQueueRunning) return;
  isQueueRunning = true;

  while (requestQueue.length > 0) {
    const item = requestQueue.shift();
    if (item.signal?.aborted) {
      item.reject(makeAbortError());
      continue;
    }

    const elapsed = Date.now() - lastRequestTime;
    const wait = ROUTER.minIntervalMs - elapsed;
    if (lastRequestTime > 0 && wait > 0) {
      await waitMs(wait);
    }
    if (item.signal?.aborted) {
      item.reject(makeAbortError());
      continue;
    }

    lastRequestTime = Date.now();
    try {
      const value = await item.taskFn();
      item.resolve(value);
    } catch (err) {
      item.reject(err);
    }
  }

  isQueueRunning = false;
}

async function postValhalla(endpoint, payload, { signal = null, priority = 'normal', retries = 1 } = {}) {
  const url = `${ROUTER.baseUrl}${endpoint}`;
  const runOnce = async (attempt) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ROUTER.timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (signal) signal.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        let errorJson = null;
        try {
          errorJson = await res.json();
        } catch {
          // giữ null nếu phản hồi không phải JSON
        }
        const err = new Error(errorJson?.error || `HTTP ${res.status}`);
        err.status = res.status;
        err.valhallaCode = errorJson?.error_code ?? null;
        err.code = err.valhallaCode === 171
          ? 'NO_ROAD_NEAR'
          : res.status === 429
            ? 'RATE_LIMIT'
            : 'HTTP_ERROR';

        if (res.status === 429 && attempt < retries && !signal?.aborted) {
          await waitMs(ROUTER.minIntervalMs);
          lastRequestTime = Date.now();
          return runOnce(attempt + 1);
        }
        throw err;
      }

      try {
        return await res.json();
      } catch (parseErr) {
        const err = new Error('Phản hồi dịch vụ chỉ đường không phải JSON hợp lệ.');
        err.code = 'JSON_ERROR';
        err.cause = parseErr;
        throw err;
      }
    } catch (err) {
      if (signal?.aborted) throw makeAbortError();
      if (err?.name === 'AbortError') {
        const timeoutErr = new Error('Hết thời gian chờ dịch vụ chỉ đường.');
        timeoutErr.code = 'TIMEOUT';
        throw timeoutErr;
      }
      // Thử lại tối đa 1 lần cho lỗi mạng tạm thời (không thử lại 4xx khác 429)
      const isTransient = !err.status && err.code !== 'JSON_ERROR' && err.code !== 'NO_ROAD_NEAR';
      if (isTransient && attempt < retries && !signal?.aborted) {
        await waitMs(ROUTER.minIntervalMs);
        lastRequestTime = Date.now();
        return runOnce(attempt + 1);
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  };

  return enqueueRequest(() => runOnce(0), { priority, signal });
}

/**
 * Xóa bộ nhớ đệm phản hồi chỉ đường (tiện cho kiểm thử).
 */
export function clearRoutingCache() {
  responseCache.clear();
}

/**
 * Adapter gọi Valhalla /sources_to_targets cho một khối (sources × targets <= maxMatrixPairs).
 * Tọa độ đầu vào theo chuẩn GeoJSON [lng, lat].
 * @param {[number, number][]} sources Mảng điểm nguồn [lng, lat]
 * @param {[number, number][]} targets Mảng điểm đích [lng, lat]
 * @param {{ signal?: AbortSignal|null, priority?: 'high'|'normal'|'low', costing?: string }} [options]
 * @returns {Promise<Array<Array<{km: number, minutes: number}|null>>>}
 */
export async function fetchMatrixBlock(sources, targets, options = {}) {
  const costing = options.costing ?? ROUTER.costing;
  const cacheKey = `matrix|${costing}|${sources.map(formatPointKey).join(';')}|${targets.map(formatPointKey).join(';')}`;
  if (responseCache.has(cacheKey)) {
    return responseCache.get(cacheKey);
  }

  const payload = {
    sources: sources.map(([lon, lat]) => ({ lat, lon })),
    targets: targets.map(([lon, lat]) => ({ lat, lon })),
    costing,
    units: 'kilometers',
  };

  const json = await postValhalla('/sources_to_targets', payload, {
    signal: options.signal ?? null,
    priority: options.priority ?? 'normal',
  });

  const rows = json?.sources_to_targets ?? [];
  const matrix = rows.map((row) =>
    row.map((cell) => {
      if (!cell || !Number.isFinite(cell.distance) || !Number.isFinite(cell.time)) {
        return null;
      }
      return { km: cell.distance, minutes: cell.time / 60 };
    })
  );

  responseCache.set(cacheKey, matrix);
  return matrix;
}

/**
 * Adapter gọi Valhalla /route cho một chặng (<= maxLocationsPerRoute điểm).
 * Tọa độ đầu vào theo chuẩn GeoJSON [lng, lat]; hình học trả về là [lat, lng] (Leaflet).
 * @param {[number, number][]} locations Mảng điểm [lng, lat] (mọi điểm type='break')
 * @param {{ signal?: AbortSignal|null, priority?: 'high'|'normal'|'low', costing?: string }} [options]
 * @returns {Promise<{
 *   legs: Array<{ km: number, minutes: number, geometryLatLng: [number, number][] }>,
 *   totalKm: number,
 *   totalMinutes: number,
 *   geometryLatLng: [number, number][]
 * }>}
 */
export async function fetchRouteChunk(locations, options = {}) {
  const costing = options.costing ?? ROUTER.costing;
  const cacheKey = `route|${costing}|${locations.map(formatPointKey).join(';')}`;
  if (responseCache.has(cacheKey)) {
    return responseCache.get(cacheKey);
  }

  const payload = {
    locations: locations.map(([lon, lat]) => ({ lat, lon, type: 'break' })),
    costing,
    directions_options: { units: 'kilometers' },
  };

  const json = await postValhalla('/route', payload, {
    signal: options.signal ?? null,
    priority: options.priority ?? 'high',
  });

  const trip = json?.trip;
  if (!trip || !Array.isArray(trip.legs)) {
    const err = new Error('Phản hồi lộ trình thiếu dữ liệu chặng.');
    err.code = 'JSON_ERROR';
    throw err;
  }

  const legs = trip.legs.map((leg) => ({
    km: Number(leg?.summary?.length ?? 0),
    minutes: Number(leg?.summary?.time ?? 0) / 60,
    geometryLatLng: decodePolyline6(leg?.shape ?? ''),
  }));

  // Nối hình học các chặng, bỏ điểm đầu bị trùng với điểm cuối chặng trước
  const geometryLatLng = [];
  for (const leg of legs) {
    for (let i = 0; i < leg.geometryLatLng.length; i++) {
      if (i === 0 && geometryLatLng.length > 0) continue;
      geometryLatLng.push(leg.geometryLatLng[i]);
    }
  }

  const result = {
    legs,
    totalKm: Number(trip?.summary?.length ?? 0),
    totalMinutes: Number(trip?.summary?.time ?? 0) / 60,
    geometryLatLng,
  };
  responseCache.set(cacheKey, result);
  return result;
}

function edgeCost(matrix, from, to) {
  const value = matrix?.[from]?.[to];
  return Number.isFinite(value) ? value : Infinity;
}

/**
 * Tính tổng chi phí (km đường bộ) cho một thứ tự ghé thăm với Start = 0 và End = n + 1 cố định:
 *   cost(order) = D[0][order[0]] + Σ D[order[k]][order[k+1]] + D[order[n-1]][n+1]
 * Hỗ trợ ma trận bất đối xứng (đường một chiều).
 * @param {number[][]} matrix Ma trận vuông kích thước (n + 2) × (n + 2)
 * @param {number[]} order Mảng chỉ số các điểm dừng thuộc {1..n}
 * @returns {number} Tổng chi phí (Infinity nếu có cạnh không đi được)
 */
export function routeCost(matrix, order) {
  const size = matrix?.length ?? 0;
  if (size < 2) return 0;
  const endIdx = size - 1;
  if (!Array.isArray(order) || order.length === 0) {
    return edgeCost(matrix, 0, endIdx);
  }
  let total = edgeCost(matrix, 0, order[0]);
  if (!Number.isFinite(total)) return Infinity;
  for (let i = 0; i < order.length - 1; i++) {
    total += edgeCost(matrix, order[i], order[i + 1]);
    if (!Number.isFinite(total)) return Infinity;
  }
  total += edgeCost(matrix, order[order.length - 1], endIdx);
  return total;
}

/**
 * Tìm thứ tự tối ưu chính xác bằng quay lui (vét cạn hoán vị) có cắt tỉa nhánh cận:
 * bỏ nhánh ngay khi chi phí tạm >= lời giải tốt nhất hiện có.
 * Độ phức tạp: O(n! · n) trong trường hợp xấu nhất — chỉ nên dùng khi n <= 9.
 * @param {number[][]} matrix Ma trận vuông kích thước (n + 2) × (n + 2)
 * @returns {number[]} Thứ tự tối ưu gồm các chỉ số {1..n}
 */
export function exactOrder(matrix) {
  const size = matrix?.length ?? 0;
  const n = size - 2;
  if (n <= 0) return [];
  if (n === 1) return [1];

  const endIdx = size - 1;
  const used = new Array(size).fill(false);
  const current = new Array(n);
  let bestCost = Infinity;
  let bestOrder = Array.from({ length: n }, (_, i) => i + 1);

  const dfs = (depth, lastIdx, accCost) => {
    if (depth === n) {
      const total = accCost + edgeCost(matrix, lastIdx, endIdx);
      if (total < bestCost - EPS) {
        bestCost = total;
        bestOrder = current.slice();
      }
      return;
    }

    for (let next = 1; next <= n; next++) {
      if (used[next]) continue;
      const step = edgeCost(matrix, lastIdx, next);
      const nextCost = accCost + step;
      // Cắt tỉa: vì mọi quãng đường >= 0 nên nhánh đã >= bestCost không thể tốt hơn
      if (!Number.isFinite(nextCost) || nextCost >= bestCost - EPS) continue;
      used[next] = true;
      current[depth] = next;
      dfs(depth + 1, next, nextCost);
      used[next] = false;
    }
  };

  dfs(0, 0, 0);
  return bestOrder;
}

/**
 * Thuật toán tham lam Nearest Neighbor (O(n²)): từ Start luôn chọn điểm chưa thăm
 * có chi phí nhỏ nhất. Khi hòa khoảng cách luôn chọn chỉ số nhỏ hơn để đảm bảo tất định.
 * @param {number[][]} matrix Ma trận vuông kích thước (n + 2) × (n + 2)
 * @returns {number[]} Thứ tự ban đầu gồm các chỉ số {1..n}
 */
export function nearestNeighborOrder(matrix) {
  const size = matrix?.length ?? 0;
  const n = size - 2;
  if (n <= 0) return [];
  if (n === 1) return [1];

  const visited = new Array(size).fill(false);
  const order = [];
  let current = 0;

  for (let step = 0; step < n; step++) {
    let bestNext = -1;
    let bestDist = Infinity;
    for (let candidate = 1; candidate <= n; candidate++) {
      if (visited[candidate]) continue;
      const d = edgeCost(matrix, current, candidate);
      if (d < bestDist - EPS || (bestNext === -1 && !Number.isFinite(bestDist))) {
        bestDist = d;
        bestNext = candidate;
      }
    }
    visited[bestNext] = true;
    order.push(bestNext);
    current = bestNext;
  }
  return order;
}

/**
 * Cải thiện lộ trình đường mở bằng 2-opt (Start = 0, End = n + 1 cố định).
 * Do ma trận đường bộ có thể bất đối xứng (đường một chiều), mỗi ứng viên đảo đoạn [i..j]
 * được tính lại toàn bộ routeCost thay vì chỉ trừ/cộng 2 cạnh biên.
 * @param {number[][]} matrix Ma trận vuông kích thước (n + 2) × (n + 2)
 * @param {number[]} initialOrder Thứ tự ban đầu gồm các chỉ số {1..n}
 * @param {number} [maxPasses=50] Số vòng lặp cải thiện tối đa
 * @returns {number[]} Thứ tự đã cải thiện
 */
export function twoOptOrder(matrix, initialOrder, maxPasses = ROUTING.twoOptMaxPasses) {
  const best = [...(initialOrder ?? [])];
  const n = best.length;
  if (n < 2) return best;

  let bestCost = routeCost(matrix, best);
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        // Đảo đoạn best[i..j]
        const candidate = best.slice();
        for (let l = i, r = j; l < r; l++, r--) {
          const tmp = candidate[l];
          candidate[l] = candidate[r];
          candidate[r] = tmp;
        }
        const candCost = routeCost(matrix, candidate);
        if (candCost < bestCost - EPS) {
          best.splice(0, n, ...candidate);
          bestCost = candCost;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return best;
}

/**
 * Sắp xếp thứ tự các điểm dừng dựa trên ma trận khoảng cách đường bộ (0 = S, 1..n = stops, n+1 = E).
 * - n <= exactMaxStops (mặc định 9): vét cạn có cắt tỉa → lời giải tối ưu chính xác.
 * - n > exactMaxStops: Nearest Neighbor + 2-opt → lời giải gần tối ưu (heuristic).
 * @param {number[][]} matrix Ma trận vuông kích thước (n + 2) × (n + 2)
 * @param {{ exactMaxStops?: number, twoOptMaxPasses?: number }} [options]
 * @returns {number[]} Mảng chỉ số thứ tự ghé thăm thuộc {1..n}
 */
export function orderStops(matrix, options = {}) {
  const size = matrix?.length ?? 0;
  const n = size - 2;
  if (n <= 0) return [];
  if (n === 1) return [1];

  const exactMax = options.exactMaxStops ?? ROUTING.exactMaxStops;
  const maxPasses = options.twoOptMaxPasses ?? ROUTING.twoOptMaxPasses;

  if (n <= exactMax) {
    return exactOrder(matrix);
  }
  const nn = nearestNeighborOrder(matrix);
  return twoOptOrder(matrix, nn, maxPasses);
}

const isValidCoord = (coords) =>
  Array.isArray(coords) &&
  coords.length >= 2 &&
  Number.isFinite(coords[0]) &&
  Number.isFinite(coords[1]) &&
  Math.abs(coords[0]) <= 180 &&
  Math.abs(coords[1]) <= 90;

const toLatLng = ([lng, lat]) => [lat, lng];

function makeValidationError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function getStopId(stop) {
  return stop?.properties?.id ?? stop?.id ?? null;
}

function getStopLabel(stop) {
  return stop?.properties?.name ?? stop?.label ?? 'Nhà sách (chưa rõ tên)';
}

function getStopCoords(stop) {
  return stop?.geometry?.coordinates ?? stop?.coords ?? null;
}

function isNearMeters(coordsA, coordsB, meters) {
  return distanceKm(coordsA, coordsB) * 1000 < meters;
}

/**
 * Xây dựng ma trận khoảng cách đường bộ (km) kích thước M × M bằng cách chia khối hàng
 * sao cho mỗi yêu cầu thỏa sources × targets <= maxMatrixPairs.
 * Ô không tìm được đường bộ (null) được gán Infinity.
 * @param {[number, number][]} points Mảng tọa độ [lng, lat]
 * @param {{ signal?: AbortSignal|null, maxMatrixPairs?: number, priority?: 'high'|'normal'|'low', costing?: string }} [options]
 * @returns {Promise<number[][]|null>} Ma trận km đường bộ, hoặc null nếu gọi dịch vụ thất bại
 */
export async function buildDistanceMatrix(points, options = {}) {
  if (!Array.isArray(points) || points.length === 0) return [];

  const total = points.length;
  const maxPairs = Math.max(1, options.maxMatrixPairs ?? ROUTER.maxMatrixPairs);
  // Mỗi khối gửi k hàng × total cột sao cho k * total <= maxPairs
  const rowsPerBlock = Math.max(1, Math.floor(maxPairs / total));
  const matrix = Array.from({ length: total }, () => new Array(total).fill(Infinity));

  for (let startRow = 0; startRow < total; startRow += rowsPerBlock) {
    if (options.signal?.aborted) {
      throw makeAbortError();
    }
    const sources = points.slice(startRow, startRow + rowsPerBlock);
    try {
      const block = await fetchMatrixBlock(sources, points, {
        signal: options.signal ?? null,
        priority: options.priority ?? 'normal',
        costing: options.costing,
      });
      for (let r = 0; r < sources.length; r++) {
        for (let c = 0; c < total; c++) {
          const rowIndex = startRow + r;
          if (rowIndex === c) {
            matrix[rowIndex][c] = 0;
            continue;
          }
          const cell = block?.[r]?.[c];
          matrix[rowIndex][c] = cell && Number.isFinite(cell.km) ? cell.km : Infinity;
        }
      }
    } catch (err) {
      if (err?.code === 'ABORTED' || options.signal?.aborted) {
        throw makeAbortError();
      }
      console.warn('[BookRouteHN] Không lấy được ma trận khoảng cách đường bộ:', err?.message ?? err);
      return null;
    }
  }

  return matrix;
}

/**
 * Tạo kết quả dự phòng (fallback) chỉ nối thẳng nét đứt để người dùng xem hướng.
 * Tuyệt đối không tính hoặc hiển thị khoảng cách/thời gian đường chim bay.
 */
function buildFallbackResult(sequence, orderedStops, isRoundTrip, warnings) {
  const legs = [];
  for (let i = 0; i < sequence.length - 1; i++) {
    legs.push({
      fromLabel: sequence[i].label,
      toLabel: sequence[i + 1].label,
      km: null,
      minutes: null,
    });
  }
  return {
    mode: 'fallback',
    algorithm: 'none',
    isRoundTrip,
    order: orderedStops,
    legs,
    totalKm: null,
    totalMinutes: null,
    geometryLatLng: sequence.map((pt) => toLatLng(pt.coords)),
    warnings,
  };
}

/**
 * Chia dãy điểm thành các chặng liên tiếp có tối đa chunkSize điểm.
 * Điểm cuối của chặng trước trùng điểm đầu của chặng sau để nối hình học liền mạch.
 */
function splitRouteChunks(sequence, chunkSize) {
  const size = Math.max(2, chunkSize);
  const chunks = [];
  if (sequence.length <= size) {
    chunks.push(sequence);
    return chunks;
  }
  const step = size - 1;
  for (let i = 0; i < sequence.length - 1; i += step) {
    chunks.push(sequence.slice(i, i + size));
    if (i + size >= sequence.length) break;
  }
  return chunks;
}

/**
 * Chuẩn hóa danh sách điểm dừng: kiểm tra tọa độ, loại trùng Start/End và gộp điểm dừng trùng nhau.
 */
function normalizeRouteInput({ start, stops, end, duplicateMeters, maxStops }) {
  if (!start || !end) {
    throw makeValidationError('MISSING_START_END', 'Hãy chọn cả điểm bắt đầu và điểm kết thúc trước khi tìm đường.');
  }
  if (!isValidCoord(start.coords) || !isValidCoord(end.coords)) {
    throw makeValidationError('INVALID_COORDS', 'Tọa độ điểm bắt đầu hoặc kết thúc không hợp lệ.');
  }

  const dupMeters = duplicateMeters ?? ROUTING.duplicateMeters;
  const maxAllowed = maxStops ?? ROUTING.maxStops;
  const warnings = [];
  const isRoundTrip =
    (start.type === 'store' && end.type === 'store' && start.id !== null && start.id === end.id) ||
    isNearMeters(start.coords, end.coords, dupMeters);

  const cleanStops = [];
  for (const stop of stops ?? []) {
    const coords = getStopCoords(stop);
    const id = getStopId(stop);
    const label = getStopLabel(stop);
    if (!isValidCoord(coords)) {
      throw makeValidationError('INVALID_COORDS', `Tọa độ của "${label}" không hợp lệ.`);
    }

    const dupStart =
      (start.type === 'store' && id !== null && start.id === id) ||
      isNearMeters(coords, start.coords, dupMeters);
    const dupEnd =
      (end.type === 'store' && id !== null && end.id === id) ||
      isNearMeters(coords, end.coords, dupMeters);
    if (dupStart || dupEnd) {
      warnings.push(`${label} trùng điểm bắt đầu/kết thúc nên được bỏ qua.`);
      continue;
    }

    const dupPrev = cleanStops.some((existing) => {
      const prevId = getStopId(existing);
      const prevCoords = getStopCoords(existing);
      return (id !== null && prevId === id) || isNearMeters(coords, prevCoords, dupMeters);
    });
    if (dupPrev) {
      warnings.push(`${label} bị trùng lặp nên chỉ giữ lại một điểm.`);
      continue;
    }

    cleanStops.push(stop);
  }

  if (cleanStops.length === 0) {
    throw makeValidationError('NO_STOPS', 'Hãy chọn ít nhất 1 nhà sách để đi qua.');
  }
  if (cleanStops.length > maxAllowed) {
    throw makeValidationError(
      'TOO_MANY_STOPS',
      `Hiện có ${cleanStops.length} điểm dừng (vượt giới hạn ${maxAllowed}). Hãy thu hẹp bộ lọc.`
    );
  }

  return { cleanStops, isRoundTrip, warnings };
}

/**
 * Giải bài toán tìm lộ trình đường bộ xe máy từ Start → các nhà sách → End:
 *  - Bước 0: kiểm tra hợp lệ, phát hiện khép kín (Start = End), loại trùng, kiểm giới hạn maxStops.
 *  - Bước 1: dựng ma trận đường bộ (bỏ qua khi chỉ có 1 điểm dừng).
 *  - Bước 2: sắp thứ tự bằng orderStops (vét cạn <= exactMaxStops, NN + 2-opt khi nhiều hơn).
 *  - Bước 3: gọi /route theo từng chặng (<= maxLocationsPerRoute) và nối hình học không trùng điểm nối.
 *  - Bước 4: fallback đường nối thẳng nét đứt (không số km/phút) nếu dịch vụ chỉ đường lỗi.
 * @param {{
 *   start: { type?: string, id?: string|null, label?: string, coords: [number, number] },
 *   stops: object[],
 *   end: { type?: string, id?: string|null, label?: string, coords: [number, number] },
 *   signal?: AbortSignal|null,
 *   maxLocationsPerRoute?: number,
 *   maxMatrixPairs?: number,
 *   maxStops?: number,
 *   exactMaxStops?: number,
 *   twoOptMaxPasses?: number,
 *   duplicateMeters?: number
 * }} params
 * @returns {Promise<{
 *   mode: 'road'|'fallback',
 *   algorithm: 'single'|'exact'|'heuristic'|'none',
 *   isRoundTrip: boolean,
 *   order: object[],
 *   legs: Array<{ fromLabel: string, toLabel: string, km: number|null, minutes: number|null }>,
 *   totalKm: number|null,
 *   totalMinutes: number|null,
 *   geometryLatLng: [number, number][],
 *   warnings: string[]
 * }>}
 */
export async function solveRoute(params = {}) {
  const {
    start,
    stops,
    end,
    signal = null,
    maxLocationsPerRoute = ROUTER.maxLocationsPerRoute,
    maxMatrixPairs = ROUTER.maxMatrixPairs,
    maxStops = ROUTING.maxStops,
    exactMaxStops = ROUTING.exactMaxStops,
    twoOptMaxPasses = ROUTING.twoOptMaxPasses,
    duplicateMeters = ROUTING.duplicateMeters,
  } = params;

  const { cleanStops, isRoundTrip, warnings } = normalizeRouteInput({
    start,
    stops,
    end,
    duplicateMeters,
    maxStops,
  });

  const buildSequence = (orderedStops) => [
    { label: start.label || 'Điểm bắt đầu', coords: start.coords },
    ...orderedStops.map((stop) => ({ label: getStopLabel(stop), coords: getStopCoords(stop) })),
    {
      label: isRoundTrip ? (start.label || 'Điểm bắt đầu') : (end.label || 'Điểm kết thúc'),
      coords: isRoundTrip ? start.coords : end.coords,
    },
  ];

  // Bước 1 & 2: dựng ma trận đường bộ và sắp thứ tự (n = 1 không cần ma trận)
  let orderedStops = cleanStops;
  let algorithm = 'single';

  if (cleanStops.length >= 2) {
    const matrixPoints = [
      start.coords,
      ...cleanStops.map((s) => getStopCoords(s)),
      isRoundTrip ? start.coords : end.coords,
    ];
    const matrix = await buildDistanceMatrix(matrixPoints, {
      signal,
      maxMatrixPairs,
      priority: 'normal',
    });

    if (matrix === null) {
      return buildFallbackResult(
        buildSequence(cleanStops),
        cleanStops,
        isRoundTrip,
        [
          ...warnings,
          'Không kết nối được dịch vụ chỉ đường nên chưa tính được đường đi thực tế. Đường nét đứt chỉ nối thẳng các điểm, KHÔNG phải đường đi thực tế.',
        ]
      );
    }

    const orderIndexes = orderStops(matrix, { exactMaxStops, twoOptMaxPasses });
    orderedStops = orderIndexes.map((idx) => cleanStops[idx - 1]);
    algorithm = cleanStops.length <= exactMaxStops ? 'exact' : 'heuristic';

    if (!Number.isFinite(routeCost(matrix, orderIndexes))) {
      warnings.push('Một số cặp điểm chưa tìm được đường bộ xe máy liên thông.');
    }
  }

  // Bước 3: chia chặng và gọi /route
  const sequence = buildSequence(orderedStops);
  const chunks = splitRouteChunks(sequence, maxLocationsPerRoute);
  const mergedLegs = [];
  const mergedGeometry = [];
  let totalKm = 0;
  let totalMinutes = 0;

  for (const chunk of chunks) {
    if (signal?.aborted) {
      throw makeAbortError();
    }
    try {
      const chunkResult = await fetchRouteChunk(
        chunk.map((pt) => pt.coords),
        { signal, priority: 'high' }
      );

      for (let i = 0; i < chunkResult.legs.length; i++) {
        const leg = chunkResult.legs[i];
        mergedLegs.push({
          fromLabel: chunk[i]?.label ?? '',
          toLabel: chunk[i + 1]?.label ?? '',
          km: leg.km,
          minutes: leg.minutes,
        });
        totalKm += leg.km;
        totalMinutes += leg.minutes;
      }

      // Bỏ điểm đầu trùng với điểm cuối của chặng trước để đường liền mạch
      for (let i = 0; i < chunkResult.geometryLatLng.length; i++) {
        if (i === 0 && mergedGeometry.length > 0) continue;
        mergedGeometry.push(chunkResult.geometryLatLng[i]);
      }
    } catch (err) {
      if (err?.code === 'ABORTED' || signal?.aborted) {
        throw makeAbortError();
      }
      console.warn('[BookRouteHN] Lỗi khi lấy hình học lộ trình:', err?.message ?? err);
      const extraWarning =
        err?.code === 'NO_ROAD_NEAR'
          ? 'Có điểm nằm ngoài đường xe máy đi được. Hãy thử bỏ hoặc dời điểm đó gần đường hơn.'
          : 'Không kết nối được dịch vụ chỉ đường nên chưa tính được đường đi thực tế. Đường nét đứt chỉ nối thẳng các điểm, KHÔNG phải đường đi thực tế.';
      return buildFallbackResult(sequence, orderedStops, isRoundTrip, [...warnings, extraWarning]);
    }
  }

  return {
    mode: 'road',
    algorithm,
    isRoundTrip,
    order: orderedStops,
    legs: mergedLegs,
    totalKm,
    totalMinutes,
    geometryLatLng: mergedGeometry,
    warnings,
  };
}

/**
 * Tính khoảng cách đường bộ xe máy từ điểm bắt đầu (Start) tới danh sách nhà sách
 * theo từng khối <= maxMatrixPairs (1 × k), phục vụ hiển thị trong Popup.
 * Chạy qua hàng đợi chung (ưu tiên thấp hơn route) và hỗ trợ onProgress để cập nhật dần.
 * @param {{ coords: [number, number] }|[number, number]} start Điểm Start
 * @param {object[]} stores Mảng Feature nhà sách
 * @param {{
 *   signal?: AbortSignal|null,
 *   onProgress?: (chunkMap: Map<string, {km: number, minutes: number}|null>|null, err: Error|null, chunkIds: string[]) => void,
 *   priorityStoreId?: string|null,
 *   maxMatrixPairs?: number,
 *   costing?: string
 * }} [options]
 * @returns {Promise<Map<string, {km: number, minutes: number}|null>>}
 */
export async function fetchDistancesFromStart(start, stores, options = {}) {
  const startCoords = Array.isArray(start) ? start : start?.coords;
  const results = new Map();
  if (!isValidCoord(startCoords) || !Array.isArray(stores) || stores.length === 0) {
    return results;
  }

  const validStores = stores.filter((s) => getStopId(s) && isValidCoord(getStopCoords(s)));
  if (validStores.length === 0) return results;

  // Đưa nhà sách đang mở Popup lên đầu để có kết quả trước
  const ordered = options.priorityStoreId
    ? [
      ...validStores.filter((s) => getStopId(s) === options.priorityStoreId),
      ...validStores.filter((s) => getStopId(s) !== options.priorityStoreId),
    ]
    : validStores;

  const chunkSize = Math.max(1, options.maxMatrixPairs ?? ROUTER.maxMatrixPairs);
  for (let i = 0; i < ordered.length; i += chunkSize) {
    if (options.signal?.aborted) {
      throw makeAbortError();
    }
    const chunk = ordered.slice(i, i + chunkSize);
    const chunkIds = chunk.map((s) => getStopId(s));
    const chunkCoords = chunk.map((s) => getStopCoords(s));
    const hasPriority = Boolean(options.priorityStoreId && chunkIds.includes(options.priorityStoreId));

    try {
      const block = await fetchMatrixBlock([startCoords], chunkCoords, {
        signal: options.signal ?? null,
        priority: hasPriority ? 'normal' : 'low',
        costing: options.costing,
      });
      const row = block?.[0] ?? [];
      const chunkMap = new Map();
      for (let j = 0; j < chunk.length; j++) {
        const id = chunkIds[j];
        const cell = row[j];
        const val = cell && Number.isFinite(cell.km) && Number.isFinite(cell.minutes) ? cell : null;
        results.set(id, val);
        chunkMap.set(id, val);
      }
      options.onProgress?.(chunkMap, null, chunkIds);
    } catch (err) {
      if (err?.code === 'ABORTED' || options.signal?.aborted) {
        throw makeAbortError();
      }
      console.warn('[BookRouteHN] Không tính được khoảng cách từ Start:', err?.message ?? err);
      options.onProgress?.(null, err, chunkIds);
    }
  }

  return results;
}
