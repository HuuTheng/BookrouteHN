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

  // Điều khiển chọn Start / End (dropdown, chọn trên bản đồ, xóa, đổi chỗ)
  const startSelect = document.getElementById('startSelect');
  const endSelect = document.getElementById('endSelect');
  const pickStartBtn = document.getElementById('pickStartBtn');
  const pickEndBtn = document.getElementById('pickEndBtn');
  const clearStartBtn = document.getElementById('clearStartBtn');
  const clearEndBtn = document.getElementById('clearEndBtn');
  const swapBtn = document.getElementById('swapStartEndBtn');

  if (startSelect) {
    startSelect.addEventListener('change', () => {
      handlers.onStartEndSelect?.('start', startSelect.value || null);
    });
  }
  if (endSelect) {
    endSelect.addEventListener('change', () => {
      handlers.onStartEndSelect?.('end', endSelect.value || null);
    });
  }
  if (pickStartBtn) {
    pickStartBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.innerWidth <= 767) setMobileDrawerOpen(false);
      handlers.onPickModeChange?.('start');
    });
  }
  if (pickEndBtn) {
    pickEndBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.innerWidth <= 767) setMobileDrawerOpen(false);
      handlers.onPickModeChange?.('end');
    });
  }
  if (clearStartBtn) {
    clearStartBtn.addEventListener('click', () => handlers.onClearStartEnd?.('start'));
  }
  if (clearEndBtn) {
    clearEndBtn.addEventListener('click', () => handlers.onClearStartEnd?.('end'));
  }
  if (swapBtn) {
    swapBtn.addEventListener('click', () => handlers.onSwapStartEnd?.());
  }

  const roundTripCheckbox = document.getElementById('roundTripCheckbox');
  if (roundTripCheckbox) {
    roundTripCheckbox.addEventListener('change', () => {
      handlers.onRoundTripToggle?.(roundTripCheckbox.checked);
    });
  }

  document.querySelectorAll('input[name="routeMode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) handlers.onRouteModeChange?.(radio.value);
    });
  });

  const routeStopList = document.getElementById('routeStopList');
  if (routeStopList) {
    routeStopList.addEventListener('change', (ev) => {
      const input = ev.target;
      if (!input || input.tagName !== 'INPUT' || !input.dataset.stopId) return;
      handlers.onStopToggle?.(input.dataset.stopId, input.checked);
    });
  }

  const clearRouteBtn = document.getElementById('clearRouteBtn');
  if (clearRouteBtn) {
    clearRouteBtn.addEventListener('click', () => handlers.onClearRoute?.());
  }

  const findRouteBtn = document.getElementById('findRouteBtn');
  if (findRouteBtn) {
    findRouteBtn.addEventListener('click', () => handlers.onFindRoute?.());
  }

  // Nút "Thử lại" trong vùng kết quả lộ trình (khi fallback)
  const routeResultEl = document.getElementById('routeResult');
  if (routeResultEl) {
    routeResultEl.addEventListener('click', (ev) => {
      const retryBtn = ev.target?.closest?.('[data-action="retry-route"]');
      if (!retryBtn) return;
      handlers.onFindRoute?.();
    });
  }

  // Phím Esc hủy chế độ chọn điểm trên bản đồ
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      handlers.onEscape?.();
    }
  });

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
  const items = stores ?? [];

  if (countEl) countEl.textContent = `${items.length} nhà sách`;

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
}

/**
 * Đồng bộ bảng chọn Start / End và trạng thái nút "Chọn trên bản đồ".
 * @param {{
 *   data?: { stores?: object[] },
 *   derived?: { visibleStores?: object[] },
 *   routing?: { start?: object|null, end?: object|null, pickMode?: string }
 * }} state
 */
