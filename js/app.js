/**
 * Điểm vào (entry point) của BookRouteHN.
 * Kiểm tra môi trường chạy (file://, thư viện vendor) và khởi tạo bản đồ nền.
 */

import { UI_MESSAGES } from './config.js';
import { initMap } from './mapLayers.js';

function showBanner(kind, text) {
  const region = document.getElementById('bannerRegion');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `banner banner--${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = text;
  region.appendChild(el);
}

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
 * Khởi động ứng dụng: kiểm tra giao thức file://, kiểm tra thư viện UMD rồi dựng bản đồ nền.
 */
export function init() {
  wireMobileDrawer();

  if (window.location.protocol === 'file:') {
    showBanner('error', UI_MESSAGES.fileProtocol);
    return;
  }

  if (!window.L || !window.turf || typeof window.L.heatLayer !== 'function') {
    console.error('[BookRouteHN] Thiếu thư viện UMD trong assets/vendor/.');
    showBanner('error', UI_MESSAGES.missingVendor);
    return;
  }

  initMap('map');
}

init();
