# DATA_SCHEMA — Đặc tả dữ liệu BookRouteHN

> Vị trí chính thức: `data/DATA_SCHEMA.md` (đang để tạm trong `docs/`).

## 1. Tổng quan & hệ tọa độ

| Mục | Quy định |
|---|---|
| Hệ tọa độ | **WGS84 — `EPSG:4326`** (kinh–vĩ độ, đơn vị độ) |
| Thứ tự tọa độ trong GeoJSON | **`[longitude, latitude]`** (kinh độ trước) — cảnh giác khi chuyển sang Leaflet (`[lat, lng]`) |
| Định dạng | GeoJSON (RFC 7946), **UTF-8**, chuẩn hóa Unicode **NFC** |
| Số chữ số thập phân | 5–6 chữ số (≈ 1 m – 10 cm) |
| Đơn vị thống kê | **126 phường/xã của Hà Nội (hiện hành từ 01/07/2025)**. Tên trường vẫn là `district_*` để đúng schema gốc, nhưng **ý nghĩa là phường/xã** |
| Phạm vi đối tượng | **Nhà sách nói chung** (nơi bán sách), không giới hạn ở nhà xuất bản |

---

## 2. `data/hanoi_districts.geojson` — ranh giới 126 phường/xã

`FeatureCollection` gồm **126 Feature**, `geometry` là `Polygon` hoặc `MultiPolygon`.

### 2.1 Thuộc tính mỗi Feature

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `district_id` | string | ✔ | Mã đơn vị hành chính cấp xã (ưu tiên **mã chính thức** theo danh mục mã số đơn vị hành chính cấp xã của Hà Nội, Phụ lục II Quyết định 19/2025/QĐ-TTg). **Duy nhất**; khớp `district_id` trong `bookstores.geojson` |
| `district_name` | string | ✔ | Tên hiển thị có dấu, vd. "Phường Hoàn Kiếm", "Xã Đại Thanh" |
| `unit_type` | string | ✘ | `phuong` hoặc `xa` (kỳ vọng: 51 phường + 75 xã) |

### 2.2 Metadata (thành viên ngoại lai ở cấp `FeatureCollection`)

```json
{
  "type": "FeatureCollection",
  "metadata": {
    "boundary_version": "126-xa-phuong-2025",
    "source": "<tên nguồn + URL>",
    "retrieved_at": "<YYYY-MM-DD>",
    "license": "<giấy phép của nguồn>",
    "notes": "<đã đơn giản hóa bằng mapshaper mức ... | cách dựng ranh giới>"
  },
  "features": [ ... ]
}
```

### 2.3 ⚠️ Nguồn ranh giới 126 phường/xã — RỦI RO CẦN BIẾT

- Từ **01/07/2025** cấp quận/huyện đã bị bãi bỏ; Hà Nội có **126 đơn vị cấp xã (51 phường + 75 xã)**.
- **Hồ sơ/bản đồ địa giới số chính thức của 126 đơn vị này đang được thành phố lập mới/hoàn thiện trong năm 2026** → có thể **chưa có** bộ dữ liệu GeoJSON chính thức tải về tự do. Vì vậy phải coi mọi nguồn dưới đây là **ứng viên, cần kiểm chứng** ở `P1-T1`:

| Ưu tiên | Nguồn ứng viên | Cách dùng | Lưu ý |
|---|---|---|---|
| 1 | Bộ dữ liệu cộng đồng **`vietnamese-provinces-database`** (GitHub, mục *releases*): có GeoJSON cho **3.321 xã/phường** cả nước kèm mã tỉnh | Tải gói GeoJSON, lọc các ward thuộc **Hà Nội**, ghép thành 1 file | Chưa kiểm chứng độ chính xác & giấy phép → kiểm tra số lượng = **126**, so sánh vị trí vài phường bằng mắt |
| 2 | **OpenStreetMap** (nếu cộng đồng đã cập nhật ranh giới xã/phường mới của Hà Nội) | Tải qua Overpass Turbo (`boundary=administrative`, cấp xã/phường) | Có thể chưa cập nhật đủ; giấy phép **ODbL** |
| 3 | **Tự dựng** từ ranh giới phường/xã cũ + bảng sáp nhập (Nghị quyết 1656/NQ-UBTVQH15) bằng QGIS (*Dissolve*) | Gộp nguyên các đơn vị cũ thành đơn vị mới | Chỉ **xấp xỉ**: một số phường mới chỉ lấy **một phần diện tích** của phường cũ |
| 4 | Cổng tra cứu của Nhà xuất bản Tài nguyên – Môi trường và Bản đồ Việt Nam (`sapnhap.bando.com.vn`) | Tra cứu/đối chiếu | Chưa rõ có cho tải dữ liệu vector không |

