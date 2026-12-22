# ROUTING_SPEC — Tìm đường theo ĐƯỜNG BỘ THỰC TẾ (xe máy) & tối ưu thứ tự ghé thăm

> **QUYẾT ĐỊNH ĐÃ CHỐT:** mọi quãng đường và thời gian hiển thị trên giao diện phải là **đường bộ thực tế tính theo xe máy**, **không** dùng đường chim bay.

## 1. Bài toán

Cho **Start** `S`, **End** `E` và tập điểm dừng `P = {p1…pn}` (nhà sách được chọn). Tìm **thứ tự ghé thăm** sao cho tổng quãng đường **đường bộ** `S → … → E` nhỏ, rồi vẽ đúng tuyến đường bộ đó.

- Bài toán **người bán hàng rong (TSP) dạng đường mở, đầu–cuối cố định** (cho phép khép kín khi `S = E`); NP-khó.
- Chính xác khi `n` nhỏ, heuristic khi `n` lớn — giao diện phải nói thật (UI-16/UI-17).

## 2. Nguyên tắc bất di bất dịch

1. **Mọi con số km/phút hiển thị** (popup, bảng chặng, tổng) đều đến từ **dịch vụ chỉ đường** (đường bộ, xe máy).
2. **Haversine/`turf.distance` chỉ là công cụ nội bộ** (loại điểm trùng, kiểm tra tọa độ, unit test). **Cấm** hiển thị nó như một khoảng cách, cấm dùng nó để xếp thứ tự ghé thăm khi báo "tối ưu".
3. Không có số liệu đường bộ → **không bịa số**: hiển thị "—" hoặc "Đang tính…" / "Chưa tính được".
4. Ma trận khoảng cách dùng để tối ưu **chính là ma trận đường bộ** (có thể bất đối xứng do đường một chiều).

## 3. Nhà cung cấp dịch vụ chỉ đường

> ⚠️ **THAY ĐỔI SO VỚI PROMPT GỐC:** prompt gốc dùng **OSRM** (`router.project-osrm.org`). Máy chủ demo đó **chỉ có hồ sơ ô tô** nên không đáp ứng yêu cầu *xe máy*. Bản này dùng **Valhalla** (máy chủ demo công khai của FOSSGIS: `https://valhalla1.openstreetmap.de`) vì hỗ trợ các hồ sơ `motorcycle` và `motor_scooter`, không cần API key, dữ liệu OpenStreetMap.

| Mục | Giá trị |
|---|---|
| Nhà cung cấp | Valhalla (demo FOSSGIS) — cấu hình ở `ROUTER.baseUrl` |
| Hồ sơ phương tiện | `motorcycle` (mặc định, đề xuất) · so sánh thêm với `motor_scooter` ở bước kiểm chứng |
| API dùng | `route` (đường đi qua nhiều điểm) · `sources_to_targets` (ma trận khoảng cách/thời gian) |
| Quy tắc dùng | Demo công khai theo **fair-use** (có giới hạn tốc độ); không cam kết uptime |
| Khóa API | Không cần |

**Đã kiểm chứng ở `P4-T4` (ngày `2026-12-22`, máy chủ `https://valhalla1.openstreetmap.de`):**
- [x] **CORS từ `http://localhost:8000`:** `OPTIONS /route` trả `204` kèm `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type, X-Client-Id`. Gọi `POST` JSON trực tiếp hoạt động bình thường.
- [x] **Giới hạn thật:**
  - `POST /route`: tối đa **`10` điểm/yêu cầu** (gửi 20 điểm → `HTTP 400`, `error_code: 150`, `"Exceeded max locations: 10"`).
  - `POST /sources_to_targets`: tối đa **`100` cặp (`sources × targets ≤ 100`)** (`10×10` và `1×79` → `HTTP 200`; `10×50` và `20×80` → `HTTP 400`, `error_code: 150`, `"Exceeded max locations: 100.000000"`).
