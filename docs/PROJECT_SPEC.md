# PROJECT_SPEC — Đặc tả dự án BookRouteHN

## 1. Tổng quan

| Mục | Nội dung |
|---|---|
| Tên | `BookRouteHN` — *Hệ thống WebGIS Thống kê & Tối ưu Lộ trình Nhà sách tại Hà Nội* |
| Bối cảnh | Đồ án môn Hệ thống Thông tin Không gian (GIS), bậc đại học |
| Phương châm | Gọn nhẹ · dễ hiểu · dễ chạy demo · không lỗi vặt · giải thích được thuật toán khi bảo vệ |

**Mục tiêu cốt lõi**

1. Đếm số **nhà sách** (nơi bán sách nói chung) theo **từng phường/xã** của Hà Nội bằng **Point-in-Polygon**.
2. Trực quan hóa bằng **Heatmap** và **Choropleth** (theo số lượng hoặc mật độ/km²).
3. Tìm đường đi qua **1 / nhiều / tất cả** nhà sách đã chọn từ **Start** đến **End** (cho phép khép kín), theo **đường bộ thực tế tính cho xe máy**.
4. **Popup** chi tiết từng nhà sách: tên, thương hiệu, địa chỉ, giờ mở–đóng, trạng thái, phường/xã, **khoảng cách đường bộ**.

### 1.1 Các quyết định đã chốt (từ chủ dự án)

| # | Quyết định |
|---|---|
| D1 | Ranh giới: **126 phường/xã mới của Hà Nội** (hiện hành từ 01/07/2025) |
| D2 | Phạm vi: **nhà sách nói chung**, không giới hạn nhà xuất bản; lọc theo **thương hiệu/hệ thống** thay cho lọc theo NXB |
| D3 | Chưa có dữ liệu → **tìm từ nguồn mở (OpenStreetMap)**, AI hướng dẫn/hỗ trợ chuyển đổi; **không bịa** |
| D4 | Phương tiện: **xe máy**; **mọi khoảng cách hiển thị là đường bộ thực tế**, không dùng đường chim bay |
| D5 | Cho phép lộ trình **khép kín** (Start = End) |
| D6 | Số định dạng kiểu Việt: `1,25 km` |
| D7 | Thư viện **chép về máy** (`assets/vendor/`) để không phụ thuộc CDN |
| D8 | **Có** làm Choropleth theo **mật độ (nhà sách/km²)** |
| D9 | Giao diện **không** hiển thị dữ liệu đúng/chưa kiểm chứng; giờ mở cửa chỉ tính giờ thông thường (không xử lý múi giờ) |
| D10 | Tài liệu **không ghi tên người/bài làm của ai** |
| D11 | Tài liệu AI viết **chung cho mọi công cụ AI** |
| D12 | Không quan tâm hạn nộp/phân công |

---

## 2. Phạm vi

### 2.1 Trong phạm vi (bắt buộc)
Toàn bộ FR ở §4.1–§4.5 (kể cả FR-M9 mật độ).

### 2.2 Ngoài phạm vi
- Backend, cơ sở dữ liệu, đăng nhập.
- Dẫn đường từng bước (turn-by-turn), giao thông thời gian thực.
- Phương tiện khác xe máy (ô tô, đi bộ, xe đạp).
- Tồn kho/đặt hàng/giá sách.
- Thu thập dữ liệu hàng loạt vi phạm điều khoản (scrape Google Maps/Facebook).
- Ngày nghỉ/lễ và múi giờ trong tính giờ mở cửa.

### 2.3 Tính năng tùy chọn (§4.6)

---

## 3. Kịch bản người dùng

| # | Tình huống | Kết quả mong đợi |
|---|---|---|
| US-1 | Mở trang, xem phường/xã nào có nhiều nhà sách nhất | Choropleth + Legend; hover thấy tên & số lượng |
| US-2 | Chỉ quan tâm một thương hiệu | Tick thương hiệu → bản đồ, heatmap, danh sách, số liệu **cùng cập nhật** |
| US-3 | Click một phường/xã | Phóng vừa khít, danh sách chỉ còn nhà sách ở đó; có nút bỏ lọc |
| US-4 | Muốn ghé 3 nhà sách trong ngày | Đặt Start/End, tick 3 nhà sách → *Tìm đường* → thứ tự + tổng km + thời gian (**đường xe máy**) |
| US-5 | Ghé **tất cả** nhà sách của một phường | Chế độ "Tất cả đang hiển thị" → lộ trình đi qua mọi nhà sách đang lọc |
| US-6 | Xuất phát và quay lại cùng một chỗ | Start = End → lộ trình khép kín |
| US-7 | Xem nhà sách cách điểm xuất phát bao xa | Popup hiển thị **km đường bộ** (không phải đường chim bay) |
| US-8 | Mất mạng/dịch vụ chỉ đường lỗi khi demo | Thấy cảnh báo rõ + đường nối thẳng nét đứt (**không số km giả**) |
| US-9 | Mở nhầm bằng `file://` | Thấy hướng dẫn chạy server |

