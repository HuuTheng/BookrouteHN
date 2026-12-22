# ARCHITECTURE — Kiến trúc BookRouteHN

## 1. Cấu trúc thư mục (cố định)

Không tự ý tạo thêm thư mục/file ngoài cây này.

```text
BookRouteHN/
├── index.html                    # Giao diện chính của WebGIS
├── README.md                     # Giới thiệu, cách chạy, nguồn dữ liệu, giải thích GIS
├── AI_GUIDELINES.md              # Giới hạn & prompt chuẩn cho mọi AI
├── docs/
│   ├── ROADMAP.md                # Lộ trình
│   ├── RULES.md                  # Quy chuẩn code/dữ liệu/UI/Git
│   ├── TASKS.md                  # Task theo Phase
│   ├── TESTING.md                # Kịch bản kiểm thử
│   ├── PROJECT_SPEC.md           # (bổ sung) Đặc tả yêu cầu & quyết định đã chốt
│   ├── ARCHITECTURE.md           # (bổ sung) File này
│   ├── UI_UX_SPEC.md             # (bổ sung) Đặc tả giao diện
│   ├── ROUTING_SPEC.md           # (bổ sung) Đặc tả chỉ đường & thuật toán
│   ├── GIS_CONCEPTS.md           # (bổ sung) Kiến thức GIS để bảo vệ
│   ├── DEFENSE_PREP.md           # (bổ sung) Chuẩn bị bảo vệ
│   └── REVIEW_NOTES.md           # (bổ sung) Nhật ký quyết định
├── data/
│   ├── hanoi_districts.geojson   # Ranh giới 126 phường/xã (Polygon/MultiPolygon)
│   ├── bookstores.geojson        # Nhà sách (Point + properties)
│   └── DATA_SCHEMA.md            # Đặc tả dữ liệu
├── assets/
│   ├── css/
│   │   ├── variables.css         # Màu, font, spacing
│   │   └── style.css             # Layout sidebar, map, legend, popup, responsive
│   ├── icons/                    # Icon ghim (nếu dùng icon tùy chỉnh)
│   └── vendor/                   # (bổ sung — đã chốt D7) thư viện chép về máy
│       ├── leaflet/              #   leaflet.js, leaflet.css, images/, LICENSE
│       ├── leaflet.heat/         #   leaflet-heat.js, LICENSE
│       └── turf/                 #   turf.min.js, LICENSE
├── js/
│   ├── config.js                 # Hằng số cấu hình
│   ├── dataLoader.js             # Đọc, kiểm tra, chuẩn hóa GeoJSON; dựng danh mục thương hiệu
│   ├── spatialAnalysis.js        # PIP, đếm theo đơn vị, diện tích/mật độ, phân cấp
│   ├── mapLayers.js              # Leaflet: nền, choropleth, heatmap, marker, popup, lộ trình
│   ├── routing.js                # Ma trận đường bộ, sắp thứ tự, vẽ tuyến, khoảng cách từ Start
│   ├── uiController.js           # Sidebar, bộ lọc, chọn Start/End, danh sách
│   └── app.js                    # Entry point, giữ state, nối các module
└── tests/
    └── data_check.html           # Kiểm tra dữ liệu + test hàm thuần
```

> Trong giai đoạn soạn thảo, `README.md`, `AI_GUIDELINES.md`, `DATA_SCHEMA.md` nằm tạm trong `docs/` — xem `REVIEW_NOTES.md` §1.
> Mục đánh dấu *(bổ sung)* là phần **thêm mới** so với cấu trúc gốc.

---

## 2. Cách nạp thư viện (quan trọng)

Leaflet, leaflet.heat và Turf (bản browser) là **UMD/global**: chúng gắn `L` và `turf` vào `window`, **không** `import` được trong ES Module. Do đó:

- Nạp bằng `<script>` **thường**, **trước** `<script type="module">`; script `module` luôn chạy sau → `L` và `turf` đã sẵn sàng.
- `leaflet.heat` phải nạp **sau** Leaflet.
- Thư viện nằm trong **`assets/vendor/`** (chép về máy, không phụ thuộc CDN); phiên bản ghim: Leaflet **1.9.4**, leaflet.heat **0.2.0**, Turf **6.5.0**.
- `leaflet.css` phải nằm cạnh thư mục `images/` (Leaflet tìm icon theo đường dẫn tương đối).

