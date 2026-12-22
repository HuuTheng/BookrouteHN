# REVIEW_NOTES — Nhật ký quyết định & thay đổi (phiên bản 2)

> File này ghi lại **các quyết định đã chốt** và **những gì đã đổi** so với bản đầu. Câu hỏi còn mở **không** ghi ở đây — được hỏi trực tiếp trong cuộc trò chuyện với AI.

## 1. Sắp xếp file khi khởi tạo repo

| File đang ở `docs/` | Vị trí chính thức |
|---|---|
| `README.md` | `BookRouteHN/README.md` |
| `AI_GUIDELINES.md` | `BookRouteHN/AI_GUIDELINES.md` |
| `DATA_SCHEMA.md` | `BookRouteHN/data/DATA_SCHEMA.md` |
| Các file còn lại | giữ trong `BookRouteHN/docs/` |

Đường dẫn trong nội dung luôn ghi theo **vị trí chính thức**.

---

## 2. Quyết định đã chốt

| # | Quyết định | Tác động |
|---|---|---|
| D1 | Ranh giới: **126 phường/xã** hiện hành | Mọi chỗ "quận" → "phường/xã"; test `TC-DATA-15` (đủ 126); rủi ro nguồn dữ liệu (xem §4) |
| D2 | Phạm vi: **nhà sách nói chung**; lọc theo **thương hiệu** | Trường `publisher` → `brand`; danh mục thương hiệu dựng tự động từ dữ liệu |
| D3 | Chưa có dữ liệu → tìm từ nguồn mở | `DATA_SCHEMA.md` §7: hướng dẫn OpenStreetMap + bảng ánh xạ thẻ |
| D4 | **Xe máy** + **chỉ đường bộ thực tế** (bỏ đường chim bay khỏi mọi số liệu hiển thị) | Đổi dịch vụ chỉ đường sang Valhalla; tối ưu thứ tự theo ma trận đường bộ; popup tính km đường bộ; fallback không có số km |
| D5 | Cho phép lộ trình **khép kín** | Đã có trong `ROUTING_SPEC.md` §5 |
| D6 | Số dạng `1,25 km` | Giữ nguyên |
| D7 | Chép thư viện về `assets/vendor/` | Thêm thư mục vào cấu trúc; `index.html` nạp thư viện cục bộ |
| D8 | Làm Choropleth **mật độ/km²** | Từ tùy chọn thành bắt buộc: `FR-M9`, `FR-S5`, `TC-SPA-07`, `TC-UI-16` |
| D9 | UI **không** hiển thị dữ liệu đúng/chưa kiểm chứng; giờ mở cửa chỉ tính giờ thông thường | Bỏ nhãn "Chưa kiểm chứng"; bỏ xử lý múi giờ (dùng giờ thiết bị) |
| D10 | Không ghi tên người/bài làm của ai trong tài liệu | Đã xóa mọi tên tác giả, MSSV, lớp, GVHD, phần giấy phép/tác giả |
| D11 | Hướng dẫn AI viết chung cho mọi AI | `AI_GUIDELINES.md` không nhắc công cụ cụ thể |
| D12 | Không quan tâm hạn nộp/phân công | Bỏ phần ước lượng theo hạn nộp |

---

## 3. Những thay đổi quan trọng so với bản đầu

1. **Dịch vụ chỉ đường: OSRM → Valhalla (demo FOSSGIS).** Lý do: máy chủ demo OSRM chỉ có hồ sơ ô tô; Valhalla có hồ sơ `motorcycle`/`motor_scooter`. Thiết kế có lớp *adapter* nên có thể đổi lại.
2. **Khoảng cách luôn là đường bộ.** Hàm Haversine/Turf chỉ còn là công cụ **nội bộ** (loại điểm trùng, kiểm tra tọa độ, test).
3. **Ma trận khoảng cách đường bộ** (`sources_to_targets`, chia khối) làm đầu vào cho vét cạn/NN + 2-opt; **chia chặng** khi `route` vượt giới hạn số điểm.
4. **Popup tính km đường bộ từ Start theo khối** (nền, có cache) — trạng thái *Đang tính…* / *Chưa tính được*.
5. **Fallback hiển thị:** đường nối thẳng nét đứt + cảnh báo, **không** có số km/phút.
6. **Bản quyền dữ liệu:** bỏ phần ghi công theo nghĩa *tên người*; **giữ** dòng "© OpenStreetMap contributors" do Leaflet hiển thị vì là **yêu cầu giấy phép dữ liệu** (không phải ghi tên người làm).

---

## 4. Rủi ro đang mở (cần xử lý ở Phase 1 và Phase 4)

| # | Rủi ro | Hướng xử lý |
|---|---|---|
| R1 | **Chưa chắc có GeoJSON chính thức của 126 phường/xã** (hồ sơ địa giới số đang được thành phố lập mới) | Thử các nguồn ứng viên ở `DATA_SCHEMA.md` §2.3; nếu không đạt → đề nghị quay về ranh giới cũ (cần bạn đồng ý) |
| R2 | Dữ liệu OSM có thể **ít điểm/thiếu địa chỉ & giờ** | Bổ sung từ nguồn chính thức, nhập tay các điểm chính |
| R3 | Số điểm ít + 126 đơn vị → **nhiều ô bằng 0** | Dùng thêm Heatmap/mật độ; xem xét gom cấp (câu hỏi trong chat) |
| R4 | Giới hạn thực của Valhalla demo (số điểm, số cặp, CORS, tốc độ) **chưa kiểm chứng** | Bước *spike* ở `P4-T4`, cập nhật `config.js` + `ROUTING_SPEC.md` §12 |
| R5 | Hồ sơ `motorcycle` có thể không phản ánh đúng luật xe máy ở Hà Nội | So sánh với `motor_scooter` (`TC-ROUTE-20`), nêu trong "Hạn chế" |
| R6 | Mất mạng khi trình bày (nền bản đồ + chỉ đường đều cần Internet) | Video dự phòng, hotspot (`DEFENSE_PREP.md`) |

---

## 5. Giả định AI đang dùng

1. Hồ sơ xe máy mặc định: `motorcycle`.
2. `BRAND_MIN_STORES = 3`, tối đa 6 thương hiệu có màu riêng; còn lại gộp "Nhà sách khác/độc lập".
3. `maxStops = 48`; `maxLocationsPerRoute = 20`; `maxMatrixPairs = 1000` (đều là giả định thận trọng, kiểm chứng ở Phase 4).
4. Phiên bản thư viện: Leaflet 1.9.4, leaflet.heat 0.2.0, Turf 6.5.0 (đã xác nhận tồn tại và có đủ file cần chép).
5. Banner "Đang dùng dữ liệu mẫu" giữ nguyên (chỉ hiện khi còn bản ghi mẫu).
