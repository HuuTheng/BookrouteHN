# ROADMAP — Lộ trình từ khởi tạo đến báo cáo bảo vệ

## 1. Nguyên tắc

- Làm theo **Phase**, mỗi Phase chia **Task** nhỏ (`TASKS.md`). **Mỗi lần chỉ một task.**
- Cuối mỗi Task/Phase: AI **dừng**, báo cáo theo mẫu (`AI_GUIDELINES.md` §5), chủ dự án kiểm tra nhanh rồi mới cho đi tiếp.
- Qua mỗi Phase phải đạt **Gate** (cổng nghiệm thu) bên dưới, sau đó gắn tag Git `phase-N-done`.
- Ước lượng công sức là **thô**, chỉ để so sánh độ nặng giữa các Phase (không gắn hạn nộp).

```text
P0 Tài liệu & khung ─► P1 Dữ liệu & kiểm định ─► P2 Nền + Choropleth + Đếm
        ─► P3 Heatmap + Popup + Bộ lọc ─► P4 Start/End + Routing
        ─► P5 Hoàn thiện UI & Kiểm thử ─► P6 Báo cáo & Slide demo
```

| Phase | Tên | Ước lượng | Rủi ro chính |
|---|---|---|---|
| P0 | Tài liệu & khung | 2–3 giờ | Chưa có dữ liệu thật |
| P1 | Dữ liệu & kiểm định | 6–12 giờ | **Cao nhất:** thu thập dữ liệu thật, ranh giới |
| P2 | Bản đồ nền + Choropleth (số lượng & mật độ) + Đếm phường/xã | 5–7 giờ | PIP biên, phân cấp màu, 126 đơn vị |
| P3 | Heatmap + Popup + Bộ lọc | 5–8 giờ | Đồng bộ 5 nơi, XSS, giờ mở cửa |
| P4 | Chọn Start/End & Routing tối ưu (đường bộ xe máy) | 10–14 giờ | Giới hạn dịch vụ chỉ đường, xung đột click |
| P5 | Hoàn thiện UI & Kiểm thử toàn diện | 5–8 giờ | Responsive, lỗi biên |
| P6 | Báo cáo & slide demo | 6–10 giờ | Demo mất mạng |

---

## Phase 0 — Tài liệu & khung

**Mục tiêu:** có bộ tài liệu đầy đủ làm "hợp đồng" cho mọi bước sau; chốt các câu hỏi mở then chốt.

**Đầu ra:** `AI_GUIDELINES.md`, `docs/RULES.md`, `ROADMAP.md`, `TASKS.md`, `TESTING.md`, `data/DATA_SCHEMA.md`, `README.md` (+ các tài liệu bổ sung: PROJECT_SPEC, ARCHITECTURE, UI_UX_SPEC, ROUTING_SPEC, GIS_CONCEPTS, DEFENSE_PREP, REVIEW_NOTES). **Chưa viết code logic.**

**Gate P0:**
- [x] Các quyết định D1–D12 đã chốt (`REVIEW_NOTES.md` §2).
- [ ] Đã xác nhận phạm vi (`PROJECT_SPEC.md` §2–§4) và các câu hỏi AI nêu trong cuộc trò chuyện.
- [ ] Đã tạo repo Git, sắp xếp file đúng vị trí (`REVIEW_NOTES.md` §1).

---

## Phase 1 — Dữ liệu & kiểm định

**Mục tiêu:** có hai file GeoJSON **hợp lệ** (126 phường/xã + nhà sách) và công cụ kiểm tra tự động; dữ liệu không bịa.

**Nội dung:**
- Tìm và kiểm chứng nguồn ranh giới **126 phường/xã** (`DATA_SCHEMA.md` §2.3); đơn giản hóa; ghi `metadata`.
- Lấy dữ liệu nhà sách từ **OpenStreetMap** (`DATA_SCHEMA.md` §7), chuyển sang schema, chuẩn hóa thương hiệu; hoặc dùng `sample_mock` cho việc dựng giao diện.
- Viết `dataLoader.js` (đọc + kiểm tra + chuẩn hóa) và `tests/data_check.html`.

**Gate P1:** mọi `TC-DATA-*` mức M **PASS** (kể cả `TC-DATA-15`: đúng 126 đơn vị); nếu còn `sample_mock` thì có kế hoạch thay; `metadata` ghi nguồn & phiên bản.

---

## Phase 2 — Bản đồ nền + Choropleth + Đếm phường/xã

**Mục tiêu:** trang chạy qua server (thư viện nạp từ `assets/vendor/`), nền OSM + ranh giới tô màu theo số nhà sách (PIP), có Legend, hover, click-lọc, và **chế độ Mật độ/km²**.

