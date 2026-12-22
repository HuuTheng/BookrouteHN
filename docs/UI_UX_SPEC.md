# UI_UX_SPEC — Đặc tả giao diện BookRouteHN

## 1. Bố cục

```text
┌──────────────────────┬──────────────────────────────────────────────────────┐
│ SIDEBAR (320–360 px) │                    BẢN ĐỒ LEAFLET (toàn màn hình)    │
│ ──────────────────── │  ┌──────────────┐                        ┌───┐       │
│ ◼ BookRouteHN        │  │ Layer control │                        │ + │ zoom  │
│ [Banner dữ liệu mẫu] │  └──────────────┘                        │ − │       │
│                      │                                          └───┘       │
│ ▸ 1. Bộ lọc          │                                                      │
│     Thương hiệu (☑)  │                                                      │
│     Khu vực (select) │                                                      │
│     Tìm theo tên     │                                                      │
│     [Đặt lại]        │                                                      │
│ ▸ 2. Lớp bản đồ      │                                        ┌──────────┐  │
│     ☑ Choropleth     │                                        │ LEGEND   │  │
│     ☑ Nhà sách      │                                        │ (dưới    │  │
│     ☐ Heatmap        │                                        │  phải)   │  │
│       Bán kính ──●── │                                        └──────────┘  │
│       Độ mờ   ─●──── │                                   © OSM contributors │
│ ▸ 3. Tìm đường       │                                                      │
│ ▸ 4. Danh sách       │                                                      │
│ ──────────────────── │                                                      │
│ Footer: bản quyền dữ liệu │                                                      │
└──────────────────────┴──────────────────────────────────────────────────────┘
```

- Sidebar dùng **accordion** (mục mở/đóng) để không quá dài; mặc định mở "Bộ lọc".
- Sidebar cuộn dọc **độc lập** với bản đồ; bản đồ luôn chiếm hết phần còn lại (`height: 100vh`, tránh `100vh` lỗi trên mobile → dùng `100dvh` kèm `100vh` dự phòng).
- Legend ở **góc dưới phải**, nằm **trên** dòng attribution của Leaflet.
- Banner dữ liệu mẫu: dải vàng nhạt dưới tiêu đề sidebar, không tắt được khi còn dữ liệu mẫu.

---

## 2. Design tokens (`assets/css/variables.css`)

> Bảng màu **dịu, có thứ bậc**. Giá trị dưới đây là đề xuất khởi đầu — điều chỉnh khi thử trên màn hình thật nhưng giữ **tương phản chữ ≥ 4,5:1**.

```css
:root {
  /* Nền & chữ */
  --color-bg:            #f5f7fa;
  --color-surface:       #ffffff;
  --color-text:          #1f2933;
  --color-text-muted:    #52606d;
  --color-border:        #d9e2ec;

  /* Nhấn chính (nút, liên kết, focus) */
  --color-primary:       #2b6cb0;
  --color-primary-hover: #245a94;
  --color-focus-ring:    #1d4f91;

  /* Trạng thái */
  --color-success:       #2f855a;
  --color-warning-bg:    #fff8e1;
  --color-warning-text:  #7a4d00;
  --color-danger:        #c53030;
  --color-info-bg:       #e8f1fb;

  /* Choropleth — ColorBrewer "Blues" 5 cấp + cấp 0 riêng */
  --choro-0: #f0f0f0;   /* không có */
  --choro-1: #eff3ff;
  --choro-2: #bdd7e7;
  --choro-3: #6baed6;
  --choro-4: #3182bd;
  --choro-5: #08519c;

  /* Nhãn thương hiệu (xem DATA_SCHEMA §5; màu thực ở config.js) */

  /* Kích thước */
  --sidebar-width: 340px;
  --radius: 8px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px;
  --shadow-card: 0 1px 3px rgba(16,24,40,.12);

  /* Font */
  --font-sans: "Be Vietnam Pro", "Segoe UI", Roboto, "Helvetica Neue", Arial, system-ui, sans-serif;
  --font-size-base: 15px;
}
```

