/* ============================================================
   Module: Acid–Base & pH / Titration
   pH solved numerically from a charge-balance proton condition,
   valid for strong/weak acids and strong/weak bases.
   ============================================================ */
import { html, qs, qsa, toast, esc, round, clamp } from '../utils.js';

const Kw = 1e-14;

const ACIDS = [
  { id: 'HCl',     name: 'Hydrochloric acid', strong: true,  Ka: 1e9 },
  { id: 'HNO3',    name: 'Nitric acid',       strong: true,  Ka: 1e9 },
  { id: 'CH3COOH', name: 'Acetic acid',       strong: false, Ka: 1.8e-5 },
  { id: 'HF',      name: 'Hydrofluoric acid',  strong: false, Ka: 6.6e-4 },
];
const BASES = [
  { id: 'NaOH', name: 'Sodium hydroxide',    strong: true },
  { id: 'KOH',  name: 'Potassium hydroxide', strong: true },
  { id: 'NH3',  name: 'Ammonia',             strong: false, Kb: 1.8e-5 },
];

/** Numerically solve pH for acid (in beaker) + base titrant. Volumes in mL. */
function computePH(acid, Ca, Va, base, Cb, Vb) {
  const V = Va + Vb;
  if (V <= 0) return 7;
  const aT = (Ca * Va) / V;                 // analytical acid conc
  const Csb = base.strong ? (Cb * Vb) / V : 0;
  const wbT = base.strong ? 0 : (Cb * Vb) / V;
  const KaBH = base.strong ? 0 : Kw / base.Kb;

  const f = (h) => {
    const Aminus = aT * acid.Ka / (acid.Ka + h);
    const BHplus = wbT ? wbT * h / (h + KaBH) : 0;
    return h + Csb + BHplus - Kw / h - Aminus;
  };
  // bisection on pH (g decreasing in pH)
  let lo = -1, hi = 15;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const g = f(Math.pow(10, -mid));
    if (g > 0) lo = mid; else hi = mid;
  }
  return clamp((lo + hi) / 2, 0, 14);
}

