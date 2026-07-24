/* ============================================================
   main.js — app router / shell controller.
   Registers the six chemistry labs, renders the nav, handles
   hash routing, keyboard shortcuts and the mobile menu.
   ============================================================ */
import { qs, html } from './utils.js';

import balancer from './modules/balancer.js';
import acidbase from './modules/acidbase.js';
import precipitation from './modules/precipitation.js';
import kinetics from './modules/kinetics.js';
import organic from './modules/organic.js';
import periodic from './modules/periodic.js';

const MODULES = [balancer, acidbase, precipitation, kinetics, organic, periodic];

const navEl = qs('#nav');
const rootEl = qs('#module-root');
const viewport = qs('#module-viewport');
const sidebar = qs('.sidebar');
const menuToggle = qs('#menu-toggle');

let current = null;    // active module
let cleanup = null;    // active module cleanup fn

/* ---------- Build nav ---------- */
MODULES.forEach((m, i) => {
  const btn = html`<button class="nav-btn" data-id="${m.id}" type="button">
    <span class="nav-ico" aria-hidden="true">${m.icon}</span>
    <span class="nav-label">${m.title}</span>
    <span class="nav-key" aria-hidden="true">${i + 1}</span>
  </button>`;
  btn.addEventListener('click', () => { location.hash = m.id; });
  navEl.appendChild(btn);
});

/* ---------- Routing ---------- */
function activate(id) {
  const m = MODULES.find(x => x.id === id) || MODULES[0];
  if (current === m) return;

  // teardown previous
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.warn(e); } }
  cleanup = null;
  rootEl.innerHTML = '';

  current = m;
  // highlight nav
  navEl.querySelectorAll('.nav-btn').forEach(b => {
    const on = b.dataset.id === m.id;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });

  try {
    cleanup = m.mount(rootEl) || null;
  } catch (err) {
    console.error(`Module "${m.id}" failed to mount:`, err);
    rootEl.appendChild(html`<div class="notice err"><span class="n-ico">⛔</span>
      <div>Something went wrong loading this lab. Check the console for details.</div></div>`);
  }

  document.title = `${m.title} · Reactor`;
  viewport.focus({ preventScroll: true });
  closeMenu();
}

function route() {
  const id = location.hash.replace('#', '') || MODULES[0].id;
  activate(id);
}
window.addEventListener('hashchange', route);

/* ---------- Keyboard shortcuts (1..6) ---------- */
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const idx = parseInt(e.key, 10);
  if (idx >= 1 && idx <= MODULES.length) {
    location.hash = MODULES[idx - 1].id;
  }
});

/* ---------- Mobile menu ---------- */
function openMenu() { sidebar.classList.add('open'); menuToggle?.setAttribute('aria-expanded', 'true'); }
function closeMenu() { sidebar.classList.remove('open'); menuToggle?.setAttribute('aria-expanded', 'false'); }
menuToggle?.addEventListener('click', () => {
  sidebar.classList.contains('open') ? closeMenu() : openMenu();
});
document.addEventListener('click', (e) => {
  if (window.innerWidth > 860) return;
  if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && e.target !== menuToggle && !menuToggle.contains(e.target)) {
    closeMenu();
  }
});

/* ---------- Dev self-tests (console only) ---------- */
(async () => {
  try {
    const [{ __selfTest: ft }, { __selfTest: bt }, { __selfTest: pt }] = await Promise.all([
      import('./engine/formula.js'),
      import('./engine/balancer.js'),
      import('./engine/predictor.js'),
    ]);
    const ff = ft(), bf = bt(), pf = pt();
    if (ff.length || bf.length || pf.length) {
      console.warn('⚠️ Engine self-tests found issues:', { formula: ff, balancer: bf, predictor: pf });
    } else {
      console.info('%c✓ Reactor engine self-tests passed', 'color:#34d399;font-weight:700');
    }
  } catch (e) { console.warn('Self-test skipped:', e); }
})();

/* ---------- Go ---------- */
route();