**Phương án dự phòng nếu không có nguồn đủ tốt (cần bạn đồng ý trước khi dùng):** quay về **30 quận/huyện/thị xã trước 01/07/2025** (ghi rõ `boundary_version`).

### 2.4 Yêu cầu kỹ thuật
- Đúng **126 Feature**, `district_id` duy nhất, đủ `district_name` (`TC-DATA-15`).
- Polygon **đóng vòng**, không tự cắt (`turf.kinks`); không để hở/chồng lấn đáng kể.
- Kích thước ≤ ~2 MB sau đơn giản hóa (§10).

---

## 3. `data/bookstores.geojson` — nhà sách

`FeatureCollection` các `Feature` có `geometry` là **`Point`** `[longitude, latitude]`.

### 3.1 Thuộc tính (properties)

| Trường | Kiểu | Bắt buộc | Quy tắc |
|---|---|---|---|
| `id` | string | ✔ | Duy nhất, bất biến: `bk_001`, `bk_002`… |
| `name` | string | ✔ | Tên nhà sách; bản mẫu có tiền tố `[MẪU]`; thiếu tên trong nguồn → `"Nhà sách (chưa rõ tên)"` |
| `brand` | string \| null | ✔ | **Thương hiệu/hệ thống** (chuỗi nhà sách). `null` = nhà sách độc lập/chưa rõ. *(Thay cho trường `publisher` của prompt gốc, vì phạm vi đã đổi sang nhà sách nói chung)* |
| `district_id` | string \| null | ✔ | Khớp ranh giới. Chỉ để **đối chiếu**; số đếm dùng kết quả Point-in-Polygon |
| `district_name` | string \| null | ✔ | Tên phường/xã tương ứng |
| `address` | string \| null | ✔ | Địa chỉ có nguồn; chưa biết → `null` |
| `open_time` | string \| null | ✔ | `"HH:mm"` 24 giờ; chưa biết → `null` |
| `close_time` | string \| null | ✔ | `"HH:mm"` (cho phép `"24:00"`) |
| `hours_note` | string \| null | ✔ | Ghi chú giờ (vd. chuỗi `opening_hours` gốc của OSM) |
| `data_status` | enum | ✔ | `verified` · `unverified` · `sample_mock` (§4) |
| `source` | string | ✔ | Nguồn cụ thể, vd. `"OpenStreetMap node/123456 (tải 2026-12-21)"`; bản mẫu: `"sample_mock"` |

**Trường tùy chọn:** `phone`, `website`, `osm_id` (`node/123`), `collected_at` (`YYYY-MM-DD`), `notes` (ghi chú nội bộ, không hiển thị).

> Giờ mở cửa chỉ lưu **một cặp** `open_time`/`close_time` (giờ thông thường); ngày nghỉ/lễ không xử lý. Chi tiết gốc để trong `hours_note`.

### 3.2 Ví dụ Feature (BẢN MẪU — không phải dữ liệu thật)

```json
{
  "type": "Feature",
  "geometry": { "type": "Point", "coordinates": [105.85, 21.03] },
  "properties": {
    "id": "bk_001",
    "name": "[MẪU] Nhà sách 001",
    "brand": null,
    "district_id": null,
    "district_name": null,
    "address": "Địa chỉ mẫu — không có thật",
    "open_time": "08:00",
    "close_time": "21:00",
    "hours_note": "Giờ mẫu — không có thật",
    "data_status": "sample_mock",
    "source": "sample_mock"
  }
}
```

---

## 4. Quy tắc `data_status`

| Giá trị | Ý nghĩa | Hiển thị trên UI |
|---|---|---|
| `verified` | Đã kiểm chứng (thực địa hoặc đối chiếu ≥ 2 nguồn) | **Không** hiển thị gì |
| `unverified` | Có nguồn thật (vd. OSM) nhưng chưa kiểm chứng | **Không** hiển thị gì *(chỉ lưu để nhóm dự án biết nếu có sai)* |
| `sample_mock` | Dữ liệu mẫu để thử giao diện | Banner **"Đang dùng dữ liệu mẫu"** (chỉ khi còn bản ghi mẫu) |

