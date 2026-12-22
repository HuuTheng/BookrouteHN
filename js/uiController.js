/**
 * Điều khiển DOM sidebar và các sự kiện giao diện cho BookRouteHN.
 * Không chạm Leaflet trực tiếp (theo docs/ARCHITECTURE.md §3–4).
 */

function wireMobileDrawer() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const openBtn = document.getElementById('sidebarOpenBtn');
  const closeBtn = document.getElementById('sidebarCloseBtn');
  if (!sidebar || !backdrop || !openBtn || !closeBtn) return;

  const setOpen = (isOpen) => {
    sidebar.classList.toggle('is-open', isOpen);
    backdrop.classList.toggle('is-open', isOpen);
    openBtn.setAttribute('aria-expanded', String(isOpen));
  };

  openBtn.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', () => setOpen(false));
  backdrop.addEventListener('click', () => setOpen(false));
}

/**
 * Khởi tạo các listener điều khiển sidebar.
 * @param {{ onUnitSelect?: Function, onResetFilters?: Function }} [handlers]
 */
export function initUI(handlers = {}) {
  wireMobileDrawer();

  const unitSelect = document.getElementById('filterUnitSelect');
  if (unitSelect) {
    unitSelect.addEventListener('change', () => {
      if (typeof handlers.onUnitSelect === 'function') {
        handlers.onUnitSelect(unitSelect.value || null);
      }
    });
  }

  const resetBtn = document.getElementById('resetFiltersBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (typeof handlers.onResetFilters === 'function') {
        handlers.onResetFilters();
      }
    });
  }

  const countModeBtn = document.getElementById('choroModeCountBtn');
  const densityModeBtn = document.getElementById('choroModeDensityBtn');
  for (const btn of [countModeBtn, densityModeBtn]) {
    if (!btn) continue;
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode === 'density' ? 'density' : 'count';
      setChoroplethModeUI(mode);
      if (typeof handlers.onChoroplethModeChange === 'function') {
        handlers.onChoroplethModeChange(mode);
      }
    });
  }

  const toggleMap = [
    ['toggleChoropleth', 'choropleth'],
    ['toggleMarkers', 'markers'],
    ['toggleHeatmap', 'heatmap'],
  ];
  for (const [elId, layerName] of toggleMap) {
    const checkbox = document.getElementById(elId);
    if (!checkbox) continue;
    checkbox.addEventListener('change', () => {
      if (typeof handlers.onLayerToggle === 'function') {
        handlers.onLayerToggle(layerName, checkbox.checked);
      }
    });
  }
}

/**
 * Đồng bộ trạng thái nút công tắc Số lượng ↔ Mật độ trong mục Lớp bản đồ.
 * @param {'count'|'density'} mode Chế độ Choropleth hiện tại
 */
export function setChoroplethModeUI(mode) {
  const countBtn = document.getElementById('choroModeCountBtn');
  const densityBtn = document.getElementById('choroModeDensityBtn');
  const isDensity = mode === 'density';
  if (countBtn) {
    countBtn.classList.toggle('segmented__btn--active', !isDensity);
    countBtn.setAttribute('aria-pressed', String(!isDensity));
  }
  if (densityBtn) {
    densityBtn.classList.toggle('segmented__btn--active', isDensity);
    densityBtn.setAttribute('aria-pressed', String(isDensity));
  }
}

/**
 * Cập nhật bộ lọc dropdown phường/xã (kèm số lượng nhà sách hiện tại).
 * Phần lọc thương hiệu sẽ được nối đầy đủ ở P3-T3.
 * @param {Array} _brandCatalog Danh mục thương hiệu (chưa dùng ở P2-T5)
 * @param {object[]} units Mảng Feature phường/xã
 * @param {Map<string, number>} counts Số lượng theo district_id (chưa áp lọc đơn vị)
 * @param {string|null} [selectedUnitId=null]
 */
export function renderFilters(_brandCatalog, units, counts, selectedUnitId = null) {
  const unitSelect = document.getElementById('filterUnitSelect');
  if (!unitSelect) return;

  unitSelect.replaceChildren();
  const allOpt = document.createElement('option');
  allOpt.value = '';
  allOpt.textContent = 'Tất cả phường/xã';
  unitSelect.appendChild(allOpt);

  const sorted = [...(units ?? [])].sort((a, b) =>
    String(a?.properties?.district_name ?? '').localeCompare(
      String(b?.properties?.district_name ?? ''),
      'vi'
    )
  );

  for (const unit of sorted) {
    const id = unit?.properties?.district_id;
    const name = unit?.properties?.district_name ?? 'Chưa xác định';
    const count = counts?.get(id) ?? 0;
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = `${name} (${count})`;
    unitSelect.appendChild(opt);
  }

  unitSelect.value = selectedUnitId ?? '';
}