/** Universal-indicator colour for a pH value. */
function phColor(pH) {
  const stops = [
    [0, '#e11d48'], [3, '#f97316'], [5, '#facc15'], [7, '#22c55e'],
    [9, '#10b981'], [11, '#0891b2'], [14, '#6d28d9'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [p1, c1] = stops[i], [p2, c2] = stops[i + 1];
    if (pH <= p2) return lerpColor(c1, c2, (pH - p1) / (p2 - p1));
  }
  return stops[stops.length - 1][1];
}
function lerpColor(a, b, t) {
  t = clamp(t, 0, 1);
  const pa = hex(a), pb = hex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

function phLabel(pH) {
  if (pH < 3) return 'Strongly acidic';
  if (pH < 6.5) return 'Acidic';
  if (pH <= 7.5) return 'Neutral';
  if (pH < 11) return 'Basic';
  return 'Strongly basic';
}

export default {
  id: 'acidbase',
  title: 'Acids & Bases',
  icon: '🧪',

  mount(root) {
    root.appendChild(html`
      <div>
        <header class="module-head">
          <h1>🧪 Acids &amp; Bases <span class="tag">Titration</span></h1>
          <p class="lead">Titrate an acid with a base and watch the pH, indicator colour and titration
            curve respond in real time. pH is solved from a full charge-balance equation, so weak
            acids and bases behave correctly.</p>
        </header>

        <div class="grid split">
          <section class="card">
            <div class="card-title-row"><h2>Set up the titration</h2></div>

            <div class="grid cols-2">
              <div class="field">
                <label for="acid-sel">Acid (in flask)</label>
                <select id="acid-sel" class="select">
                  ${ACIDS.map(a => `<option value="${a.id}">${a.name} (${a.strong ? 'strong' : 'weak'})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="base-sel">Base (titrant)</label>
                <select id="base-sel" class="select">
                  ${BASES.map(b => `<option value="${b.id}">${b.name} (${b.strong ? 'strong' : 'weak'})</option>`).join('')}
                </select>
              </div>
            </div>

            ${slider('Ca', 'Acid concentration', '0.10', 0.01, 1, 0.01, 'M')}
            ${slider('Va', 'Acid volume', '25', 5, 50, 1, 'mL')}
            ${slider('Cb', 'Base concentration', '0.10', 0.01, 1, 0.01, 'M')}
            ${slider('Vb', 'Base added (titrant)', '0', 0, 50, 0.5, 'mL', 'heat')}

            <div class="btn-row mt-4">
              <button class="btn ghost sm" id="to-equiv">Jump to equivalence</button>
              <button class="btn ghost sm" id="reset-ab">Reset</button>
            </div>
          </section>

          <section class="card">
            <div class="card-title-row">
              <h2>Reading</h2>
              <span id="ph-badge"></span>
            </div>

            <div class="flex gap-3 wrap items-center" style="justify-content:space-around">
              <div class="beaker" aria-hidden="true">
                <div class="liquid" id="liquid"></div>
              </div>
              <div style="flex:1;min-width:160px">
                <div class="stat"><div class="stat-label">pH</div>
                  <div class="stat-value emerald" id="ph-val" style="font-size:2.2rem">7.00</div></div>
                <div class="ph-scale" role="img" aria-label="pH colour scale from 0 to 14">
                  <div class="ph-marker" id="ph-marker" style="left:50%"></div>
                </div>
                <div class="flex between" style="font-size:.7rem;color:var(--text-dim)">
                  <span>0 acidic</span><span>7</span><span>14 basic</span>
                </div>
              </div>
            </div>

            <div class="stat-grid mt-4" id="ab-stats"></div>

            <h3 class="mt-5 mb-3">Titration curve</h3>
            <svg class="chart" id="curve" viewBox="0 0 400 220" role="img"
                 aria-label="Titration curve of pH versus base volume added"></svg>
          </section>
        </div>
      </div>
    `);

    const el = id => qs('#' + id, root);
    const state = { acid: ACIDS[0], base: BASES[0] };

    function readInputs() {
      state.acid = ACIDS.find(a => a.id === el('acid-sel').value);
      state.base = BASES.find(b => b.id === el('base-sel').value);
      state.Ca = parseFloat(el('Ca').value);
      state.Va = parseFloat(el('Va').value);
      state.Cb = parseFloat(el('Cb').value);
      state.Vb = parseFloat(el('Vb').value);
    }

    function update() {
      readInputs();
      const { acid, base, Ca, Va, Cb, Vb } = state;
      const pH = computePH(acid, Ca, Va, base, Cb, Vb);
      const color = phColor(pH);

      el('ph-val').textContent = round(pH, 2).toFixed(2);
      el('ph-val').style.color = color;
      el('ph-marker').style.left = `${(pH / 14) * 100}%`;
      el('liquid').style.background = color;
      el('liquid').style.height = clamp(45 + (Va + Vb) / 2, 40, 88) + '%';
      el('ph-badge').innerHTML = `<span class="badge" style="background:${color}22;color:${color};border:1px solid ${color}66">${phLabel(pH)}</span>`;

      const Veq = (Ca * Va) / Cb; // mole balance
      const molAcid = Ca * Va / 1000;
      el('ab-stats').innerHTML = `
        ${stat('Equiv. volume', round(Veq, 1) + ' mL', 'cyan')}
        ${stat('Moles acid', round(molAcid, 4) + ' mol', 'amber')}
        ${stat('[H⁺]', pH < 7.5 ? Math.pow(10, -pH).toExponential(1) : '—', 'emerald')}
        ${stat('Indicator', phLabel(pH), '')}
      `;

      drawCurve(el('curve'), acid, Ca, Va, base, Cb, Vb, Veq);
      // fills
      syncSliderFills(root);
    }

    // events
    qsa('input[type=range], select', root).forEach(inp =>
      inp.addEventListener('input', update));

    el('to-equiv').addEventListener('click', () => {
      readInputs();
      const Veq = clamp((state.Ca * state.Va) / state.Cb, 0, 50);
      el('Vb').value = round(Veq, 1);
      update();
      toast('Jumped to the equivalence point', 'info');
    });
    el('reset-ab').addEventListener('click', () => {
      el('Ca').value = 0.1; el('Va').value = 25; el('Cb').value = 0.1; el('Vb').value = 0;
      el('acid-sel').value = 'HCl'; el('base-sel').value = 'NaOH';
      update();
    });

    update();
    return () => {};
  },
};

function drawCurve(svg, acid, Ca, Va, base, Cb, Vb, Veq) {
  const W = 400, H = 220, pad = 34;
  const xmax = 50, ymax = 14;
  const X = v => pad + (v / xmax) * (W - pad - 8);
  const Y = p => H - pad - (p / ymax) * (H - pad - 12);

  let pts = '';
  for (let v = 0; v <= xmax; v += 0.5) {
    const pH = computePH(acid, Ca, Va, base, Cb, v);
    pts += `${X(v).toFixed(1)},${Y(pH).toFixed(1)} `;
  }
  const gridY = [0, 7, 14].map(p =>
    `<line class="grid-line" x1="${pad}" y1="${Y(p)}" x2="${W - 8}" y2="${Y(p)}"/>
     <text x="${pad - 6}" y="${Y(p) + 3}" text-anchor="end">${p}</text>`).join('');
  const gridX = [0, 25, 50].map(v =>
    `<text x="${X(v)}" y="${H - pad + 16}" text-anchor="middle">${v}</text>`).join('');

  const curPH = computePH(acid, Ca, Va, base, Cb, Vb);
  const eqX = Veq <= xmax ? `<line class="grid-line" x1="${X(Veq)}" y1="${Y(0)}" x2="${X(Veq)}" y2="${Y(14)}" style="stroke:var(--cyan);opacity:.5"/>` : '';

  svg.innerHTML = `
    <line class="axis" x1="${pad}" y1="${Y(0)}" x2="${W - 8}" y2="${Y(0)}"/>
    <line class="axis" x1="${pad}" y1="${Y(0)}" x2="${pad}" y2="${Y(14)}"/>
    ${gridY}${gridX}${eqX}
    <polyline class="curve" points="${pts.trim()}"/>
    <circle class="marker-dot" cx="${X(Vb)}" cy="${Y(curPH)}" r="4.5"/>
    <text x="${W - 8}" y="${H - 6}" text-anchor="end">mL base added →</text>`;
}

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