Quy tắc cứng:
1. **Giao diện không hiển thị độ tin cậy** của dữ liệu thật (đã chốt) — nhưng vẫn phải làm dữ liệu **đúng nhất có thể** và ghi `source`.
2. Bản ghi `sample_mock` không được có địa chỉ/giờ trông như thật.
3. Chỉ chủ dự án được đổi `sample_mock` → `unverified/verified`.

---

## 5. Thương hiệu (trường `brand`) & bộ lọc

- Danh mục **không viết tay**: được **dựng tự động từ dữ liệu** (`buildBrandCatalog`).
- Quy tắc mặc định (đặt trong `config.js`): thương hiệu có **≥ `BRAND_MIN_STORES` = 3** nhà sách (tối đa **6** thương hiệu) được tách thành mục lọc riêng + màu riêng; phần còn lại và `brand = null` gộp vào **"Nhà sách khác/độc lập"** (màu xám).
- Chuẩn hóa tên thương hiệu (cùng một chuỗi viết khác nhau) làm **một lần** khi nhập dữ liệu — lập bảng ánh xạ trong lúc xử lý (vd. cùng thương hiệu viết hoa/thường khác nhau, có/không dấu).
- Bảng màu đề xuất (không dùng xanh dương để khỏi lẫn Choropleth): `#D55E00`, `#009E73`, `#E69F00`, `#CC79A7`, `#7B3294`, `#A0522D`; nhóm "khác": `#666666`.

---

## 6. Quy tắc `null`, định dạng & hiển thị

- Chưa biết = `null` (không dùng `""`, `"N/A"`).
- UI không in `null/undefined/NaN`; dùng văn bản thay thế:

| Trường | Hiển thị khi `null` |
|---|---|
| `address` | "Chưa có thông tin địa chỉ" |
| `open_time`/`close_time` | "Chưa có thông tin giờ mở cửa" (trạng thái *Không rõ giờ*) |
| `hours_note` | (ẩn dòng) |
| `district_name` | "Chưa xác định" |
| `brand` | "Nhà sách độc lập/khác" |

- Chuẩn hóa khi nạp: `trim()`, `normalize('NFC')`, `''` → `null`.

---

## 7. Cách thu thập dữ liệu thật (bạn chưa có dữ liệu → làm theo các bước này)

### 7.1 Nguồn chính: OpenStreetMap (miễn phí, có tọa độ)
Nhà sách trong OSM có thẻ `shop=books`. Dùng **Overpass Turbo** (`overpass-turbo.eu`):

1. Mở trang, dán truy vấn (**mẫu — cần chạy thử/điều chỉnh**):
```text
[out:json][timeout:90];
{{geocodeArea:Hà Nội}}->.hn;
(
  node["shop"="books"](area.hn);
  way["shop"="books"](area.hn);
  relation["shop"="books"](area.hn);
);
out center tags;
```
2. Bấm **Run** → kiểm tra số kết quả và bản đồ có nằm trong Hà Nội không.
3. **Export → GeoJSON** (tải về). Nếu có đối tượng dạng vùng (Polygon) → chuyển về **điểm** (centroid) bằng QGIS hoặc `turf.centroid`.
4. Đưa file/bảng này cho AI (hoặc tự làm) để **chuyển sang đúng schema §3** (bảng ánh xạ bên dưới).

### 7.2 Ánh xạ thẻ OSM → schema
| Thẻ OSM | Trường | Ghi chú |
|---|---|---|
| `name` | `name` | Thiếu → `"Nhà sách (chưa rõ tên)"` |
| `brand` (hoặc `operator`) | `brand` | Chuẩn hóa tên (§5); thiếu → `null` |
| `addr:housenumber` + `addr:street` + `addr:suburb`/`addr:subdistrict`/`addr:city` | `address` | Ghép các phần **có**; không có phần nào → `null` (không đoán) |
| `opening_hours` | `hours_note` (nguyên văn) | Nếu có dạng đơn giản mỗi ngày như `08:00-21:00` hoặc `Mo-Su 08:00-21:00` → điền `open_time`/`close_time`; còn lại để `null` |
| `phone` / `contact:phone`, `website` / `contact:website` | `phone`, `website` | Tùy chọn |
| `@id` (vd. `node/123`) | `osm_id` | |
| — | `data_status` | `unverified` |
| — | `source` | `"OpenStreetMap <osm_id> (tải <ngày>)"` |
| — | `id` | Gán `bk_001…` theo thứ tự |

