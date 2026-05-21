'use strict';
(function () {

  // ── Cart Badge ──────────────────────────────────────
  // يقرأ عدد العناصر من sessionStorage (في صفحة المنتجات)
  // أو يحسبها من الـ cart in-memory
  function syncCartBadge(count) {
    const badge = document.getElementById('header-cart-count');
    if (!badge) return;
    const n = typeof count === 'number' ? count : 0;
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.style.display = n > 0 ? 'flex' : 'none';
  }

  // تُصدَّر للـ productOrder.js ليستخدمها
  window.VeroHeader = { syncCartBadge };

  // ── Sidebar (للمسجّل فقط) ───────────────────────────
  const toggleBtn  = document.getElementById('menu-toggle-btn');
  const closeBtn   = document.getElementById('sidebar-close');
  const sidebar    = document.getElementById('sidebar-menu');
  const overlay    = document.getElementById('sidebar-overlay');

  if (!toggleBtn || !sidebar) return;

  function openSidebar() {
    sidebar.classList.add('open');
    overlay.classList.add('open');
    sidebar.setAttribute('aria-hidden', 'false');
    toggleBtn.setAttribute('aria-expanded', 'true');
    // Focus trap: أول element قابل للـ focus
    const firstFocusable = sidebar.querySelector('button, a');
    if (firstFocusable) firstFocusable.focus();
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
    sidebar.setAttribute('aria-hidden', 'true');
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.focus();
  }

  toggleBtn.addEventListener('click', openSidebar);
  closeBtn && closeBtn.addEventListener('click', closeSidebar);
  overlay.addEventListener('click', closeSidebar);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sidebar.classList.contains('open')) {
      closeSidebar();
    }
  });

})();
