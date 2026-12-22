# TASKS — Danh sách task theo Phase

**Cách dùng**
- Mỗi task độc lập, ghi rõ *Mục tiêu · File tác động · Tiêu chí hoàn thành (DoD) · Phụ thuộc*.
- AI **chỉ được sửa các file trong mục "File tác động"** của task đang làm.
- Đánh dấu `[x]` khi chủ dự án đã duyệt. Mã `TC-*` tham chiếu `TESTING.md`.
- Ký hiệu độ ưu tiên: **M** bắt buộc · **S** nên có · **C** tùy chọn.

---

## PHASE 0 — Tài liệu & khung

### [P0-T1] Viết `AI_GUIDELINES.md` — [x] (chờ chủ dự án duyệt)
- **Mục tiêu:** quy định giới hạn, quy trình, prompt chuẩn cho AI.
- **File tác động:** `AI_GUIDELINES.md`
- **DoD:** có đủ: giới hạn bắt buộc, quy trình đọc–sửa–báo cáo, cách test sau mỗi task, mẫu báo cáo, prompt chuẩn.
- **Phụ thuộc:** —

### [P0-T2] Viết `docs/RULES.md` — [x]
- **Mục tiêu:** quy chuẩn HTML/CSS/JS, GeoJSON, tiếng Việt, Git.
- **File tác động:** `docs/RULES.md`
- **DoD:** có quy ước đặt tên, ES Modules, comment công thức GIS, quy chuẩn commit.
- **Phụ thuộc:** P0-T1

### [P0-T3] Viết `docs/ROADMAP.md` — [x]
- **Mục tiêu:** lộ trình Phase 0 → 6 kèm Gate và rủi ro.
- **File tác động:** `docs/ROADMAP.md`
- **DoD:** đủ 7 Phase, mỗi Phase có mục tiêu/đầu ra/Gate.
- **Phụ thuộc:** P0-T1

### [P0-T4] Viết `docs/TASKS.md` (file này) — [x]
- **Mục tiêu:** tách Phase thành Task độc lập.
- **File tác động:** `docs/TASKS.md`
- **DoD:** mọi task có đủ 4 mục; ID nhất quán với ROADMAP.
- **Phụ thuộc:** P0-T3

### [P0-T5] Viết `docs/TESTING.md` — [x]
- **Mục tiêu:** bộ test case tránh lỗi GIS & Web phổ biến.
- **File tác động:** `docs/TESTING.md`
- **DoD:** phủ đủ 6 nhóm test trong prompt gốc + bảng ghi kết quả.
- **Phụ thuộc:** P0-T2

### [P0-T6] Viết `data/DATA_SCHEMA.md` — [x]
- **Mục tiêu:** đặc tả trường dữ liệu, WGS84, nguồn, cách thay dữ liệu mẫu.
- **File tác động:** `data/DATA_SCHEMA.md`
- **DoD:** schema 11 trường, quy tắc `data_status`, danh mục thương hiệu, quy trình thu thập từ OpenStreetMap.
- **Phụ thuộc:** P0-T2

### [P0-T7] Viết `README.md` — [x]
- **Mục tiêu:** giới thiệu, cách chạy, nguồn dữ liệu, giải thích GIS.
- **File tác động:** `README.md`
- **DoD:** có hướng dẫn chạy server cục bộ, cảnh báo `file://`, hạn chế, nguồn dữ liệu (không ghi tên người).
- **Phụ thuộc:** P0-T6

### [P0-T8] Tài liệu bổ sung — [x]
- **Mục tiêu:** `PROJECT_SPEC`, `ARCHITECTURE`, `UI_UX_SPEC`, `ROUTING_SPEC`, `GIS_CONCEPTS`, `DEFENSE_PREP`, `REVIEW_NOTES`.
- **File tác động:** các file tương ứng trong `docs/`
- **DoD:** nội dung nhất quán với các file P0-T1…T7.
- **Phụ thuộc:** P0-T1…T7

