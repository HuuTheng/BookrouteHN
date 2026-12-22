/**
 * Thuật toán sắp xếp thứ tự ghé thăm (TSP đường mở, đầu–cuối cố định) và
 * giao tiếp dịch vụ chỉ đường xe máy cho BookRouteHN.
 * Không chạm DOM hay Leaflet (theo docs/ARCHITECTURE.md §3–4, docs/ROUTING_SPEC.md).
 */

import { ROUTER, ROUTING } from './config.js';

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
