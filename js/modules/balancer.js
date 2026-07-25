/* ============================================================
   Module: Reaction Builder — predict products from reactants
   (via the chemistry knowledge base) OR balance a full equation,
   then animate it in the reaction chamber.
   ============================================================ */
import { html, qs, qsa, fmtFormula, toast, esc, round } from '../utils.js';
import { balance, classifyReaction, BalanceError } from '../engine/balancer.js';
import { parseFormula, molarMass } from '../engine/formula.js';
import { MASS } from '../data/elements.js';
import { speciesColor } from '../data/reactions.js';
import { predictProducts } from '../engine/predictor.js';
import { ParticleStage } from '../engine/particles.js';

function splitSide(str) { return str.split('+').map(s => s.trim()).filter(Boolean); }

function energyBadge(energy) {
  if (energy === 'exo') return `<span class="badge coral">🔥 Exothermic</span>`;
  if (energy === 'endo') return `<span class="badge cyan">❄️ Endothermic</span>`;
  return `<span class="badge muted">Neutral</span>`;
}

// Predict-mode examples: user gives only the reactants.
const PREDICT_EXAMPLES = [
  { name: 'Methane + oxygen', reactants: ['CH4', 'O2'] },
  { name: 'Octane + oxygen', reactants: ['C8H18', 'O2'] },
  { name: 'HCl + NaOH', reactants: ['HCl', 'NaOH'] },
  { name: 'HCl + limestone', reactants: ['HCl', 'CaCO3'] },
  { name: 'Zinc + acid', reactants: ['Zn', 'HCl'] },
  { name: 'Silver nitrate + salt', reactants: ['AgNO3', 'NaCl'] },
  { name: 'Barium chloride + sulfate', reactants: ['BaCl2', 'Na2SO4'] },
  { name: 'Zinc + copper sulfate', reactants: ['Zn', 'CuSO4'] },
  { name: 'Chlorine + bromide', reactants: ['Cl2', 'NaBr'] },
  { name: 'Sodium + water', reactants: ['Na', 'H2O'] },
  { name: 'Magnesium + oxygen', reactants: ['Mg', 'O2'] },
  { name: 'Limestone (heated)', reactants: ['CaCO3'] },
  { name: 'Thermite', reactants: ['Al', 'Fe2O3'] },
  { name: 'Haber process', reactants: ['N2', 'H2'] },
];