- Font: **Be Vietnam Pro** (Google Fonts, subset `vietnamese,latin`), luôn có dự phòng hệ thống để không vỡ dấu khi mất mạng.
- Nhãn thương hiệu **không dùng sắc xanh dương** để khỏi lẫn với Choropleth; marker có **viền trắng** 2 px để nổi trên nền.
- Không chỉ dùng màu để truyền thông tin: nhãn thương hiệu luôn kèm **chữ**; trạng thái mở/đóng luôn kèm **chữ**.

---

## 3. Choropleth (bản đồ chuyên đề)

| Hạng mục | Quy định |
|---|---|
| Số cấp | **5 cấp** hiển thị = cấp 0 (không có, xám) + **4 cấp động** từ dữ liệu |
| Phân cấp | `classBreaks(values > 0, 4, 'equal')` mặc định; cho phép đổi `'quantile'` nếu dữ liệu đủ lớn. Luôn **khử trùng ngưỡng** và đảm bảo tăng dần |
| Trường hợp biên | Tất cả = 0 → chỉ hiện cấp 0 và thông báo *"Không có nhà sách nào theo bộ lọc hiện tại"*; chỉ 1–3 giá trị khác nhau → giảm số cấp tương ứng, legend chỉ liệt kê cấp có dùng |
| Chế độ | Công tắc **Số lượng ↔ Mật độ (nhà sách/km²)** (FR-M9). Mật độ = số đếm ÷ diện tích (`turf.area`); diện tích thiếu/0 → ô xám, tooltip "—". Cùng cách phân cấp & bảng màu |
| Ranh giới | Viền mỏng `weight: 1`, màu xám đậm `#52606d`, `fillOpacity: 0.65` |
| Hover | Viền dày `weight: 3`, màu `#1f2933`, `bringToFront()`; **tooltip** *"Tên đơn vị — N nhà sách"* (N = 0 vẫn hiển thị "0 nhà sách") |
| Click | `map.fitBounds(bbox của đơn vị)` + áp bộ lọc đơn vị; đơn vị đang chọn có viền nổi; click lại hoặc bấm **Bỏ lọc** để hủy. Khi `pickMode ≠ none` thì **không** lọc (xem §7) |
| Cập nhật | Tô lại + dựng lại Legend mỗi khi bộ lọc thương hiệu/từ khóa/chế độ đổi |
| Legend | Góc **dưới phải**; tiêu đề *"Số nhà sách"* (hoặc *"Mật độ (nhà sách/km²)"* ở chế độ Mật độ — FR-M9); mỗi dòng: ô màu + khoảng (vd. `1 – 3`, `4 – 6`); dòng đầu `0 (không có)` |
| Màu | ColorBrewer Blues — an toàn cho người mù màu, thứ tự sáng → đậm tăng dần |

> Chú thích trên Legend: *"Đếm theo vị trí nhà sách nằm trong ranh giới (Point-in-Polygon)."*

---

## 4. Heatmap

| Hạng mục | Quy định |
|---|---|
| Bật/tắt | Công tắc **độc lập** trong "Lớp bản đồ" (mặc định **tắt**) |
| Điều chỉnh | Thanh trượt **Bán kính** (10–50, mặc định 25) và **Độ mờ/blur** (5–35, mặc định 15); chỉnh xong vẽ lại ngay (debounce nhẹ) |
| Gradient | Xanh lục nhạt → vàng → cam → đỏ (`0.2:'#fee08b', 0.5:'#fdae61', 0.8:'#f46d43', 1.0:'#d73027'`); `minOpacity` 0.35 |
| Dữ liệu | **Cùng** `visibleStores` với marker/danh sách; mỗi điểm cường độ 1 |
| Rỗng | 0 điểm → gỡ lớp, không lỗi |
| Chồng lớp | Khi bật, giảm `fillOpacity` choropleth (0.65 → 0.35) |
| Ghi chú | Tooltip trợ giúp: *"Heatmap thể hiện mật độ cục bộ, không phụ thuộc ranh giới hành chính."* |