### [P0-T9] Khởi tạo repo & chốt quyết định — [x]
- **Mục tiêu:** tạo repo Git, sắp xếp file đúng vị trí (`REVIEW_NOTES.md` §1); các quyết định D1–D12 đã chốt.
- **File tác động:** cấu trúc thư mục
- **DoD:** repo có commit đầu `docs: khởi tạo tài liệu Phase 0`; tag `phase-0-done`.
- **Phụ thuộc:** P0-T8

---

## PHASE 1 — Dữ liệu & kiểm định

### [P1-T1] Tìm & kiểm chứng nguồn ranh giới 126 phường/xã — [x]
- **Mục tiêu:** chọn nguồn GeoJSON ranh giới 126 phường/xã (`DATA_SCHEMA.md` §2.3).
- **File tác động:** `data/DATA_SCHEMA.md` (§2.3, §9), `README.md` (§7)
- **DoD:** chọn **một** nguồn; ghi `boundary_version`, nguồn, giấy phép, ngày tải; kiểm có đúng **126** đơn vị (51 phường + 75 xã). Nếu **không** có nguồn đủ tốt → **báo chủ dự án** để quyết định phương án dự phòng (không tự đổi).
- **Phụ thuộc:** P0-T9

### [P1-T2] Chuẩn bị `hanoi_districts.geojson` — [x]
- **Mục tiêu:** file ranh giới sạch, đúng schema, đã đơn giản hóa.
- **File tác động:** `data/hanoi_districts.geojson`
- **DoD:** `district_id`/`district_name`/`unit_type` đủ và duy nhất; `metadata` đầy đủ; ≤ ~2 MB (hoặc có ghi chú); không hở/chồng lấn đáng kể bằng mắt; `TC-DATA-11/12/15` PASS.
- **Phụ thuộc:** P1-T1

### [P1-T3] Thu thập nhà sách từ OpenStreetMap — [x]
- **Mục tiêu:** có dữ liệu nhà sách thật, thô, đã đối chiếu số lượng (`DATA_SCHEMA.md` §7).
- **File tác động:** `data/DATA_SCHEMA.md` (ghi nguồn/ngày tải); file thô để **ngoài** repo hoặc theo chỉ định
- **DoD:** chủ dự án chạy truy vấn Overpass (hoặc cung cấp file) → AI báo cáo: số điểm, tỷ lệ có tên/địa chỉ/giờ, đối tượng dạng vùng cần đổi thành điểm, các nghi vấn trùng/ngoài Hà Nội; **không bịa** trường thiếu.
- **Phụ thuộc:** P0-T9

### [P1-T4] Tạo `bookstores.geojson` — [x]
- **Mục tiêu:** chuyển dữ liệu P1-T3 sang schema (hoặc dùng `sample_mock` nếu chưa có).
- **File tác động:** `data/bookstores.geojson`
- **DoD:** đủ 11 trường; `id` duy nhất; thương hiệu đã chuẩn hóa; `data_status` đúng; `TC-DATA-01…10, 13, 14` PASS.
- **Phụ thuộc:** P1-T2, P1-T3 (hoặc chỉ P1-T2 nếu dùng dữ liệu mẫu)

### [P1-T5] Viết `js/dataLoader.js` — [x]
- **Mục tiêu:** `loadAll`, `validateStores`, `normalizeStore`, `buildBrandCatalog` theo `ARCHITECTURE.md` §4.
- **File tác động:** `js/dataLoader.js`
- **DoD:** gom `issues` (không ném lỗi vì 1 bản ghi); phát hiện `file://`; chuẩn hóa NFC/`''→null`; danh mục thương hiệu đúng quy tắc (≥ 3 điểm, tối đa 6, còn lại "khác"); phần kiểm tra là hàm thuần gọi được từ `tests/`.
- **Phụ thuộc:** P1-T4

### [P1-T6] Viết `tests/data_check.html` — [x]
- **Mục tiêu:** trang kiểm tra dữ liệu + (sau này) hàm thuần.
- **File tác động:** `tests/data_check.html`
- **DoD:** bảng PASS/FAIL cho `TC-DATA-01…15`; liệt kê chi tiết điểm lỗi; có dữ liệu thử nội tuyến cho trường hợp biên; chạy được qua `http://localhost`.
- **Phụ thuộc:** P1-T5

---