**Gate P2:** `TC-SPA-01…07` và `TC-UI-16` PASS; kịch bản demo bước 1–3 và 6 chạy được; Console sạch; không đếm trùng ở biên.

---

## Phase 3 — Heatmap + Popup + Bộ lọc

**Mục tiêu:** marker màu theo thương hiệu, Popup đầy đủ (không `undefined`, có **km đường bộ** tính nền), Heatmap, bộ lọc thương hiệu/phường-xã/từ khóa đồng bộ **5 nơi**.

**Gate P3:** `TC-UI-01…12`, `TC-UI-14/15` PASS (trừ các case phụ thuộc routing); XSS test PASS; banner dữ liệu mẫu đúng.

---

## Phase 4 — Chọn Start/End & Routing tối ưu (đường bộ xe máy)

**Mục tiêu:** chọn Start/End (3 cách), 3 chế độ điểm đi qua, ma trận đường bộ → sắp thứ tự (vét cạn/NN+2-opt), vẽ tuyến (chia chặng), khoảng cách đường bộ trong Popup, fallback hiển thị, bảng kết quả.

**Bắt đầu bằng "spike" (P4-T4):** gọi thử dịch vụ chỉ đường để chốt CORS, giới hạn số điểm/số cặp, hồ sơ `motorcycle` vs `motor_scooter` — rồi mới viết tiếp.

**Gate P4:** `TC-ROUTE-01…19` mức M PASS; thử **offline** và dịch vụ lỗi → fallback mượt, **không có số km giả**; mọi yêu cầu cách nhau ≥ 1,1 s; tuyến đúng vị trí Hà Nội.

---

## Phase 5 — Hoàn thiện UI & Kiểm thử toàn diện

**Mục tiêu:** trạng thái Loading/Empty/Error đủ; responsive 1366×768 & mobile; chạy **toàn bộ** `TESTING.md`; dọn code, comment, hiệu năng.

**Gate P5:** `TESTING.md` mọi case mức **Bắt buộc** PASS và đã ghi kết quả; không lỗi Console; đo hiệu năng đạt NFR-1; sẵn sàng "đóng băng" tính năng (feature freeze).

---

## Phase 6 — Báo cáo & slide demo

**Mục tiêu:** hoàn thiện README + ảnh chụp, báo cáo, slide, kịch bản demo (có phương án dự phòng), bộ câu hỏi bảo vệ.

**Gate P6:** diễn tập demo trọn vẹn ≥ 2 lần (có 1 lần **ngắt mạng**); có video quay màn hình dự phòng; chủ dự án giải thích được mọi thuật toán (xem `GIS_CONCEPTS.md`, `DEFENSE_PREP.md`).

---

## 2. Bảng rủi ro

| # | Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu |
|---|---|---|---|---|
| R1 | Chưa có GeoJSON chính thức 126 phường/xã | Cao | Cao | Thử nguồn ứng viên (`DATA_SCHEMA.md` §2.3); kiểm số lượng = 126; phương án dự phòng cần chủ dự án đồng ý |
| R2 | Dữ liệu nhà sách từ nguồn mở ít/thiếu thông tin | Cao | Cao | Bổ sung nguồn chính thức, nhập tay điểm chính; không bịa |
| R3 | Nhiều phường/xã bằng 0 → bản đồ kém ý nghĩa | Trung bình | Trung bình | Heatmap + mật độ; cân nhắc gom cấp |
| R4 | Giới hạn của máy chủ chỉ đường demo (CORS, số điểm, tốc độ) | Trung bình | Cao | Spike ở P4-T4; hàng đợi, chia khối/chia chặng; cache; adapter đổi được nhà cung cấp |
| R5 | Hồ sơ xe máy không khớp thực tế Hà Nội | Trung bình | Trung bình | So `motorcycle` vs `motor_scooter`; nêu rõ trong Hạn chế |
| R6 | Mất mạng khi trình bày (nền bản đồ + chỉ đường cần Internet) | Trung bình | Cao | Video dự phòng; hotspot; thư viện chạy cục bộ |
| R7 | Đảo `lng/lat` | Cao | Trung bình | `toLatLng/toLngLat`, `TC-DATA-05`, `TC-ROUTE-15` |
| R8 | Đếm trùng/sót ở biên | Trung bình | Trung bình | First-match-wins + `TC-SPA-01/02` |
| R9 | Xung đột click (lọc vs chọn điểm) | Trung bình | Trung bình | `pickMode` |
| R10 | AI sửa làm hỏng code đang chạy | Trung bình | Cao | Commit trước mỗi task; làm nhỏ |
| R11 | Không giải thích được thuật toán khi bảo vệ | Thấp | Cao | `GIS_CONCEPTS.md`, `DEFENSE_PREP.md`, comment tiếng Việt |
