# DEFENSE_PREP — Chuẩn bị báo cáo, demo & bảo vệ

> Dùng ở **Phase 6**. Nội dung ở đây là khung gợi ý; điền số liệu thật (số nhà sách, kết quả test, % chênh lệch heuristic…) sau khi hoàn thành các Phase trước.

## 1. Dàn ý slide (10–12 slide, ~10 phút)

| # | Slide | Nội dung chính | Gợi ý hình |
|---|---|---|---|
| 1 | Tiêu đề | Tên đề tài | Ảnh chụp giao diện |
| 2 | Bài toán & mục tiêu | Nhà sách ở Hà Nội phân bố ra sao? Ghé nhiều nhà sách bằng xe máy thì đi thế nào? 4 mục tiêu cốt lõi | Sơ đồ 2 câu hỏi |
| 3 | Dữ liệu | Ranh giới 126 phường/xã (nguồn, phiên bản), nhà sách từ OpenStreetMap (số lượng, thương hiệu), WGS84 | Bảng thống kê dữ liệu |
| 4 | Kiến trúc & công nghệ | Leaflet · leaflet.heat · Turf · Valhalla (xe máy); vì sao không PostGIS/GeoServer; sơ đồ module | Sơ đồ `ARCHITECTURE.md` §3 |
| 5 | Phân tích không gian | Point-in-Polygon, xử lý điểm trên biên, bất biến tổng | Hình tia cắt cạnh đa giác |
| 6 | Trực quan hóa | Choropleth (số lượng & **mật độ/km²**, phân cấp, cấp 0, Legend) & Heatmap (radius/blur) | 3 ảnh chụp cạnh nhau |
| 7 | Lọc & đồng bộ | Pipeline lọc → 5 nơi cùng cập nhật; popup | Sơ đồ luồng dữ liệu |
| 8 | Tối ưu lộ trình | TSP đường mở; vét cạn ≤ 9; NN + 2-opt; ví dụ minh họa | Hình trước/sau 2-opt |
| 9 | Tìm đường bộ xe máy | Ma trận đường bộ + vẽ tuyến theo chặng; hàng đợi/fair-use; **fallback hiển thị** (không số giả) | Sơ đồ `ROUTING_SPEC.md` §4 |
| 10 | Kiểm thử | Số test đạt; các lỗi GIS đã chặn (đảo lat/lng, đếm trùng biên, XSS) | Bảng kết quả `TESTING.md` §8 |
| 11 | Hạn chế & hướng phát triển | Heuristic; máy chủ chỉ đường demo; hồ sơ xe máy dựa trên thẻ OSM; dữ liệu OSM; MAUP; ETA + giờ đóng cửa | Danh sách ngắn |
| 12 | Demo & Hỏi đáp | Chuyển sang demo | QR/link (nếu có GitHub Pages) |

---

## 2. Kịch bản demo (5–7 phút)

> Chuẩn bị trước: đã chạy server, mở sẵn tab trang chính + `data_check.html`, đã chọn sẵn một kịch bản dữ liệu; Ctrl + F5 trước khi bắt đầu.

| Phút | Thao tác | Điều cần nói |
|---|---|---|
| 0:00 | Mở trang, chỉ vào Choropleth + Legend | "Mỗi phường/xã tô theo số nhà sách, đếm bằng Point-in-Polygon." (nếu còn dữ liệu mẫu: nói rõ) |
| 0:45 | Hover 2 đơn vị (1 nhiều, 1 là 0); chuyển sang **Mật độ** | "Cấp 0 tách riêng; mật độ công bằng hơn khi diện tích các phường/xã khác nhau." |
| 1:15 | Bật Heatmap, kéo bán kính, tắt | "Heatmap thể hiện mật độ cục bộ, không phụ thuộc ranh giới." |
| 2:00 | Tick 1 thương hiệu | "Choropleth, heatmap, marker, danh sách và danh sách chọn đường đồng bộ." |
| 2:30 | Click 1 đơn vị → `fitBounds`; Bỏ lọc | "Click đơn vị vừa lọc vừa phóng vừa khít." |
| 3:00 | Mở popup 1 nhà sách → *Đặt làm điểm bắt đầu*; mở popup khác | "Khoảng cách trong popup là **đường bộ xe máy**, tính nền từ dịch vụ chỉ đường." |
| 3:30 | Chọn End bằng click bản đồ; tick 3–4 nhà sách; *Tìm đường* | "Thứ tự được tối ưu theo ma trận đường bộ; tuyến vẽ theo đường xe máy." |
| 4:30 | Chỉ bảng kết quả (thứ tự, km, thời gian) | "n ≤ 9 là tối ưu chính xác; n > 9 là gần tối ưu." |
| 5:15 | Chọn "Tất cả" trong 1 đơn vị | Nêu giới hạn số điểm & lý do (chính sách 1 yêu cầu/giây) |
| 6:00 | **Bật Offline** (DevTools) → *Tìm đường* | "Mất mạng: ứng dụng không treo, chỉ vẽ đường nối thẳng nét đứt kèm cảnh báo, và **không đưa ra số km giả**." |
| 6:45 | Mở `data_check.html` | "Các bất biến được kiểm tự động: tổng đếm, không đảo tọa độ…" |

