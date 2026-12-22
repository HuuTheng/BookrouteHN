/**
 * Điều khiển DOM sidebar và các sự kiện giao diện cho BookRouteHN.
 * Không chạm Leaflet trực tiếp (theo docs/ARCHITECTURE.md §3–4).
 */

function setMobileDrawerOpen(isOpen) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const openBtn = document.getElementById('sidebarOpenBtn');
  if (!sidebar || !backdrop || !openBtn) return;
  sidebar.classList.toggle('is-open', isOpen);
  backdrop.classList.toggle('is-open', isOpen);
  openBtn.setAttribute('aria-expanded', String(isOpen));
}

function wireMobileDrawer() {
  const openBtn = document.getElementById('sidebarOpenBtn');
  const closeBtn = document.getElementById('sidebarCloseBtn');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!openBtn || !closeBtn || !backdrop) return;

  openBtn.addEventListener('click', () => setMobileDrawerOpen(true));
  closeBtn.addEventListener('click', () => setMobileDrawerOpen(false));
  backdrop.addEventListener('click', () => setMobileDrawerOpen(false));
}

/**
 * Xóa nội dung ô tìm kiếm nhà sách (gọi khi đặt lại bộ lọc).
 */
export function clearSearchInput() {
  const searchInput = document.getElementById('searchStoreInput');
  if (searchInput) searchInput.value = '';
}

/**
 * Khởi tạo các listener điều khiển sidebar.
 * @param {{
 *   onBrandToggle?: Function,
 *   onUnitSelect?: Function,
 *   onResetFilters?: Function,
 *   onChoroplethModeChange?: Function,
 *   onLayerToggle?: Function,
 * }} [handlers]
 */
