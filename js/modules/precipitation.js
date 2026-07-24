/* ============================================================
   Module: Precipitation & Solubility
   Mix two ionic solutions; solubility rules decide whether a
   precipitate forms. Shows the net ionic equation + animation.
   ============================================================ */
import { html, qs, qsa, toast, esc, fmtFormula } from '../utils.js';
import { CATIONS, ANIONS, solubility, saltFormula } from '../data/solubility.js';
import { ParticleStage } from '../engine/particles.js';

const PRESETS = [
  { name: 'AgNO₃ + NaCl', a: ['Ag', 'NO3'], b: ['Na', 'Cl'] },
  { name: 'BaCl₂ + Na₂SO₄', a: ['Ba', 'Cl'], b: ['Na', 'SO4'] },
  { name: 'Pb(NO₃)₂ + KI', a: ['Pb', 'NO3'], b: ['K', 'I'] },
  { name: 'CuSO₄ + NaOH', a: ['Cu', 'SO4'], b: ['Na', 'OH'] },
  { name: 'NaCl + KNO₃', a: ['Na', 'Cl'], b: ['K', 'NO3'] },
];

export default {
  id: 'precipitation',
  title: 'Precipitation',
  icon: '💧',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>💧 Precipitation Lab <span class="tag">Solubility rules</span></h1>
          <p class="lead">Mix two soluble ionic solutions and see whether the ions swap partners to
            form an insoluble precipitate — decided by the standard solubility rules, with the net
            ionic equation worked out for you.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Choose two solutions</h2></div>
            <div class="chip-row mb-3" id="precip-presets"></div>

            <div class="grid cols-2">
              <div>
                <h3 class="mb-3">Solution A</h3>
                ${ionSelect('catA', 'Cation', CATIONS)}
                ${ionSelect('anA', 'Anion', ANIONS)}
              </div>
              <div>
                <h3 class="mb-3">Solution B</h3>
                ${ionSelect('catB', 'Cation', CATIONS)}
                ${ionSelect('anB', 'Anion', ANIONS)}
              </div>
            </div>

            <div class="btn-row mt-4">
              <button class="btn primary" id="mix-btn">🧫 Mix solutions</button>
            </div>
            <div id="precip-msg" class="mt-4"></div>
          </section>

          <section class="card">
            <div class="card-title-row"><h2>Result</h2><span id="precip-verdict"></span></div>
            <div class="stage" style="min-height:200px">
              <canvas id="precip-canvas" aria-label="Animated mixing beaker"></canvas>
            </div>
            <div id="net-ionic" class="equation mt-4"><span class="dim">Mix two solutions to see the reaction…</span></div>
            <div id="precip-detail" class="mt-4"></div>
          </section>
        </div>
      </div>
    `);

    const el = id => qs('#' + id, root);
    // defaults
    el('catA').value = 'Ag'; el('anA').value = 'NO3';
    el('catB').value = 'Na'; el('anB').value = 'Cl';

    const canvas = el('precip-canvas');
    const stage = new ParticleStage(canvas, { aspect: 0.55, wallBounce: true });
    let settling = false, floorY = 0;
    stage.opts.onTick = (st, dt) => {
      floorY = st.h;
      if (!settling) return;
      for (const p of st.particles) {
        if (!p.settle) continue;
        p.vy += 140 * dt;         // gravity
        if (p.y >= st.h - p.r) { p.y = st.h - p.r; p.vy = 0; p.vx *= 0.7; }
      }
    };

    const presetsEl = el('precip-presets');
    PRESETS.forEach(p => {
      const chip = html`<button class="chip" type="button">${esc(p.name)}</button>`;
      chip.addEventListener('click', () => {
        el('catA').value = p.a[0]; el('anA').value = p.a[1];
        el('catB').value = p.b[0]; el('anB').value = p.b[1];
        mix();
      });
      presetsEl.appendChild(chip);
    });

    function ionColor(id) { return (CATIONS.find(c => c.id === id) || {}).color || '#cbd5e1'; }

    function mix() {
      const catA = el('catA').value, anA = el('anA').value;
      const catB = el('catB').value, anB = el('anB').value;
      const msg = el('precip-msg');
      msg.innerHTML = '';

      // sanity: starting solutions should be soluble
      const solA = solubility(catA, anA), solB = solubility(catB, anB);
      if (!solA.soluble || !solB.soluble) {
        const bad = !solA.soluble ? `${label(catA)}/${label(anA)}` : `${label(catB)}/${label(anB)}`;
        msg.innerHTML = notice('info', `Heads up: ${bad} isn’t very soluble, so it wouldn’t make a clear starting solution. Mixing anyway for illustration.`);
      }

      // swap partners
      const prod1 = { cat: catA, an: anB, sol: solubility(catA, anB), f: saltFormula(catA, anB) };
      const prod2 = { cat: catB, an: anA, sol: solubility(catB, anA), f: saltFormula(catB, anA) };
      const precipitates = [prod1, prod2].filter(p => !p.sol.soluble);

      // animation
      stage.clearParticles();
      settling = false;
      const colA = ionColor(catA), colB = ionColor(catB);
      stage.spawn(9, () => ({ r: 9, color: colA, vx: (Math.random() - .5) * 80, vy: (Math.random() - .5) * 80 }));
      stage.spawn(9, () => ({ r: 9, color: colB, vx: (Math.random() - .5) * 80, vy: (Math.random() - .5) * 80 }));

      if (precipitates.length) {
        // add settling precipitate particles
        const pc = precipitates[0].sol.color || '#e5e7eb';
        settling = true;
        stage.spawn(16, () => ({ r: 6 + Math.random() * 4, color: pc, settle: true, vx: (Math.random() - .5) * 30, vy: 10 }));
        el('precip-verdict').innerHTML = `<span class="badge coral">⬇ Precipitate forms</span>`;
        toast('Precipitate forms!', 'ok');
      } else {
        el('precip-verdict').innerHTML = `<span class="badge muted">No reaction</span>`;
        toast('No precipitate — ions stay dissolved', 'info');
      }
      stage.start();

      // net ionic equation
      el('net-ionic').innerHTML = renderNetIonic(catA, anA, catB, anB, precipitates);

      // detail
      el('precip-detail').innerHTML = [prod1, prod2].map(p => {
        const ok = p.sol.soluble;
        return `<div class="notice ${ok ? '' : 'ok'}" style="margin-bottom:8px">
          <span class="n-ico">${ok ? '💧' : '⬇️'}</span>
          <div><strong>${fmtFormula(p.f)}</strong> — ${ok ? 'soluble (stays in solution)' : 'insoluble → precipitate'}.
          <span class="muted">${esc(p.sol.reason)}</span></div></div>`;
      }).join('');
    }

    el('mix-btn').addEventListener('click', mix);
    qsa('select', root).forEach(s => s.addEventListener('change', mix));

    mix();
    return () => stage.destroy();
  },
};

function label(id) {
  return (CATIONS.find(c => c.id === id) || ANIONS.find(a => a.id === id) || {}).label || id;
}

function renderNetIonic(catA, anA, catB, anB, precipitates) {
  if (!precipitates.length) {
    return `<span class="dim">No net reaction — all ions remain spectators (soluble).</span>`;
  }
  return precipitates.map(p => {
    const c = CATIONS.find(x => x.id === p.cat);
    const a = ANIONS.find(x => x.id === p.an);
    const nc = a.charge, na = c.charge; // for display of stoichiometry
    const coefC = nc === 1 ? '' : `<span class="coef">${nc}</span>`;
    const coefA = na === 1 ? '' : `<span class="coef">${na}</span>`;
    return `<div class="sp">${coefC}${c.label} <span class="plus">+</span> ${coefA}${a.label}
      <span class="arrow">→</span> ${fmtFormula(p.f)} <span class="badge coral" style="margin-left:8px">(s)</span></div>`;
  }).join('<br/>');
}

function ionSelect(id, label, list) {
  return `<div class="field">
    <label for="${id}">${label}</label>
    <select id="${id}" class="select">
      ${list.map(x => `<option value="${x.id}">${x.name} (${x.label})</option>`).join('')}
    </select></div>`;
}
function notice(kind, msg) {
  const ico = kind === 'err' ? '⛔' : kind === 'ok' ? '✅' : 'ℹ️';
  return `<div class="notice ${kind}"><span class="n-ico">${ico}</span><div>${msg}</div></div>`;
}