- [x] **So sánh `motorcycle` vs `motor_scooter` (4 cặp nhà sách thật tại Hà Nội — `TC-ROUTE-20`):**
  - Tràng Tiền → Trí Tuệ Giảng Võ: `motorcycle` `5,35 km / 15,4 phút` vs `motor_scooter` `4,93 km / 15,5 phút`.
  - Nghĩa Đô → Thanh Xuân (Phương Nam): `5,99 km / 17,8 phút` vs `5,98 km / 17,8 phút`.
  - Hoàn Kiếm → Long Biên (Fahasa): `8,32 km / 24,0 phút` vs `8,32 km / 24,4 phút`.
  - Phố Sách 19/12 → Tây Mỗ (Fahasa): `13,51 km / 39,7 phút` vs `13,51 km / 40,6 phút`.
  - Kết quả gần tương đồng (chênh thời gian ≤ 1 phút); giữ mặc định **`motorcycle`** (có thể đổi sang `motor_scooter` trong `config.js` nếu chủ dự án muốn).
- [x] **Điểm không có đường gần:** `HTTP 400`, `error_code: 171`, `"No suitable edges near location"` → adapter gắn mã lỗi rõ để UI thông báo **`UI-22`**.
- [x] **Độ trễ trung bình:** **`250 ms`** (min `225 ms`, max `297 ms` trên 11 yêu cầu).
- [x] **Xác nhận bất đối xứng:** ma trận `4×4` trả `[0][1] = 5,901 km` khác `[1][0] = 6,110 km`.

Cấu trúc `routing.js` tách lớp **adapter** nhỏ (`fetchMatrixBlock`, `fetchRouteChunk`) để sau này có thể đổi nhà cung cấp (kể cả OSRM nếu bạn muốn quay lại ô tô) mà không sửa thuật toán.

### 3.1 Mẫu yêu cầu (tham khảo, chốt khi spike)

```jsonc
// route
POST {baseUrl}/route
{
  "locations": [ {"lat": 21.0285, "lon": 105.8542, "type": "break"}, … ],
  "costing": "motorcycle",
  "directions_options": { "units": "kilometers" }
}
// → trip.summary.length (km), trip.summary.time (giây)
//   trip.legs[k].summary.length / .time ; trip.legs[k].shape (polyline độ chính xác 6)

// ma trận
POST {baseUrl}/sources_to_targets
{
  "sources": [ {"lat": …, "lon": …} ],
  "targets": [ {"lat": …, "lon": …}, … ],
  "costing": "motorcycle"
}
// → sources_to_targets[i][j] = { distance (km), time (giây), … } ; có thể null nếu không có đường
```
> Valhalla dùng khóa **`lat` / `lon` tường minh** → ít nguy cơ đảo thứ tự tọa độ hơn. Hình học trả về (polyline6) khi giải mã cho ra cặp **`[lat, lng]`** = đúng thứ tự Leaflet.

```js
// Giải mã polyline độ chính xác 6 → mảng [lat, lng]
export function decodePolyline6(str) {
  const out = []; let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const axis of ['lat', 'lng']) {
      let result = 0, shift = 0, byte;
      do { byte = str.charCodeAt(i++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20);
      const delta = (result & 1) ? ~(result >> 1) : (result >> 1);
      if (axis === 'lat') lat += delta; else lng += delta;
    }
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}
```

## 4. Quy trình tổng quan

```text
 Đầu vào (S, E, P)
     │
 [0] Chuẩn hóa & kiểm tra ──────── lỗi → thông báo (UI-08/09/14), dừng
     │
 [1] Ma trận ĐƯỜNG BỘ D ─────────── sources_to_targets (chia khối hàng)
     │                               lỗi → [4] Fallback hiển thị (không số liệu)
 [2] Sắp thứ tự ─────────────────── n ≤ 9: vét cạn | n > 9: NN + 2-opt   (dùng D)
     │
 [3] Vẽ tuyến ───────────────────── route (chia chặng ≤ maxLocationsPerRoute)
     │                               lỗi → [4] Fallback hiển thị
 [4] Fallback hiển thị ──────────── đường nối thẳng nét đứt + cảnh báo, KHÔNG có km/phút
     │
 RouteResult → bảng + polyline + cập nhật popup
```

