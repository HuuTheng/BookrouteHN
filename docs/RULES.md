# RULES — Quy chuẩn viết code, dữ liệu, giao diện & Git

> Mục tiêu: code **đơn giản, nhất quán, giải thích được khi bảo vệ**. Khi quy tắc ở đây mâu thuẫn với `AI_GUIDELINES.md`, ưu tiên `AI_GUIDELINES.md`.

## 1. Quy chuẩn chung

- Mã hóa **UTF-8**, xuống dòng **LF**, thụt lề **2 dấu cách**, không dùng tab.
- Mỗi file **một trách nhiệm** (xem `ARCHITECTURE.md` §3). Một hàm làm **một việc**, ưu tiên ≤ ~40 dòng.
- Không để **code chết**, không comment-out khối code cũ (đã có Git).
- Không `console.log` gỡ lỗi còn sót khi báo "xong". Log hữu ích dùng tiền tố `[BookRouteHN]` và `console.warn/error`.
- Dùng `const` mặc định, `let` khi cần gán lại, **không dùng `var`**. Dùng `===`/`!==`.
- Không biến toàn cục tự tạo (trừ `L`, `turf` do thư viện gắn vào `window`).

## 2. HTML

- `<!doctype html>`, `<html lang="vi">`, `<meta charset="utf-8">`, `<meta name="viewport" ...>`.
- HTML ngữ nghĩa: `<aside>` (sidebar), `<main>`/`<div id="map">`, `<section>`, `<label for>`.
- Không CSS/JS nội tuyến (`style=""`, `onclick=""`); dùng class + `addEventListener` / delegation.
- `id` dùng **camelCase** cho phần tử JS truy cập (`#mapContainer`, `#filterPublishers`); `class` dùng **kebab-case** (`.sidebar-section`).
- Thứ tự `<script>`: thư viện UMD (nạp từ `assets/vendor/`) → `<script type="module" src="js/app.js">` (xem `ARCHITECTURE.md` §2).
- Hình/icon: có `alt` (hoặc `aria-hidden="true"` nếu trang trí).

## 3. CSS

- Đặt **tất cả** màu/font/khoảng cách trong `assets/css/variables.css` (biến `--...`); `style.css` chỉ **dùng biến**, không viết màu hex rời rạc.
- Class **kebab-case**; kiểu **BEM nhẹ** khi cần: `.popup__title`, `.badge--open`.
- Bố cục dùng **Flexbox/Grid**; tránh `position: absolute` tràn lan.
- Responsive bằng `@media (max-width: ...)` theo `UI_UX_SPEC.md` §9; ưu tiên chạy tốt ở 1366×768 và ≤ 480 px.
- Không `!important` (trừ ghi đè style Leaflet khi bắt buộc — ghi comment lý do).

## 4. JavaScript

### 4.1 ES Modules
- Mỗi file là một module: `export` rõ ràng, `import { x } from './y.js'` (**có đuôi `.js`**).
- Không vòng lặp phụ thuộc: `config.js` ← mọi module; `spatialAnalysis.js` & `routing.js` **không** import `mapLayers.js`/`uiController.js`.
- Thư viện UMD truy cập qua `window.L` / `window.turf` (xem `ARCHITECTURE.md` §2).

### 4.2 Đặt tên
| Loại | Quy ước | Ví dụ |
|---|---|---|
| Biến, hàm | `camelCase`, **động từ** cho hàm | `countByUnit`, `buildPopupHtml` |
| Hằng số cấu hình | `UPPER_SNAKE_CASE` | `DEFAULT_ZOOM` |
| Hằng đối tượng cấu hình | `UPPER_SNAKE_CASE` hoặc `PascalCase` | `ROUTER`, `ROUTING` |
| Class/constructor (nếu có) | `PascalCase` | |
| Biến boolean | tiền tố `is/has/can/should` | `isLoading` |
| Tập hợp | số nhiều | `stores`, `legs` |
| File JS | `camelCase.js` (theo cấu trúc quy định) | `spatialAnalysis.js` |
| File CSS/HTML/MD dữ liệu | `kebab-case` hoặc theo cấu trúc quy định | `style.css` |
| Thuộc tính GeoJSON | `snake_case` | `district_id` |

### 4.3 Comment & JSDoc
- Comment **bằng tiếng Việt**, giải thích **vì sao** và **công thức GIS**, không lặp lại điều code đã nói rõ.
- Mỗi hàm công khai có JSDoc ngắn: mô tả, `@param`, `@returns`, đơn vị (km, mét, độ).
- Mọi công thức/thuật toán GIS **phải** có comment dạng:

