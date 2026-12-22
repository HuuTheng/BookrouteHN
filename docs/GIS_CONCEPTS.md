# GIS_CONCEPTS — Kiến thức GIS & thuật toán dùng trong BookRouteHN

> Mục đích: giúp **hiểu và giải thích được** từng kỹ thuật khi bảo vệ. Mỗi mục theo khung: **Là gì → Dùng ở đâu → Cách hoạt động → Giới hạn**.

---

## 1. Hệ tọa độ WGS84 (EPSG:4326) & GeoJSON

- **Là gì:** WGS84 là hệ tọa độ địa lý toàn cầu (kinh độ λ, vĩ độ φ, đơn vị độ). Mã `EPSG:4326`.
- **Dùng ở đâu:** toàn bộ dữ liệu của dự án; Turf, Valhalla và Leaflet đều làm việc với kinh–vĩ độ này.
- **GeoJSON:** định dạng JSON cho dữ liệu không gian (`Point`, `Polygon`, `MultiPolygon`, `FeatureCollection`). **Thứ tự: `[kinh độ, vĩ độ]`.**
- **Bẫy:** Leaflet dùng `[vĩ độ, kinh độ]`. Hà Nội ≈ vĩ độ 21°, kinh độ 105,8° → nếu đảo, điểm rơi ra ngoài lãnh thổ.
- **Hiển thị trên bản đồ web:** tile OSM dùng phép chiếu **Web Mercator (EPSG:3857)**, Leaflet tự chiếu từ 4326 → 3857; **tính toán** của ta vẫn ở 4326.
- **Giới hạn:** Web Mercator làm méo diện tích khi xa xích đạo; ta không tính diện tích trên mặt phẳng chiếu mà dùng `turf.area` (tính trên mặt cầu/elipsoid xấp xỉ).

---

## 2. Point-in-Polygon (PIP) — đếm nhà sách theo đơn vị

- **Là gì:** kiểm tra một điểm có nằm trong đa giác hay không.
- **Dùng ở đâu:** `assignUnits` → gán từng nhà sách vào đơn vị thống kê → `countByUnit`.
- **Cách hoạt động — thuật toán tia (ray casting):**
  1. Từ điểm cần kiểm, bắn một tia theo hướng bất kỳ (thường nằm ngang).
  2. Đếm số lần tia cắt các cạnh của đa giác.
  3. **Số lần lẻ → điểm ở trong; chẵn → ở ngoài.**
  - `MultiPolygon`: điểm thuộc đơn vị nếu nằm trong **ít nhất một** mảnh. Polygon có **lỗ** (hole): nằm trong vòng ngoài **và không** nằm trong lỗ.
- **Triển khai:** `turf.booleanPointInPolygon(point, polygon)`.
- **Tối ưu:** lọc nhanh bằng **bbox** (hộp bao) của từng đơn vị trước khi chạy PIP — loại ngay điểm nằm ngoài hộp. Độ phức tạp ≈ O(số điểm × tổng số đỉnh của đơn vị khả dĩ).
- **Điểm nằm trên biên:** Turf mặc định coi là "nằm trong" → có thể khớp **cả hai** đơn vị kề nhau. **Quy tắc của ta:** *first-match-wins* — mỗi điểm chỉ gán cho **một** đơn vị; không khớp đơn vị nào → "ngoài ranh giới". Nhờ đó luôn có `Σ đếm + ngoài = tổng điểm`.
- **Giới hạn:** độ chính xác phụ thuộc ranh giới (đã đơn giản hóa có thể lệch vài chục mét), và độ chính xác tọa độ nhà sách.

---

## 3. Khoảng cách trắc địa Haversine (CHỈ DÙNG NỘI BỘ)

- **Là gì:** khoảng cách ngắn nhất **trên mặt cầu** giữa hai điểm kinh–vĩ độ (cung tròn lớn), còn gọi là "đường chim bay".
- **Dùng ở đâu trong dự án:** **chỉ nội bộ** — loại điểm trùng (< ~5 m), kiểm tra tọa độ có hợp lý, unit test. **Không** dùng làm số liệu hiển thị và **không** dùng để xếp thứ tự ghé thăm (đã chốt: mọi khoảng cách là **đường bộ xe máy** từ dịch vụ chỉ đường).
- **Công thức** (φ vĩ độ, λ kinh độ, đơn vị **radian**, R ≈ 6371,0088 km):

```text
Δφ = φ2 − φ1 ;  Δλ = λ2 − λ1
a  = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
c  = 2 · atan2(√a, √(1 − a))
d  = R · c
```
- **Kiểm tra nhanh:** 1° vĩ độ ≈ R·π/180 ≈ **111,19 km** (dùng làm unit test).
- **Vì sao không dùng Euclid trên độ?** 1° kinh độ ngắn dần khi lên vĩ độ cao (≈ cos φ).
- **Vì sao không hiển thị cho người dùng?** Đường chim bay luôn ≤ đường bộ và bỏ qua sông, đường một chiều, cầu — dễ gây hiểu sai quãng đường thật. Đây là lý do dự án dùng **ma trận khoảng cách đường bộ**.