## 5. Bước 0 — Chuẩn hóa & kiểm tra

| Điều kiện | Xử lý |
|---|---|
| Thiếu Start hoặc End | Chặn, UI-08 |
| `n = 0` | Chặn, UI-09 |
| `n > ROUTING.maxStops` (48) | Chặn, UI-14 — gợi ý thu hẹp bộ lọc |
| Điểm dừng **trùng Start/End** (cùng `id` hoặc cách < `duplicateMeters`≈5 m) | Loại khỏi `P`, UI-11 |
| Hai điểm dừng trùng nhau | Gộp thành một |
| `S` trùng `E` hoặc bật "Quay về điểm bắt đầu" | **Lộ trình khép kín** (`E := S`), UI-10 — **đã được phép** |
| Tọa độ không hữu hạn / ngoài vùng hợp lý | Chặn, báo lỗi dữ liệu |

> Việc kiểm tra "trùng điểm < 5 m" dùng khoảng cách trắc địa nội bộ (Turf) — đúng với nguyên tắc §2.2 vì không hiển thị ra giao diện.

## 6. Bước 1 — Ma trận khoảng cách đường bộ

- Ma trận `D` kích thước `M × M`, `M = n + 2`; chỉ số `0 = S`, `1..n = p`, `n+1 = E`. `D[i][j]` = quãng đường **đường bộ xe máy** (km) từ `i` đến `j`.
- **Chia khối hàng** để không vượt giới hạn số cặp của server: mỗi yêu cầu gồm `k` nguồn × `M` đích với `k = max(1, ⌊ROUTER.maxMatrixPairs / M⌋)`; gửi lần lượt (giãn cách ≥ 1,1 s) rồi ghép lại.
- Ô `null` (không có đường) → coi như `+∞` và ghi `warnings`; nếu `S→E` hoặc điểm nào đó không thể đến được → báo lỗi nêu **tên nhà sách** gây vấn đề.
- Thất bại toàn bộ khối (mạng/timeout/4xx/5xx) → sang **[4] Fallback hiển thị**; **không** thay bằng Haversine để "tối ưu rồi gắn nhãn tối ưu".

Ước lượng số yêu cầu sau spike `P4-T4` (`maxMatrixPairs = 100`): với 8 điểm dừng (`M = 10`) chỉ cần **1 yêu cầu** (`10×10 = 100`); với 12 điểm dừng (`M = 14`, `k = 7`) cần **2 yêu cầu**; với `M = 50` (`k = 2`) cần 25 yêu cầu (~28 s do giãn cách 1,1 s). Với khoảng cách từ Start cho Popup (`1 × 79 = 79 ≤ 100`) chỉ cần **1 yêu cầu duy nhất (~250 ms)**.

## 7. Bước 2 — Sắp xếp thứ tự ghé thăm

`cost(order) = D[0][order[0]] + Σ D[order[k]][order[k+1]] + D[order[n-1]][n+1]` — **S và E cố định**.

### 7.1 `n ≤ 9` → Vét cạn (chính xác)
- Duyệt mọi hoán vị của `{1..n}` (tối đa 9! = 362 880), có **cắt tỉa** khi chi phí tạm ≥ tốt nhất hiện tại.
- Kết quả **tối ưu theo ma trận đường bộ** → được nói *"tối ưu quãng đường"* (UI-17).

### 7.2 `n > 9` → Nearest Neighbor + 2-opt
**(a) NN:** từ `S` luôn sang điểm chưa thăm có `D` nhỏ nhất; cuối cùng tới `E`. O(n²). Hòa → chọn chỉ số nhỏ hơn (tất định).

**(b) 2-opt (đường mở, đầu–cuối cố định):**
```text
route = [S, p1, …, pn, E]
lặp đến khi hết cải thiện hoặc đạt twoOptMaxPasses:
  với mọi 1 ≤ i < j ≤ n:
     route' = đảo ngược đoạn route[i..j]
     nếu cost(route') < cost(route) − ε → route := route'
```
- Không đảo `S`/`E`.
- Ma trận **bất đối xứng** (đường một chiều) → đảo đoạn làm đổi chiều các cạnh bên trong, nên **tính lại toàn bộ `cost`** cho mỗi ứng viên (O(n) mỗi lần; n ≤ 48 vẫn nhanh).
- `ε = 1e-9`, `twoOptMaxPasses = 50` làm van an toàn.
- Hiển thị UI-16: *"gần tối ưu (heuristic)"*.