### 7.3 Nguồn bổ sung (hợp lệ)
- Website/fanpage **chính thức** của các chuỗi nhà sách (trang "hệ thống cửa hàng") — để **đối chiếu/bổ sung** địa chỉ, giờ mở cửa.
- Khảo sát thực địa của bạn (ghi `collected_at`).
- **Không** scrape hàng loạt Google Maps/Facebook (vi phạm điều khoản). Tra cứu thủ công để đối chiếu thì được.

### 7.4 Kỳ vọng thực tế & rủi ro
- Dữ liệu OSM **thường thiếu** địa chỉ/giờ mở cửa và có thể **chưa đầy đủ** → giao diện sẽ có nhiều dòng "Chưa có thông tin…". Có thể bổ sung thủ công cho các nhà sách quan trọng.
- Nếu số điểm quá ít (vài chục) thì choropleth theo **126** phường/xã sẽ rất nhiều ô bằng 0 → cân nhắc thêm chế độ xem cộng dồn (xem câu hỏi mở trong phản hồi của AI).

### 7.5 Quy trình kiểm tra
1. Chạy `tests/data_check.html`; sửa mọi lỗi `error`, xem xét mọi `warn`.
2. Mở thử vài chục điểm trên bản đồ, đối chiếu mắt thường (vị trí có đúng phố/khu vực).
3. Commit kèm ghi chú nguồn & ngày tải.

---

## 8. Dữ liệu mẫu & cách thay bằng dữ liệu thật

**Khi chưa có dữ liệu thật** (để dựng giao diện ở Phase 2–4): tạo ≈ 30–60 bản ghi `sample_mock` đặt **bên trong** các phường/xã, rải đều; tên `[MẪU] Nhà sách 001…`; địa chỉ/giờ đúng chuỗi mẫu §3.2; chừa ≥ 1 phường/xã có 0 nhà sách.

**Thay bằng dữ liệu thật:**
1. Sao lưu `bookstores.geojson` cũ (commit Git).
2. Thay toàn bộ bằng dữ liệu theo §3, `data_status` = `unverified`/`verified`.
3. Đảm bảo **không còn** `sample_mock` (banner tự mất).
4. Chạy `tests/data_check.html` → mọi `TC-DATA-*` **PASS**.
5. Cập nhật `README.md` §6 và §11 bên dưới.

> Các trường hợp biên (điểm ngoài ranh giới, điểm trên biên, tên chứa HTML…) **không** đưa vào `bookstores.geojson`; chúng nằm trong dữ liệu thử nội tuyến của `tests/data_check.html`.

---

## 9. Nguồn & giấy phép dữ liệu

| Dữ liệu | Nguồn dự kiến | Yêu cầu |
|---|---|---|
| Nền bản đồ | OpenStreetMap tiles | Giữ dòng bản quyền **© OpenStreetMap contributors** do Leaflet hiển thị ở góc bản đồ (**yêu cầu của giấy phép dữ liệu**, không phải ghi tên người làm); dùng ở mức nhẹ |
| Ranh giới 126 phường/xã | `[điền sau P1-T1]` | Theo giấy phép của nguồn (nếu từ OSM: **ODbL**) |
| Nhà sách | OpenStreetMap (+ nguồn bổ sung) | **ODbL** |
| Đường đi | Valhalla (demo FOSSGIS) trên dữ liệu OSM | Fair-use của máy chủ demo |

## 10. Hiệu năng & đơn giản hóa ranh giới

- Ranh giới tải về thường **rất chi tiết** (vài MB đến vài chục MB) → dùng **mapshaper** (*Simplify*, bật bảo toàn topology/"prevent shape removal"), thử giữ ~5–15% đỉnh, kiểm tra bằng mắt ở zoom 10–14 (không hở/chồng lấn).
- Làm tròn tọa độ còn 5–6 chữ số; ghi mức đơn giản hóa vào `metadata.notes`.
- Đơn giản hóa làm ranh giới lệch nhẹ → điểm sát biên có thể sang phường bên cạnh; chấp nhận được cho đồ án.

## 11. Lịch sử dữ liệu

| Ngày | Thay đổi |
|---|---|
| `[YYYY-MM-DD]` | Khởi tạo schema (phiên bản nhà sách + 126 phường/xã) |
