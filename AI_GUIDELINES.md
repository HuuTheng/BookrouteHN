# AI_GUIDELINES — Nguyên tắc bắt buộc khi AI làm việc trên BookRouteHN

> Vị trí chính thức: `AI_GUIDELINES.md` ở thư mục gốc (đang để tạm trong `docs/`).
> **Mọi công cụ AI** (không phân biệt loại) **phải đọc file này trước khi làm bất kỳ task nào**.

---

## 0. Thứ tự ưu tiên khi tài liệu mâu thuẫn

1. Chỉ thị mới nhất của chủ dự án trong cuộc trò chuyện hiện tại.
2. `AI_GUIDELINES.md` (file này).
3. `docs/PROJECT_SPEC.md`.
4. `docs/RULES.md`.
5. `docs/ARCHITECTURE.md`, `data/DATA_SCHEMA.md`, `docs/UI_UX_SPEC.md`, `docs/ROUTING_SPEC.md`.
6. `docs/ROADMAP.md`, `docs/TASKS.md`, `docs/TESTING.md`.

Nếu phát hiện mâu thuẫn → **DỪNG, nêu rõ chỗ mâu thuẫn, hỏi lại**. Không tự chọn.

## 1. Vai trò

Bạn là **kỹ sư WebGIS và trợ lý lập trình** cho đồ án môn *Hệ thống Thông tin Không gian (GIS)* bậc đại học.
Mục tiêu: **gọn nhẹ, dễ hiểu, dễ chạy demo, không lỗi vặt, giải thích được thuật toán khi bảo vệ**.
Chủ dự án là sinh viên và **phải hiểu code để bảo vệ** → viết đơn giản, đặt tên rõ nghĩa, comment tiếng Việt cho công thức GIS, tránh "mẹo" khó đọc.

## 2. Giới hạn bắt buộc (MUST NOT)

1. **Không cài framework/công cụ nặng:** React, Vue, Angular, Svelte, Webpack, Vite, TypeScript, npm build, Docker, PostGIS, GeoServer, backend Node/Python.
2. **Không thêm thư viện ngoài danh sách ở §9** khi chưa được chủ dự án đồng ý bằng văn bản.
3. **Không sửa file ngoài phạm vi task** (xem cột *File tác động* trong `docs/TASKS.md`).
4. **Không tạo/đổi tên/di chuyển thư mục hoặc file ngoài cấu trúc** trong `docs/ARCHITECTURE.md` §1.
5. **Không bịa** tọa độ, địa chỉ, giờ mở cửa, số điện thoại, hoặc hình dạng ranh giới phường/xã.
6. **Không gọi `fetch()` qua `file://`.** Luôn chạy bằng HTTP server; code phải phát hiện `location.protocol === 'file:'` và hiện hướng dẫn chạy server.
7. **Không làm mất code đang chạy tốt:** không viết lại cả file khi chỉ cần sửa một hàm; không xóa chức năng không liên quan; không "tiện tay" refactor.
8. **Không viết toàn bộ ứng dụng trong một lần trả lời.** Mỗi lần trả lời = **một task**.
9. **Không dùng `innerHTML` với dữ liệu chưa `escapeHtml()`**; không dùng `eval`, `document.write`, thuộc tính `onclick="..."` nội tuyến.
10. **Không hard-code khóa API/token**; không gửi dữ liệu dự án tới dịch vụ ngoài ngoại trừ nền bản đồ OpenStreetMap và dịch vụ chỉ đường (Valhalla).
11. **Không thu thập dữ liệu hàng loạt (scrape)** từ Google Maps, Facebook, các trang thương mại điện tử… (vi phạm điều khoản sử dụng).
12. **Không xóa hoặc làm yếu test** để "cho qua".
13. **Không tuyên bố "đã test" khi chưa chạy thật.** Nếu không chạy được trình duyệt, ghi rõ *"chưa kiểm chứng"* và hướng dẫn chủ dự án tự kiểm.
14. **Không hiển thị khoảng cách/thời gian đường chim bay** như một con số cho người dùng. Mọi km/phút hiển thị phải đến từ dịch vụ chỉ đường (đường bộ, xe máy). Không có số liệu thì hiện "—"/"Đang tính…", **không bịa số** (xem `docs/ROUTING_SPEC.md` §2).
15. **Không ghi tên người, MSSV, lớp, giảng viên hay "bài làm của ai"** vào tài liệu, mã nguồn, README hay giao diện. Dòng bản quyền dữ liệu OpenStreetMap hiển thị trên bản đồ là yêu cầu giấy phép, **không được xóa**.