---

## 5. Popup nhà sách

```text
┌──────────────────────────────────────────┐
│ Tên nhà sách                             │  ← tiêu đề, đậm
│ [● Tên thương hiệu]                      │  ← nhãn thương hiệu (màu); không có → "Nhà sách độc lập/khác"
│ ──────────────────────────────────────── │
│ 📍 Địa chỉ: …                            │
│ 🕘 Giờ: 08:00 – 21:00   [● Đang mở]      │  ← Đang mở / Đã đóng / Không rõ giờ
│    (ghi chú giờ nếu có)                  │
│ 🏷 Khu vực: Phường …                     │
│ 🏍 Cách điểm bắt đầu: 2,35 km (đường bộ) │  ← luôn là ĐƯỜNG BỘ xe máy
│ ──────────────────────────────────────── │
│ [Chọn làm điểm đi qua]                   │
│ [Đặt làm điểm bắt đầu] [Đặt làm điểm kết thúc]  │
└──────────────────────────────────────────┘
```

**Quy tắc trường dữ liệu**
- Mọi chuỗi **qua `escapeHtml()`**. Trường `null` → văn bản thay thế (`DATA_SCHEMA.md` §6). **Không** được xuất hiện `undefined/null/NaN`.
- **Không** hiển thị nhãn đúng/chưa kiểm chứng của dữ liệu (đã chốt).
- **Khoảng cách luôn là ĐƯỜNG BỘ thực tế tính cho xe máy** (đơn vị `km`, **2 chữ số**, định dạng `vi-VN` → `2,35 km`). **Không bao giờ** hiển thị số đường chim bay:

| Tình huống | Hiển thị |
|---|---|
| Chưa chọn Start | `Chưa chọn điểm bắt đầu` |
| Đã chọn Start, đang tính (chạy nền) | `Đang tính khoảng cách đường bộ…` |
| Đã tính xong | **"2,35 km (đường bộ, xe máy)"** |
| Dịch vụ chỉ đường lỗi/không có đường | `Chưa tính được khoảng cách đường bộ` |
| Đã có lộ trình, nhà sách nằm trong lộ trình | **"Chặng n: 1,80 km · Tích lũy: 5,40 km (đường bộ)"** |
| Lộ trình ở chế độ fallback | `—` (không có số liệu) |

- **Trạng thái mở cửa** theo **giờ của thiết bị** (không xử lý múi giờ, ngày nghỉ/lễ — đã chốt; xem `RULES.md` §4.7): *Đang mở* (xanh) · *Đã đóng* (đỏ) · *Không rõ giờ* (xám). Luôn kèm **chữ**.
- Nút thao tác dùng **delegation sự kiện** (`data-action="set-start"`, …), không dùng `onclick` nội tuyến.
- Bấm *"Chọn làm điểm đi qua"* → thêm vào `stopIds` và đổi nhãn thành *"Bỏ khỏi điểm đi qua"* (bật/tắt). Nếu đã là Start/End: vô hiệu hóa nút tương ứng.
- Popup rộng tối đa ~300 px, không tràn màn hình 360 px.

---

## 6. Bảng điều khiển tìm đường (mục "3. Tìm đường" của sidebar)

```text
3. Tìm đường
  Điểm bắt đầu:  [ Chưa chọn ▾ ]  [📍 Chọn trên bản đồ]   [×]
  Điểm kết thúc: [ Chưa chọn ▾ ]  [📍 Chọn trên bản đồ]   [×]      [⇅ Đổi chỗ]
  ☐ Quay về điểm bắt đầu (khép kín)

  Chế độ điểm đi qua:
   ( ) 1 nhà sách       (•) Nhiều nhà sách       ( ) Tất cả đang hiển thị (n)

  [Danh sách nhà sách có checkbox/radio — theo bộ lọc hiện tại]

  [ Tìm đường ]  [ Xóa lộ trình ]

  Kết quả:
   Thứ tự:  Start → 1. Tên A → 2. Tên B → End
   Tổng quãng đường: 12,40 km · Thời gian ước tính: 28 phút
   ⚠ (cảnh báo nếu fallback / quá nhiều điểm)
   Bảng chặng: # | Đến | km | Tích lũy
   Đường đi tính theo xe máy (đường bộ thực tế)
```

