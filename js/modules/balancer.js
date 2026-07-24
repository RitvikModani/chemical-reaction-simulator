/* ============================================================
   Module: Reaction Builder & Equation Balancer
   ============================================================ */
import { html, qs, qsa, fmtFormula, toast, esc, round } from '../utils.js';
import { balance, classifyReaction, BalanceError } from '../engine/balancer.js';
import { parseFormula } from '../engine/formula.js';
import { molarMass } from '../engine/formula.js';
import { MASS } from '../data/elements.js';
import { REACTION_PRESETS, speciesColor } from '../data/reactions.js';
import { ParticleStage } from '../engine/particles.js';

function splitSide(str) {
  return str.split('+').map(s => s.trim()).filter(Boolean);
}

function energyBadge(energy) {
  if (energy === 'exo') return `<span class="badge coral">🔥 Exothermic</span>`;
  if (energy === 'endo') return `<span class="badge cyan">❄️ Endothermic</span>`;
  return `<span class="badge muted">Neutral</span>`;
}

export default {
  id: 'builder',
  title: 'Reaction Builder',
  icon: '⚗️',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>⚗️ Reaction Builder <span class="tag">Stoichiometry</span></h1>
          <p class="lead">Combine reactants and let the engine balance the equation by solving the
            element-conservation matrix — then watch the molecules react in the chamber.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Build a reaction</h2></div>
            <p class="card-sub">Separate species with <span class="mono">+</span>. Try a preset or type your own.</p>

            <div class="chip-row mb-3" id="presets"></div>

            <div class="field">
              <label for="reactants">Reactants</label>
              <input id="reactants" class="input mono" value="C3H8 + O2" autocomplete="off" spellcheck="false" />
            </div>
            <div class="field">
              <label for="products">Products</label>
              <input id="products" class="input mono" value="CO2 + H2O" autocomplete="off" spellcheck="false" />
            </div>

            <div class="btn-row">
              <button class="btn primary" id="balance-btn">⚖️ Balance &amp; React</button>
              <button class="btn ghost" id="clear-btn">Clear</button>
            </div>

            <div id="msg" class="mt-4"></div>
          </section>

          <section class="card">
            <div class="card-title-row">
              <h2>Result</h2>
              <span id="type-badge"></span>
            </div>
            <div id="equation" class="equation" aria-live="polite">
              <span class="dim">Balanced equation will appear here…</span>
            </div>
            <div class="stat-grid mt-4" id="stats"></div>

            <div class="stage mt-5" id="stage-wrap">
              <canvas id="chamber" aria-label="Animated reaction chamber"></canvas>
              <div class="stage-overlay" id="legend"></div>
            </div>
          </section>
        </div>
      </div>
    `);

    // Presets
    const presetsEl = qs('#presets', root);
    REACTION_PRESETS.forEach(p => {
      const chip = html`<button class="chip" type="button" title="${esc(p.note)}">${esc(p.name)}</button>`;
      chip.addEventListener('click', () => {
        qs('#reactants', root).value = p.reactants.join(' + ');
        qs('#products', root).value = p.products.join(' + ');
        run(p);
      });
      presetsEl.appendChild(chip);
    });

    const canvas = qs('#chamber', root);
    const stage = new ParticleStage(canvas, { aspect: 0.5 });
    let collideTimer = 0;
    stage.opts.onTick = (st, dt) => {
      collideTimer += dt;
      st.detectCollisions((a, b) => { a.glow = 1; b.glow = 1; });
    };

    function animateSpecies(species, coeffs) {
      stage.clearParticles();
      const total = Math.min(28, species.reduce((s, _, i) => s + Math.min(coeffs[i], 4), 0));
      species.forEach((f, i) => {
        const count = Math.min(coeffs[i], 4);
        for (let k = 0; k < count; k++) {
          stage.add({
            r: 12 + Math.min(6, f.length),
            color: speciesColor(f),
            label: f.length <= 4 ? f : f.slice(0, 3),
            vx: (Math.random() - 0.5) * 90,
            vy: (Math.random() - 0.5) * 90,
          });
        }
      });
      stage.start();
      renderLegend(species);
    }

    function renderLegend(species) {
      const seen = new Set();
      qs('#legend', root).innerHTML = species.filter(s => !seen.has(s) && seen.add(s))
        .map(f => `<span class="badge muted" style="border-color:${speciesColor(f)}55">
          <span style="width:9px;height:9px;border-radius:50%;background:${speciesColor(f)};display:inline-block"></span>
          ${fmtFormula(f)}</span>`).join('');
    }

    function run(preset) {
      const msg = qs('#msg', root);
      const eqEl = qs('#equation', root);
      const typeBadge = qs('#type-badge', root);
      const statsEl = qs('#stats', root);
      const rIn = qs('#reactants', root), pIn = qs('#products', root);
      rIn.classList.remove('error'); pIn.classList.remove('error');
      msg.innerHTML = '';

      const reactants = splitSide(rIn.value);
      const products = splitSide(pIn.value);

      if (!reactants.length || !products.length) {
        msg.innerHTML = notice('err', 'Enter at least one reactant and one product.');
        return;
      }
      // validate parse first for friendly per-field errors
      for (const [side, list, el] of [['reactant', reactants, rIn], ['product', products, pIn]]) {
        for (const f of list) {
          try { parseFormula(f); }
          catch (e) { el.classList.add('error'); msg.innerHTML = notice('err', `Can't read ${side} “${esc(f)}”. ${esc(e.message)}`); return; }
        }
      }

      let result;
      try {
        result = balance(reactants, products);
      } catch (e) {
        if (e instanceof BalanceError) { msg.innerHTML = notice('err', esc(e.message)); return; }
        throw e;
      }

      const { coeffs } = result;
      const species = [...reactants, ...products];
      eqEl.innerHTML = renderEquation(reactants, products, coeffs);

      const type = classifyReaction(reactants, products);
      typeBadge.innerHTML = `<span class="badge emerald">${esc(type)}</span>`;

      // stats: species count, atoms conserved, sample molar mass, energy
      const totalAtoms = reactants.reduce((sum, f, i) => {
        const c = parseFormula(f); return sum + coeffs[i] * Object.values(c).reduce((a, b) => a + b, 0);
      }, 0);
      const mm = molarMass(reactants[0], MASS);
      statsEl.innerHTML = `
        ${stat('Species', species.length, 'emerald')}
        ${stat('Atoms / side', totalAtoms, 'cyan')}
        ${stat(`M(${esc(reactants[0])})`, mm != null ? round(mm, 2) + ' g/mol' : '—', 'amber')}
        ${statRaw('Energy', energyBadge(preset ? preset.energy : inferEnergy(type)))}
      `;

      animateSpecies(species, coeffs);
      toast(`Balanced: ${type.toLowerCase()} reaction`, 'ok');
    }

    // wire buttons
    qs('#balance-btn', root).addEventListener('click', () => run(null));
    qs('#clear-btn', root).addEventListener('click', () => {
      qs('#reactants', root).value = ''; qs('#products', root).value = '';
      qs('#equation', root).innerHTML = '<span class="dim">Balanced equation will appear here…</span>';
      qs('#stats', root).innerHTML = ''; qs('#type-badge', root).innerHTML = '';
      qs('#msg', root).innerHTML = '';
      stage.clearParticles(); qs('#legend', root).innerHTML = '';
    });
    [qs('#reactants', root), qs('#products', root)].forEach(inp =>
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(null); }));

    // initial
    run(REACTION_PRESETS.find(p => p.id === 'propane'));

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