export function renderRoutePanel(state = {}) {
  const startSelect = document.getElementById('startSelect');
  const endSelect = document.getElementById('endSelect');
  const pickStartBtn = document.getElementById('pickStartBtn');
  const pickEndBtn = document.getElementById('pickEndBtn');
  const clearEndBtn = document.getElementById('clearEndBtn');
  const swapBtn = document.getElementById('swapStartEndBtn');
  const roundTripCheckbox = document.getElementById('roundTripCheckbox');
  const routeAllCountEl = document.getElementById('routeAllCount');
  const routeStopListEl = document.getElementById('routeStopList');
  const findRouteBtn = document.getElementById('findRouteBtn');
  const routeResultEl = document.getElementById('routeResult');

  const routing = state.routing ?? {};
  const mode = routing.mode ?? 'many';
  const stopIds = routing.stopIds ?? new Set();
  const isRoundTrip = Boolean(routing.roundTrip);
  const stores = state.derived?.visibleStores ?? state.data?.stores ?? [];
  const allStores = state.data?.stores ?? [];

  if (routeAllCountEl) routeAllCountEl.textContent = String(stores.length);
  if (roundTripCheckbox) roundTripCheckbox.checked = isRoundTrip;

  document.querySelectorAll('input[name="routeMode"]').forEach((radio) => {
    radio.checked = radio.value === mode;
  });

  const fillSelect = (selectEl, selectedPoint) => {
    if (!selectEl) return;
    selectEl.replaceChildren();

    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = 'Chưa chọn';
    selectEl.appendChild(emptyOpt);

    // Nếu Start/End là điểm tự chọn trên bản đồ hoặc nhà sách đang bị lọc ẩn, giữ option để không mất hiển thị
    if (selectedPoint?.type === 'point') {
      const customOpt = document.createElement('option');
      customOpt.value = '__custom__';
      customOpt.textContent = selectedPoint.label;
      selectEl.appendChild(customOpt);
    } else if (selectedPoint?.type === 'store' && !stores.some((s) => s.properties.id === selectedPoint.id)) {
      const hiddenStore = allStores.find((s) => s.properties.id === selectedPoint.id);
      const opt = document.createElement('option');
      opt.value = selectedPoint.id;
      opt.textContent = hiddenStore?.properties?.name ?? selectedPoint.label;
      selectEl.appendChild(opt);
    }

    for (const store of stores) {
      const opt = document.createElement('option');
      opt.value = store.properties.id;
      opt.textContent = store.properties.name ?? 'Nhà sách (chưa rõ tên)';
      selectEl.appendChild(opt);
    }

    if (!selectedPoint) selectEl.value = '';
    else if (selectedPoint.type === 'point') selectEl.value = '__custom__';
    else selectEl.value = selectedPoint.id;
  };

  fillSelect(startSelect, routing.start);
  fillSelect(endSelect, routing.end);

  const isPickStart = routing.pickMode === 'start';
  const isPickEnd = routing.pickMode === 'end';
  if (pickStartBtn) {
    pickStartBtn.classList.toggle('btn--primary', isPickStart);
    pickStartBtn.setAttribute('aria-pressed', String(isPickStart));
  }
  if (pickEndBtn) {
    pickEndBtn.classList.toggle('btn--primary', isPickEnd && !isRoundTrip);
    pickEndBtn.setAttribute('aria-pressed', String(isPickEnd && !isRoundTrip));
    pickEndBtn.disabled = isRoundTrip;
  }
  if (endSelect) endSelect.disabled = isRoundTrip;
  if (clearEndBtn) clearEndBtn.disabled = isRoundTrip;
  if (swapBtn) {
    swapBtn.disabled = isRoundTrip || (!routing.start && !routing.end);
  }

  // Danh sách điểm đi qua theo chế độ: single (radio) | many (checkbox) | all (tất cả đang hiển thị)
  if (routeStopListEl) {
    routeStopListEl.replaceChildren();
    if (stores.length === 0) {
      const li = document.createElement('li');
      li.className = 'placeholder-note';
      li.textContent = 'Không có nhà sách nào khớp bộ lọc. Hãy thử bỏ bớt bộ lọc.';
      routeStopListEl.appendChild(li);
    } else if (mode === 'all') {
      const li = document.createElement('li');
      li.className = 'banner banner--info';
      li.textContent = `Sẽ đi qua tất cả ${stores.length} nhà sách đang hiển thị (tự loại điểm trùng điểm bắt đầu/kết thúc).`;
      routeStopListEl.appendChild(li);
    } else {
      const startStoreId = routing.start?.type === 'store' ? routing.start.id : null;
      const endStoreId = routing.end?.type === 'store' ? routing.end.id : null;
      for (const store of stores) {
        const props = store?.properties ?? {};
        const sid = props.id ?? '';
        const isStartOrEnd = sid !== '' && (sid === startStoreId || sid === endStoreId);

        const li = document.createElement('li');
        li.className = 'route-stop-item';

        const label = document.createElement('label');
        label.className = 'layer-toggle';
        const input = document.createElement('input');
        input.type = mode === 'single' ? 'radio' : 'checkbox';
        if (mode === 'single') input.name = 'singleStop';
        input.dataset.stopId = sid;
        input.checked = stopIds.has(sid) && !isStartOrEnd;
        input.disabled = isStartOrEnd;

        const text = document.createElement('span');
        const suffix = isStartOrEnd ? ' (đã là điểm đầu/cuối)' : '';
        text.textContent = `${props.name ?? 'Nhà sách (chưa rõ tên)'}${suffix}`;

        label.append(input, text);
        li.appendChild(label);
        routeStopListEl.appendChild(li);
      }
    }
  }

  // Khóa nút Tìm đường khi thiếu Start/End, 0 điểm dừng, hoặc đang gọi dịch vụ
  const effectiveStopCount = mode === 'all' ? stores.length : stopIds.size;
  const hasEndpoints = Boolean(routing.start && (isRoundTrip || routing.end));
  const isBusy = routing.status === 'loading';
  if (findRouteBtn) {
    findRouteBtn.disabled = !hasEndpoints || effectiveStopCount === 0 || isBusy;
    findRouteBtn.textContent = isBusy ? 'Đang tìm đường…' : 'Tìm đường';
    findRouteBtn.setAttribute('aria-busy', String(isBusy));
  }

  // Thông báo trạng thái nhỏ khi chưa có bảng kết quả routing (UI-10, UI-18)
  if (routeResultEl && !routing.result) {
    routeResultEl.className = routing.routeNotice ? 'banner banner--info' : 'placeholder-note';
    routeResultEl.setAttribute('role', 'status');
    routeResultEl.setAttribute('aria-live', 'polite');
    if (routing.routeNotice) {
      routeResultEl.textContent = routing.routeNotice;
    } else if (isRoundTrip && routing.start) {
      routeResultEl.textContent = 'Điểm bắt đầu trùng điểm kết thúc: lộ trình sẽ đi một vòng khép kín.';
    } else {
      routeResultEl.textContent = 'Chọn điểm bắt đầu, điểm kết thúc và nhà sách để tìm lộ trình đường bộ.';
    }
  }

  // Thanh hướng dẫn chọn điểm trên bản đồ (nằm trong #toastRegion)
  const toastRegion = document.getElementById('toastRegion');
  if (toastRegion) {
    toastRegion.querySelectorAll('[data-toast-kind="pick"]').forEach((node) => node.remove());
    if (isPickStart || isPickEnd) {
      const toast = document.createElement('div');
      toast.className = 'banner banner--info';
      toast.dataset.toastKind = 'pick';
      toast.setAttribute('role', 'status');
      const roleLabel = isPickStart ? 'điểm bắt đầu' : 'điểm kết thúc';
      toast.textContent = `Bấm lên bản đồ để đặt ${roleLabel} — Esc để hủy.`;
      toastRegion.appendChild(toast);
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

function formatDurationVi(minutes) {
  if (!Number.isFinite(minutes)) return '—';
  const totalMin = Math.max(1, Math.round(minutes));
  if (totalMin < 60) return `${totalMin} phút`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} giờ ${String(m).padStart(2, '0')} phút`;
}

const routeKmFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatRouteKm = (km) => (Number.isFinite(km) ? `${routeKmFmt.format(km)} km` : '—');

/**
 * Hiển thị bảng kết quả lộ trình (Start → 1 → 2 → … → End) hoặc cảnh báo fallback (UI-13).
 * Khi mode = 'fallback', tuyệt đối không hiển thị số km/phút giả và luôn có nút "Thử lại".
 * @param {{
 *   mode?: 'road'|'fallback',
 *   algorithm?: 'single'|'exact'|'heuristic'|'none',
 *   isRoundTrip?: boolean,
 *   totalKm?: number|null,
 *   totalMinutes?: number|null,
 *   legs?: Array<{ fromLabel: string, toLabel: string, km: number|null, minutes: number|null }>,
 *   warnings?: string[]
 * }|null} result
 */
export function renderRouteResult(result) {
  const el = document.getElementById('routeResult');
  if (!el || !result) return;

  el.replaceChildren();
  const warnings = Array.isArray(result.warnings) ? result.warnings : [];

  if (result.mode === 'fallback') {
    el.className = 'banner banner--warn route-result';
    el.setAttribute('role', 'alert');

    const msg = document.createElement('p');
    msg.textContent = warnings[warnings.length - 1]
      || 'Không kết nối được dịch vụ chỉ đường nên chưa tính được đường đi thực tế. Đường nét đứt chỉ nối thẳng các điểm, KHÔNG phải đường đi thực tế.';
    el.appendChild(msg);

    const summary = document.createElement('p');
    summary.className = 'route-result__summary';
    summary.textContent = 'Tổng quãng đường: — · Thời gian dự kiến: —';
    el.appendChild(summary);

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn--block';
    retryBtn.dataset.action = 'retry-route';
    retryBtn.textContent = 'Thử lại';
    el.appendChild(retryBtn);
    return;
  }

  el.className = 'route-result';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');

  const summary = document.createElement('div');
  summary.className = 'route-result__summary banner banner--success';
  const stopCount = Array.isArray(result.order) ? result.order.length : Math.max(0, (result.legs ?? []).length - 1);
  const totalLine = document.createElement('p');
  totalLine.textContent = `Đã tìm lộ trình qua ${stopCount} nhà sách: ${formatRouteKm(result.totalKm)} · Thời gian: ${formatDurationVi(result.totalMinutes)}.`;
  summary.appendChild(totalLine);

  const note = document.createElement('p');
  note.className = 'route-result__note';
  if (result.algorithm === 'exact') {
    note.textContent = 'Thứ tự tối ưu theo quãng đường đường bộ (xe máy, vét cạn).';
  } else if (result.algorithm === 'heuristic') {
    note.textContent = 'Thứ tự gần tối ưu theo đường bộ (heuristic NN + 2-opt).';
  } else {
    note.textContent = 'Lộ trình đường bộ xe máy qua 1 nhà sách.';
  }
  if (result.isRoundTrip) {
    note.textContent += ' Lộ trình khép kín (Start = End).';
  }
  summary.appendChild(note);
  el.appendChild(summary);

  const legs = Array.isArray(result.legs) ? result.legs : [];
  if (legs.length > 0) {
    const list = document.createElement('ol');
    list.className = 'route-result__list';
    for (const leg of legs) {
      const li = document.createElement('li');
      li.className = 'route-result__leg';

      const path = document.createElement('span');
      path.className = 'route-result__path';
      path.textContent = `${leg.fromLabel} → ${leg.toLabel}`;

      const metrics = document.createElement('span');
      metrics.className = 'route-result__metrics';
      metrics.textContent = `${formatRouteKm(leg.km)} · ${formatDurationVi(leg.minutes)}`;

      li.append(path, metrics);
      list.appendChild(li);
    }
    el.appendChild(list);
  }

  if (warnings.length > 0) {
    const warnBox = document.createElement('div');
    warnBox.className = 'banner banner--info route-result__warnings';
    warnBox.textContent = warnings.join(' ');
    el.appendChild(warnBox);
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