- **Chọn Start/End**: dropdown (liệt kê nhà sách đang hiển thị) **hoặc** nút "Chọn trên bản đồ" (bật `pickMode`; con trỏ đổi thành `crosshair`; thanh gợi ý *"Bấm lên bản đồ để đặt điểm bắt đầu — Esc để hủy"*) **hoặc** nút trong Popup.
- Start/End có thể là **điểm bất kỳ** (không nhất thiết nhà sách); hiển thị là *"Điểm đã chọn (21,0xxx; 105,8xxx)"* làm tròn 4–5 chữ số.
- Marker Start/End: biểu tượng riêng, **kéo thả được** (cập nhật lại); điểm dừng trên bản đồ có **số thứ tự** sau khi có kết quả.
- Chế độ **"1 nhà sách"**: dùng nút radio, chỉ được chọn 1.
- Chế độ **"Tất cả"**: bỏ qua chọn tay; số `n` cập nhật theo bộ lọc; nếu `n > maxStops` → cảnh báo, **không** gọi dịch vụ chỉ đường (xem `ROUTING_SPEC.md`).
- Nút **Tìm đường** bị khóa khi: thiếu Start/End · 0 điểm dừng · đang tải.

---

## 7. Tương tác & thứ tự ưu tiên khi click

| Đối tượng được click | `pickMode = none` | `pickMode = start/end` |
|---|---|---|
| Marker nhà sách | Mở popup | Đặt chính nhà sách đó làm Start/End rồi thoát `pickMode` |
| Đơn vị (polygon) | Lọc + `fitBounds` | **Không** lọc; đặt điểm tại vị trí click |
| Nền bản đồ | — | Đặt điểm tại vị trí click, thoát `pickMode` |
| Phím `Esc` | — | Hủy `pickMode` |

Quy tắc: tại mỗi thời điểm chỉ **một** "chế độ click" hoạt động; trạng thái hiển thị rõ ở sidebar và con trỏ.

---

## 8. Trạng thái giao diện & thông điệp tiếng Việt

> Thông điệp ngắn, nói **chuyện gì xảy ra + làm gì tiếp**; không hiện mã lỗi/stack trace.

