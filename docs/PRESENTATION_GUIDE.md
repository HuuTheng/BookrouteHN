# BookRouteHN — Tổng hợp kiến thức GIS & Giải thích mã nguồn

> Tài liệu tóm tắt dùng để trình bày ngắn gọn và trả lời câu hỏi khi bảo vệ đồ án **BookRouteHN** (*Hệ thống WebGIS Thống kê & Tối ưu Lộ trình Nhà sách tại Hà Nội*).

---

## 1. Mục tiêu đề tài (2 câu hỏi cốt lõi)

1. **Nhà sách phân bố ở đâu, mỗi phường/xã có bao nhiêu?**  
   → Đếm bằng **Point-in-Polygon**, hiển thị bằng **Choropleth** (theo **số lượng** hoặc **mật độ/km²**) và **Heatmap**.
2. **Muốn ghé nhiều nhà sách bằng xe máy thì đi theo thứ tự nào, bao nhiêu km?**  
   → Sắp xếp thứ tự bằng **TSP đường mở (đầu–cuối cố định)** dựa trên **ma trận khoảng cách đường bộ xe máy** từ dịch vụ **Valhalla**, sau đó vẽ đúng tuyến bám đường phố.

> **Lưu ý quan trọng:**
> **Nguyên tắc dữ liệu & quãng đường:**
> - **Không bịa thông tin nhà sách:** trường thiếu từ OpenStreetMap để `null` và hiển thị văn bản thay thế.
> - **Không hiển thị khoảng cách đường chim bay:** mọi con số `km` / `phút` trên giao diện đều đến từ dịch vụ chỉ đường xe máy (Valhalla). Khi mất mạng chỉ vẽ đường nối thẳng nét đứt và hiện `"—"`.

---

## 2. Kiến trúc & luồng dữ liệu

Ứng dụng dùng **HTML5 + CSS3 + JavaScript thuần (ES Modules)**, **không** framework/backend/PostGIS/GeoServer. Các thư viện UMD được chép về `assets/vendor/` để không phụ thuộc CDN:

| Thư viện / Dịch vụ | Phiên bản | Vai trò |
|---|---|---|
| Leaflet | 1.9.4 | Bản đồ nền, Choropleth, marker, popup, polyline |
| leaflet.heat | 0.2.0 | Lớp bản đồ nhiệt (Heatmap) |
| Turf.js | 6.5.0 | `booleanPointInPolygon`, `bbox`, `area`, `distance` (nội bộ) |
| Valhalla (demo FOSSGIS) | — | API chỉ đường xe máy (`/route`) và ma trận khoảng cách (`/sources_to_targets`) |
| OpenStreetMap | — | Nền bản đồ & nguồn dữ liệu nhà sách |

```mermaid
flowchart TD
    UI["uiController.js (DOM sidebar)"] <--> APP["app.js (state & điều phối)"]
    APP --> DATA["dataLoader.js (fetch, kiểm tra, chuẩn hóa)"]
    APP --> SPA["spatialAnalysis.js (hàm thuần GIS, Turf)"]
    APP --> MAP["mapLayers.js (Leaflet & popup)"]
    APP --> ROUTE["routing.js (TSP + API Valhalla)"]
    ROUTE --> SPA
    CFG["config.js (hằng số)"] --> DATA
    CFG --> MAP
    CFG --> ROUTE
    CFG --> APP
```

### Pipeline đồng bộ 5 nơi khi lọc dữ liệu
Trong [app.js](../js/app.js), mỗi khi bộ lọc đổi:
1. Lọc `stores` theo **thương hiệu + từ khóa tìm kiếm** → `storesByBrand`.
2. **Choropleth & Legend** tính từ `storesByBrand` (**chưa áp lọc phường/xã**) — nhờ vậy khi click 1 phường/xã, các phường/xã khác không bị về 0.
3. Lọc thêm theo **phường/xã** → `visibleStores`.
4. `visibleStores` đồng bộ cùng lúc: **Marker**, **Heatmap**, **Danh sách sidebar**, **Danh sách chọn điểm đi qua** (và tính khoảng cách đường bộ từ Start cho popup).

---

## 3. Dữ liệu thật hiện có