/**
 * Hiển thị danh sách nhà sách đang lọc trong sidebar.
 * Khi đơn vị đang chọn có 0 nhà sách sẽ hiện thông báo UI-07.
 * @param {object[]} stores Mảng Feature nhà sách visibleStores
 * @param {object} [state] Trạng thái ứng dụng (filters.unitId, data.districts)
 */
export function renderStoreList(stores, state = {}) {
  const countEl = document.getElementById('storeCountLabel');
  const listEl = document.getElementById('storeList');
  if (!listEl) return;

  const items = stores ?? [];
  if (countEl) countEl.textContent = `${items.length} nhà sách`;

  const resetBtn = document.getElementById('resetFiltersBtn');
  const unitId = state?.filters?.unitId ?? null;
  if (resetBtn) {
    resetBtn.textContent = unitId ? 'Bỏ lọc phường/xã' : 'Đặt lại bộ lọc';
  }

  listEl.replaceChildren();
  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'banner banner--info';
    if (unitId) {
      const unit = state?.data?.districts?.features?.find(
        (f) => f?.properties?.district_id === unitId
      );
      const unitName = unit?.properties?.district_name ?? 'Phường/xã này';
      li.textContent = `${unitName} chưa có nhà sách nào trong dữ liệu.`;
    } else {
      li.textContent = 'Không có nhà sách nào khớp bộ lọc. Hãy thử bỏ bớt bộ lọc.';
    }
    listEl.appendChild(li);
    return;
  }

  for (const store of items) {
    const props = store?.properties ?? {};
    const li = document.createElement('li');
    li.className = 'banner banner--info';
    li.textContent = `${props.name ?? 'Nhà sách (chưa rõ tên)'} — ${props.district_name ?? 'Chưa xác định'}`;
    listEl.appendChild(li);
  }
}

/**
 * Cập nhật các banner cố định về tình trạng dữ liệu (UI-04, UI-05, UI-19).
 * Không hiển thị nhãn độ tin cậy verified/unverified (FR-D4).
 * Banner "Đang dùng dữ liệu mẫu" tự mất khi hasSampleMock = false.
 * @param {{ hasSampleMock?: boolean, skippedCount?: number, outsideCount?: number }} [info]
 */
export function renderDataBanners(info = {}) {
  const region = document.getElementById('bannerRegion');
  if (!region) return;

  // Chỉ xóa các banner dữ liệu cũ để không đụng thông báo lỗi môi trường khác
  region.querySelectorAll('[data-banner-kind="data"]').forEach((node) => node.remove());

  const appendDataBanner = (text, extraClass = '') => {
    const el = document.createElement('div');
    el.className = `banner banner--warn${extraClass ? ` ${extraClass}` : ''}`;
    el.dataset.bannerKind = 'data';
    el.setAttribute('role', 'status');
    el.textContent = text;
    region.appendChild(el);
  };

  if (info.hasSampleMock) {
    appendDataBanner('Đang dùng dữ liệu mẫu', 'banner--sample');
  }
  if ((info.skippedCount ?? 0) > 0) {
    appendDataBanner(`${info.skippedCount} nhà sách bị bỏ qua vì dữ liệu chưa hợp lệ (xem Console).`);
  }
  if ((info.outsideCount ?? 0) > 0) {
    appendDataBanner(`${info.outsideCount} nhà sách nằm ngoài ranh giới đã nạp và không được tính vào thống kê phường/xã.`);
  }
}

/**
 * Hiện thông báo ở vùng banner cố định của sidebar (dùng textContent để chống XSS).
 * @param {'info'|'warn'|'error'|'success'} kind Loại thông báo
 * @param {string} text Nội dung tiếng Việt
 */
export function showMessage(kind, text) {
  const region = document.getElementById('bannerRegion');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `banner banner--${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = text;
  region.appendChild(el);
}

/**
 * Bật/tắt lớp phủ đang tải trên bản đồ.
 * @param {boolean} isLoading
 * @param {string} [label]
 */
export function setLoading(isLoading, label = 'Đang tải dữ liệu bản đồ…') {
  const overlay = document.getElementById('loadingOverlay');
  const labelEl = document.getElementById('loadingLabel');
  if (!overlay) return;
  if (labelEl) labelEl.textContent = label;
  overlay.classList.toggle('is-hidden', !isLoading);
}
