/* ============================================================
   Module: Kinetics & Thermochemistry
   Temperature / concentration / catalyst drive an Arrhenius
   rate and a live particle-collision animation. An energy
   profile diagram shows activation energy and reaction enthalpy.
   ============================================================ */
import { html, qs, qsa, toast, esc, round, clamp } from '../utils.js';
import { ParticleStage } from '../engine/particles.js';

const R = 8.314; // J/mol·K

export default {
  id: 'kinetics',
  title: 'Kinetics & Energy',
  icon: '🔥',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>🔥 Kinetics &amp; Thermochemistry <span class="tag">Rates &amp; energy</span></h1>
          <p class="lead">Change the temperature, concentration and catalyst and watch collisions,
            reaction rate (Arrhenius) and the energy profile respond live.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Conditions</h2></div>
            ${slider('temp', 'Temperature', '350', 250, 600, 5, 'K', 'heat')}
            ${slider('conc', 'Concentration', '1.0', 0.1, 2, 0.1, 'M')}
            ${slider('ea', 'Activation energy', '60', 20, 120, 1, 'kJ/mol')}

            <div class="flex gap-3 wrap mt-4">
              <label class="chip" id="cat-chip"><input type="checkbox" id="catalyst" style="margin-right:6px"/> Catalyst</label>
              <button class="chip active" id="exo-btn" type="button">Exothermic</button>
              <button class="chip" id="endo-btn" type="button">Endothermic</button>
            </div>

            <div class="stat-grid mt-5" id="kin-stats"></div>
          </section>

          <section class="card">
            <div class="card-title-row"><h2>Reaction chamber</h2><span id="rate-badge"></span></div>
            <div class="stage">
              <canvas id="kin-canvas" aria-label="Particle collision chamber"></canvas>
            </div>

            <h3 class="mt-5 mb-3">Energy profile</h3>
            <svg class="chart" id="energy" viewBox="0 0 400 220" role="img"
              aria-label="Reaction energy profile diagram"></svg>
          </section>
        </div>
      </div>
    `);

    const el = id => qs('#' + id, root);
    const state = { exo: true, collisions: 0, window: 0, cps: 0 };

    const canvas = el('kin-canvas');
    const stage = new ParticleStage(canvas, { aspect: 0.5 });
    stage.opts.onTick = (st, dt) => {
      st.detectCollisions(() => { state.collisions++; });
      state.window += dt;
      if (state.window >= 0.5) {
        state.cps = Math.round(state.collisions / state.window);
        state.collisions = 0; state.window = 0;
        updateReadouts();
      }
    };

    function spawnFor(conc) {
      stage.clearParticles();
      const n = Math.round(6 + conc * 11);
      stage.spawn(n, () => ({
        r: 9, color: pick(['#34d399', '#fbbf24', '#22d3ee', '#a3e635']),
        vx: (Math.random() - .5) * 100, vy: (Math.random() - .5) * 100,
      }));
      stage.start();
    }

    function relRate() {
      const T = +el('temp').value;
      const conc = +el('conc').value;
      let Ea = +el('ea').value * 1000; // J/mol
      if (el('catalyst').checked) Ea *= 0.6;
      // Arrhenius (relative); reference exp term at Ea=60k, T=350
      const k = Math.exp(-Ea / (R * T));
      const kRef = Math.exp(-(60000) / (R * 350));
      const rate = conc * (k / kRef);
      return { rate, T, conc, Ea };
    }

    function updateReadouts() {
      const { rate, T, conc } = relRate();
      const avgKE = round(1.5 * R * T / 1000, 2); // kJ/mol (3/2 RT)
      el('kin-stats').innerHTML = `
        ${stat('Relative rate', '×' + round(rate, 2), 'emerald')}
        ${stat('Collisions/s', state.cps || '…', 'amber')}
        ${stat('Avg. KE', avgKE + ' kJ/mol', 'cyan')}
        ${stat('Temperature', T + ' K', '')}
      `;
      el('rate-badge').innerHTML = rate > 3
        ? `<span class="badge coral">⚡ Fast</span>`
        : rate < 0.4 ? `<span class="badge cyan">🐌 Slow</span>` : `<span class="badge emerald">Moderate</span>`;
    }

    function update() {
      const conc = +el('conc').value;
      const T = +el('temp').value;
      // speed scales with sqrt(T) (kinetic theory) normalised at 350K
      stage.setSpeedScale(clamp(Math.sqrt(T / 350) * 1.0, 0.3, 2.2));
      // respawn only if particle count should change
      const targetN = Math.round(6 + conc * 11);
      if (stage.particles.length !== targetN) spawnFor(conc);
      drawEnergy(el('energy'), +el('ea').value, el('catalyst').checked, state.exo);
      updateReadouts();
      syncSliderFills(root);
    }

    qsa('input[type=range]', root).forEach(i => i.addEventListener('input', update));
    el('catalyst').addEventListener('change', () => {
      update();
      toast(el('catalyst').checked ? 'Catalyst lowers activation energy' : 'Catalyst removed', 'info');
    });
    el('exo-btn').addEventListener('click', () => { state.exo = true; setType(); });
    el('endo-btn').addEventListener('click', () => { state.exo = false; setType(); });
    function setType() {
      el('exo-btn').classList.toggle('active', state.exo);
      el('endo-btn').classList.toggle('active', !state.exo);
      update();
    }

    spawnFor(1.0);
    update();
    return () => stage.destroy();
  },
};

function drawEnergy(svg, EaKJ, catalyst, exo) {
  const W = 400, H = 220, padL = 40, padB = 30, padT = 14;
  const baseline = H - padB;
  const top = padT;
  const reactY = exo ? baseline - 40 : baseline - 30;
  const prodY = exo ? baseline - 12 : baseline - 70;
  const EaFrac = clamp(EaKJ / 120, 0.2, 1);
  const humpBase = Math.min(reactY, prodY);
  let peakY = humpBase - (humpBase - top) * EaFrac;
  let peakY2 = catalyst ? peakY + (humpBase - peakY) * 0.4 : peakY;

  const x0 = padL, x1 = 130, x2 = 200, x3 = 270, x4 = W - 12;
  const path = (py) => `M ${x0} ${reactY} L ${x1} ${reactY} C ${x2 - 30} ${reactY}, ${x2 - 20} ${py}, ${x2} ${py} C ${x2 + 20} ${py}, ${x3 - 30} ${prodY}, ${x3} ${prodY} L ${x4} ${prodY}`;

  const catCurve = catalyst
    ? `<path d="${path(peakY2)}" fill="none" stroke="var(--emerald)" stroke-width="2.5" stroke-dasharray="5 4"/>` : '';
  const dHColor = exo ? 'var(--coral)' : 'var(--cyan)';

  svg.innerHTML = `
    <line class="axis" x1="${padL}" y1="${top}" x2="${padL}" y2="${baseline}"/>
    <line class="axis" x1="${padL}" y1="${baseline}" x2="${W - 12}" y2="${baseline}"/>
    <text x="${padL - 6}" y="${top + 8}" text-anchor="end">E</text>
    <text x="${W - 12}" y="${baseline + 18}" text-anchor="end">reaction progress →</text>
    <path d="${path(peakY)}" fill="none" stroke="var(--amber)" stroke-width="2.5"/>
    ${catCurve}
    <line x1="${x1}" y1="${reactY}" x2="${x2}" y2="${peakY}" stroke="none"/>
    <line x1="${x2}" y1="${peakY}" x2="${x2}" y2="${reactY}" stroke="${dHColor}" stroke-width="1" stroke-dasharray="2 3" opacity="0"/>
    <text x="${x0 + 4}" y="${reactY - 8}" fill="var(--text-mut)">reactants</text>
    <text x="${x4}" y="${prodY - 8}" text-anchor="end" fill="var(--text-mut)">products</text>
    <text x="${x2}" y="${peakY - 8}" text-anchor="middle" fill="var(--amber)">Ea = ${EaKJ}${catalyst ? '↓' : ''} kJ/mol</text>
    <text x="${x3 + 4}" y="${(reactY + prodY) / 2 - 6}" text-anchor="start" fill="${dHColor}">ΔH ${exo ? '< 0 (exo)' : '> 0 (endo)'}</text>`;
}

/* shared helpers */
function slider(id, label, val, min, max, step, unit, cls = '') {
  return `<div class="slider-row">
    <div class="slider-top"><label for="${id}">${esc(label)}</label>
      <span class="slider-val"><span id="${id}-out">${val}</span> ${unit}</span></div>
    <input type="range" id="${id}" class="${cls}" min="${min}" max="${max}" step="${step}" value="${val}"
      oninput="var o=document.getElementById('${id}-out'); if(o) o.textContent=this.value" />
  </div>`;
}
function syncSliderFills(root) {
  qsa('input[type=range]', root).forEach(r => {
    const pct = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty('--fill', pct + '%');
  });
}
function stat(label, value, color = '') {
  return `<div class="stat"><div class="stat-label">${esc(label)}</div>
    <div class="stat-value ${color}">${esc(String(value))}</div></div>`;
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
