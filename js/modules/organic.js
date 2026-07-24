/* ============================================================
   Module: Organic Chemistry
   Functional-group explorer + organic reaction templates +
   an alkane combustion calculator (auto-balanced).
   ============================================================ */
import { html, qs, qsa, toast, esc, fmtFormula } from '../utils.js';
import { FUNCTIONAL_GROUPS, ORGANIC_REACTIONS, ALKANES } from '../data/organic.js';
import { balance } from '../engine/balancer.js';

export default {
  id: 'organic',
  title: 'Organic Chemistry',
  icon: '🧬',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>🧬 Organic Chemistry <span class="tag">Carbon compounds</span></h1>
          <p class="lead">Explore functional groups, run classic organic reactions, and balance the
            combustion of any alkane from methane to decane.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Functional groups</h2></div>
            <p class="card-sub">Tap a group to see its structure, example and behaviour.</p>
            <div class="chip-row mb-3" id="fg-chips"></div>
            <div id="fg-detail"></div>
          </section>

          <section class="card">
            <div class="card-title-row"><h2>Organic reactions</h2></div>
            <div class="chip-row mb-3" id="rxn-chips"></div>
            <div id="rxn-detail"></div>
          </section>
        </div>

        <section class="card mt-5">
          <div class="card-title-row"><h2>⛽ Alkane combustion calculator</h2></div>
          <p class="card-sub">Pick an alkane; the balancer works out complete combustion to CO₂ and H₂O.</p>
          <div class="field" style="max-width:280px">
            <label for="alkane-sel">Alkane</label>
            <select id="alkane-sel" class="select">
              ${ALKANES.map(a => `<option value="${a.formula}">${a.name} (${a.formula})</option>`).join('')}
            </select>
          </div>
          <div id="combustion-eq" class="equation mt-4"></div>
          <div id="combustion-stats" class="stat-grid mt-4"></div>
        </section>
      </div>
    `);

    const el = id => qs('#' + id, root);

    // Functional groups
    const fgChips = el('fg-chips');
    FUNCTIONAL_GROUPS.forEach((g, i) => {
      const chip = html`<button class="chip ${i === 0 ? 'active' : ''}" type="button" data-id="${g.id}">${esc(g.name)}</button>`;
      chip.addEventListener('click', () => {
        qsa('.chip', fgChips).forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        showGroup(g);
      });
      fgChips.appendChild(chip);
    });
    function showGroup(g) {
      el('fg-detail').innerHTML = `
        <div class="struct mb-3">${esc(g.general)} &nbsp;·&nbsp; suffix <strong>${esc(g.suffix)}</strong></div>
        <p>${esc(g.desc)}</p>
        <div class="notice info mt-4"><span class="n-ico">🔬</span>
          <div>Example: <strong>${esc(g.exName)}</strong> — ${fmtFormula(g.example)}</div></div>`;
    }
    showGroup(FUNCTIONAL_GROUPS[0]);

    // Reactions
    const rxnChips = el('rxn-chips');
    ORGANIC_REACTIONS.forEach((r, i) => {
      const chip = html`<button class="chip ${i === 0 ? 'active' : ''}" type="button">${esc(r.name)}</button>`;
      chip.addEventListener('click', () => {
        qsa('.chip', rxnChips).forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        showReaction(r);
      });
      rxnChips.appendChild(chip);
    });
    function showReaction(r) {
      let eqHTML;
      try {
        const { coeffs } = balance(r.reactants, r.products);
        eqHTML = renderEq(r.reactants, r.products, coeffs);
      } catch {
        eqHTML = renderEq(r.reactants, r.products, r.reactants.concat(r.products).map(() => 1));
      }
      el('rxn-detail').innerHTML = `
        <div class="flex gap-3 wrap mb-3">
          <span class="badge emerald">${esc(r.type)}</span>
          <span class="badge muted">${esc(r.condition)}</span>
        </div>
        <div class="equation">${eqHTML}</div>
        <p class="mt-4 muted">${esc(r.note)}</p>`;
    }
    showReaction(ORGANIC_REACTIONS[0]);

    // Combustion calculator
    function combustion() {
      const formula = el('alkane-sel').value;
      try {
        const { coeffs } = balance([formula, 'O2'], ['CO2', 'H2O']);
        el('combustion-eq').innerHTML = renderEq([formula, 'O2'], ['CO2', 'H2O'], coeffs);
        const alk = ALKANES.find(a => a.formula === formula);
        el('combustion-stats').innerHTML = `
          ${stat('Fuel', alk ? alk.name : formula, 'emerald')}
          ${stat('O₂ needed', coeffs[1] + ' mol', 'coral')}
          ${stat('CO₂ made', coeffs[2] + ' mol', 'amber')}
          ${stat('H₂O made', coeffs[3] + ' mol', 'cyan')}`;
      } catch (e) {
        el('combustion-eq').innerHTML = `<span class="notice err"><span class="n-ico">⛔</span> Couldn’t balance that.</span>`;
      }
    }
    el('alkane-sel').addEventListener('change', combustion);
    el('alkane-sel').value = 'C3H8';
    combustion();

    return () => {};
  },
};

function renderEq(reactants, products, coeffs) {
  const part = (list, off) => list.map((f, i) => {
    const c = coeffs[off + i];
    const coef = c === 1 ? '' : `<span class="coef">${c}</span>`;
    return `<span class="sp">${coef}${fmtFormula(f)}</span>`;
  }).join('<span class="plus">+</span>');
  return `${part(reactants, 0)}<span class="arrow">→</span>${part(products, reactants.length)}`;
}
function stat(label, value, color = '') {
  return `<div class="stat"><div class="stat-label">${esc(label)}</div>
    <div class="stat-value ${color}">${esc(String(value))}</div></div>`;
}
