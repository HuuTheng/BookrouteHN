# TESTING — Kịch bản kiểm thử, checklist tránh lỗi & kết quả verify

## 1. Cách chạy kiểm thử

```bash
cd BookRouteHN
python -m http.server 8000      # hoặc VS Code → Live Server
```
- Trang chính: <http://localhost:8000/index.html>
- Kiểm tra dữ liệu/hàm thuần: <http://localhost:8000/tests/data_check.html>
- Mở **DevTools → Console** (F12): mục tiêu **không lỗi đỏ**. Sau khi sửa code: **Ctrl + F5**.

**Mức độ:** **M** = bắt buộc · **S** = nên có. **Kết quả:** `PASS` · `FAIL` · `N/A` · `—`.
`[auto]` = chạy trong `data_check.html`; `[manual]` = làm theo bước.

> Các test gọi dịch vụ chỉ đường thật (Valhalla) phụ thuộc mạng và giới hạn tốc độ: chạy **từng test một**, cách nhau vài giây.

---

## 2. Nhóm A — Dữ liệu (`TC-DATA`) `[auto]`

| Mã | M/S | Mục kiểm tra | Cách kiểm | Kết quả mong đợi |
|---|---|---|---|---|
| TC-DATA-01 | M | Hai file GeoJSON tải được, JSON hợp lệ | `fetch` qua HTTP | Cả hai là `FeatureCollection` |
| TC-DATA-02 | M | Đủ 11 trường bắt buộc mỗi nhà sách | Duyệt | Thiếu trường nào → liệt kê `id` + tên trường |
| TC-DATA-03 | M | `id` duy nhất | Đếm trùng | 0 trùng |
| TC-DATA-04 | M | `geometry.type = "Point"`, tọa độ 2 số hữu hạn | Duyệt | 0 lỗi |
| TC-DATA-05 | M | **Không đảo `[lng, lat]`**: mọi điểm trong khu vực Hà Nội | Kiểm bbox của file ranh giới (±~0,05°); khoảng thô: kinh độ ≈ 105–106, vĩ độ ≈ 20,5–21,5 | 0 điểm ngoài; nếu có → in danh sách + gợi ý "có thể đảo lat/lng" |
| TC-DATA-06 | M | Mỗi điểm nằm trong ≥ 1 đơn vị | PIP toàn bộ | Điểm không khớp được liệt kê (`warn`) |
| TC-DATA-07 | M | `district_id` trong dữ liệu **khớp** PIP | So sánh | Danh sách điểm lệch; số lệch = 0 hoặc đã giải thích |
| TC-DATA-08 | M | `brand` là chuỗi chuẩn hóa hoặc `null`; không có biến thể trùng (hoa/thường, dấu) của cùng thương hiệu | So khớp sau `foldVietnamese` | Liệt kê cặp nghi trùng thương hiệu |
| TC-DATA-09 | M | `data_status ∈ {verified, unverified, sample_mock}`; có `sample_mock` thì banner phải hiện; **không** có nhãn đúng/sai nào khác trên UI | Kiểm giá trị + UI | Đúng |
| TC-DATA-10 | M | `open_time/close_time` là `null` hoặc `HH:mm` (close cho phép `24:00`) | Regex | 0 sai |
| TC-DATA-11 | M | Polygon hợp lệ: đóng vòng, không tự cắt, không rỗng | `turf.kinks` | 0 lỗi |
| TC-DATA-12 | S | Kích thước file ranh giới ≤ ~2 MB | Đo | Đạt hoặc có ghi chú |
| TC-DATA-13 | S | Cảnh báo trùng: cùng tên + cách < 20 m | Duyệt cặp (nội bộ) | Liệt kê nghi vấn |
| TC-DATA-14 | S | Chuỗi đã chuẩn hóa NFC | `s === s.normalize('NFC')` | 0 chuỗi chưa chuẩn |
| TC-DATA-15 | M | **Đúng 126 đơn vị** (kỳ vọng 51 phường + 75 xã), `district_id` duy nhất, đủ tên | Đếm & thống kê `unit_type` | 126 Feature; 0 id trùng; không thiếu tên |

---

## 3. Nhóm B — Phân tích không gian (`TC-SPA`) `[auto]`