## PHASE 2 — Bản đồ nền + Choropleth + Đếm phường/xã

### [P2-T1] Khung `index.html` + CSS nền tảng — [x]
- **Mục tiêu:** bố cục 2 vùng (sidebar + bản đồ), design tokens.
- **File tác động:** `index.html`, `assets/css/variables.css`, `assets/css/style.css`
- **DoD:** sidebar ~340 px + bản đồ full; thứ tự `<script>` đúng (`ARCHITECTURE.md` §2); font dự phòng; chưa có logic.
- **Phụ thuộc:** P1-T6

### [P2-T2] Chép thư viện về máy + `config.js` + bản đồ nền — [x]
- **Mục tiêu:** có `assets/vendor/` (Leaflet 1.9.4, leaflet.heat 0.2.0, Turf 6.5.0 + LICENSE); `config.js`; `initMap`; nền OSM; thông báo `file://`/thiếu thư viện.
- **File tác động:** `assets/vendor/**`, `index.html`, `js/config.js`, `js/mapLayers.js`, `js/app.js`
- **DoD:** thư viện chạy từ máy (Leaflet `images/` cạnh `leaflet.css`); bản đồ hiện tại tâm Hà Nội; dòng bản quyền OSM hiển thị; mở bằng `file://` thấy UI-02; ghi phiên bản vào README; `TC-ENV-01`, `TC-ENV-09` PASS.
- **Phụ thuộc:** P2-T1

### [P2-T3] `spatialAnalysis.js`: gán đơn vị, đếm, diện tích, phân cấp — [x]
- **Mục tiêu:** `assignUnits` (first-match-wins), `countByUnit`, `unitAreaKm2`, `densityByUnit`, `classBreaks`, `classOf`, `foldVietnamese`, `distanceKm` (nội bộ).
- **File tác động:** `js/spatialAnalysis.js`, `tests/data_check.html`
- **DoD:** `TC-SPA-01…07` PASS; công thức có comment tiếng Việt; không đụng DOM/Leaflet; `distanceKm` không được dùng cho số liệu hiển thị.
- **Phụ thuộc:** P1-T5

### [P2-T4] Choropleth (số lượng) + Legend + hover — [x]
- **Mục tiêu:** vẽ ranh giới tô 5 cấp, Legend góc dưới phải, tooltip hover.
- **File tác động:** `js/mapLayers.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-UI-01/02` PASS; Legend khớp màu; xử lý tất cả = 0; hiệu năng ổn với 126 đơn vị; không lỗi Console.
- **Phụ thuộc:** P2-T2, P2-T3

### [P2-T5] Click phường/xã → `fitBounds` + lọc; nút Bỏ lọc — [x]
- **Mục tiêu:** FR-M4, FR-F2; choropleth **không** áp bộ lọc đơn vị.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/app.js`
- **DoD:** `TC-UI-03/09` PASS; các đơn vị khác **không** về 0; UI-07 khi rỗng.
- **Phụ thuộc:** P2-T4

### [P2-T6] Banner dữ liệu mẫu & thông báo vấn đề dữ liệu — [x]
- **Mục tiêu:** FR-D2, UI-04/05/19.
- **File tác động:** `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-UI-10` PASS; banner tự mất khi không còn `sample_mock`; **không** hiển thị nhãn đúng/sai dữ liệu (FR-D4).
- **Phụ thuộc:** P2-T4

### [P2-T7] Công tắc Số lượng ↔ Mật độ (nhà sách/km²) — [x]
- **Mục tiêu:** FR-M9, FR-S5.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-UI-16` PASS; Legend đổi đơn vị; diện tích thiếu/0 không lỗi (hiện "—"); đổi chế độ giữ nguyên bộ lọc.
- **Phụ thuộc:** P2-T4

---

## PHASE 3 — Heatmap + Popup + Bộ lọc