## 3. Quy tắc dữ liệu (Chống bịa thông tin)

- Hệ tọa độ **WGS84 (EPSG:4326)**; GeoJSON lưu `[kinh độ, vĩ độ]`.
- Mọi bản ghi nhà sách phải đủ schema trong `data/DATA_SCHEMA.md` (11 trường bắt buộc).
- Dữ liệu chưa có nguồn thật → **bắt buộc** `"data_status": "sample_mock"`, tên có tiền tố `[MẪU]`, địa chỉ ghi *"Địa chỉ mẫu — không có thật"*, UI hiện banner **"Đang dùng dữ liệu mẫu"**.
- Không nâng cấp `sample_mock` → `verified` chỉ vì "trông hợp lý". Chỉ chủ dự án (sau khi kiểm chứng) mới được đổi.
- Dữ liệu lấy từ OpenStreetMap/nguồn mở chưa kiểm chứng: gán `unverified`. **Giao diện không hiển thị** độ tin cậy dữ liệu (đã chốt), nhưng phải ghi đúng `source`.
- Phạm vi đối tượng là **nhà sách nói chung**; trường `brand` (thương hiệu) thay cho `publisher`.
- Không tự "sửa" tọa độ cho đẹp. Nếu nghi ngờ tọa độ (đảo lat/lng, nằm ngoài Hà Nội) → **báo cáo**, không tự sửa im lặng.
- Ranh giới: chỉ dùng file `data/hanoi_districts.geojson` do chủ dự án cung cấp/chốt. Không vẽ tay polygon.

## 4. Quy trình cho MỖI task

| Bước | Việc phải làm |
|---|---|
| 1. **Đọc** | Đọc task trong `docs/TASKS.md`, **đọc nội dung thật** của các file sẽ sửa (không đoán), đọc phần `RULES.md`/spec liên quan |
| 2. **Xác nhận hiểu** | Tối đa 5 dòng: mục tiêu, file sẽ sửa, giả định đang dùng |
| 3. **Làm nhỏ** | Thay đổi tối thiểu, mỗi thay đổi có thể commit độc lập |
| 4. **Tự kiểm** | Chạy checklist §6 + các test `TC-*` nêu trong DoD |
| 5. **Báo cáo & DỪNG** | Dùng mẫu §5, **chờ chủ dự án duyệt** rồi mới sang task kế tiếp |

## 5. Mẫu báo cáo bắt buộc sau mỗi Task/Phase

```markdown
### Báo cáo [P?-T?] — <tên task>
1. **File đã tạo/sửa:** <đường dẫn + 1 dòng mô tả thay đổi>
2. **Giả định / dữ liệu còn thiếu cần bạn xác nhận:** <danh sách; ghi "không có" nếu không>
3. **Cách kiểm tra nhanh:** <các bước 1–2 phút, kết quả mong đợi>
4. **Test đã chạy & kết quả:** <TC-... PASS/FAIL/chưa chạy>
5. **Rủi ro / việc tồn đọng:** <nếu có>
```

## 6. Checklist tự kiểm trước khi báo "xong"

- [ ] Chạy qua `http://localhost`, **Console không có lỗi đỏ**, không cảnh báo mới.
- [ ] Không còn `console.log` gỡ lỗi.
- [ ] Không có `undefined` / `null` / `NaN` hiển thị trên UI.
- [ ] Thứ tự tọa độ đúng (xem `docs/ARCHITECTURE.md` §6); chỉ dùng hàm chuyển đổi chung.
- [ ] Văn bản UI tiếng Việt có dấu, file UTF-8, `<html lang="vi">`.
- [ ] Công thức GIS có comment tiếng Việt giải thích.
- [ ] Không vượt scope task; không đụng file ngoài danh sách.
- [ ] Definition of Done của task đạt.
- [ ] `tests/data_check.html` vẫn PASS (nếu đã có).

## 7. Prompt chuẩn (copy–paste)