```html
<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BookRouteHN — WebGIS nhà sách tại Hà Nội</title>
  <link rel="stylesheet" href="assets/vendor/leaflet/leaflet.css">
  <link rel="stylesheet" href="assets/css/variables.css">
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
  <!-- sidebar + #map … -->
  <script src="assets/vendor/leaflet/leaflet.js"></script>
  <script src="assets/vendor/leaflet.heat/leaflet-heat.js"></script>
  <script src="assets/vendor/turf/turf.min.js"></script>
  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- Cách lấy file: xem `README.md` §5 (mục *Chép thư viện về máy*).
- Chỉ **thư viện** chạy cục bộ; **nền bản đồ OSM** và **dịch vụ chỉ đường** vẫn cần Internet.
- Trong module, truy cập qua `window.L` / `window.turf` và **kiểm tra tồn tại** — nếu thiếu, hiện lỗi thân thiện (UI-03).

---

## 3. Phân tầng & trách nhiệm module

```text
              ┌────────────────────────── app.js ──────────────────────────┐
              │  giữ state · điều phối · pipeline render                    │
              └───────┬───────────────┬───────────────┬──────────────┬──────┘
                      │               │               │              │
              dataLoader.js   spatialAnalysis.js   mapLayers.js   uiController.js
              (I/O, kiểm tra)  (hàm THUẦN, Turf)   (Leaflet/DOM    (DOM sidebar)
                                      ▲             bản đồ)             │
                                      │                                 │
                                  routing.js ◄──────────────────────────┘
                       (thuật toán + dịch vụ chỉ đường)
                      config.js  ◄── dùng chung (hằng số)
```

| Module | Được phép | Không được phép |
|---|---|---|
| `config.js` | Xuất hằng số | Có logic/side-effect |
| `dataLoader.js` | `fetch`, kiểm tra, chuẩn hóa | Chạm DOM/Leaflet |
| `spatialAnalysis.js` | Hàm **thuần** (cùng input → cùng output), dùng Turf | Chạm DOM, Leaflet, `fetch` |
| `mapLayers.js` | Mọi thao tác Leaflet | Tính toán GIS nặng, đọc state toàn cục |
| `routing.js` | Thuật toán thuần + `fetch` dịch vụ chỉ đường | Chạm DOM/Leaflet |
| `uiController.js` | DOM sidebar, sự kiện UI | Chạm Leaflet trực tiếp |
| `app.js` | Giữ state; gọi các module | Chứa công thức GIS |

Hàm thuần dễ kiểm thử trong `tests/data_check.html` và dễ giải thích khi bảo vệ.

---

## 4. Hợp đồng hàm (giao diện công khai của từng module)

> Chữ ký dưới đây là **hợp đồng** để các task độc lập không lệch nhau. Có thể thêm tham số tùy chọn, **không đổi tên/ý nghĩa** khi chưa cập nhật tài liệu này.

```js
// ───────── config.js ─────────
export const HANOI_CENTER_LATLNG = [21.0285, 105.8542];   // [lat, lng] — dùng cho Leaflet
export const DEFAULT_ZOOM = 11;
export const UNIT_LABEL = 'Phường/Xã';
export const DATA_URLS = { districts: 'data/hanoi_districts.geojson', stores: 'data/bookstores.geojson' };
export const BRAND_COLORS = ['#D55E00', '#009E73', '#E69F00', '#CC79A7', '#7B3294', '#A0522D'];
export const BRAND_OTHER  = { id: 'khac', name: 'Nhà sách khác/độc lập', color: '#666666' };
export const BRAND_MIN_STORES = 3;
export const ROUTER = {                 // dịch vụ chỉ đường (xe máy) — xem ROUTING_SPEC §3, §12
  provider: 'valhalla',
  baseUrl: 'https://valhalla1.openstreetmap.de',
  costing: 'motorcycle',
  timeoutMs: 15000,
  minIntervalMs: 1100,
  maxLocationsPerRoute: 20,             // giả định thận trọng — kiểm chứng ở P4-T5
  maxMatrixPairs: 1000,                 // giả định thận trọng — kiểm chứng ở P4-T5
};
export const ROUTING = { exactMaxStops: 9, maxStops: 48, twoOptMaxPasses: 50, duplicateMeters: 5 };
export const HEATMAP_DEFAULT = { radius: 25, blur: 15, maxZoom: 17, minOpacity: 0.35 };

// ───────── dataLoader.js ─────────
loadAll()                      // → Promise<{ districts, stores, issues[] }>
validateStores(fc, districts)  // → { stores: Feature[], issues: Issue[] }   (không ném lỗi, gom vào issues)
normalizeStore(feature)        // → Feature (NFC, '' → null, trim)
buildBrandCatalog(stores)      // → [{ id, name, color, count }]  (≥ BRAND_MIN_STORES, tối đa 6, + BRAND_OTHER)
// Issue = { level: 'error'|'warn', code: string, id?: string, message: string }