---

## 3. Hỏi – đáp dự kiến (20 câu)

> Gợi ý trả lời **ngắn**; chi tiết tra `GIS_CONCEPTS.md`.

1. **Vì sao dùng Leaflet + Turf thay vì PostGIS/GeoServer?** Dữ liệu nhỏ (vài trăm điểm), cần gọn nhẹ, dễ demo, không cần máy chủ; Turf xử lý đủ nhanh phía client. Đổi lại không phù hợp dữ liệu rất lớn hay nhiều người cùng chỉnh sửa.
2. **Point-in-Polygon hoạt động thế nào?** Thuật toán tia: bắn tia từ điểm, đếm số lần cắt cạnh; lẻ là trong, chẵn là ngoài. Dùng `booleanPointInPolygon`, lọc trước bằng bbox.
3. **Điểm nằm đúng trên biên hai phường thì sao?** Turf coi là "trong" cả hai nên có thể đếm trùng. Em dùng *first-match-wins*, mỗi điểm chỉ thuộc một đơn vị.
4. **Làm sao chắc tổng đếm không sai?** Có bất biến `Σ đếm + ngoài ranh giới = tổng điểm`, kiểm tự động (`TC-SPA-01/02`).
5. **Vì sao dùng 126 phường/xã và dữ liệu ranh giới lấy từ đâu?** Từ 01/07/2025 không còn cấp quận/huyện; em dùng 126 đơn vị cấp xã hiện hành. Nguồn: `[điền]`; có kiểm tra đúng 126 đơn vị (`TC-DATA-15`).
6. **Choropleth chia cấp ra sao? Vì sao có thêm mật độ?** Cấp 0 riêng + 4 cấp theo khoảng đều từ dữ liệu. Số đếm thô thiên về đơn vị lớn nên có chế độ mật độ (số nhà sách/km², `turf.area`); còn bàn tới MAUP.
7. **Heatmap khác Choropleth thế nào?** Choropleth theo vùng hành chính; heatmap theo mật độ điểm liên tục, phụ thuộc `radius/blur` và zoom.
8. **Khoảng cách trong popup tính thế nào? Sao không dùng đường chim bay?** Lấy từ dịch vụ chỉ đường theo **đường bộ xe máy** (ma trận từ điểm bắt đầu tới các nhà sách, tính nền, có cache). Đường chim bay bỏ qua sông, đường một chiều, cầu nên không phản ánh quãng đường thật; Haversine chỉ dùng nội bộ.
9. **Vì sao dùng Valhalla thay vì OSRM?** Máy chủ demo OSRM chỉ có hồ sơ ô tô; Valhalla có hồ sơ `motorcycle`/`motor_scooter`, không cần API key. Thiết kế có lớp adapter nên đổi được nhà cung cấp.
10. **Hồ sơ xe máy có đúng luật Hà Nội không?** Chỉ xấp xỉ: dựa trên thẻ OSM (quyền đi, loại đường, một chiều). Ngõ nhỏ, cấm theo giờ có thể chưa đúng. Em đã so `motorcycle` với `motor_scooter` và chọn `[điền]` vì `[điền]`.
11. **"Đường ngắn nhất" của em có thật sự ngắn nhất không?** Với ≤ 9 điểm là tối ưu theo ma trận đường bộ (vét cạn). Nhiều hơn là gần tối ưu (NN + 2-opt); em đo chênh lệch so với vét cạn ở n nhỏ: `[điền %]`.
12. **Nearest Neighbor và 2-opt là gì, độ phức tạp?** NN luôn đi tới điểm chưa thăm gần nhất, O(n²). 2-opt đảo một đoạn để gỡ cạnh chéo, lặp tới khi hết cải thiện; vì ma trận bất đối xứng nên tính lại chi phí mỗi lần đảo.
13. **Vì sao ngưỡng vét cạn là 9?** 9! = 362 880 hoán vị, chạy tức thì; lớn hơn tăng giai thừa rất nhanh.
14. **Khác biệt với TSP chu trình? Lộ trình khép kín?** Đầu S và cuối E cố định (đường mở); 2-opt chỉ đảo phần giữa. Nếu S = E thì thành vòng khép kín.
15. **Máy chủ chỉ đường có giới hạn không, em xử lý sao?** Có (tốc độ, số điểm, số cặp ma trận): một hàng đợi giãn cách ≥ 1,1 s, chia khối ma trận, chia chặng khi tuyến quá nhiều điểm, timeout, hủy yêu cầu cũ, cache.
16. **Khi mất mạng thì sao? Vì sao không hiện số km?** Ứng dụng không treo; chỉ vẽ đường nối thẳng nét đứt kèm cảnh báo. Em không hiện km/phút vì mọi số liệu phải là đường bộ thực tế — số đường chim bay sẽ gây hiểu sai.
17. **Dữ liệu nhà sách lấy từ đâu, thiếu thông tin thì sao?** OpenStreetMap (`shop=books`), ghi `source` từng bản ghi; trường thiếu để `null` và hiện "Chưa có thông tin", không bịa. Thương hiệu được chuẩn hóa, nhóm nhỏ gộp "khác".
18. **Giờ mở cửa tính thế nào?** Chỉ giờ thông thường theo giờ thiết bị; không xử lý ngày nghỉ/lễ — là hạn chế đã nêu.
19. **Lỗi đảo lat/lng là gì, tránh thế nào?** GeoJSON/Turf dùng `[lng,lat]`, Leaflet dùng `[lat,lng]`; Valhalla dùng khóa `lat/lon` tường minh. Chỉ dùng hai hàm `toLatLng/toLngLat`, có test tọa độ nằm trong Hà Nội.
20. **Hạn chế & hướng phát triển?** Dữ liệu nguồn mở có thể thiếu; heuristic với n > 9; máy chủ chỉ đường demo; hồ sơ xe máy xấp xỉ; chưa có giao thông thời gian thực; hướng phát triển: ETA + cảnh báo giờ đóng cửa, xuất lộ trình, máy chủ chỉ đường riêng.