```js
/**
 * [CHỈ DÙNG NỘI BỘ — không hiển thị ra giao diện] Khoảng cách trắc địa giữa hai điểm
 * trên mặt cầu (công thức Haversine).
 *   a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
 *   c = 2 · atan2(√a, √(1−a))
 *   d = R · c        (R ≈ 6371,0088 km — bán kính Trái Đất trung bình mà Turf sử dụng)
 * @param {[number, number]} a Điểm A dạng [kinh độ, vĩ độ]
 * @param {[number, number]} b Điểm B dạng [kinh độ, vĩ độ]
 * @returns {number} Khoảng cách tính bằng km
 */
export function distanceKm(a, b) {
  return window.turf.distance(a, b, { units: 'kilometers' });
}
```

### 4.4 Tọa độ
- **Tuyệt đối** tuân `ARCHITECTURE.md` §6. Chỉ dùng `toLatLng` / `toLngLat` để đổi thứ tự; **cấm** viết `[p[1], p[0]]` rải rác.
- Tham số hàm tọa độ ghi rõ thứ tự trong JSDoc (`[lng, lat]` hay `[lat, lng]`).

### 4.5 Xử lý bất đồng bộ & lỗi
- Dùng `async/await`; mọi `fetch` bọc `try/catch`, kiểm tra `response.ok`.
- Không nuốt lỗi im lặng: hoặc xử lý có thông điệp cho người dùng, hoặc ghi `console.warn/error` có tiền tố.
- Gọi dịch vụ chỉ đường chỉ qua `routing.js` (hàng đợi/timeout/hủy — `ROUTING_SPEC.md` §10).
- Không dùng `alert()`/`confirm()`; dùng thanh thông báo trong giao diện.

### 4.6 Bảo mật (NFR-5)
- **Mọi chuỗi từ dữ liệu** đưa vào HTML phải qua `escapeHtml()`; ưu tiên `textContent` thay cho `innerHTML`.

```js
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
```
- Liên kết ngoài: `target="_blank" rel="noopener noreferrer"`.
- Không `eval`, `new Function`, `document.write`.

### 4.7 Giờ mở cửa (đơn giản)
- Chỉ tính **giờ thông thường**: dùng **giờ của thiết bị**, **không** xử lý múi giờ, ngày nghỉ hay ngày lễ (đã chốt).
- Hàm nhận tham số `now` (mặc định `new Date()`) để **test được**.
- Có 3 trạng thái: `open` · `closed` · `unknown` (thiếu giờ hoặc dữ liệu không hợp lệ). Giao diện **không** hiển thị việc dữ liệu giờ đúng/sai.

```js
// open/close dạng "HH:mm" (close có thể là "24:00"); trả 'open' | 'closed' | 'unknown'
export function openStatus(openTime, closeTime, now = new Date()) {
  if (!openTime || !closeTime) return 'unknown';
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const o = toMin(openTime), c = toMin(closeTime);
  const n = now.getHours() * 60 + now.getMinutes();
  if (Number.isNaN(o) || Number.isNaN(c) || o === c) return 'unknown';
  const isOpen = o < c ? (n >= o && n < c)      // trong cùng một ngày
                       : (n >= o || n < c);     // ca qua nửa đêm (vd. 18:00 → 02:00)
  return isOpen ? 'open' : 'closed';
}
```

### 4.8 Số liệu quãng đường (đường bộ xe máy)
- Hàm định dạng `fmtKm` **chỉ** nhận số liệu từ dịch vụ chỉ đường. **Cấm** truyền kết quả Haversine/`turf.distance` vào `fmtKm` hay bất kỳ phần tử giao diện nào.
- Không có số liệu → hiển thị `"—"`, `"Đang tính…"` hoặc `"Chưa tính được"`; **không bịa số**.
- Thời gian ước tính chỉ lấy từ dịch vụ chỉ đường; không tự suy ra từ khoảng cách.

## 5. Quy chuẩn GeoJSON