// ───────── spatialAnalysis.js (THUẦN) ─────────
assignUnits(stores, districts)              // → Map<storeId, unitId|null>   (first-match-wins)
countByUnit(stores, assignment, districts)  // → { counts: Map<unitId, number>, outside: number }
unitAreaKm2(district)                       // → number (turf.area / 1e6)
densityByUnit(counts, districts)            // → Map<unitId, number|null>   (nhà sách/km²; diện tích ≤ 0 → null)
classBreaks(values, k = 4, method = 'equal')// → number[] ngưỡng tăng dần, đã khử trùng
classOf(value, breaks)                      // → 0..k  (0 = không có)
foldVietnamese(text)                        // → chuỗi không dấu, thường (xử lý đ/Đ)
distanceKm(a, b)                            // a,b = [lng,lat] → km. CHỈ DÙNG NỘI BỘ (trùng điểm, kiểm tra, test); KHÔNG hiển thị

// ───────── mapLayers.js ─────────
initMap(containerId)                        // → map
renderChoropleth(districts, valuesByUnit, breaks, mode, onUnitClick)   // mode: 'count' | 'density'
renderMarkers(stores, ctx)                  // ctx = { brandCatalog, selectedIds, startKey, getDistance, onAction }
renderHeatmap(stores, options)              // [lat,lng,cường độ] — rỗng thì gỡ lớp
buildPopupHtml(store, ctx)                  // → string đã escape; ctx.distance = { status:'none'|'loading'|'ready'|'error', km, minutes }
refreshPopupDistance(storeId)               // cập nhật popup đang mở khi khoảng cách tính xong
setStartEnd(start, end)
drawRoute(result)                           // result của routing.solveRoute
clearRoute()
fitToUnit(feature)
setPickMode(mode)                           // 'none' | 'start' | 'end'

// ───────── routing.js ─────────
buildDistanceMatrix(points, { signal })     // → Promise<number[][] | null>   km đường bộ, chia khối hàng; null = thất bại
orderStops(matrix)                          // → indexes[]  (vét cạn ≤ exactMaxStops; NN + 2-opt nếu nhiều hơn) — THUẦN, test được
fetchDistancesFromStart(start, stores, { signal, onProgress }) // → Promise<Map<storeId, {km, minutes}>>  (chia khối, có cache)
solveRoute({ start, stops, end, signal })   // → Promise<RouteResult>
decodePolyline6(str)                        // → [lat, lng][]
// RouteResult = {
//   mode: 'road' | 'fallback',
//   order: Feature[],                       // nhà sách theo thứ tự ghé thăm
//   legs: [{ fromLabel, toLabel, km|null, minutes|null }],
//   totalKm: number|null, totalMinutes: number|null,   // null khi fallback → UI hiện "—"
//   geometryLatLng: [lat,lng][],            // road: bám đường; fallback: nối thẳng (nét đứt)
//   warnings: string[]
// }

// ───────── uiController.js ─────────
initUI(handlers)                            // handlers = { onFilterChange, onPick, onFindRoute, onModeChange, … }
renderFilters(brandCatalog, units, counts)
renderStoreList(stores, state)
renderRoutePanel(state)
renderRouteResult(result)
showMessage(kind, text)                     // kind: 'info'|'warn'|'error'|'success'
setLoading(isLoading, label)

// ───────── app.js ─────────
init()                                      // nạp dữ liệu → khởi tạo → render lần đầu
```

---

## 5. State & luồng dữ liệu

**Một nguồn sự thật duy nhất** nằm trong `app.js`:

```js
const state = {
  data:    { districts, stores, issues, brandCatalog },
  filters: { brandIds: Set<string>, unitId: string|null, query: string },
  derived: { visibleStores: [], valuesForMap: Map, outside: 0, assignment: Map },
  routing: { start: null, end: null, mode: 'many', stopIds: Set<string>,
             pickMode: 'none', status: 'idle', result: null,
             startDistances: Map<storeId, {km, minutes}> },
  ui:      { layers: { choropleth: true, markers: true, heatmap: false },
             choroplethMode: 'count' /* hoặc 'density' */ },
};
```

**Pipeline render** (gọi mỗi khi `filters` đổi):

```text
filters ──► storesByBrand  = stores lọc theo thương hiệu + từ khóa
              │
              ├─► valuesForMap = countByUnit(storesByBrand)  (hoặc mật độ)   ← KHÔNG áp bộ lọc đơn vị
              │        └─► choropleth + legend
              │
              └─► visibleStores = storesByBrand lọc thêm theo unitId  ← áp cả bộ lọc đơn vị
                       ├─► markers
                       ├─► heatmap
                       ├─► danh sách sidebar
                       ├─► danh sách chọn điểm đi qua (chế độ "Tất cả" = visibleStores)
                       └─► tính khoảng cách đường bộ từ Start (chạy nền, có cache) cho popup