### 7.3 Trường hợp đặc biệt
- `n = 1`: không cần ma trận; chỉ gọi `route` (tiết kiệm yêu cầu).
- Chế độ **"1 nhà sách"** ≡ `n = 1`; chế độ **"Tất cả"**: `P = visibleStores` (đã loại trùng Start/End).

## 8. Bước 3 — Vẽ tuyến (`route`) & tổng hợp số liệu

- Gửi `S, p_order…, E` (mọi điểm `type: "break"` để mỗi cặp liên tiếp thành một **chặng**).
- **Chia chặng nếu vượt giới hạn điểm:** cắt dãy thành các đoạn liên tiếp có tối đa `ROUTER.maxLocationsPerRoute` điểm, **điểm cuối đoạn trước = điểm đầu đoạn sau**; gọi lần lượt (≥ 1,1 s/yêu cầu) rồi nối hình học (bỏ điểm trùng ở chỗ nối).
- Từ phản hồi lấy: `totalKm = Σ length`, `totalMinutes = Σ time / 60`, từng chặng `legs[k] = { km, minutes }`, hình học `[lat,lng]` (giải mã `decodePolyline6`).
- **Số tích lũy** cho popup/bảng: cộng dồn `legs`.
- Lộ trình khép kín: gửi `S, …, S`.
- Nếu một chặng báo lỗi "không có đường/không tìm thấy cạnh gần điểm": nêu rõ **tên nhà sách** liên quan, đề nghị bỏ khỏi lộ trình.

## 9. Khoảng cách từ Start đến từng nhà sách (cho Popup)

Khi người dùng đặt/đổi **Start** hoặc bộ lọc đổi:
1. Với các nhà sách **đang hiển thị** chưa có trong cache: gọi `sources_to_targets` với `sources = [Start]`, `targets = một khối ≤ maxMatrixPairs` nhà sách (chạy nền, giãn cách ≥ 1,1 s).
2. Lưu `Map` khóa `(startKey, storeId)` → `{ km, minutes }`.
3. Popup đọc cache; **chưa có** → hiển thị *"Đang tính khoảng cách đường bộ…"* và đưa nhà sách đó lên **đầu hàng đợi**; **lỗi** → *"Chưa tính được khoảng cách đường bộ"*.
4. **Không bao giờ** thay bằng số đường chim bay.

## 10. Điều tiết yêu cầu & độ bền

| Cơ chế | Quy định |
|---|---|
| Hàng đợi giãn cách | Mọi yêu cầu qua **một** hàng đợi; cách nhau ≥ `ROUTER.minIntervalMs` (1100 ms) |
| Ưu tiên | `route` do người dùng bấm > ma trận cho tối ưu > prefetch khoảng cách popup |
| Timeout | `AbortController` + `ROUTER.timeoutMs` |
| Chống bấm dồn | Khóa nút *Tìm đường* khi đang tải; token yêu cầu để **bỏ phản hồi cũ** |
| Hủy khi đổi dữ liệu | Đổi Start/End/điểm dừng khi đang tải → hủy các yêu cầu liên quan |
| Cache | Theo khóa chuỗi tọa độ + loại API + hồ sơ phương tiện |
| Thử lại | Tối đa 1 lần cho lỗi mạng tạm thời (sau ≥ 1,1 s); `429` → chờ rồi thử lại 1 lần; không thử lại `4xx` khác |
| Đổi nhà cung cấp | Chỉ đổi `ROUTER` + adapter |

## 11. Bước 4 — Fallback hiển thị (khi không có dữ liệu đường bộ)

> Giữ lại theo yêu cầu "có chế độ dự phòng" của prompt gốc, **nhưng không đưa ra bất kỳ con số đường chim bay nào**.