export default {
  id: 'builder',
  title: 'Reaction Builder',
  icon: '⚗️',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>⚗️ Reaction Builder <span class="tag">Predict &amp; balance</span></h1>
          <p class="lead">Enter <strong>any</strong> reactants and the engine predicts the products from a
            chemistry knowledge base — combustion, neutralisation, displacement, precipitation and more —
            then balances the equation and animates it. Or switch to Balance mode to check your own equation.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Build a reaction</h2></div>

            <div class="chip-row mb-3" role="tablist" aria-label="Mode">
              <button class="chip active" id="mode-predict" role="tab" aria-selected="true">🔮 Predict products</button>
              <button class="chip" id="mode-balance" role="tab" aria-selected="false">⚖️ Balance an equation</button>
            </div>

            <p class="card-sub" id="mode-hint">Enter just the reactants (separate with <span class="mono">+</span>) and I'll work out the products.</p>

            <div class="chip-row mb-3" id="presets"></div>

            <div class="field">
              <label for="reactants">Reactants</label>
              <input id="reactants" class="input mono" value="CH4 + O2" autocomplete="off" spellcheck="false" placeholder="e.g. CH4 + O2" />
            </div>
            <div class="field" id="products-field">
              <label for="products">Products <span class="dim" id="products-tag">(predicted)</span></label>
              <input id="products" class="input mono" value="" autocomplete="off" spellcheck="false" placeholder="predicted automatically" readonly />
            </div>

            <div class="btn-row">
              <button class="btn primary" id="go-btn">🔮 Predict &amp; React</button>
              <button class="btn ghost" id="clear-btn">Clear</button>
            </div>

            <div id="msg" class="mt-4"></div>
          </section>

          <section class="card">
            <div class="card-title-row"><h2>Result</h2><span id="type-badge"></span></div>
            <div id="equation" class="equation" aria-live="polite">
              <span class="dim">Your balanced equation will appear here…</span>
            </div>
            <div id="explain" class="mt-3"></div>
            <div class="stat-grid mt-4" id="stats"></div>

            <div class="stage mt-5" id="stage-wrap">
              <canvas id="chamber" aria-label="Animated reaction chamber"></canvas>
              <div class="stage-overlay" id="legend"></div>
            </div>
          </section>
        </div>
      </div>
    `);

    const el = id => qs('#' + id, root);
    let mode = 'predict'; // 'predict' | 'balance'

    const canvas = el('chamber');
    const stage = new ParticleStage(canvas, { aspect: 0.5 });
    stage.opts.onTick = (st) => st.detectCollisions((a, b) => { a.glow = 1; b.glow = 1; });

    /* ---------- presets ---------- */
    function renderPresets() {
      const box = el('presets');
      box.innerHTML = '';
      PREDICT_EXAMPLES.forEach(p => {
        const chip = html`<button class="chip" type="button">${esc(p.name)}</button>`;
        chip.addEventListener('click', () => {
          el('reactants').value = p.reactants.join(' + ');
          if (mode === 'balance') { setMode('predict'); }
          run();
        });
        box.appendChild(chip);
      });
    }

    /* ---------- mode switching ---------- */
    function setMode(m) {
      mode = m;
      el('mode-predict').classList.toggle('active', m === 'predict');
      el('mode-balance').classList.toggle('active', m === 'balance');
      el('mode-predict').setAttribute('aria-selected', m === 'predict');
      el('mode-balance').setAttribute('aria-selected', m === 'balance');
      const pIn = el('products');
      if (m === 'predict') {
        el('mode-hint').innerHTML = 'Enter just the reactants (separate with <span class="mono">+</span>) and I\'ll work out the products.';
        el('go-btn').innerHTML = '🔮 Predict &amp; React';
        el('products-tag').textContent = '(predicted)';
        pIn.readOnly = true; pIn.placeholder = 'predicted automatically'; pIn.value = '';
      } else {
        el('mode-hint').innerHTML = 'Enter both sides (separate with <span class="mono">+</span>) and I\'ll balance and check it.';
        el('go-btn').innerHTML = '⚖️ Balance &amp; React';
        el('products-tag').textContent = '(you enter these)';
        pIn.readOnly = false; pIn.placeholder = 'e.g. CO2 + H2O';
      }
      el('msg').innerHTML = '';
    }

    /* ---------- animation ---------- */
    function animateSpecies(species, coeffs) {
      stage.clearParticles();
      species.forEach((f, i) => {
        const count = Math.min(coeffs[i], 4);
        for (let k = 0; k < count; k++) {
          stage.add({
            r: 12 + Math.min(6, f.length),
            color: speciesColor(f),
            label: f.length <= 4 ? f : f.slice(0, 3),
            vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90,
          });
        }
      });
      stage.start();
      const seen = new Set();
      el('legend').innerHTML = species.filter(s => !seen.has(s) && seen.add(s))
        .map(f => `<span class="badge muted" style="border-color:${speciesColor(f)}55">
          <span style="width:9px;height:9px;border-radius:50%;background:${speciesColor(f)};display:inline-block"></span>
          ${fmtFormula(f)}</span>`).join('');
    }

    function clearResult(keepMsg) {
      el('equation').innerHTML = '<span class="dim">Your balanced equation will appear here…</span>';
      el('stats').innerHTML = ''; el('type-badge').innerHTML = ''; el('explain').innerHTML = '';
      if (!keepMsg) el('msg').innerHTML = '';
      stage.clearParticles(); el('legend').innerHTML = '';
    }

    /* ---------- display a balanced result ---------- */
    function display(reactants, products, type, energy, note) {
      let coeffs;
      try { coeffs = balance(reactants, products).coeffs; }
      catch (e) {
        el('msg').innerHTML = notice('err', e instanceof BalanceError ? esc(e.message) : 'Could not balance.');
        return;
      }
      const species = [...reactants, ...products];
      el('equation').innerHTML = renderEquation(reactants, products, coeffs);
      el('type-badge').innerHTML = `<span class="badge emerald">${esc(type)}</span>`;
      el('explain').innerHTML = note ? `<div class="notice info"><span class="n-ico">🔬</span><div>${esc(note)}</div></div>` : '';

      const totalAtoms = reactants.reduce((sum, f, i) =>
        sum + coeffs[i] * Object.values(parseFormula(f)).reduce((a, b) => a + b, 0), 0);
      const mm = molarMass(reactants[0], MASS);
      el('stats').innerHTML = `
        ${stat('Species', species.length, 'emerald')}
        ${stat('Atoms / side', totalAtoms, 'cyan')}
        ${stat(`M(${esc(reactants[0])})`, mm != null ? round(mm, 2) + ' g/mol' : '—', 'amber')}
        ${statRaw('Energy', energyBadge(energy))}`;

      animateSpecies(species, coeffs);
    }

    /* ---------- run ---------- */
    function run() {
      const rIn = el('reactants'), pIn = el('products');
      rIn.classList.remove('error'); pIn.classList.remove('error');
      el('msg').innerHTML = '';
      const reactants = splitSide(rIn.value);

      if (!reactants.length) {
        rIn.classList.add('error');
        el('msg').innerHTML = notice('err', 'Enter at least one reactant.');
        clearResult(true);
        return;
      }

      if (mode === 'predict') {
        const res = predictProducts(reactants);
        if (!res.ok) {
          el('msg').innerHTML = notice('err', esc(res.reason));
          clearResult(true);
          return;
        }
        if (res.noReaction) {
          clearResult(true);
          el('equation').innerHTML = `${reactants.map(fmtFormula).join(' <span class="plus">+</span> ')}<span class="arrow">→</span><span class="dim">no reaction</span>`;
          el('type-badge').innerHTML = `<span class="badge muted">No reaction</span>`;
          el('msg').innerHTML = notice('info', esc(res.reason));
          pIn.value = '';
          toast('No reaction predicted', 'info');
          return;
        }
        pIn.value = res.products.join(' + ');
        display(reactants, res.products, res.type, res.energy, res.note);
        toast(res.matched ? 'Matched a known reaction' : `Predicted: ${res.type.toLowerCase()}`, 'ok');
      } else {
        const products = splitSide(pIn.value);
        if (!products.length) {
          pIn.classList.add('error');
          el('msg').innerHTML = notice('err', 'Enter at least one product (or switch to Predict mode).');
          clearResult(true);
          return;
        }
        for (const [side, list, node] of [['reactant', reactants, rIn], ['product', products, pIn]]) {
          for (const f of list) {
            try { parseFormula(f); }
            catch (e) { node.classList.add('error'); el('msg').innerHTML = notice('err', `Can't read ${side} “${esc(f)}”. ${esc(e.message)}`); return; }
          }
        }
        let coeffs;
        try { coeffs = balance(reactants, products).coeffs; }
        catch (e) { el('msg').innerHTML = notice('err', e instanceof BalanceError ? esc(e.message) : 'Could not balance.'); return; }
        const type = classifyReaction(reactants, products);
        display(reactants, products, type, inferEnergy(type), null);
        toast(`Balanced: ${type.toLowerCase()}`, 'ok');
      }
    }

    /* ---------- wire up ---------- */
    el('mode-predict').addEventListener('click', () => { setMode('predict'); run(); });
    el('mode-balance').addEventListener('click', () => {
      setMode('balance');
      // seed products with a sensible default for balance mode
      if (!el('products').value) el('products').value = 'CO2 + H2O';
      el('msg').innerHTML = '';
    });
    el('go-btn').addEventListener('click', run);
    el('clear-btn').addEventListener('click', () => { el('reactants').value = ''; el('products').value = ''; clearResult(); });
    el('reactants').addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    el('products').addEventListener('keydown', e => { if (e.key === 'Enter') run(); });

    renderPresets();
    setMode('predict');
    run();

    return () => stage.destroy();
  },
};

function renderEquation(reactants, products, coeffs) {
  const part = (list, offset) => list.map((f, i) => {
    const c = coeffs[offset + i];
    const coef = c === 1 ? '' : `<span class="coef">${c}</span>`;
    return `<span class="sp">${coef}${fmtFormula(f)}</span>`;
  }).join('<span class="plus">+</span>');
  return `${part(reactants, 0)}<span class="arrow">→</span>${part(products, reactants.length)}`;
}
function inferEnergy(type) {
  if (type === 'Combustion') return 'exo';
  if (type === 'Decomposition') return 'endo';
  return 'neutral';
}
function stat(label, value, color = '') {
  return `<div class="stat"><div class="stat-label">${esc(label)}</div>
    <div class="stat-value ${color}">${esc(String(value))}</div></div>`;
}
function statRaw(label, valueHTML) {
  return `<div class="stat"><div class="stat-label">${esc(label)}</div>
    <div class="stat-value" style="font-size:1rem">${valueHTML}</div></div>`;
}
function notice(kind, msg) {
  const ico = kind === 'err' ? '⛔' : kind === 'ok' ? '✅' : 'ℹ️';
  return `<div class="notice ${kind}"><span class="n-ico">${ico}</span><div>${msg}</div></div>`;
}