```

> Quy tắc then chốt: **Choropleth dùng số đếm/mật độ CHƯA áp bộ lọc đơn vị**; nếu áp, click 1 phường/xã sẽ làm mọi phường/xã khác về 0.

Khi `visibleStores` đổi, `routing.stopIds` phải **loại bỏ** các id không còn hiển thị và thông báo cho người dùng (hoặc xóa lộ trình cũ để tránh lộ trình lệch với bộ lọc).

---

## 6. Quy ước tọa độ (NGUỒN LỖI SỐ 1)

| Nơi | Thứ tự | Ghi chú |
|---|---|---|
| GeoJSON (file dữ liệu) | `[lng, lat]` | Chuẩn RFC 7946 |
| Turf (`point`, `distance`, `booleanPointInPolygon`) | `[lng, lat]` | |
| Valhalla (yêu cầu) | `{ "lat": …, "lon": … }` | Khóa tường minh nên khó đảo |
| Valhalla (hình học trả về, polyline6 đã giải mã) | `[lat, lng]` | Đúng thứ tự Leaflet |
| Leaflet (`L.marker`, `L.polyline`, `setView`) | `[lat, lng]` | |
| leaflet.heat | `[lat, lng, cường độ]` | |

Chỉ dùng **hai hàm** trong `mapLayers.js`/`spatialAnalysis.js`, cấm đảo thủ công rải rác:

```js
export const toLatLng = ([lng, lat]) => [lat, lng];   // GeoJSON → Leaflet
export const toLngLat = ([lat, lng]) => [lng, lat];   // Leaflet → GeoJSON/Turf
```

Kiểm tra nhanh: mọi điểm phải rơi vào khoảng kinh độ ≈ 105–106, vĩ độ ≈ 20,5–21,5 (xem `TC-DATA-05`). Nếu bản đồ hiện điểm ở Biển Đông/châu Phi → đã đảo.

---

## 7. Thứ tự lớp bản đồ (pane / z-index)

Tạo `pane` riêng để click đúng đối tượng và không bị đè:

| Thứ tự (thấp → cao) | Pane | Nội dung | `zIndex` gợi ý |
|---|---|---|---|
| 1 | `tilePane` | Nền OSM | 200 (mặc định) |
| 2 | `districtsPane` | Choropleth | 350 |
| 3 | `heatPane` / canvas heat | Heatmap | 380 |
| 4 | `routePane` | Polyline lộ trình | 450 |
| 5 | `markerPane` | Marker nhà sách | 600 (mặc định) |
| 6 | `startEndPane` | Marker Start/End, số thứ tự | 650 |
| 7 | `popupPane` | Popup | 700 (mặc định) |

> Heatmap nằm **trên** choropleth nhưng **dưới** marker; khi bật heatmap, giảm độ mờ fill của choropleth (ví dụ 0,6 → 0,35) để không rối.

---

## 8. Cấu hình (`config.js`)

Mọi "số ma thuật" nằm ở `config.js`: tọa độ trung tâm, zoom, màu thương hiệu, cấu hình dịch vụ chỉ đường (`ROUTER`), timeout, giới hạn điểm, tham số heatmap, nhãn đơn vị. **Không** rải hằng số trong các module khác.

---

## 9. Xử lý lỗi & ghi log

- `dataLoader`: không ném lỗi vì **một** bản ghi xấu; gom vào `issues` và **bỏ bản ghi lỗi nặng** (thiếu tọa độ) khỏi bản đồ, báo cáo số lượng ở Console và `data_check.html`.
- `fetch` bọc `try/catch`; phân biệt: mạng lỗi · HTTP lỗi · JSON lỗi · timeout.
- Thông điệp cho người dùng: tiếng Việt, ngắn, nói **cách khắc phục** (xem `UI_UX_SPEC.md` §8). Chi tiết kỹ thuật chỉ ở Console, tiền tố `[BookRouteHN]`.
- Không `alert()`; dùng thanh thông báo (toast/banner) trong giao diện.

---

## 10. Hiệu năng

- `L.map(..., { preferCanvas: true })` để vẽ nhiều marker/polygon nhanh hơn.
- Marker: dùng `L.layerGroup`, **xóa & vẽ lại cả nhóm** khi lọc (không tạo trùng marker).
- Ô tìm kiếm: **debounce** ~250 ms.
- Đơn giản hóa polygon ranh giới (xem `DATA_SCHEMA.md` §10) — mục tiêu ≤ ~2 MB.
- Cache `bbox` của từng đơn vị trước khi chạy PIP (loại nhanh điểm ngoài bbox).
- Dịch vụ chỉ đường: một hàng đợi duy nhất, timeout, hủy yêu cầu cũ, cache theo chuỗi tọa độ (xem `ROUTING_SPEC.md` §10).