**Câu hỏi "bẫy" nên chuẩn bị thêm:** XSS ở popup (đã escape); vì sao thư viện chép về máy (không phụ thuộc CDN nhưng nền bản đồ và chỉ đường vẫn cần mạng).

---

## 4. Phương án dự phòng (rủi ro ngày bảo vệ)

| Sự cố | Phòng ngừa | Xử lý khi xảy ra |
|---|---|---|
| Mất mạng (nền bản đồ và dịch vụ chỉ đường cần mạng; thư viện đã chạy cục bộ) | Hotspot điện thoại | Chuyển sang **video quay sẵn** toàn kịch bản; mở ảnh chụp trong slide |
| Dịch vụ chỉ đường chậm/chặn | Giãn cách 1,1 s, cache; không bấm dồn | Fallback hiển thị tự chạy — chủ động nói đó là tính năng (không có số km giả) |
| Máy bảo vệ khác máy phát triển | Diễn tập trên **đúng máy/độ phân giải** | Có bản chạy GitHub Pages (FR-X7) hoặc mang laptop riêng |
| Trang trắng do `file://` | Tạo sẵn lệnh khởi động server (file ghi chú) | Chạy `python -m http.server 8000` |
| Quên thao tác | In kịch bản §2 ra giấy | Làm theo bảng |
| Cache cũ hiển thị dữ liệu cũ | **Ctrl + F5** trước demo | — |

---

## 5. Checklist ngày bảo vệ

- [ ] Pin/sạc, adapter HDMI/Type-C, chuột.
- [ ] Server đã chạy, trang đã Ctrl + F5, Console sạch.
- [ ] Slide + video dự phòng + ảnh chụp trong cùng một thư mục, mở được offline.
- [ ] Hotspot điện thoại đã bật thử.
- [ ] Đã diễn tập **ít nhất 2 lần** (có 1 lần tắt mạng).
- [ ] Biết trả lời 20 câu §3; biết nêu **hạn chế** trước khi bị hỏi.
- [ ] Nhớ mở `data_check.html` để chứng minh kiểm thử.