| Mã | Tình huống | Loại | Thông điệp |
|---|---|---|---|
| UI-01 | Đang nạp dữ liệu đầu trang | loading | "Đang tải dữ liệu bản đồ…" |
| UI-02 | Mở bằng `file://` | error | "Trang cần chạy qua máy chủ cục bộ. Hãy chạy `python -m http.server 8000` trong thư mục dự án rồi mở http://localhost:8000 (xem README)." |
| UI-03 | Không tải được thư viện (thiếu file trong `assets/vendor/`) | error | "Không tải được thư viện bản đồ. Hãy kiểm tra thư mục assets/vendor (xem README) rồi tải lại trang." |
| UI-04 | Dữ liệu mẫu | warn | "Đang dùng dữ liệu mẫu" |
| UI-05 | Có bản ghi bị loại do lỗi dữ liệu | warn | "{n} nhà sách bị bỏ qua vì dữ liệu chưa hợp lệ (xem Console)." |
| UI-06 | Bộ lọc cho ra 0 nhà sách | info | "Không có nhà sách nào khớp bộ lọc. Hãy thử bỏ bớt bộ lọc." |
| UI-07 | Phường/xã được chọn không có nhà sách | info | "{Tên} chưa có nhà sách nào trong dữ liệu." |
| UI-08 | Chưa chọn điểm bắt đầu/kết thúc | warn | "Hãy chọn điểm bắt đầu và điểm kết thúc trước khi tìm đường." |
| UI-09 | Chưa chọn điểm đi qua | warn | "Hãy chọn ít nhất 1 nhà sách để đi qua." |
| UI-10 | Start trùng End | info | "Điểm bắt đầu trùng điểm kết thúc: lộ trình sẽ đi một vòng khép kín." |
| UI-11 | Điểm dừng trùng Start/End | info | "{Tên} đã là điểm bắt đầu/kết thúc nên được bỏ khỏi danh sách đi qua." |
| UI-12 | Đang gọi dịch vụ chỉ đường | loading | "Đang tìm đường…" (nút khóa, có spinner) |
| UI-13 | Dùng fallback hiển thị | warn | "⚠ Không kết nối được dịch vụ chỉ đường nên chưa tính được đường đi thực tế. Đường nét đứt chỉ **nối thẳng các điểm**, KHÔNG phải đường đi thực tế." (kèm nút **Thử lại**) |
| UI-14 | Quá nhiều điểm dừng | warn | "Bạn đã chọn {n} điểm, vượt giới hạn {max} điểm. Hãy thu hẹp bộ lọc hoặc bỏ bớt điểm." |
| UI-15 | Tìm đường thành công | success | "Đã tìm lộ trình qua {n} nhà sách: {km} km." |
| UI-16 | Lộ trình heuristic (> 9 điểm) | info | "Đây là lộ trình **gần tối ưu** theo quãng đường đường bộ (thuật toán heuristic)." |
| UI-17 | Lộ trình tối ưu chính xác (≤ 9 điểm) | info | "Thứ tự ghé thăm đã được tối ưu theo quãng đường đường bộ." |
| UI-18 | Bộ lọc đổi làm lộ trình cũ không còn hợp lệ | info | "Bộ lọc đã thay đổi nên lộ trình cũ được xóa." |
| UI-19 | Điểm nằm ngoài ranh giới | warn | "{n} nhà sách nằm ngoài ranh giới đã nạp và không được tính vào thống kê phường/xã." |
| UI-20 | Đang tính khoảng cách đường bộ trong Popup | loading | "Đang tính khoảng cách đường bộ…" |
| UI-21 | Không tính được khoảng cách đường bộ | warn | "Chưa tính được khoảng cách đường bộ." |
| UI-22 | Một nhà sách không có đường đi tới (không tìm thấy đường gần điểm) | warn | "Không tìm được đường xe máy tới {Tên}. Hãy bỏ nhà sách này khỏi lộ trình." |

---

## 9. Responsive

| Màn hình | Hành vi |
|---|---|
| ≥ 1024 px | Sidebar cố định bên trái 340 px |
| 1366×768 (laptop) | Không cuộn ngang; legend không che các điều khiển; phần danh sách cuộn bên trong sidebar |
| 768–1023 px | Sidebar 300 px, có nút thu gọn |
| ≤ 767 px | Sidebar thành **ngăn kéo (drawer)** đóng/mở bằng nút ☰; mặc định **đóng** để thấy bản đồ; legend thu nhỏ/có thể thu gọn; popup tối đa ~85% bề rộng |
| Mọi cỡ | Nút/ô chạm ≥ 44 px trên mobile; không dùng chỉ `hover` để truyền thông tin quan trọng (mobile không có hover → tooltip đơn vị cũng hiện khi chạm) |

---

## 10. Khả dụng (a11y) & ngôn ngữ

- `lang="vi"`; mọi `<input>` có `<label>`; nút chỉ có biểu tượng có `aria-label`.
- Thứ tự Tab hợp lý, **viền focus** rõ (`--color-focus-ring`), thông báo trạng thái dùng `role="status"` / `aria-live="polite"`; lỗi dùng `role="alert"`.
- Tương phản chữ/nền ≥ 4,5:1; không dùng màu làm tín hiệu duy nhất.
- Số/đơn vị: `1,25 km`, `28 phút`, `1 giờ 05 phút`; ngày `dd/mm/yyyy`.
- Văn phong: ngắn gọn, xưng hô trung tính, không viết tắt khó hiểu.