- Hệ tọa độ **EPSG:4326**, thứ tự `[lng, lat]`; không dùng hệ khác (không UTM, không Web Mercator).
- Schema trường: đúng `DATA_SCHEMA.md`; thuộc tính **`snake_case`**.
- Mỗi nhà sách có `id` **duy nhất, bất biến**; không dùng tên làm khóa.
- `null` thay cho "không biết" (không dùng `""`, `"N/A"`).
- Dữ liệu chưa kiểm chứng/mẫu **phải** gắn đúng `data_status` (xem `DATA_SCHEMA.md` §4).
- Chuẩn hóa Unicode **NFC** khi nạp: `str.normalize('NFC')`.
- File chỉnh sửa tay: dùng định dạng gọn nhưng **mỗi Feature một dòng** để diff Git dễ đọc.
- Chạy `tests/data_check.html` sau **mỗi** thay đổi dữ liệu.

## 6. Quy chuẩn hiển thị tiếng Việt

- Mọi chữ hiển thị trên UI: tiếng Việt **có dấu**; thuật ngữ GIS giữ nguyên tiếng Anh trong ngoặc ở lần đầu (Choropleth, Heatmap, Popup, Legend).
- Tên riêng giữ đúng dấu (Kim Đồng, Chính trị Quốc gia Sự thật…).
- Định dạng số theo **`vi-VN`**: dấu phẩy thập phân, dấu chấm hàng nghìn.

```js
export const fmtKm = (km) =>
  `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(km)} km`;
```
- Thời gian: `28 phút`, `1 giờ 05 phút`; không hiển thị giây.
- **Tìm kiếm không phân biệt dấu** — chú ý chữ `đ/Đ` không bị `NFD` tách:

```js
export const foldVietnamese = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')   // bỏ dấu thanh/mũ/móc
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase();
```
- Font có dự phòng hệ thống (xem `UI_UX_SPEC.md` §2); kiểm tra không "vỡ dấu" khi mất mạng.

## 7. Hiệu năng

- `L.map({ preferCanvas: true })`.
- Cập nhật marker bằng `layerGroup.clearLayers()` rồi thêm lại; không nhân đôi marker.
- Debounce ô tìm kiếm (~250 ms) và thanh trượt heatmap.
- Cache `bbox` đơn vị trước PIP; không tính lại khi không đổi dữ liệu.
- Không gọi `fetch` trong vòng lặp; gom yêu cầu.

## 8. Quy chuẩn Git

### 8.1 Nhánh & thẻ
- `main`: luôn **chạy được**. Mỗi task: nhánh `task/P2-T3-spatial` (tùy chọn khi làm một mình).
- Sau mỗi Phase qua Gate: tạo **tag** `phase-0-done`, `phase-1-done`…
- **Commit trước khi nhờ AI sửa** để có điểm quay lui (`git restore`/`git revert`).

### 8.2 Thông điệp commit (ngắn gọn)
Cú pháp: `<loại>(<phạm vi>): <mô tả ngắn> [<mã task>]`

| Loại | Dùng khi |
|---|---|
| `feat` | Thêm tính năng |
| `fix` | Sửa lỗi |
| `data` | Thay đổi dữ liệu GeoJSON |
| `docs` | Tài liệu |
| `style` | CSS/định dạng, không đổi logic |
| `refactor` | Tái cấu trúc không đổi hành vi |
| `test` | Thêm/sửa kiểm thử |
| `chore` | Việc vặt (cấu hình…) |

Ví dụ:
```text
feat(spatial): đếm nhà sách theo phường/xã bằng PIP [P2-T3]
fix(routing): giải mã polyline6 đúng thứ tự lat/lng [P4-T6]
data(bookstores): thêm 12 nhà sách từ OpenStreetMap (unverified)
docs(readme): bổ sung phần hạn chế dịch vụ chỉ đường
```
- Mô tả ≤ ~72 ký tự, thể mệnh lệnh, **một thay đổi logic = một commit**.
- Không commit: file tạm, ảnh chụp màn hình lớn, dữ liệu thô quá nặng (cân nhắc `.gitignore`).
- Khuyến nghị thêm `.gitignore` (hệ điều hành/IDE) — file này nằm **ngoài** cấu trúc quy định nên cần chủ dự án đồng ý.

## 9. Checklist review nhanh một Pull Request / một task

- [ ] Đúng phạm vi task, không đụng file thừa.
- [ ] Không còn `undefined/null/NaN` trên UI; thông điệp tiếng Việt đúng chính tả.
- [ ] Mọi chuỗi từ dữ liệu đã escape.
- [ ] Tọa độ đúng thứ tự; dùng `toLatLng/toLngLat`.
- [ ] Công thức/thuật toán GIS có comment tiếng Việt.
- [ ] Không có hằng số "ma thuật" ngoài `config.js`.
- [ ] Console sạch; `tests/data_check.html` PASS.