---

## 6. Dàn ý báo cáo (gợi ý — theo mẫu của giảng viên nếu có)

1. Mở đầu: lý do chọn đề tài, mục tiêu, phạm vi.
2. Cơ sở lý thuyết: WGS84/GeoJSON, PIP, Haversine, choropleth, heatmap, TSP, ma trận đường bộ và dịch vụ chỉ đường (`GIS_CONCEPTS.md`).
3. Phân tích & thiết kế: yêu cầu (`PROJECT_SPEC.md`), kiến trúc (`ARCHITECTURE.md`), giao diện (`UI_UX_SPEC.md`).
4. Dữ liệu: nguồn, phiên bản ranh giới, quy trình thu thập, kiểm chứng (`DATA_SCHEMA.md`).
5. Cài đặt: các module, thuật toán chính, đoạn mã minh họa.
6. Kiểm thử: bảng `TESTING.md`, lỗi đã gặp & cách chặn.
7. Kết quả: ảnh chụp, thống kê, ví dụ lộ trình, so sánh heuristic với vét cạn.
8. Hạn chế & hướng phát triển.
9. Tài liệu tham khảo (OpenStreetMap, Valhalla, Leaflet, Turf, ColorBrewer).

---

## 7. Tổng hợp kiến thức GIS & giải thích mã nguồn (bản trình bày nhanh)

### 7.1 Kiến trúc & luồng đồng bộ 5 nơi
- Công nghệ: **HTML5 + CSS3 + JavaScript thuần (ES Modules)**, không framework/backend/PostGIS/GeoServer. Thư viện chép cục bộ tại `assets/vendor/`: **Leaflet 1.9.4**, **leaflet.heat 0.2.0**, **Turf.js 6.5.0**.
- Dữ liệu thật: `data/hanoi_districts.geojson` (**126 đơn vị**: 51 phường + 75 xã, `0,461 MB`, 0 lỗi polygon) và `data/bookstores.geojson` (**79 nhà sách** OpenStreetMap, `unverified`: 57 có tên thật, 18 có thương hiệu, 24 có địa chỉ, 7 có giờ mở cửa, 5 đủ cả 3 trường).
- Luồng đồng bộ trong `js/app.js`:
  1. Lọc `stores` theo **thương hiệu + từ khóa** → `storesByBrand`.
  2. **Choropleth & Legend** tính từ `storesByBrand` (*chưa áp lọc phường/xã*) để khi click 1 phường/xã thì các đơn vị khác không về 0.
  3. Lọc thêm theo **phường/xã** → `visibleStores`, đồng bộ cùng lúc: **Marker**, **Heatmap**, **Danh sách sidebar**, **Danh sách chọn điểm đi qua**.

### 7.2 Giải thích kiến thức GIS & thuật toán
- **WGS84 (EPSG:4326):** GeoJSON/Turf dùng `[lng, lat]`, Leaflet/leaflet.heat/polyline6 sau giải mã dùng `[lat, lng]`, Valhalla request dùng `{ lat, lon }`. Chỉ đổi thứ tự qua 2 hàm chung `toLatLng` / `toLngLat` (`js/mapLayers.js`).
- **Point-in-Polygon (PIP):** lọc nhanh bằng hộp bao `bbox`, sắp xếp đơn vị theo diện tích giảm dần và dùng **first-match-wins** để không đếm trùng trên biên chung. Bất biến: `Σ đếm + ngoài ranh giới = 79`.
- **Diện tích & mật độ:** `turf.area(district) / 1e6` (km²); `mật độ = số nhà sách / diện tích` (nếu diện tích `<= 0` trả `null`, không ra `Infinity/NaN`).
- **Haversine (chỉ dùng nội bộ):** chỉ để phát hiện trùng điểm `< 5 m` và kiểm thử dữ liệu; **không** hiển thị khoảng cách đường chim bay ra UI.
- **Choropleth & Heatmap:** Choropleth gồm cấp 0 riêng + 4 cấp dương (`classBreaks(..., 4, 'equal')`, dải Blues); Heatmap dùng `[lat, lng, 1]`, chỉnh `radius/blur`, giảm mờ nền Choropleth (`0.65 → 0.35`) khi bật.
- **TSP đường mở (đầu–cuối cố định) trên ma trận đường bộ bất đối xứng:**
  - `n = 1`: bỏ qua ma trận, gọi thẳng `/route`.
  - `2 ≤ n ≤ 9`: **vét cạn (backtracking) có cắt tỉa nhánh cận** — tối ưu chính xác (`9! = 362.880`).
  - `n > 9`: **Nearest Neighbor (`O(n²)`) + 2-opt (`O(n³)`/lượt)** — gần tối ưu (heuristic), tính lại toàn bộ `routeCost` mỗi lần đảo đoạn do đường một chiều.