| Mã | M/S | Mục kiểm tra | Cách kiểm | Kết quả mong đợi |
|---|---|---|---|---|
| TC-SPA-01 | M | **Bất biến tổng:** `Σ đếm các đơn vị + "ngoài ranh giới" = tổng nhà sách` | Chạy `countByUnit` | Bằng nhau, in cả hai vế |
| TC-SPA-02 | M | **Không đếm trùng** điểm trên cạnh chung 2 đơn vị | Dữ liệu thử: 2 hình vuông kề nhau, điểm trên cạnh chung | Điểm thuộc **đúng 1** đơn vị |
| TC-SPA-03 | M | Điểm ngoài mọi đơn vị | Điểm rất xa | Tính vào "ngoài ranh giới", không crash, UI-19 hiện |
| TC-SPA-04 | M | Hàm khoảng cách trắc địa **nội bộ** đúng | `distanceKm([0,0],[0,1])`; `d(p,p)`; đối xứng | ≈ **111,19 km** (±0,05); `0`; `d(a,b)=d(b,a)` |
| TC-SPA-05 | M | `MultiPolygon` đếm đúng | Điểm ở mảnh thứ 2 | Gán đúng đơn vị |
| TC-SPA-06 | M | `classBreaks`/`classOf` các trường hợp biên | (a) tất cả = 0; (b) 1 giá trị khác nhau; (c) vài giá trị trùng; (d) 1 đơn vị | Ngưỡng tăng dần, không trùng, không `NaN`; Legend không có khoảng vô nghĩa |
| TC-SPA-07 | M | **Diện tích/mật độ** | `unitAreaKm2` với hình vuông 0,1°×0,1° tại xích đạo; mật độ với diện tích 0/null | ≈ **123,9 km²** (sai số ≤ 1%); chia cho 0 không ra `Infinity/NaN` (hiển thị "—") |

---

## 4. Nhóm C — Giao diện & bộ lọc (`TC-UI`) `[manual]`

| Mã | M/S | Mục kiểm tra | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-UI-01 | M | Choropleth đúng cấp & Legend | So màu vài phường/xã với số đếm & Legend | Đúng cấp; Legend dưới phải, có dòng "0 (không có)" |
| TC-UI-02 | M | Hover | Rê chuột lên 3 đơn vị (kể cả 0 nhà sách) | Viền nổi + tooltip *"Tên — N nhà sách"* |
| TC-UI-03 | M | Click đơn vị | Click 1 đơn vị | `fitBounds` vừa khít; danh sách/marker chỉ còn đơn vị đó; **đơn vị khác không về 0**; Bỏ lọc hoạt động |
| TC-UI-04 | M | **Đồng bộ 5 nơi** khi đổi thương hiệu | Chỉ tick 1 thương hiệu | Choropleth, Heatmap, Marker, danh sách sidebar, danh sách chọn đường **cùng** cập nhật |
| TC-UI-05 | M | Popup **không lộ** `undefined/null/NaN` | Mở popup bản ghi `address/hours/brand = null` | Văn bản thay thế (*"Chưa có thông tin…"*) |
| TC-UI-06 | M | **Chống XSS** | Dữ liệu thử `name = "<img src=x onerror=alert(1)>"` | Hiển thị như chữ; không thực thi mã |
| TC-UI-07 | M | 3 nút trong Popup | Bấm lần lượt | Đúng hành vi; sidebar & marker cập nhật |
| TC-UI-08 | M | Heatmap | Bật/tắt; kéo bán kính/blur; lọc; lọc đến 0 điểm | Độc lập; mượt; 0 điểm không lỗi; đồng bộ bộ lọc |
| TC-UI-09 | M | **0 nhà sách** | Chọn đơn vị rỗng; chọn thương hiệu không có ở đó | UI-06/07 rõ ràng; không khung trắng |
| TC-UI-10 | M | Banner dữ liệu mẫu | Dùng `sample_mock`; sau đó dữ liệu thật | Có mẫu → hiện; không còn → mất |
| TC-UI-11 | M | Layer control | Bật/tắt từng lớp | Đúng; thứ tự chồng lớp đúng (`ARCHITECTURE.md` §7) |
| TC-UI-12 | S | Tìm không dấu | Gõ `duong`, `Đường`, `dai thanh` | Khớp đúng; debounce không giật |
| TC-UI-13 | M | **Chế độ chọn điểm** không xung đột | Bật "Chọn trên bản đồ" rồi click vào một đơn vị | Đặt điểm; **không** lọc; `Esc` hủy |
| TC-UI-14 | M | **Khoảng cách đường bộ trong Popup** | (a) chưa có Start; (b) vừa đặt Start (đang tính); (c) đã tính xong; (d) dịch vụ lỗi; (e) sau khi có lộ trình | (a) "Chưa chọn điểm bắt đầu"; (b) "Đang tính khoảng cách đường bộ…"; (c) "x,xx km (đường bộ, xe máy)"; (d) "Chưa tính được khoảng cách đường bộ" — **không bao giờ** hiện số đường chim bay; (e) có thêm chặng/tích lũy; luôn `km`, 2 chữ số, định dạng `vi-VN` |
| TC-UI-15 | M | Trạng thái mở cửa (giờ thiết bị) `[auto]` | `openStatus` với `now` giả: trước giờ mở, trong giờ, sau giờ đóng, ca qua nửa đêm, thiếu giờ, `24:00` | Đúng *Đang mở/Đã đóng/Không rõ giờ* |
| TC-UI-16 | M | **Choropleth mật độ** | Bật công tắc Số lượng ↔ Mật độ; lọc thương hiệu | Màu & Legend đổi (đơn vị "nhà sách/km²"); đơn vị diện tích 0/thiếu không lỗi; quay lại Số lượng giữ nguyên bộ lọc |