**Kích hoạt khi:** mất mạng, timeout, `429`/`5xx`, lỗi JSON, không có tuyến.

1. Vẽ **đường nối thẳng nét đứt** `S → … → E` theo thứ tự hiện có (chỉ để người xem thấy hướng).
2. Banner cảnh báo **UI-13**: *"Không kết nối được dịch vụ chỉ đường nên chưa tính được đường đi thực tế. Đường nét đứt chỉ nối thẳng các điểm, KHÔNG phải đường đi thực tế."*
3. `totalKm`, `totalMinutes`, `legs[].km/minutes` = `null` → hiển thị **"—"**.
4. Không gắn nhãn "tối ưu" cho thứ tự (UI-16/17 không hiện); thứ tự chỉ là thứ tự đang có.
5. Nút **Thử lại** hiển thị rõ; ứng dụng không treo, không lỗi đỏ.

## 12. Tham số (`config.js`)

| Tham số | Giá trị đề xuất | Ghi chú |
|---|---|---|
| `ROUTER.baseUrl` | `https://valhalla1.openstreetmap.de` | |
| `ROUTER.costing` | `'motorcycle'` | So với `'motor_scooter'` ở spike |
| `ROUTER.minIntervalMs` | 1100 | fair-use |
| `ROUTER.timeoutMs` | 15000 | |
| `ROUTER.maxLocationsPerRoute` | 10 | **Đã kiểm chứng ở `P4-T4`** (`HTTP 400 error_code 150` khi > 10) |
| `ROUTER.maxMatrixPairs` | 100 | **Đã kiểm chứng ở `P4-T4`** (`sources × targets ≤ 100`) |
| `ROUTING.exactMaxStops` | 9 | 9! ≈ 362 880 |
| `ROUTING.maxStops` | 48 | Ma trận ≤ 50×50 |
| `ROUTING.twoOptMaxPasses` | 50 | |
| `ROUTING.duplicateMeters` | 5 | Ngưỡng coi là trùng điểm |

## 13. Độ phức tạp & kiểm thử (phục vụ bảo vệ)

| Thành phần | Độ phức tạp | Ghi chú |
|---|---|---|
| Ma trận đường bộ | ⌈M/k⌉ yêu cầu HTTP | M = n + 2 |
| Vét cạn | O(n!·n) có cắt tỉa | n ≤ 9 |
| NN | O(n²) | |
| 2-opt | O(n³) mỗi lượt (tính lại cost) | n ≤ 48 |
| Vẽ tuyến | ⌈M / (maxLocations − 1)⌉ yêu cầu | |

Kiểm thử hàm thuần (`tests/data_check.html`, `TC-ROUTE-08`) dùng **ma trận giả lập** (không gọi mạng): điểm thẳng hàng cho thứ tự theo vị trí; `cost(2-opt) ≤ cost(NN)`; với `n ≤ 8` ghi lại **% chênh lệch** heuristic so với vét cạn; tất định; ma trận bất đối xứng vẫn đúng; `S`/`E` không bị đổi chỗ.
Kiểm thử chia chặng (`TC-ROUTE-18`) dùng `maxLocationsPerRoute` nhỏ (vd. 5) để buộc chia.

## 14. Hạn chế cần nêu rõ khi bảo vệ

1. Hồ sơ xe máy của Valhalla dựa trên **thẻ OpenStreetMap** (quyền đi của xe máy/xe gắn máy, loại đường); ngõ nhỏ, đường cấm theo giờ, đường một chiều chưa được gắn thẻ đầy đủ có thể làm kết quả lệch thực tế.
2. Demo công cộng: giới hạn tốc độ & số điểm, không cam kết ổn định.
3. Không tính giao thông thời gian thực/giờ cao điểm; thời gian là **ước tính theo mô hình**, chưa gồm thời gian dừng tại nhà sách.
4. Với `n > 9` thứ tự là **heuristic**, không đảm bảo tối ưu.
5. Điểm đặt trên đường chỉ dành cho người đi bộ có thể bị "hút" sang đường gần nhất cho xe máy.
