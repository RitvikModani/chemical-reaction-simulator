/* ============================================================
   utils.js — small DOM + formatting helpers.
   ============================================================ */

/** Create an element from an HTML string (first root node). */
export function html(strings, ...values) {
  const src = Array.isArray(strings)
    ? strings.reduce((acc, s, i) => acc + s + (values[i] ?? ''), '')
    : String(strings);
  const tpl = document.createElement('template');
  tpl.innerHTML = src.trim();
  return tpl.content.firstElementChild;
}

/** querySelector shorthand scoped to root (default document). */
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Clamp a number. */
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Safe float parse with fallback. */
export function num(v, fallback = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Round to `d` decimals, trimming trailing zeros. */
export function round(v, d = 2) {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
}

/** Escape text for safe HTML insertion. */
export function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

/** Format a formula string with subscripts for display. */
export function fmtFormula(f) {
  return esc(f)
    .replace(/([A-Za-z\)\]])(\d+)/g, '$1<sub>$2</sub>')
    .replace(/\^(\d*[+-])/g, '<sup>$1</sup>');
}

/** Debounce a function. */
export function debounce(fn, ms = 150) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

let toastRegion;
/** Show an ephemeral toast. type: 'ok'|'warn'|'err'|'info' */
export function toast(msg, type = 'ok', ms = 3200) {
  toastRegion = toastRegion || document.getElementById('toast-region');
  if (!toastRegion) return;
  const icons = { ok: '✅', warn: '⚠️', err: '⛔', info: 'ℹ️' };
  const el = html`<div class="toast ${type === 'ok' ? '' : type}" role="status">
    <span class="t-ico" aria-hidden="true">${icons[type] || 'ℹ️'}</span>
    <span>${esc(msg)}</span>
  </div>`;
  toastRegion.appendChild(el);
  // Keep at most 3 stacked toasts so they never bury the UI.
  while (toastRegion.children.length > 3) toastRegion.firstElementChild.remove();
  setTimeout(() => {
    el.style.transition = 'opacity .3s, transform .3s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    setTimeout(() => el.remove(), 320);
  }, ms);
}