---

## 5. Nhóm D — Tìm đường (`TC-ROUTE`)

| Mã | M/S | Mục kiểm tra | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-ROUTE-01 | M | Chọn Start/End bằng **3 cách** | Click bản đồ · danh sách · nút Popup | Cả 3 hoạt động; marker hiện; đổi chỗ/xóa hoạt động |
| TC-ROUTE-02 | M | Chế độ **1 nhà sách** | Chọn 1 → *Tìm đường* | `S → 1 → E`; chỉ chọn được 1 |
| TC-ROUTE-03 | M | Chế độ **nhiều** | Tick 3–5 | Qua đủ điểm; thứ tự hiển thị đúng |
| TC-ROUTE-04 | M | Chế độ **tất cả** theo bộ lọc | Lọc rồi "Tất cả (n)" | Đi qua **đúng** n nhà sách; n > `maxStops` → UI-14 |
| TC-ROUTE-05 | M | **Start = End** (khép kín) | Đặt Start = End | UI-10; lộ trình khép kín; không lỗi |
| TC-ROUTE-06 | M | Thiếu Start/End hoặc 0 điểm dừng | Bấm *Tìm đường* | UI-08/09; **không** gọi dịch vụ (kiểm Network) |
| TC-ROUTE-07 | M | Điểm dừng trùng Start/End | Tick nhà sách đang là Start | Tự loại + UI-11 |
| TC-ROUTE-08 | M | **Thuật toán thứ tự** `[auto]` (ma trận giả lập, **không gọi mạng**) | (a) thẳng hàng; (b) `cost(2-opt) ≤ cost(NN)`; (c) n ≤ 8 so với vét cạn; (d) tất định; (e) S, E không đổi chỗ; (f) **ma trận bất đối xứng** | (a) theo vị trí; (b)(d)(e)(f) đúng; (c) ghi lại **% chênh lệch** |
| TC-ROUTE-09 | M | Tuyến thành công (**đường xe máy**) | Có mạng; 3–5 điểm | Polyline **bám đường phố**; có tổng km & thời gian; không cảnh báo |
| TC-ROUTE-10 | M | **Mất mạng → fallback hiển thị** | DevTools → Network → *Offline*, bấm *Tìm đường* | Đường nối thẳng **nét đứt** + UI-13; km/phút hiện **"—"** (không số đường chim bay); nút *Thử lại*; UI vẫn dùng được |
| TC-ROUTE-11 | M | Dịch vụ lỗi/giới hạn | Đổi `ROUTER.baseUrl` sai / chặn URL / mô phỏng `429/5xx` | Fallback mượt, không treo, không lỗi đỏ |
| TC-ROUTE-12 | M | **Timeout** | *Slow 3G* hoặc chặn kéo dài | Sau `timeoutMs` → fallback + thông báo; nút mở khóa |
| TC-ROUTE-13 | M | **Quá nhiều điểm** | "Tất cả" với n > `maxStops` | UI-14, không gọi dịch vụ |
| TC-ROUTE-14 | M | **Bấm dồn / phản hồi cũ / giãn cách** | Bấm *Tìm đường* nhiều lần; đổi điểm khi đang tải | Chỉ 1 phiên chạy; phản hồi cũ **không** ghi đè mới; mọi yêu cầu cách nhau ≥ 1,1 s (Network) |
| TC-ROUTE-15 | M | **Không đảo `lat/lng`** | Xem polyline & marker | Tuyến nằm đúng Hà Nội, khớp điểm |
| TC-ROUTE-16 | M | Tổng km nhất quán | Cộng km các chặng | `Σ chặng = tổng` (sai số làm tròn ≤ 0,01 km) |
| TC-ROUTE-17 | S | Xóa lộ trình | Bấm *Xóa lộ trình*, đổi bộ lọc | Polyline/số thứ tự biến mất; UI-18 khi lộ trình cũ hết hợp lệ |
| TC-ROUTE-18 | M | **Chia chặng** `[auto/manual]` | Đặt `maxLocationsPerRoute` nhỏ (vd. 5), chọn ~12 điểm | Tuyến liền mạch (không đứt/nhảy), điểm nối không trùng lặp, tổng = Σ các đoạn |
| TC-ROUTE-19 | M | **Khoảng cách Start → nhà sách theo khối** | Đặt Start với > `maxMatrixPairs` nhà sách hiển thị | Tính nền theo khối, popup chuyển từ "Đang tính…" sang số; không vượt tốc độ cho phép |
| TC-ROUTE-20 | S | Hồ sơ xe máy hợp lý | So `motorcycle` vs `motor_scooter` trên 3–5 cặp điểm quen thuộc | Ghi lại nhận xét, chọn hồ sơ dùng chính thức |