---

## 4. Bản đồ chuyên đề (Choropleth)

- **Là gì:** tô màu từng vùng theo giá trị thống kê (ở đây: số nhà sách).
- **Nguyên tắc cartography:**
  - Dùng **thang màu tuần tự** (sáng → đậm) cho đại lượng tăng dần; ColorBrewer "Blues" an toàn cho người mù màu.
  - **Phân cấp (classification):** gom giá trị liên tục thành vài lớp:
    - *Khoảng đều (equal interval):* chia khoảng giá trị thành các phần bằng nhau — dễ giải thích, nhưng dữ liệu lệch sẽ dồn vào 1–2 lớp.
    - *Phân vị (quantile):* mỗi lớp chứa số đơn vị xấp xỉ bằng nhau — nhìn "đẹp" nhưng có thể gom các giá trị rất khác nhau vào một lớp.
    - *Ngắt tự nhiên (Jenks):* tối thiểu hóa phương sai trong lớp — hay nhưng khó giải thích hơn.
  - **Cấp 0 riêng** để phân biệt "không có" với "ít".
- **Dùng ở đâu:** `classBreaks`, `classOf`, `renderChoropleth`, Legend.
- **Cảnh báo học thuật — dùng số đếm thô hay mật độ?** Đơn vị lớn thường có nhiều nhà sách hơn chỉ vì **diện tích lớn**. Bản đồ chuyên đề đúng nguyên tắc nên dùng đại lượng **chuẩn hóa** (nhà sách/km², hoặc/100 000 dân). Dự án cho **chuyển đổi Số lượng ↔ Mật độ (nhà sách/km²)** (FR-M9); diện tích tính bằng `turf.area`.
- **MAUP (Modifiable Areal Unit Problem):** kết quả thống kê thay đổi khi đổi cách chia vùng (phường/xã cũ → phường/xã mới). Nêu khi bàn về hạn chế.

---

## 5. Heatmap (bản đồ nhiệt)

- **Là gì:** hiển thị **mật độ điểm** bằng độ nóng của màu, không phụ thuộc ranh giới hành chính.
- **Cách hoạt động (leaflet.heat):** mỗi điểm "tỏa" một vòng nhòe (kernel) bán kính `radius`, làm mờ `blur`; các vòng chồng nhau cộng dồn cường độ → vùng dày điểm nóng hơn. Tương tự ước lượng mật độ hạt nhân (KDE) đơn giản.
- **Tham số:** `radius` (độ rộng ảnh hưởng, đơn vị pixel — đổi theo zoom nên nhìn khác ở mỗi mức zoom), `blur` (độ mềm), `gradient`, `max/minOpacity`.
- **Choropleth vs Heatmap:**

| | Choropleth | Heatmap |
|---|---|---|
| Đơn vị | Vùng hành chính | Liên tục, theo vị trí điểm |
| Câu hỏi trả lời | "Phường/xã nào nhiều?" | "Tập trung ở đâu?" |
| Hạn chế | MAUP, phụ thuộc cách chia vùng | Phụ thuộc zoom/bán kính, khó đọc số liệu chính xác |

---

## 6. Bài toán tìm thứ tự ghé thăm (TSP đường mở)

- **Phát biểu:** cho điểm đầu S, điểm cuối E và n điểm dừng; tìm thứ tự ghé thăm mọi điểm **đúng một lần** sao cho tổng quãng đường nhỏ nhất.
- **Độ khó:** NP-khó; số thứ tự khả dĩ = n! (9! = 362 880; 20! ≈ 2,4×10¹⁸).
- **Chiến lược của dự án:**

| n | Thuật toán | Tính chất |
|---|---|---|
| ≤ 9 | **Vét cạn** + cắt tỉa | **Tối ưu** theo ma trận khoảng cách |
| > 9 | **Nearest Neighbor + 2-opt** | **Gần tối ưu**, nhanh |

### 6.1 Nearest Neighbor (láng giềng gần nhất)
Từ điểm hiện tại luôn đi tới điểm **chưa thăm gần nhất**. O(n²). Đơn giản nhưng "tham lam": có thể bỏ sót đường đi tổng thể tốt (thường kém tối ưu ~15–25%).