- **Valhalla (đã kiểm chứng thực tế):** hồ sơ `motorcycle`, giới hạn `/route` tối đa **10 điểm/lần**, `/sources_to_targets` tối đa **100 cặp/lần**; hàng đợi ưu tiên giãn cách `≥ 1100 ms`, timeout `15 s`, `AbortController`, cache, chia khối ma trận và chia chặng tuyến (điểm cuối chặng trước = điểm đầu chặng sau, nối hình học bỏ điểm trùng).

### 7.3 Giải thích nhanh từng module JS
| File | Vai trò & hàm chính |
|---|---|
| `js/config.js` | Hằng số cấu hình: tâm Hà Nội, tile OSM, màu thương hiệu (tránh xanh dương), `ROUTER`, `ROUTING`, `HEATMAP_DEFAULT`, `MAP_PANES`. |
| `js/dataLoader.js` | `normalizeStore` (NFC, `'' → null`), `validateStores` (gom `issues`, không crash), `buildBrandCatalog` (`≥ 3` điểm, tối đa 6 + nhóm khác), `resolveBrandId`, `loadAll`. |
| `js/spatialAnalysis.js` | Hàm thuần không chạm DOM/Leaflet: `foldVietnamese` (xử lý `đ/Đ`), `distanceKm` (nội bộ), `unitAreaKm2`, `assignUnits`, `countByUnit`, `densityByUnit`, `classBreaks`, `classOf`. |
| `js/routing.js` | `decodePolyline6`, `fetchMatrixBlock`, `fetchRouteChunk`, `routeCost`, `exactOrder`, `nearestNeighborOrder`, `twoOptOrder`, `orderStops`, `buildDistanceMatrix`, `solveRoute`, `fetchDistancesFromStart`. |
| `js/mapLayers.js` | `toLatLng`, `toLngLat`, `escapeHtml` (chống XSS), `fmtKm` (`vi-VN`), `openStatus` (giờ thiết bị), `buildPopupHtml`, `refreshPopupDistance`, `initMap` (`preferCanvas: true`), `renderChoropleth`, `renderMarkers`, `renderHeatmap`, `drawRoute`, `clearRoute`. |
| `js/uiController.js` | `initUI` (debounce tìm kiếm 250 ms, heatmap 120 ms, drawer mobile, `Esc`), `renderFilters`, `renderStoreList`, `renderRoutePanel`, `renderRouteResult` (bảng chặng + fallback UI-13 + nút *Thử lại*). |
| `js/app.js` | Giữ `state` duy nhất, chặn `file://`/thiếu vendor, điều phối `recomputeAndRender`, `handleFindRoute` (`routeRequestId` + `AbortController`), prefetch khoảng cách từ Start cho Popup. |

### 7.4 Kết quả kiểm thử & lỗi thực tế đã xử lý
- `tests/data_check.html` (`http://localhost:8000`): `TC-DATA-05…12, 14, 15` **PASS**; `TC-DATA-13` **WARN** (23 cặp ki-ốt sát nhau khu Phố Sách 19/12 cùng tên mặc định); `TC-SPA-01` **PASS** (`79 + 0 = 79`).
- Unit test Node.js (mock `fetch`): `TC-ROUTE-02/05/06/07/13/16/18/19` **PASS**.
- `BUG-001` (`75e72ba`): lớp phủ `"Đang tải dữ liệu bản đồ…"` không ẩn do `.loading-overlay { display: flex }` ghi đè `.is-hidden { display: none }` → sửa bằng `.loading-overlay.is-hidden { display: none; }`.
- Mạng demo: DNS mặc định có thể không phân giải được `tile.openstreetmap.org` (bật VPN hoặc đổi DNS `8.8.8.8`).