### [P3-T1] Marker theo màu thương hiệu + layer toggle — [x]
- **Mục tiêu:** FR-M5, FR-M7.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/config.js`, `assets/css/style.css`
- **DoD:** marker có viền trắng, màu theo thương hiệu (nhóm "khác" màu xám); bật/tắt lớp độc lập; `TC-UI-11` PASS; không nhân đôi marker khi lọc.
- **Phụ thuộc:** P2-T5

### [P3-T2] Popup (escape, fallback văn bản, giờ mở cửa, ô khoảng cách) — [x]
- **Mục tiêu:** FR-M8; `buildPopupHtml`, `openStatus` (giờ thiết bị), `fmtKm`, `escapeHtml`; ô khoảng cách có đủ trạng thái `none/loading/ready/error`.
- **File tác động:** `js/mapLayers.js`, `assets/css/style.css`
- **DoD:** `TC-UI-05/06/07/15` PASS; không `undefined/null/NaN`; XSS thử không chạy; 3 nút hoạt động bằng delegation; ô khoảng cách hiển thị đúng 4 trạng thái bằng **dữ liệu giả lập** (số liệu thật nối ở P4-T7); **không** có nhãn độ tin cậy dữ liệu.
- **Phụ thuộc:** P3-T1

### [P3-T3] Bộ lọc thương hiệu + pipeline đồng bộ — [x]
- **Mục tiêu:** FR-F1, FR-F3, FR-F4; `state` và pipeline (`ARCHITECTURE.md` §5).
- **File tác động:** `js/app.js`, `js/uiController.js`, `js/mapLayers.js`, `js/dataLoader.js` (dùng `buildBrandCatalog`)
- **DoD:** `TC-UI-04` PASS; "Đặt lại bộ lọc" hoạt động. *(Heatmap hoàn thiện ở P3-T4)*
- **Phụ thuộc:** P3-T1

### [P3-T4] Heatmap + công tắc + thanh trượt — [x]
- **Mục tiêu:** FR-M6.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/app.js`, `js/config.js`, `assets/css/style.css`
- **DoD:** `TC-UI-08` PASS; dữ liệu `[lat, lng, cường độ]`; 0 điểm không lỗi; đồng bộ bộ lọc; giảm độ mờ choropleth khi bật.
- **Phụ thuộc:** P3-T3

### [P3-T5] Danh sách sidebar + tìm kiếm tên — [ ]
- **Mục tiêu:** FR-F5; click mục → `flyTo` + mở popup.
- **File tác động:** `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-UI-12` PASS (gõ "duong" khớp "Đường…"); debounce; rỗng hiện UI-06.
- **Phụ thuộc:** P3-T3

---

## PHASE 4 — Chọn Start/End & Routing (đường bộ xe máy)

### [P4-T1] Chọn Start/End (3 cách) + `pickMode` — [ ]
- **Mục tiêu:** FR-R1, FR-R2; marker kéo thả; Esc hủy; xử lý xung đột click.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-ROUTE-01`, `TC-UI-13` PASS; nút Đổi chỗ/Xóa hoạt động.
- **Phụ thuộc:** P3-T2, P3-T3

### [P4-T2] Ba chế độ điểm đi qua + bảng điều khiển — [ ]
- **Mục tiêu:** FR-R3; (a) 1 điểm, (b) nhiều (checkbox), (c) tất cả đang hiển thị; tùy chọn "Quay về điểm bắt đầu".
- **File tác động:** `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** giao diện chọn hoạt động; đổi bộ lọc dọn `stopIds` đúng (UI-18).
- **Phụ thuộc:** P4-T1

### [P4-T3] `orderStops` thuần trên ma trận (vét cạn + NN + 2-opt) — [ ]
- **Mục tiêu:** thuật toán thứ tự thuần, **không gọi mạng**, hỗ trợ ma trận bất đối xứng (`ROUTING_SPEC.md` §7).
- **File tác động:** `js/routing.js`, `tests/data_check.html`
- **DoD:** `TC-ROUTE-08` PASS (dùng ma trận giả lập); S/E cố định; tất định; ghi lại % chênh lệch heuristic so với vét cạn.
- **Phụ thuộc:** P2-T3

