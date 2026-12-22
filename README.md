# BookRouteHN

> **Hệ thống WebGIS Thống kê & Tối ưu Lộ trình Nhà sách tại Hà Nội**

- **Trạng thái:** Phase 0–4 hoàn tất; đang hoàn thiện kiểm thử & tài liệu (`Phase 5–6`) — xem `docs/ROADMAP.md`
- **Đặc điểm:** HTML5 + CSS3 + JavaScript thuần (ES Modules); **không** Docker / PostGIS / GeoServer / backend.

---

## 1. Giới thiệu

BookRouteHN trả lời hai câu hỏi trên bản đồ Hà Nội:

1. **Nhà sách phân bố ở đâu, mỗi phường/xã có bao nhiêu?** → đếm bằng *Point-in-Polygon*, hiển thị bằng **Choropleth** (theo số lượng hoặc mật độ/km²) và **Heatmap**.
2. **Muốn ghé nhiều nhà sách thì đi theo thứ tự nào, bao nhiêu km?** → chọn điểm bắt đầu, điểm kết thúc và các nhà sách; hệ thống sắp xếp thứ tự ghé thăm và vẽ **đường bộ thực tế tính cho xe máy**.

## 2. Tính năng chính

- Thống kê nhà sách theo **126 phường/xã** của Hà Nội (hiện hành từ 01/07/2025).
- Choropleth 5 cấp + chú giải; chuyển **Số lượng ↔ Mật độ (nhà sách/km²)**; hover xem số liệu; click để phóng vừa khít và lọc.
- Heatmap bật/tắt độc lập, chỉnh bán kính/độ mờ.
- Lọc theo **thương hiệu** nhà sách và theo phường/xã; mọi lớp bản đồ, danh sách, bảng chọn đường đồng bộ.
- Popup nhà sách: tên, thương hiệu, địa chỉ, giờ mở–đóng, trạng thái, phường/xã, **khoảng cách đường bộ**.
- Tìm lộ trình qua **1 / nhiều / tất cả** nhà sách, có thể **khép kín**; hiển thị thứ tự, tổng km, thời gian ước tính.
- Trạng thái rõ ràng: đang tải, 0 kết quả, thiếu điểm bắt đầu/kết thúc, lỗi mạng.

## 3. Ảnh chụp màn hình

> *(Bổ sung ở Phase 6.)*

## 4. Cách chạy

### ⚠️ Không mở `index.html` bằng cách nhấp đúp (`file://`)
Trình duyệt chặn `fetch()` đọc file GeoJSON qua `file://` (lỗi CORS). **Luôn chạy qua server cục bộ.**

**Cách 1 — Python (khuyến nghị)**
```bash
cd BookRouteHN
python -m http.server 8000      # Windows có thể dùng: py -m http.server 8000
```
Mở <http://localhost:8000>

**Cách 2 — VS Code + Live Server**: chuột phải `index.html` → *Open with Live Server*.

> Sửa code mà giao diện không đổi: nhấn **Ctrl + F5**.
> Cần **Internet** cho nền bản đồ OpenStreetMap và dịch vụ chỉ đường. Thư viện JS/CSS chạy từ máy (`assets/vendor/`).

## 5. Công nghệ

| Thành phần | Phiên bản | Vai trò | Vị trí |
|---|---|---|---|
| Leaflet | 1.9.4 | Bản đồ, marker, polyline, popup, layer control | `assets/vendor/leaflet/` |
| leaflet.heat | 0.2.0 | Heatmap | `assets/vendor/leaflet.heat/` |
| Turf.js | 6.5.0 | `booleanPointInPolygon`, `bbox`, `area`, `distance` (nội bộ) | `assets/vendor/turf/` |
| Valhalla (máy chủ demo FOSSGIS) | — | Chỉ đường **xe máy**, ma trận khoảng cách | Dịch vụ web |
| OpenStreetMap | — | Nền bản đồ, nguồn dữ liệu nhà sách | Dịch vụ web |

> Prompt gốc dùng OSRM; chuyển sang Valhalla vì máy chủ demo OSRM chỉ có hồ sơ ô tô, trong khi dự án cần **xe máy**. Chi tiết: `docs/ROUTING_SPEC.md`.

### Thư viện cục bộ (`assets/vendor/`)
Toàn bộ thư viện JS/CSS (Leaflet 1.9.4, leaflet.heat 0.2.0, Turf.js 6.5.0 kèm `LICENSE` và thư mục `images/`) đã được chép về `assets/vendor/` nên không phụ thuộc CDN khi chạy ứng dụng. Khi cần tải lại từ đầu:

| Thư viện | Lấy các file | Đặt vào |
|---|---|---|
| `leaflet@1.9.4` | `dist/leaflet.js`, `dist/leaflet.css`, thư mục `dist/images/`, `LICENSE` | `assets/vendor/leaflet/` (giữ nguyên `images/` cạnh `leaflet.css`) |
| `leaflet.heat@0.2.0` | `dist/leaflet-heat.js`, `LICENSE` | `assets/vendor/leaflet.heat/` |
| `@turf/turf@6.5.0` | `turf.min.js`, `LICENSE` | `assets/vendor/turf/` |

Cách lấy: tải gói bằng `npm pack <tên>@<phiên bản>` rồi giải nén, hoặc tải từ trang GitHub *releases* của thư viện. Giữ file `LICENSE` đi kèm.

