/**
 * Thuật toán sắp xếp thứ tự ghé thăm (TSP đường mở, đầu–cuối cố định) và
 * giao tiếp dịch vụ chỉ đường xe máy cho BookRouteHN.
 * Không chạm DOM hay Leaflet (theo docs/ARCHITECTURE.md §3–4, docs/ROUTING_SPEC.md).
 */

import { ROUTING } from './config.js';

const EPS = 1e-9;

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