### [P4-T4] Spike dịch vụ chỉ đường + adapter + hàng đợi — [ ]
- **Mục tiêu:** gọi thử Valhalla để chốt CORS, giới hạn, hồ sơ xe máy; viết `fetchMatrixBlock`, `fetchRouteChunk`, `decodePolyline6`, hàng đợi giãn cách/timeout/hủy/cache.
- **File tác động:** `js/routing.js`, `js/config.js`, `docs/ROUTING_SPEC.md` (cập nhật §3, §12 theo kết quả thật)
- **DoD:** checklist *spike* ở `ROUTING_SPEC.md` §3 đã điền; chọn `motorcycle` hay `motor_scooter` (`TC-ROUTE-20`); `TC-ROUTE-14/15` PASS; **báo cáo kết quả spike cho chủ dự án trước khi làm tiếp**.
- **Phụ thuộc:** P4-T3

### [P4-T5] Ma trận đường bộ + `solveRoute` (chia chặng, khép kín, giới hạn) — [ ]
- **Mục tiêu:** `buildDistanceMatrix` (chia khối hàng), `solveRoute` (chia chặng theo `maxLocationsPerRoute`), xử lý Start = End, loại trùng, `maxStops`.
- **File tác động:** `js/routing.js`, `js/config.js`
- **DoD:** `TC-ROUTE-02/03/04/05/06/07/09/13/16/18` PASS; giá trị `maxLocationsPerRoute`/`maxMatrixPairs` đã **kiểm chứng** và cập nhật tài liệu.
- **Phụ thuộc:** P4-T4, P4-T2

### [P4-T6] Fallback hiển thị khi không có dữ liệu đường bộ — [ ]
- **Mục tiêu:** FR-R6; đường nối thẳng nét đứt + UI-13, **không** có số km/phút.
- **File tác động:** `js/routing.js`, `js/mapLayers.js`, `js/uiController.js`
- **DoD:** `TC-ROUTE-10/11/12` PASS; nút Thử lại; không lỗi đỏ.
- **Phụ thuộc:** P4-T5

### [P4-T7] Khoảng cách đường bộ từ Start cho Popup — [ ]
- **Mục tiêu:** `fetchDistancesFromStart` (chia khối, chạy nền, cache, ưu tiên nhà sách đang mở popup) nối vào popup.
- **File tác động:** `js/routing.js`, `js/mapLayers.js`, `js/app.js`
- **DoD:** `TC-UI-14 (a)–(d)`, `TC-ROUTE-19` PASS; **không bao giờ** hiển thị số đường chim bay.
- **Phụ thuộc:** P4-T4, P3-T2