---

## 6. Nhóm E — Môi trường & tương thích (`TC-ENV`)

| Mã | M/S | Mục kiểm tra | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-ENV-01 | M | **CORS khi mở `file://`** | Nhấp đúp `index.html` | UI-02 hướng dẫn chạy server; không trang trắng |
| TC-ENV-02 | M | Chạy bằng cả 2 cách server | `python -m http.server` và Live Server | Cả hai chạy; đường dẫn tương đối đúng |
| TC-ENV-03 | M | Console sạch | Chạy kịch bản demo đầy đủ | Không lỗi đỏ |
| TC-ENV-04 | M | Trình duyệt | Chrome, Edge, Firefox; **Chrome trên Android** | Chức năng chính giống nhau |
| TC-ENV-05 | M | **Responsive** | 1366×768; 768 px; 360×640 | Không cuộn ngang; legend không che; drawer; nút ≥ 44 px; popup không tràn |
| TC-ENV-06 | S | Mạng chậm | *Slow 3G* | Thấy Loading; không tương tác sai |
| TC-ENV-07 | S | Hiệu năng | 500 nhà sách thử; đổi thương hiệu liên tục | < 300 ms; tải đầu trang ≤ ~3 s |
| TC-ENV-08 | S | Cache | Sửa dữ liệu → tải lại thường/ Ctrl + F5 | Hiểu & ghi chú hành vi |
| TC-ENV-09 | S | **Thư viện chạy từ `assets/vendor/`** | Ngắt mạng nhưng giữ server cục bộ, tải lại trang | Trang & thư viện vẫn khởi động (nền bản đồ có thể không tải được — chấp nhận) |
| TC-ENV-10 | S | Bàn phím | Tab qua điều khiển chính | Thứ tự hợp lý, viền focus rõ |

---

## 7. Checklist tránh lỗi phổ biến (tick trước mỗi lần demo)