export function initUI(handlers = {}) {
  wireMobileDrawer();

  const brandContainer = document.getElementById('filterBrands');
  if (brandContainer) {
    brandContainer.addEventListener('change', (ev) => {
      const input = ev.target;
      if (!input || input.tagName !== 'INPUT' || !input.dataset.brandId) return;
      if (typeof handlers.onBrandToggle === 'function') {
        handlers.onBrandToggle(input.dataset.brandId, input.checked);
      }
    });
  }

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

  // Ô tìm kiếm tên/địa chỉ — debounce ~250 ms để không render lại mỗi phím gõ
  const searchInput = document.getElementById('searchStoreInput');
  if (searchInput) {
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if (typeof handlers.onSearchChange === 'function') {
          handlers.onSearchChange(searchInput.value);
        }
      }, 250);
    });
  }

  // Click mục nhà sách trong sidebar → flyTo + mở Popup
  const storeListEl = document.getElementById('storeList');
  if (storeListEl) {
    storeListEl.addEventListener('click', (ev) => {
      const card = ev.target?.closest?.('[data-store-id]');
      if (!card) return;
      if (typeof window !== 'undefined' && window.innerWidth <= 767) {
        setMobileDrawerOpen(false);
      }
      if (typeof handlers.onStoreClick === 'function') {
        handlers.onStoreClick(card.dataset.storeId);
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
  const heatmapControls = document.getElementById('heatmapControls');
  for (const [elId, layerName] of toggleMap) {
    const checkbox = document.getElementById(elId);
    if (!checkbox) continue;
    checkbox.addEventListener('change', () => {
      if (layerName === 'heatmap' && heatmapControls) {
        heatmapControls.classList.toggle('is-hidden', !checkbox.checked);
      }
      if (typeof handlers.onLayerToggle === 'function') {
        handlers.onLayerToggle(layerName, checkbox.checked);
      }
    });
  }

  if (heatmapControls && !heatmapControls.querySelector('[data-role="heatmap-note"]')) {
    const note = document.createElement('p');
    note.className = 'heatmap-controls__note';
    note.dataset.role = 'heatmap-note';
    note.textContent = 'Heatmap thể hiện mật độ cục bộ, không phụ thuộc ranh giới hành chính.';
    heatmapControls.appendChild(note);
  }

  // Thanh trượt bán kính / độ mờ heatmap có debounce nhẹ để kéo mượt
  const radiusInput = document.getElementById('heatmapRadius');
  const radiusVal = document.getElementById('heatmapRadiusVal');
  const blurInput = document.getElementById('heatmapBlur');
  const blurVal = document.getElementById('heatmapBlurVal');
  let heatTimer = null;

  const emitHeatmapOptions = () => {
    clearTimeout(heatTimer);
    heatTimer = setTimeout(() => {
      if (typeof handlers.onHeatmapOptionsChange === 'function') {
        handlers.onHeatmapOptionsChange({
          radius: Number(radiusInput?.value ?? 25),
          blur: Number(blurInput?.value ?? 15),
        });
      }
    }, 120);
  };

  if (radiusInput) {
    radiusInput.addEventListener('input', () => {
      if (radiusVal) radiusVal.textContent = radiusInput.value;
      emitHeatmapOptions();
    });
  }
  if (blurInput) {
    blurInput.addEventListener('input', () => {
      if (blurVal) blurVal.textContent = blurInput.value;
      emitHeatmapOptions();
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
 * Cập nhật bộ lọc thương hiệu (checkbox) và dropdown phường/xã (kèm số lượng theo bộ lọc hiện tại).
 * Giữ nguyên DOM checkbox khi danh mục không đổi để không mất focus bàn phím.
 * @param {Array<{id: string, name: string, color: string, count: number}>} brandCatalog
 * @param {object[]} units Mảng Feature phường/xã
 * @param {Map<string, number>} counts Số lượng theo district_id (chưa áp lọc đơn vị)
 * @param {string|null} [selectedUnitId=null]
 * @param {Set<string>|null} [selectedBrandIds=null]
 */
export function renderFilters(
  brandCatalog,
  units,
  counts,
  selectedUnitId = null,
  selectedBrandIds = null
) {
  const brandContainer = document.getElementById('filterBrands');
  if (brandContainer) {
    const catalog = brandCatalog ?? [];
    const catalogKey = catalog.map((item) => `${item.id}:${item.count}`).join('|');

    if (brandContainer.dataset.catalogKey !== catalogKey) {
      brandContainer.dataset.catalogKey = catalogKey;
      brandContainer.className = '';
      brandContainer.replaceChildren();

      if (catalog.length === 0) {
        const note = document.createElement('span');
        note.className = 'placeholder-note';
        note.textContent = 'Không có thương hiệu nào trong dữ liệu.';
        brandContainer.appendChild(note);
      } else {
        for (const item of catalog) {
          const id = `brandFilter_${item.id}`;
          const label = document.createElement('label');
          label.className = 'layer-toggle';
          label.htmlFor = id;

          const input = document.createElement('input');
          input.type = 'checkbox';
          input.id = id;
          input.dataset.brandId = item.id;
          input.checked = selectedBrandIds ? selectedBrandIds.has(item.id) : true;

          const dot = document.createElement('span');
          dot.className = 'popup__brand-dot';
          dot.style.backgroundColor = item.color;
          dot.setAttribute('aria-hidden', 'true');

          const text = document.createElement('span');
          text.textContent = `${item.name} (${item.count})`;

          label.append(input, dot, text);
          brandContainer.appendChild(label);
        }
      }
    } else if (selectedBrandIds) {
      brandContainer.querySelectorAll('input[data-brand-id]').forEach((input) => {
        input.checked = selectedBrandIds.has(input.dataset.brandId);
      });
    }
  }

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
 * Hiển thị danh sách nhà sách đang lọc trong sidebar và đồng bộ số lượng/danh sách tìm đường.
 * Khi đơn vị đang chọn có 0 nhà sách sẽ hiện thông báo UI-07; lọc tổng 0 sẽ hiện UI-06.
 * @param {object[]} stores Mảng Feature nhà sách visibleStores
 * @param {object} [state] Trạng thái ứng dụng (filters.unitId, data.districts, data.brandCatalog)
 */
export function renderStoreList(stores, state = {}) {
  const countEl = document.getElementById('storeCountLabel');
  const listEl = document.getElementById('storeList');
  const routeAllCountEl = document.getElementById('routeAllCount');
  const routeStopListEl = document.getElementById('routeStopList');
  const items = stores ?? [];

  if (countEl) countEl.textContent = `${items.length} nhà sách`;
  if (routeAllCountEl) routeAllCountEl.textContent = String(items.length);

  const resetBtn = document.getElementById('resetFiltersBtn');
  const unitId = state?.filters?.unitId ?? null;
  const brandCount = state?.data?.brandCatalog?.length ?? 0;
  const selectedBrandCount = state?.filters?.brandIds?.size ?? brandCount;
  if (resetBtn) {
    const onlyUnitFiltered = Boolean(unitId) && selectedBrandCount === brandCount && !state?.filters?.query;
    resetBtn.textContent = onlyUnitFiltered ? 'Bỏ lọc phường/xã' : 'Đặt lại bộ lọc';
  }

  const emptyMessage = (() => {
    if (unitId && selectedBrandCount === brandCount && !state?.filters?.query) {
      const unit = state?.data?.districts?.features?.find(
        (f) => f?.properties?.district_id === unitId
      );
      const unitName = unit?.properties?.district_name ?? 'Phường/xã này';
      return `${unitName} chưa có nhà sách nào trong dữ liệu.`;
    }
    return 'Không có nhà sách nào khớp bộ lọc. Hãy thử bỏ bớt bộ lọc.';
  })();

  if (listEl) {
    listEl.replaceChildren();
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'banner banner--info';
      li.textContent = emptyMessage;
      listEl.appendChild(li);
    } else {
      for (const store of items) {
        const props = store?.properties ?? {};
        const li = document.createElement('li');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'store-card';
        btn.dataset.storeId = props.id ?? '';

        const title = document.createElement('span');
        title.className = 'store-card__name';
        title.textContent = props.name ?? 'Nhà sách (chưa rõ tên)';

        const meta = document.createElement('span');
        meta.className = 'store-card__meta';
        meta.textContent = props.address
          ? `${props.district_name ?? 'Chưa xác định'} · ${props.address}`
          : props.district_name ?? 'Chưa xác định';

        btn.append(title, meta);
        li.appendChild(btn);
        listEl.appendChild(li);
      }
    }
  }

  // Đồng bộ sơ bộ danh sách chọn tìm đường (checkbox/radio đầy đủ nối ở P4-T2)
  if (routeStopListEl) {
    routeStopListEl.replaceChildren();
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'placeholder-note';
      li.textContent = emptyMessage;
      routeStopListEl.appendChild(li);
    } else {
      for (const store of items) {
        const props = store?.properties ?? {};
        const li = document.createElement('li');
        li.className = 'placeholder-note';
        li.textContent = props.name ?? 'Nhà sách (chưa rõ tên)';
        routeStopListEl.appendChild(li);
      }
    }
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