---

## 4. Yêu cầu chức năng (FR)

> **Ưu tiên:** **M** = bắt buộc · **S** = nên có · **C** = có thể bỏ.

### 4.1 Dữ liệu & môi trường
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-D1 | Nạp 2 file GeoJSON; kiểm tra lỗi/thiếu, chuẩn hóa (NFC, `''→null`), báo cáo vấn đề ở Console + `tests/data_check.html` | M |
| FR-D2 | Có bản ghi `sample_mock` → banner **"Đang dùng dữ liệu mẫu"** | M |
| FR-D3 | Phát hiện `file://` → hướng dẫn chạy HTTP server | M |
| FR-D4 | **Không** hiển thị trên UI việc dữ liệu `verified`/`unverified` (chỉ lưu trong dữ liệu) | M |

### 4.2 Phân tích không gian
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-S1 | Gán mỗi nhà sách vào **đúng 1** phường/xã bằng Point-in-Polygon (`first-match-wins`); đếm theo đơn vị | M |
| FR-S2 | Điểm không thuộc đơn vị nào → nhóm **"Ngoài ranh giới"** (cảnh báo) | M |
| FR-S3 | Hàm khoảng cách trắc địa (`turf.distance`) **chỉ dùng nội bộ** (loại điểm trùng, kiểm tra tọa độ, test) — **không** hiển thị ra UI | M |
| FR-S4 | Bất biến: `Σ đếm các đơn vị + ngoài ranh giới = tổng nhà sách` | M |
| FR-S5 | Tính diện tích đơn vị (km²) bằng `turf.area` để tính mật độ | M |

### 4.3 Bản đồ & trực quan hóa
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-M1 | Nền OpenStreetMap, giữ dòng bản quyền dữ liệu OSM do Leaflet hiển thị | M |
| FR-M2 | Choropleth: ranh giới rõ, **5 cấp** (cấp 0 riêng) theo số lượng, **Legend** góc dưới phải, tự cập nhật theo bộ lọc | M |
| FR-M3 | Hover đơn vị: nổi viền + tooltip *tên + số lượng* | M |
| FR-M4 | Click đơn vị: `fitBounds` + lọc; click lại/nút "Bỏ lọc" để hủy | M |
| FR-M5 | Marker tô màu theo **thương hiệu** | M |
| FR-M6 | Heatmap: bật/tắt độc lập, chỉnh **radius/blur**, đồng bộ bộ lọc | M |
| FR-M7 | Layer toggle: nền, choropleth, marker, heatmap, lộ trình | M |
| FR-M8 | Popup: tên, thương hiệu (nhãn màu), địa chỉ, giờ mở–đóng + trạng thái, phường/xã, **khoảng cách đường bộ từ Start** (`km`, 2 chữ số; chưa chọn Start → *"Chưa chọn điểm bắt đầu"*); 3 nút *Chọn làm điểm đi qua / Đặt làm điểm bắt đầu / Đặt làm điểm kết thúc* | M |
| FR-M9 | Công tắc Choropleth **Số lượng ↔ Mật độ (nhà sách/km²)**; Legend đổi theo | M |

### 4.4 Lọc & danh sách
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-F1 | Lọc theo **thương hiệu** (chọn nhiều) | M |
| FR-F2 | Lọc theo **phường/xã** (dropdown hoặc click bản đồ) | M |
| FR-F3 | Nút **Đặt lại bộ lọc** | S |
| FR-F4 | Đồng bộ 5 nơi: Choropleth, Heatmap, Marker, danh sách sidebar, danh sách chọn tìm đường | M |
| FR-F5 | Ô **tìm theo tên/địa chỉ** (không phân biệt dấu) | S |

### 4.5 Tìm đường & trạng thái giao diện
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-R1 | Chọn **Start**: click bản đồ · chọn từ danh sách · nút trong Popup | M |
| FR-R2 | Chọn **End**: 3 cách tương tự | M |
| FR-R3 | 3 chế độ điểm đi qua: **(a)** 1 nhà sách · **(b)** nhiều (checkbox) · **(c)** tất cả đang hiển thị | M |
| FR-R4 | Sắp thứ tự theo **ma trận đường bộ**: vét cạn ≤ 9 điểm, NN + 2-opt khi nhiều hơn (đầu–cuối cố định) | M |
| FR-R5 | Vẽ tuyến **đường bộ xe máy** từ dịch vụ chỉ đường (Valhalla, hồ sơ `motorcycle`); tổng km, thời gian | M |
| FR-R6 | **Fallback hiển thị:** đường nối thẳng nét đứt + cảnh báo rõ; **không** hiện số km/phút | M |
| FR-R7 | Bảng kết quả: `Start → 1 → 2 → … → End`, km từng chặng, tổng km, thời gian | M |
| FR-R8 | Giới hạn số điểm dừng (mặc định 48), **chia chặng** khi vượt giới hạn của dịch vụ; xử lý Start = End (khép kín) và điểm dừng trùng Start/End | M |
| FR-R9 | Nút **Xóa lộ trình**, **Đổi chỗ Start/End** | S |
| FR-U1 | Trạng thái **Loading** khi gọi dịch vụ | M |
| FR-U2 | Thông báo **0 kết quả** | M |
| FR-U3 | Thông báo **chưa chọn Start/End** | M |
| FR-U4 | Thông báo **lỗi mạng** dễ hiểu (không hiện mã lỗi thô) | M |