| Tập dữ liệu | File | Số lượng & chi tiết |
|---|---|---|
| Ranh giới hành chính | [hanoi_districts.geojson](../data/hanoi_districts.geojson) | **126 đơn vị** (51 phường + 75 xã, năm 2025), dung lượng **0,461 MB**, `0` lỗi polygon (`turf.kinks`). Nguồn: `thanglequoc/vietnamese-provinces-database` v5.2.0. |
| Nhà sách | [bookstores.geojson](../data/bookstores.geojson) | **79 điểm** từ OpenStreetMap (`data_status: unverified`): `57` có tên thật (`22` ki-ốt chưa rõ tên), `18` có thương hiệu, `24` có địa chỉ, `7` có giờ mở cửa, `5` đủ cả tên + địa chỉ + giờ. |

---

## 4. Kiến thức GIS & thuật toán cốt lõi

### 4.1 Hệ tọa độ WGS84 (EPSG:4326) & tránh lỗi đảo trục
- **GeoJSON / Turf.js:** lưu `[kinh độ, vĩ độ]` (`[lng, lat]`).
- **Leaflet / leaflet.heat / polyline6 sau giải mã:** dùng `[vĩ độ, kinh độ]` (`[lat, lng]`).
- **Valhalla (request):** truyền tường minh `{ lat, lon }`.
- Trong code chỉ đổi thứ tự qua **2 hàm dùng chung** tại [mapLayers.js#L25-L32](../js/mapLayers.js#L25-L32):
  ```js
  export const toLatLng = ([lng, lat]) => [lat, lng];
  export const toLngLat = ([lat, lng]) => [lng, lat];
  ```

### 4.2 Point-in-Polygon (PIP) & xử lý điểm nằm trên biên
- Thuật toán bắn tia xác định điểm có nằm trong `Polygon/MultiPolygon` hay không (`turf.booleanPointInPolygon`).
- **Tối ưu tốc độ:** tính và lưu sẵn hộp bao `bbox` (`[minX, minY, maxX, maxY]`) của từng phường/xã để loại nhanh điểm nằm ngoài trước khi chạy PIP.
- **Không đếm trùng:** sắp xếp đơn vị theo diện tích giảm dần và dùng quy tắc **first-match-wins** — điểm nằm trên biên chung chỉ thuộc đúng 1 đơn vị.
- **Bất biến kiểm tra:** `Σ countByUnit + outside = tổng nhà sách` (`79 + 0 = 79`).

### 4.3 Diện tích trắc địa & mật độ
- `turf.area(district)` tính diện tích trên mặt cầu WGS84 (m²), chia `1e6` ra km².
- Mật độ: $\text{mật độ} = \frac{\text{số nhà sách}}{\text{diện tích (km}^2\text{)}}$. Nếu diện tích $\le 0$ thì trả `null` để tránh `Infinity` / `NaN`.

### 4.4 Khoảng cách Haversine (chỉ dùng nội bộ)
- Công thức trắc địa mặt cầu:
  $$a = \sin^2\!\left(\frac{\Delta\varphi}{2}\right) + \cos\varphi_1 \cdot \cos\varphi_2 \cdot \sin^2\!\left(\frac{\Delta\lambda}{2}\right), \quad d = 2R\cdot\operatorname{atan2}(\sqrt{a}, \sqrt{1-a})$$
- **Chỉ dùng nội bộ** trong `routing.js` để phát hiện điểm trùng `< 5 m` và kiểm thử dữ liệu; **không bao giờ** hiển thị ra giao diện.

### 4.5 Phân cấp màu Choropleth & Heatmap
- **Choropleth:** tách riêng **cấp 0** (xám nhạt — không có nhà sách), tối đa **4 cấp dương** chia đều khoảng (`classBreaks(..., 4, 'equal')`), tự khử ngưỡng trùng, dùng dải màu đơn sắc **Blues**.
- **Heatmap:** mảng điểm `[lat, lng, 1]`, điều chỉnh được `radius` và `blur`; khi bật sẽ giảm độ mờ nền Choropleth (`0.65 → 0.35`) để dễ nhìn.

### 4.6 Tối ưu thứ tự ghé thăm (TSP đường mở, đầu–cuối cố định)
Cho điểm bắt đầu $S = 0$, điểm kết thúc $E = n+1$ cố định và tập điểm dừng $\{1, \dots, n\}$. Ma trận đường bộ $D$ lấy từ Valhalla (có thể **bất đối xứng** do đường một chiều). Hàm mục tiêu:
$$\text{cost}(\text{order}) = D[0][\text{order}_0] + \sum_{k=0}^{n-2} D[\text{order}_k][\text{order}_{k+1}] + D[\text{order}_{n-1}][n+1]$$

| Số điểm dừng $n$ | Thuật toán | Độ phức tạp | Ghi chú |
|---|---|---|---|
| $n = 1$ | Bỏ qua ma trận, gọi thẳng `/route` | — | Tiết kiệm 1 yêu cầu HTTP |
| $2 \le n \le 9$ | **Vét cạn (backtracking) có cắt tỉa nhánh cận** | $O(n! \cdot n)$ xấu nhất | Tối ưu chính xác (`9! = 362.880` hoán vị) |
| $n > 9$ | **Nearest Neighbor + 2-opt** | NN: $O(n^2)$; 2-opt: $O(n^3)$/lượt | Gần tối ưu (heuristic), tính lại `routeCost` mỗi lần đảo đoạn vì đường một chiều |

### 4.7 Giao tiếp dịch vụ chỉ đường Valhalla (đã kiểm chứng thực tế)
- **Giới hạn thật của server demo:** `/route` tối đa **10 điểm/yêu cầu**; `/sources_to_targets` tối đa **100 cặp** (`sources × targets ≤ 100`).
- **Hồ sơ phương tiện:** `motorcycle` (so với `motor_scooter` chênh thời gian $\le 1$ phút trên 4 cặp điểm Hà Nội).
- **Cơ chế chịu tải & an toàn:**
  - Hàng đợi ưu tiên duy nhất (`route` > ma trận tối ưu > prefetch popup), giãn cách tối thiểu **`1100 ms`** giữa mỗi yêu cầu.
  - Timeout `15 s` qua `AbortController`; hủy yêu cầu cũ khi người dùng bấm lại/đổi điểm.
  - Cache phản hồi theo tọa độ + loại API + hồ sơ phương tiện; thử lại tối đa 1 lần với lỗi mạng tạm thời / `429`.
  - **Chia khối ma trận:** mỗi lần gửi $k = \max(1, \lfloor \text{maxMatrixPairs} / M \rfloor)$ hàng.
  - **Chia chặng vẽ tuyến:** mỗi chặng tối đa `10` điểm, điểm cuối chặng trước = điểm đầu chặng sau, nối hình học bỏ điểm trùng ở chỗ nối.
  - **Giải mã polyline6:** Valhalla trả hình học nén hệ số $10^6$ (zigzag + varint 5-bit) → giải mã thẳng ra mảng `[lat, lng]` của Leaflet.

---

## 5. Giải thích mã nguồn theo từng file

### [config.js](../js/config.js)
Chứa toàn bộ hằng số cấu hình (tọa độ tâm Hà Nội, URL tile OSM, bảng màu thương hiệu tránh xanh dương để khỏi lẫn Choropleth, cấu hình `ROUTER` đã kiểm chứng, `ROUTING`, `HEATMAP_DEFAULT`, thứ tự z-index các `MAP_PANES`).

### [dataLoader.js](../js/dataLoader.js)
- `normalizeStore` ([dòng 106](../js/dataLoader.js#L106)): chuẩn hóa Unicode **NFC**, trim khoảng trắng, đổi chuỗi rỗng `''` thành `null`.
- `validateStores` ([dòng 130](../js/dataLoader.js#L130)): kiểm tra schema mà **không ném lỗi dừng cả ứng dụng** — gom vấn đề vào `issues` (`error` / `warn`).
- `buildBrandCatalog` ([dòng 245](../js/dataLoader.js#L245)): chọn các thương hiệu có $\ge 3$ điểm (tối đa 6), phần còn lại gộp vào `"Nhà sách khác/độc lập"`.
- `resolveBrandId` ([dòng 298](../js/dataLoader.js#L298)) & `loadAll` ([dòng 337](../js/dataLoader.js#L337)): nạp song song 2 file GeoJSON.

### [spatialAnalysis.js](../js/spatialAnalysis.js) *(hàm thuần — không chạm DOM/Leaflet)*
- `foldVietnamese` ([dòng 21](../js/spatialAnalysis.js#L21)): tách dấu bằng `NFD`, xử lý riêng chữ `đ/Đ` để tìm kiếm không phân biệt dấu.
- `distanceKm` ([dòng 40](../js/spatialAnalysis.js#L40)): Haversine (**chỉ dùng nội bộ**).
- `unitAreaKm2` ([dòng 50](../js/spatialAnalysis.js#L50)): tính diện tích phường/xã (km²).
- `assignUnits` ([dòng 72](../js/spatialAnalysis.js#L72)): PIP + lọc nhanh `bbox` + `first-match-wins`.
- `countByUnit` ([dòng 117](../js/spatialAnalysis.js#L117)) & `densityByUnit` ([dòng 148](../js/spatialAnalysis.js#L148)): thống kê số lượng và mật độ/km².
- `classBreaks` ([dòng 175](../js/spatialAnalysis.js#L175)) & `classOf` ([dòng 215](../js/spatialAnalysis.js#L215)): tính ngưỡng phân cấp và ánh xạ cấp màu `0..k`.

### [routing.js](../js/routing.js) *(thuật toán + API Valhalla)*
- `decodePolyline6` ([dòng 23](../js/routing.js#L23)): giải mã chuỗi `shape` polyline6 → `[lat, lng][]`.
- `fetchMatrixBlock` ([dòng 199](../js/routing.js#L199)) & `fetchRouteChunk` ([dòng 244](../js/routing.js#L244)): adapter gọi Valhalla qua hàng đợi chung `enqueueRequest`.
- `routeCost` ([dòng 307](../js/routing.js#L307)): tính tổng chi phí đường mở (hỗ trợ bất đối xứng).
- `exactOrder` ([dòng 331](../js/routing.js#L331)): quay lui có cắt tỉa nhánh cận (`nextCost >= bestCost - EPS`).
- `nearestNeighborOrder` ([dòng 376](../js/routing.js#L376)) & `twoOptOrder` ([dòng 413](../js/routing.js#L413)): heuristic cho `n > 9`.
- `orderStops` ([dòng 451](../js/routing.js#L451)): chọn tự động vét cạn hoặc NN + 2-opt.
- `buildDistanceMatrix` ([dòng 507](../js/routing.js#L507)): chia khối hàng để không vượt `maxMatrixPairs = 100`.
- `solveRoute` ([dòng 691](../js/routing.js#L691)): luồng đầy đủ Bước 0 (validate, khép kín, loại trùng `< 5 m`, giới hạn `48` điểm) → Bước 1 (ma trận) → Bước 2 (sắp thứ tự) → Bước 3 (chia chặng `/route`) → Bước 4 (fallback nét đứt nếu lỗi).
- `fetchDistancesFromStart` ([dòng 835](../js/routing.js#L835)): tính nền khoảng cách đường bộ từ Start tới các nhà sách, ưu tiên nhà sách đang mở Popup.

### [mapLayers.js](../js/mapLayers.js) *(Leaflet)*
- `escapeHtml` ([dòng 41](../js/mapLayers.js#L41)): chống XSS cho mọi dữ liệu đưa vào HTML Popup/tooltip.
- `openStatus` ([dòng 65](../js/mapLayers.js#L65)): xác định `open` / `closed` / `unknown` theo giờ thiết bị (hỗ trợ cả ca qua nửa đêm và `24:00`).
- `buildPopupHtml` ([dòng 112](../js/mapLayers.js#L112)) & `refreshPopupDistance` ([dòng 161](../js/mapLayers.js#L161)): dựng Popup an toàn và cập nhật nóng dòng khoảng cách đường bộ mà không đóng Popup.
- `initMap` ([dòng 303](../js/mapLayers.js#L303)): dùng `preferCanvas: true`, tạo pane riêng đúng z-index (`districtsPane < heatPane < routePane < markerPane < startEndPane < popupPane`), giữ dòng bản quyền OSM, gắn event delegation duy nhất cho 3 nút trong Popup.
- `renderChoropleth` ([dòng 363](../js/mapLayers.js#L363)), `renderMarkers` ([dòng 459](../js/mapLayers.js#L459)), `renderHeatmap` ([dòng 542](../js/mapLayers.js#L542)): vẽ và đồng bộ các lớp.
- `drawRoute` ([dòng 719](../js/mapLayers.js#L719)) & `clearRoute` ([dòng 705](../js/mapLayers.js#L705)): vẽ tuyến bám đường hoặc đường nét đứt fallback, kèm marker đánh số thứ tự `1, 2, 3…`.

### [uiController.js](../js/uiController.js) *(DOM sidebar)*
- `initUI` ([dòng 45](../js/uiController.js#L45)): gắn toàn bộ listener (debounce tìm kiếm 250 ms, debounce thanh trượt heatmap 120 ms, drawer mobile, phím `Esc` hủy chọn điểm).
- `renderFilters` ([dòng 296](../js/uiController.js#L296)), `renderStoreList` ([dòng 385](../js/uiController.js#L385)), `renderRoutePanel` ([dòng 455](../js/uiController.js#L455)): đồng bộ sidebar theo state.
- `renderRouteResult` ([dòng 683](../js/uiController.js#L683)): bảng chặng `Start → … → End` (định dạng `vi-VN`), ghi rõ thuật toán tối ưu chính xác hay heuristic, và hiển thị cảnh báo fallback + nút **Thử lại** khi mất mạng.

### [app.js](../js/app.js) *(điều phối)*
- Giữ một `state` duy nhất (`data`, `filters`, `derived`, `routing`, `ui`).
- Chặn `file://` và thiếu thư viện vendor ngay trong `init()` ([dòng 536](../js/app.js#L536)).
- Chạy prefetch khoảng cách đường bộ nền có hủy yêu cầu cũ (`AbortController`) và quản lý mã yêu cầu `routeRequestId` để phản hồi cũ không bao giờ ghi đè phản hồi mới.

---

## 6. Kiểm thử & lỗi thực tế đã xử lý

- **`tests/data_check.html` (chạy qua `http://localhost:8000`):**
  - `TC-DATA-05…12, 14, 15`: **PASS** (126 đơn vị = 51 phường + 75 xã, `0,461 MB`, 79/79 PIP, 0 lỗi polygon).
  - `TC-DATA-13`: **WARN** (23 cặp ki-ốt sát nhau khu Phố Sách 19/12 đều mang tên mặc định `"Nhà sách (chưa rõ tên)"`).
  - `TC-SPA-01`: **PASS** (`79 + 0 = 79`).
- **Kiểm thử thuật toán & routing (`Node.js` mock `fetch`):**
  - `TC-ROUTE-02/05/06/07/13/16/18/19`: **PASS** (bỏ qua ma trận khi 1 điểm, lộ trình khép kín, chặn khi thiếu điểm/quá giới hạn, tự loại trùng, `totalKm = Σ chặng`, chia 14 điểm thành 4 chặng không trùng điểm nối, chia khối prefetch và fallback không số km giả).
- **Lỗi thực tế đã phát hiện & sửa:**
  - `BUG-001` (`75e72ba`): lớp phủ `"Đang tải dữ liệu bản đồ…"` không ẩn sau khi tải xong vì `.loading-overlay { display: flex }` nằm sau `.is-hidden { display: none }` trong CSS cùng độ ưu tiên → thêm `.loading-overlay.is-hidden { display: none; }`.
  - Lỗi môi trường mạng: DNS mặc định không phân giải được `tile.openstreetmap.org` (bật VPN hoặc đổi DNS `8.8.8.8` sẽ tải được nền OSM sạch; CARTO trả watermark `API KEY REQUIRED`).

---

## 7. Hạn chế & câu hỏi giảng viên hay hỏi

### Hạn chế chủ động nêu
1. Dữ liệu nhà sách mở từ OpenStreetMap còn thiếu địa chỉ và giờ mở cửa ở một số điểm.
2. Valhalla là máy chủ demo công cộng (giới hạn tốc độ/số điểm, chưa tính giao thông thời gian thực).
3. Hồ sơ `motorcycle` dựa trên thẻ OSM nên ngõ nhỏ hoặc đường cấm theo giờ có thể lệch thực tế.
4. Với `n > 9` điểm dừng, thuật toán heuristic (NN + 2-opt) cho lời giải **gần tối ưu**.

### Trả lời nhanh 5 câu hỏi dễ gặp nhất
1. **Vì sao không dùng PostGIS/GeoServer?** → Dữ liệu nhỏ (~79 điểm, 126 vùng), cần gọn nhẹ, dễ chạy demo không cần server; Turf.js xử lý đủ nhanh phía trình duyệt.
2. **Điểm trên biên hai phường có bị đếm 2 lần không?** → Không, `assignUnits` sắp xếp giảm dần theo diện tích và áp dụng *first-match-wins*, kiểm chứng bằng bất biến `Σ đếm + ngoài ranh giới = 79`.
3. **Sao không dùng đường chim bay cho nhanh?** → Đường chim bay bỏ qua sông, cầu, đường một chiều nên gây sai lệch; Haversine chỉ dùng nội bộ để lọc điểm trùng `< 5 m`.
4. **Vì sao chọn Valhalla thay vì OSRM?** → Máy chủ demo OSRM chỉ có hồ sơ ô tô; Valhalla hỗ trợ sẵn `motorcycle` và không cần API key.
5. **Mất mạng thì ứng dụng xử lý thế nào?** → Không treo và không bịa số km; chỉ vẽ đường nối thẳng nét đứt kèm cảnh báo rõ và nút *Thử lại*.