**GIS**
- [ ] Điểm hiển thị đúng ở Hà Nội (không ở Biển Đông/châu Phi).
- [ ] Đúng **126** phường/xã; tổng đếm + ngoài ranh giới = tổng điểm; không đếm 2 lần ở biên.
- [ ] **Mọi con số km/phút là đường bộ** (không có số đường chim bay nào lọt ra UI).
- [ ] Polyline bám đường phố, nằm đúng Hà Nội.

**Web**
- [ ] Chạy qua `http://localhost`, không `file://`.
- [ ] Thư viện nạp từ `assets/vendor/`; phiên bản đã ghi trong README.
- [ ] Không `undefined/null/NaN` trên UI; chữ tiếng Việt đúng dấu.
- [ ] Console không lỗi đỏ; dữ liệu thử XSS không chạy.

**Dữ liệu**
- [ ] Không còn `sample_mock` khi nộp (hoặc banner đúng nếu còn).
- [ ] `source` đã ghi; nguồn có giấy phép phù hợp; dòng © OpenStreetMap contributors hiển thị.

**Demo**
- [ ] Đã thử **ngắt mạng** → fallback đúng, không số km giả.
- [ ] Có video dự phòng + hotspot.
- [ ] Đã thử trên **đúng máy/độ phân giải** dùng để trình bày.

---

## 8. Bảng ghi kết quả verify (điền khi chạy)

| Ngày | Phase/Task | Mã test | Kết quả | Ghi chú / liên kết lỗi |
|---|---|---|---|---|
| 2026-12-22 | P4-T4 | TC-ROUTE-14/15/20 | PASS | Kiểm chứng Valhalla spike (`maxLocationsPerRoute=10`, `maxMatrixPairs=100`, giữ `motorcycle`) |
| 2026-12-22 | P4-T5 | TC-ROUTE-02/05/06/07/13/16/18 | PASS | Kiểm thử đơn vị Node.js (mock `fetch` + `turf.distance`); chia chặng & fallback nét đứt không số km giả |
| 2026-12-22 | P4-T7 | TC-ROUTE-19 | PASS | Kiểm thử đơn vị Node.js: chia khối `2,2,1` với ưu tiên nhà sách đang mở Popup |
| 2026-12-22 | P5-T3 | TC-DATA-05…12, 14, 15 | PASS | Chạy trên `http://localhost:8000/tests/data_check.html` (126 đơn vị, 0,461 MB, 79/79 PIP, 0 lỗi polygon) |
| 2026-12-22 | P5-T3 | TC-DATA-13 | WARN | 23 cặp ki-ốt sát nhau khu Phố Sách 19/12 cùng tên mặc định `"Nhà sách (chưa rõ tên)"` |
| 2026-12-22 | P5-T3 | TC-SPA-01 | PASS | `79 + 0 = 79` |
| 2026-12-22 | P5-T3 | BUG-001 | Đã sửa | Lớp phủ loading không ẩn do `.loading-overlay` ghi đè `.is-hidden` (`75e72ba`) |

**Tổng hợp theo nhóm** (cập nhật ở mỗi Gate):

| Nhóm | Tổng M | Tổng S | M đạt | Ghi chú |
|---|---|---|---|---|
| DATA | 12 | 3 | — | |
| SPA | 7 | 0 | — | |
| UI | 15 | 1 | — | |
| ROUTE | 18 | 2 | — | |
| ENV | 5 | 5 | — | |

---

## 9. Nhật ký lỗi (Bug log)

| ID | Ngày | Mô tả | Mức độ | Tái hiện bằng | Test chặn tái diễn | Trạng thái |
|---|---|---|---|---|---|---|
| BUG-001 | | | | | `TC-…` | Mở / Đã sửa / Đã xác minh |

**Quy tắc:** mỗi lỗi đã sửa **phải** có (hoặc cập nhật) một test chặn tái diễn.

---

## 10. Điều kiện "được phép demo / nộp"

1. Mọi test mức **M** = PASS (hoặc `N/A` có lý do được chủ dự án chấp thuận).
2. Không còn lỗi mức **Cao** ở Bug log.
3. Đã chạy lại kịch bản nghiệm thu (`PROJECT_SPEC.md` §7) trên máy sẽ dùng để trình bày.
4. Đã diễn tập tắt mạng thành công.