## 6. Cấu trúc thư mục

```text
BookRouteHN/
├── index.html
├── README.md
├── AI_GUIDELINES.md
├── docs/        (PROJECT_SPEC, ARCHITECTURE, UI_UX_SPEC, ROUTING_SPEC, RULES, ROADMAP, TASKS, TESTING, GIS_CONCEPTS, DEFENSE_PREP, REVIEW_NOTES)
├── data/        (hanoi_districts.geojson, bookstores.geojson, DATA_SCHEMA.md)
├── assets/      (css/, icons/, vendor/)
├── js/          (config, dataLoader, spatialAnalysis, mapLayers, routing, uiController, app)
└── tests/       (data_check.html)
```
Chi tiết: `docs/ARCHITECTURE.md`.

## 7. Nguồn dữ liệu

- **Ranh giới 126 phường/xã:** [`thanglequoc/vietnamese-provinces-database`](https://github.com/thanglequoc/vietnamese-provinces-database) (`v5.2.0`, `boundary_version: 126-xa-phuong-2025`, gồm 51 phường + 75 xã; đã ghép & đơn giản hóa còn `0,461 MB`, kiểm chứng `TC-DATA-11/12/15` PASS; MIT License cho repo, dữ liệu ranh giới gốc trích từ `sapnhap.bando.com.vn`).
- **Nhà sách:** OpenStreetMap (`data_status: unverified`, **79** điểm trong `data/bookstores.geojson`: 57 có tên thật, 18 có thương hiệu, 24 có địa chỉ, 7 có giờ mở cửa, 5 đủ cả 3 trường). Chi tiết schema và cách thay/bổ sung dữ liệu: `data/DATA_SCHEMA.md`.
- Banner **"Đang dùng dữ liệu mẫu"** nghĩa là dữ liệu đang hiển thị **không phải dữ liệu thật** — cách thay: `data/DATA_SCHEMA.md` §8.
- Bản đồ nền và dữ liệu lấy từ **OpenStreetMap** (giấy phép ODbL): dòng bản quyền ở góc bản đồ được giữ lại theo yêu cầu của giấy phép.

## 8. Giải thích GIS ngắn gọn

| Khái niệm | Dùng để làm gì |
|---|---|
| **WGS84 (EPSG:4326)** | Hệ tọa độ duy nhất; GeoJSON lưu `[kinh độ, vĩ độ]` |
| **Point-in-Polygon** | Xác định nhà sách nằm trong phường/xã nào → đếm |
| **Choropleth** | Tô màu từng phường/xã theo số lượng hoặc mật độ |
| **Mật độ** | Số nhà sách / diện tích (km²) — công bằng hơn khi các đơn vị có diện tích khác nhau |
| **Heatmap** | Mật độ cục bộ, không phụ thuộc ranh giới |
| **TSP (người bán hàng rong)** | Chọn thứ tự ghé thăm ngắn nhất; vét cạn (≤ 9 điểm) hoặc Nearest Neighbor + 2-opt |
| **Ma trận khoảng cách đường bộ** | Quãng đường thực tế giữa mọi cặp điểm, dùng làm đầu vào tối ưu |

Chi tiết: `docs/GIS_CONCEPTS.md`.

## 9. Hạn chế đã biết

- Dịch vụ chỉ đường là **máy chủ demo dùng chung**: giới hạn tốc độ/số điểm, không cam kết ổn định.
- Tuyến **xe máy** dựa trên thẻ OpenStreetMap (quyền đi, loại đường); ngõ nhỏ, đường cấm theo giờ có thể chưa chính xác.
- Thứ tự ghé thăm với > 9 điểm là **lời giải gần tối ưu** (heuristic).
- Dữ liệu nhà sách từ nguồn mở có thể **thiếu địa chỉ/giờ mở cửa** hoặc chưa đầy đủ.
- Ranh giới 126 phường/xã phụ thuộc nguồn dữ liệu cộng đồng; bản đồ địa giới số chính thức đang được hoàn thiện.
- Chưa tính giao thông thời gian thực; giờ mở cửa chỉ tính giờ thông thường, không xử lý ngày nghỉ/lễ.

## 10. Tài liệu dự án

| File | Nội dung |
|---|---|
| `docs/PROJECT_SPEC.md` | Mục tiêu, quyết định đã chốt, yêu cầu, nghiệm thu |
| `docs/ARCHITECTURE.md` | Kiến trúc, module, state, quy ước tọa độ |
| `docs/UI_UX_SPEC.md` | Giao diện, màu sắc, thông điệp, responsive |
| `docs/ROUTING_SPEC.md` | Chỉ đường xe máy, thuật toán thứ tự, fallback |
| `data/DATA_SCHEMA.md` | Đặc tả dữ liệu, cách lấy dữ liệu từ OpenStreetMap |
| `docs/RULES.md` | Quy chuẩn code, GeoJSON, tiếng Việt, Git |
| `AI_GUIDELINES.md` | Quy tắc & prompt chuẩn cho mọi công cụ AI |
| `docs/ROADMAP.md` · `docs/TASKS.md` | Lộ trình & task |
| `docs/TESTING.md` | Kịch bản & kết quả kiểm thử |
| `docs/GIS_CONCEPTS.md` · `docs/DEFENSE_PREP.md` | Kiến thức & chuẩn bị bảo vệ |
| `docs/REVIEW_NOTES.md` | Nhật ký quyết định & thay đổi |
