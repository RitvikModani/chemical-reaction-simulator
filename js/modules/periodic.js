/* ============================================================
   Module: Periodic Table Explorer
   Interactive periodic table with category colouring, search
   and an element detail card.
   ============================================================ */
import { html, qs, qsa, esc } from '../utils.js';
import { ELEMENTS, CATEGORIES, BY_SYMBOL, FACTS } from '../data/elements.js';

export default {
  id: 'periodic',
  title: 'Periodic Table',
  icon: '🔬',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>🔬 Periodic Table <span class="tag">118 elements</span></h1>
          <p class="lead">Every element, colour-coded by family. Click a cell — or search — to see its
            details. This is the data that powers the other labs.</p>
        </header>

        <div class="card">
          <div class="flex between wrap gap-3 mb-3 items-center">
            <input id="pt-search" class="input" style="max-width:260px" placeholder="Search name or symbol…" autocomplete="off" />
            <div id="pt-selected-mini" class="muted"></div>
          </div>
          <div class="ptable-wrap">
            <div class="ptable" id="ptable" role="grid" aria-label="Periodic table"></div>
          </div>
          <div class="legend" id="pt-legend"></div>
        </div>

        <div class="card mt-5" id="pt-detail-card">
          <div id="pt-detail"></div>
        </div>
      </div>
    `);

    const el = id => qs('#' + id, root);
    const table = el('ptable');

    // Build grid cells; use CSS grid coordinates.
    ELEMENTS.forEach(e => {
      const cat = CATEGORIES[e.cat];
      const cell = html`<button class="pt-cell ${cat.cls}" role="gridcell"
        style="grid-column:${e.x};grid-row:${e.y}" data-sym="${e.s}"
        title="${esc(e.name)}" aria-label="${esc(e.name)}, atomic number ${e.n}">
        <span class="pt-num">${e.n}</span>
        <span class="pt-sym">${e.s}</span>
        <span class="pt-name">${esc(e.name)}</span>
      </button>`;
      cell.addEventListener('click', () => select(e.s));
      table.appendChild(cell);
    });

    // Placeholder markers for the La/Ac series position in the main body.
    ['*', '**'].forEach((mark, i) => {
      const c = html`<div class="pt-cell" style="grid-column:3;grid-row:${6 + i};opacity:.5;cursor:default" aria-hidden="true">
        <span class="pt-sym" style="font-size:.7rem">${mark}</span></div>`;
      table.appendChild(c);
    });

    // Legend
    el('pt-legend').innerHTML = Object.entries(CATEGORIES).map(([k, v]) =>
      `<span class="lg"><span class="sw ${v.cls}"></span>${esc(v.label)}</span>`).join('');

    function select(sym) {
      const e = BY_SYMBOL[sym];
      if (!e) return;
      qsa('.pt-cell', table).forEach(c => c.classList.toggle('selected', c.dataset.sym === sym));
      const cat = CATEGORIES[e.cat];
      el('pt-detail').innerHTML = `
        <div class="flex gap-3 wrap items-center" style="justify-content:space-between">
          <div class="flex gap-3 items-center">
            <div class="pt-cell ${cat.cls}" style="width:84px;height:84px;cursor:default;flex:0 0 auto">
              <span class="pt-num">${e.n}</span>
              <span class="pt-sym" style="font-size:1.6rem">${e.s}</span>
            </div>
            <div>
              <h2 style="margin:0">${esc(e.name)}</h2>
              <span class="badge ${badgeCls(e.cat)}">${esc(cat.label)}</span>
            </div>
          </div>
        </div>
        <div class="stat-grid mt-5">
          ${stat('Atomic number', e.n, 'emerald')}
          ${stat('Atomic mass', e.mass + ' u', 'amber')}
          ${stat('Period', e.y <= 7 ? e.y : (e.cat === 'lanthanide' ? 6 : 7), 'cyan')}
          ${stat('Group', groupOf(e), '')}
        </div>
        ${FACTS[e.s] ? `<div class="notice info mt-4"><span class="n-ico">💡</span><div>${esc(FACTS[e.s])}</div></div>` : ''}`;
      el('pt-selected-mini').textContent = `${e.name} · ${e.mass} u`;
    }

    // Search
    el('pt-search').addEventListener('input', (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      let firstMatch = null;
      qsa('.pt-cell', table).forEach(c => {
        const sym = c.dataset.sym;
        if (!sym) return;
        const e = BY_SYMBOL[sym];
        const match = !q || e.s.toLowerCase().startsWith(q) || e.name.toLowerCase().includes(q) || String(e.n) === q;
        c.style.opacity = match ? '1' : '0.15';
        if (match && !firstMatch) firstMatch = sym;
      });
      if (q && firstMatch) select(firstMatch);
    });

    select('C');
    return () => {};
  },
};

function groupOf(e) {
  if (e.cat === 'lanthanide' || e.cat === 'actinide') return '—';
  return e.x;
}
function badgeCls(cat) {
  if (cat === 'nonmetal' || cat === 'metalloid') return 'emerald';
  if (cat === 'noble-gas' || cat.includes('halogen')) return 'cyan';
  if (cat === 'alkali-metal' || cat === 'actinide') return 'coral';
  return 'amber';
}
function stat(label, value, color = '') {
  return `<div class="stat"><div class="stat-label">${esc(label)}</div>
    <div class="stat-value ${color}">${esc(String(value))}</div></div>`;
}