### 4.6 Tính năng tùy chọn
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-X2 | Nhập giờ khởi hành → ETA từng điểm + cảnh báo đến lúc nhà sách đã đóng | C |
| FR-X3 | Xuất lộ trình ra GeoJSON | C |
| FR-X4 | Nút "Vị trí của tôi" (Geolocation API; chỉ chạy trên `localhost`/HTTPS) | C |
| FR-X5 | Gom cụm marker (Leaflet.markercluster) | C |
| FR-X6 | Chia sẻ trạng thái qua URL hash | C |
| FR-X7 | Triển khai tĩnh lên GitHub Pages (HTTPS) | C |

---

## 5. Yêu cầu phi chức năng (NFR)

| Mã | Nhóm | Yêu cầu |
|---|---|---|
| NFR-1 | Hiệu năng | Tải đầu trang ≤ 3 s (mạng thường) với ≤ 500 nhà sách và ranh giới ≤ ~2 MB *(đề xuất, đo ở P5-T4)*; lọc/đổi thương hiệu < 300 ms |
| NFR-2 | Tương thích | Chrome, Edge, Firefox bản mới; Chrome trên Android |
| NFR-3 | Responsive | Tốt ở 1366×768 và ≤ 480 px |
| NFR-4 | Khả dụng | Tương phản ≥ 4,5:1; nút chạm ≥ 44 px; dùng được bằng bàn phím |
| NFR-5 | Bảo mật | Escape dữ liệu đưa vào HTML; không khóa API; không `eval` |
| NFR-6 | Bảo trì | Module tách bạch; hàm một nhiệm vụ; comment công thức GIS tiếng Việt |
| NFR-7 | Bản quyền dữ liệu | Giữ dòng **© OpenStreetMap contributors** trên bản đồ (yêu cầu giấy phép); tuân thủ fair-use của dịch vụ chỉ đường |
| NFR-8 | Tiếng Việt | UTF-8, `lang="vi"`, tìm kiếm không phân biệt dấu |
| NFR-9 | Chống bịa dữ liệu | Không dữ liệu giả gắn nhãn thật |
| NFR-10 | Số liệu đường đi | **Mọi km/phút hiển thị đến từ dịch vụ chỉ đường**, không từ đường chim bay |
| NFR-11 | Chạy khi thiếu CDN | Thư viện JS/CSS nạp từ `assets/vendor/` (nền bản đồ và dịch vụ chỉ đường vẫn cần Internet) |

---

## 6. Ràng buộc

- HTML5 + CSS3 + JavaScript thuần (ES Modules); chạy bằng Live Server hoặc `python -m http.server`.
- Thư viện: Leaflet, leaflet.heat, Turf.js (chép về `assets/vendor/`); dịch vụ chỉ đường **Valhalla** (máy chủ demo công khai) — thay cho OSRM của prompt gốc vì cần **xe máy**.
- Cấu trúc thư mục cố định theo `ARCHITECTURE.md` §1 (đã bổ sung `assets/vendor/`).
- Không Docker / PostGIS / GeoServer / backend.

---

## 7. Tiêu chí nghiệm thu (kịch bản demo chuẩn)

1. Mở trang → Choropleth + Legend (+ banner nếu còn dữ liệu mẫu).
2. Hover 2 phường/xã → tooltip đúng số lượng; tổng khớp `TC-SPA-01`.
3. Chuyển Choropleth sang **Mật độ** → màu/Legend đổi hợp lý.
4. Bật Heatmap, chỉnh radius → đổi mượt; tắt → biến mất.
5. Tick 1 thương hiệu → 5 nơi đồng bộ (FR-F4).
6. Click 1 phường/xã → `fitBounds` + lọc; bỏ lọc.
7. Mở Popup nhà sách → không `undefined/null`; đặt làm điểm bắt đầu; mở Popup khác thấy **km đường bộ**.
8. Chọn End, tick 3 nhà sách → *Tìm đường* → bảng + tổng km + thời gian; đường **bám đường phố**.
9. Chọn "Tất cả" trong 1 phường/xã → có kết quả (có thể chia chặng) hoặc cảnh báo giới hạn rõ ràng.
10. Start = End → lộ trình khép kín.
11. Tắt mạng (DevTools → Offline) → fallback nét đứt + cảnh báo, **không** có số km giả, không treo.
12. Toàn bộ test mức **M** trong `TESTING.md` PASS.