### [P4-T8] Bảng kết quả + vẽ lộ trình + chặng/tích lũy trong popup — [ ]
- **Mục tiêu:** FR-R7; đánh số điểm dừng; hiển thị chặng/tích lũy trong popup.
- **File tác động:** `js/mapLayers.js`, `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** `TC-ROUTE-16/17`, `TC-UI-14 (e)` PASS; tổng km = Σ chặng; Loading (UI-12) và thông báo kết quả (UI-15/16/17) đúng.
- **Phụ thuộc:** P4-T5, P4-T6, P4-T7

---

## PHASE 5 — Hoàn thiện UI & Kiểm thử toàn diện

### [P5-T1] Trạng thái Loading / Empty / Error đầy đủ — [ ]
- **Mục tiêu:** đối chiếu toàn bộ bảng UI-01…UI-19.
- **File tác động:** `js/uiController.js`, `js/app.js`, `assets/css/style.css`
- **DoD:** mọi thông điệp đã có và đúng; dùng `role="status"/"alert"`.
- **Phụ thuộc:** P4-T6

### [P5-T2] Responsive 1366×768 & mobile — [ ]
- **Mục tiêu:** `UI_UX_SPEC.md` §9.
- **File tác động:** `assets/css/style.css`, `index.html`, `js/uiController.js` (drawer)
- **DoD:** `TC-ENV-05` PASS ở 1366×768, 768, 360 px; kiểm tra trên **Chrome Android**.
- **Phụ thuộc:** P5-T1

### [P5-T3] Chạy toàn bộ `TESTING.md` & sửa lỗi — [ ]
- **Mục tiêu:** kiểm thử toàn diện, ghi kết quả.
- **File tác động:** `docs/TESTING.md` (ghi kết quả), file mã nguồn liên quan lỗi
- **DoD:** mọi case **Bắt buộc** PASS; nhật ký lỗi cập nhật; mỗi lỗi đã sửa có test chặn tái diễn.
- **Phụ thuộc:** P5-T2

### [P5-T4] Hiệu năng & dọn code — [ ]
- **Mục tiêu:** NFR-1; xóa code chết/log; kiểm comment tiếng Việt.
- **File tác động:** `js/*.js`
- **DoD:** `TC-ENV-07` đạt; checklist `RULES.md` §9 đạt cho mọi file.
- **Phụ thuộc:** P5-T3

### [P5-T5] Khả dụng (a11y) & rà soát tiếng Việt — [ ]
- **Mục tiêu:** `UI_UX_SPEC.md` §10.
- **File tác động:** `index.html`, `assets/css/style.css`, `js/uiController.js`
- **DoD:** điều khiển chính dùng được bằng bàn phím; tương phản đạt; không lỗi dấu/chính tả.
- **Phụ thuộc:** P5-T3

### [P5-T6] (C) Tính năng nâng cao được duyệt — [ ]
- **Mục tiêu:** chọn trong FR-X2…X7 (vd. ETA + cảnh báo giờ đóng cửa, xuất GeoJSON).
- **File tác động:** theo từng FR được chọn
- **DoD:** mỗi FR có test riêng; không làm hỏng test cũ.
- **Phụ thuộc:** P5-T3 và quyết định của chủ dự án

---

## PHASE 6 — Báo cáo & slide demo

### [P6-T1] Hoàn thiện README + ảnh chụp — [ ]
- **File tác động:** `README.md`, ảnh (nếu được duyệt thư mục)
- **Mục tiêu:** README đủ để người lạ chạy được sau 5 phút.
- **DoD:** điền nguồn dữ liệu thật, phiên bản thư viện, ảnh chụp, mục Hạn chế; chạy thử theo README trên máy sạch.
- **Phụ thuộc:** P5-T3

### [P6-T2] Dàn ý & viết báo cáo — [ ]
- **File tác động:** (ngoài repo hoặc tài liệu do chủ dự án chỉ định)
- **Mục tiêu:** báo cáo theo yêu cầu giảng viên.
- **DoD:** có mục tiêu, cơ sở lý thuyết (`GIS_CONCEPTS.md`), thiết kế, dữ liệu, kết quả kiểm thử, hạn chế, hướng phát triển.
- **Phụ thuộc:** P5-T3

### [P6-T3] Slide bảo vệ — [ ]
- **File tác động:** (ngoài repo)
- **Mục tiêu:** theo dàn ý `DEFENSE_PREP.md` §1.
- **DoD:** 10–12 slide; có sơ đồ thuật toán; có ảnh chụp thật.
- **Phụ thuộc:** P6-T1

### [P6-T4] Kịch bản demo + video dự phòng — [ ]
- **File tác động:** `docs/DEFENSE_PREP.md` (cập nhật), video (ngoài repo)
- **Mục tiêu:** demo trơn tru, có phương án khi mất mạng.
- **DoD:** diễn tập ≥ 2 lần (1 lần ngắt mạng); video quay màn hình toàn kịch bản.
- **Phụ thuộc:** P5-T3

### [P6-T5] Ôn tập hỏi–đáp bảo vệ — [ ]
- **File tác động:** `docs/DEFENSE_PREP.md`
- **Mục tiêu:** trả lời trôi chảy 20 câu hỏi dự kiến.
- **DoD:** tự trình bày được PIP, Haversine, phân cấp màu, vét cạn/NN/2-opt, ma trận đường bộ, dịch vụ chỉ đường, hạn chế.
- **Phụ thuộc:** P6-T4

### [P6-T6] (C) Triển khai GitHub Pages — [ ]
- **File tác động:** cấu hình repo (ngoài mã nguồn)
- **Mục tiêu:** có đường link công khai chạy HTTPS (FR-X7).
- **DoD:** trang chạy giống bản local; kiểm tra tile và dịch vụ chỉ đường hoạt động qua HTTPS; ghi link vào README.
- **Phụ thuộc:** P5-T3