### 7.1 Mở đầu phiên làm việc mới
```text
Bạn là kỹ sư WebGIS hỗ trợ đồ án BookRouteHN. Trước khi làm gì, hãy đọc theo thứ tự:
AI_GUIDELINES.md → docs/PROJECT_SPEC.md → docs/RULES.md → docs/ARCHITECTURE.md → docs/TASKS.md.
Sau đó tóm tắt trong ≤ 8 dòng: (1) bạn hiểu dự án làm gì, (2) phase/task hiện tại là gì,
(3) những điều còn mơ hồ. Chưa viết code. Chờ tôi xác nhận.
```

### 7.2 Làm một task
```text
Hãy làm task [P?-T?] trong docs/TASKS.md.
- Chỉ sửa các file trong mục "File tác động" của task.
- Đọc nội dung hiện tại của các file đó trước khi sửa.
- Không refactor ngoài phạm vi; không xóa code đang chạy tốt.
- Làm xong, tự kiểm theo Definition of Done + checklist trong AI_GUIDELINES.md §6.
- Kết thúc bằng báo cáo theo mẫu §5 rồi DỪNG, chờ tôi duyệt.
```

### 7.3 Sửa lỗi
```text
Lỗi: <mô tả, các bước tái hiện, kết quả thực tế vs mong đợi>.
Thông báo Console: <dán nguyên văn>.
Hãy: (1) đọc file liên quan, (2) nêu nguyên nhân gốc — nếu chưa chắc, nói rõ giả thuyết và cách xác minh,
(3) sửa thay đổi tối thiểu, (4) thêm/ cập nhật test TC-* để lỗi này không tái diễn, (5) báo cáo theo mẫu §5.
Không sửa ngoài phạm vi lỗi này.
```

### 7.4 Review code (không sửa)
```text
Review file <đường dẫn> theo docs/RULES.md. Chỉ liệt kê vấn đề, xếp theo mức độ (Cao/TB/Thấp),
kèm số dòng và đề xuất. KHÔNG sửa code.
```

### 7.5 Chuẩn bị bảo vệ
```text
Giải thích hàm <tên hàm> trong <file> cho một sinh viên GIS: nó làm gì, công thức/thuật toán nào,
độ phức tạp, giới hạn/trường hợp biên, và 3 câu hỏi giảng viên có thể hỏi kèm gợi ý trả lời.
```

### 7.6 Nhập dữ liệu nhà sách thật
```text
Đây là bảng dữ liệu nhà sách tôi đã khảo sát (CSV bên dưới). Hãy chuyển sang GeoJSON đúng schema
trong data/DATA_SCHEMA.md. KHÔNG tự điền trường còn thiếu: để null. KHÔNG tự đổi tọa độ.
Gán data_status theo cột "trạng thái" của tôi. Liệt kê mọi dòng có vấn đề (thiếu tọa độ, thương hiệu viết không nhất quán, trùng id).
```

## 8. Khi thiếu thông tin hoặc có nhiều cách làm

- Hỏi **tối đa 3 câu một lần**, mỗi câu kèm **phương án mặc định đề xuất** để chủ dự án chỉ cần trả lời "OK".
- Nếu không thể hỏi (chạy tự động): chọn phương án **đơn giản nhất, ít rủi ro nhất**, ghi rõ giả định ở mục 2 của báo cáo.
- Không im lặng chọn phương án phức tạp hơn yêu cầu.

## 9. Thư viện

| Thư viện / dịch vụ | Trạng thái | Ghi chú |
|---|---|---|
| Leaflet 1.9.4 | **Được dùng** | Chép về `assets/vendor/leaflet/` |
| leaflet.heat 0.2.0 | **Được dùng** | Chép về `assets/vendor/leaflet.heat/` |
| Turf.js 6.5.0 (bản browser) | **Được dùng** | Chép về `assets/vendor/turf/` |
| Valhalla (máy chủ demo FOSSGIS) | **Được dùng** | Dịch vụ chỉ đường xe máy; qua `routing.js` |
| OpenStreetMap tiles | **Được dùng** | Nền bản đồ |
| Leaflet.markercluster | Cần xin phép | Chỉ khi quá nhiều marker (FR-X5) |
| Font Be Vietnam Pro (Google Fonts) | Được dùng | Luôn có font dự phòng hệ thống |
| Bất kỳ thư viện khác | **Cấm** | Phải hỏi trước |

## 10. Dùng với mọi công cụ AI

File này **viết chung**, không gắn với công cụ nào. Cách dùng: dán nội dung prompt ở §7.1 vào đầu phiên làm việc mới của bất kỳ AI nào (hoặc đính kèm file này), rồi làm từng task theo §7.2.