### 6.2 2-opt
Lấy một lộ trình, thử **đảo ngược một đoạn** liên tiếp; nếu tổng quãng đường giảm thì giữ. Lặp tới khi không còn cải thiện (tối ưu **cục bộ**).
- Về trực giác: hai cạnh **bắt chéo** nhau luôn có thể gỡ ra để ngắn hơn.
- Với **đường mở đầu–cuối cố định**: chỉ đảo đoạn nằm **giữa**, không đảo S/E.
- Với ma trận **bất đối xứng** (đường một chiều): phải tính lại toàn bộ chi phí sau khi đảo.
- **Kết luận để nói khi bảo vệ:** NN+2-opt cho kết quả tốt nhưng **không đảm bảo tối ưu** → UI ghi "gần tối ưu"; dự án đã **đo** chênh lệch so với vét cạn ở n nhỏ.

### 6.3 Tối ưu theo gì?
Theo **quãng đường đường bộ xe máy** giữa mọi cặp điểm (ma trận lấy từ dịch vụ chỉ đường). Ma trận này có thể **bất đối xứng** (đường một chiều: đi từ A đến B khác B đến A), nên 2-opt phải tính lại toàn bộ chi phí sau mỗi lần đảo đoạn. Haversine **không** dùng cho mục đích này.

---

## 7. Dịch vụ chỉ đường đường bộ (Valhalla; OSRM là phương án khác)

- **Là gì:** máy tìm đường mã nguồn mở chạy trên dữ liệu OpenStreetMap. Dự án dùng **Valhalla** (máy chủ demo công khai) vì có hồ sơ **xe máy** (`motorcycle`, `motor_scooter`); máy chủ demo của OSRM chỉ có hồ sơ ô tô.
- **Cách hoạt động (ý chính):** mạng lưới đường được biến thành **đồ thị** (giao lộ = đỉnh, đoạn đường = cạnh có chi phí tùy phương tiện); dịch vụ tìm đường chi phí nhỏ nhất bằng các kỹ thuật tăng tốc trên đồ thị.
- **Dịch vụ dùng:** `route` (đường đi qua nhiều điểm), `sources_to_targets` (ma trận khoảng cách/thời gian giữa nhiều điểm).
- **Hồ sơ phương tiện (costing):** quy định đường nào xe được đi và chi phí ra sao — dựa trên **thẻ OSM** (quyền đi của xe máy, loại đường, một chiều…).
- **Snapping:** tọa độ được "hít" vào đoạn đường gần nhất → có thể lệch vài mét.
- **Hình học trả về:** chuỗi nén (polyline độ chính xác 6) → giải mã thành danh sách `[lat, lng]`.
- **Giới hạn:** máy chủ demo dùng chung (giới hạn tốc độ/số điểm, không cam kết ổn định); không tính kẹt xe; hồ sơ xe máy phụ thuộc chất lượng dữ liệu OSM tại Hà Nội.

---

## 8. Ngôn ngữ/kỹ thuật phía client

- **Leaflet:** thư viện bản đồ web nhẹ: lớp tile, marker, polygon, popup, control.
- **Turf.js:** bộ hàm GIS phía client: `booleanPointInPolygon`, `distance`, `bbox`, `area`, `kinks`…
- **Vì sao không PostGIS/GeoServer?** Dữ liệu nhỏ (vài trăm điểm), mục tiêu gọn nhẹ, dễ demo; xử lý phía client đủ nhanh. Đổi lại: không truy vấn không gian trên dữ liệu lớn, không chỉnh sửa nhiều người dùng.

---

## 9. Bảng thuật ngữ

| Thuật ngữ | Giải thích ngắn |
|---|---|
| Feature / FeatureCollection | Một đối tượng địa lý / tập hợp các đối tượng trong GeoJSON |
| bbox | Hộp bao (min/max kinh–vĩ) của một đối tượng |
| fitBounds | Hàm Leaflet đưa bản đồ về khung nhìn vừa khít một hộp bao |
| Basemap | Bản đồ nền (OSM) |
| Layer | Lớp dữ liệu hiển thị chồng lên nền |
| Tile | Mảnh ảnh bản đồ vuông 256×256 px tải theo mức zoom |
| Dòng bản quyền dữ liệu | Dòng "© OpenStreetMap contributors" bắt buộc theo giấy phép ODbL |
| ODbL | Giấy phép cơ sở dữ liệu mở của OSM (giữ dòng bản quyền + chia sẻ tương tự) |
| Snapping | Hút điểm vào đường gần nhất |
| Costing | Hồ sơ phương tiện của dịch vụ chỉ đường (xe máy, ô tô…) |
| Ma trận khoảng cách | Bảng quãng đường giữa mọi cặp điểm, đầu vào của thuật toán tối ưu |
| Heuristic | Thuật toán cho lời giải tốt nhưng không đảm bảo tối ưu |
| MAUP | Vấn đề đơn vị không gian có thể thay đổi — kết quả phụ thuộc cách chia vùng |
