/* ============================================================
   solubility.js — data + rules for the precipitation lab.
   Cations & anions combine into salts; solubility is decided by
   a compact rule engine following standard qualitative rules.
   ============================================================ */

export const CATIONS = [
  { id: 'Na',  label: 'Na⁺',  charge: 1, color: '#e2e8f0', name: 'Sodium' },
  { id: 'K',   label: 'K⁺',   charge: 1, color: '#e5e7eb', name: 'Potassium' },
  { id: 'NH4', label: 'NH₄⁺', charge: 1, color: '#d1fae5', name: 'Ammonium' },
  { id: 'Ag',  label: 'Ag⁺',  charge: 1, color: '#f9fafb', name: 'Silver' },
  { id: 'Ca',  label: 'Ca²⁺', charge: 2, color: '#fef3c7', name: 'Calcium' },
  { id: 'Ba',  label: 'Ba²⁺', charge: 2, color: '#fde68a', name: 'Barium' },
  { id: 'Mg',  label: 'Mg²⁺', charge: 2, color: '#e0f2fe', name: 'Magnesium' },
  { id: 'Cu',  label: 'Cu²⁺', charge: 2, color: '#22d3ee', name: 'Copper(II)' },
  { id: 'Fe3', label: 'Fe³⁺', charge: 3, color: '#f59e0b', name: 'Iron(III)' },
  { id: 'Pb',  label: 'Pb²⁺', charge: 2, color: '#cbd5e1', name: 'Lead(II)' },
];

export const ANIONS = [
  { id: 'NO3', label: 'NO₃⁻', charge: 1, formula: 'NO3', name: 'Nitrate' },
  { id: 'Cl',  label: 'Cl⁻',  charge: 1, formula: 'Cl',  name: 'Chloride' },
  { id: 'SO4', label: 'SO₄²⁻',charge: 2, formula: 'SO4', name: 'Sulfate' },
  { id: 'CO3', label: 'CO₃²⁻',charge: 2, formula: 'CO3', name: 'Carbonate' },
  { id: 'OH',  label: 'OH⁻',  charge: 1, formula: 'OH',  name: 'Hydroxide' },
  { id: 'I',   label: 'I⁻',   charge: 1, formula: 'I',   name: 'Iodide' },
  { id: 'S',   label: 'S²⁻',  charge: 2, formula: 'S',   name: 'Sulfide' },
];

/**
 * Decide if the salt of (cation, anion) is soluble.
 * Returns { soluble: boolean, reason: string, color: string }
 * Colors describe the precipitate where relevant.
 */
export function solubility(cationId, anionId) {
  const c = cationId, a = anionId;
  const alwaysSolubleCat = ['Na', 'K', 'NH4'];
  const precipColor = precipitateColor(c, a);

  // Rule 1: All nitrates soluble.
  if (a === 'NO3') return sol('All nitrates (NO₃⁻) are soluble.');
  // Rule 2: Group 1 & ammonium salts soluble.
  if (alwaysSolubleCat.includes(c)) return sol(`${label(c)} salts are always soluble.`);

  // Rule: Chlorides soluble except Ag, Pb.
  if (a === 'Cl') {
    if (c === 'Ag' || c === 'Pb') return insol('Chlorides are soluble except Ag⁺ and Pb²⁺.', precipColor);
    return sol('Most chlorides are soluble.');
  }
  // Iodides soluble except Ag, Pb.
  if (a === 'I') {
    if (c === 'Ag' || c === 'Pb') return insol('Iodides are soluble except Ag⁺ and Pb²⁺.', precipColor);
    return sol('Most iodides are soluble.');
  }
  // Sulfates soluble except Ba, Pb, Ca (slightly).
  if (a === 'SO4') {
    if (['Ba', 'Pb', 'Ca'].includes(c)) return insol('Sulfates are soluble except Ba²⁺, Pb²⁺, Ca²⁺.', precipColor);
    return sol('Most sulfates are soluble.');
  }
  // Carbonates insoluble except group 1 & ammonium.
  if (a === 'CO3') return insol('Carbonates are insoluble (except Group 1 / NH₄⁺).', precipColor);
  // Hydroxides insoluble except group 1, Ba (Ca slightly).
  if (a === 'OH') {
    if (c === 'Ba') return sol('Ba(OH)₂ is soluble.');
    return insol('Most hydroxides are insoluble.', precipColor);
  }
  // Sulfides insoluble except group 1 & ammonium.
  if (a === 'S') return insol('Sulfides are insoluble (except Group 1 / NH₄⁺).', precipColor);

  return sol('Assumed soluble.');

  function sol(reason) { return { soluble: true, reason, color: null }; }
  function insol(reason, color) { return { soluble: false, reason, color }; }
}

function label(id) { return (CATIONS.find(c => c.id === id) || {}).label || id; }

/** Characteristic precipitate colors for common insoluble salts. */
function precipitateColor(c, a) {
  const map = {
    'Ag|Cl': '#f8fafc', 'Ag|I': '#fde047', 'Ag|CO3': '#e5e7eb', 'Ag|OH': '#8d8d8d',
    'Pb|I': '#facc15', 'Pb|Cl': '#f1f5f9', 'Pb|SO4': '#f8fafc', 'Pb|S': '#1f2937',
    'Ba|SO4': '#ffffff', 'Ca|CO3': '#f1f5f9', 'Cu|OH': '#38bdf8', 'Cu|CO3': '#22d3ee',
    'Cu|S': '#111827', 'Fe3|OH': '#b45309', 'Mg|OH': '#f8fafc', 'Ca|OH': '#f8fafc',
  };
  return map[`${c}|${a}`] || '#cbd5e1';
}

/** Build the neutral salt formula from cation/anion with charge balancing. */
export function saltFormula(cationId, anionId) {
  const cat = CATIONS.find(c => c.id === cationId);
  const an = ANIONS.find(a => a.id === anionId);
  if (!cat || !an) return '';
  const g = gcd(cat.charge, an.charge);
  const nCat = an.charge / g;
  const nAn = cat.charge / g;
  const catSym = catFormula(cat.id);
  const anSym = an.formula;
  const catPart = wrap(catSym, nCat, needsParen(catSym));
  const anPart = wrap(anSym, nAn, needsParen(anSym));
  return catPart + anPart;
}

function catFormula(id) {
  const m = { Na: 'Na', K: 'K', NH4: 'NH4', Ag: 'Ag', Ca: 'Ca', Ba: 'Ba', Mg: 'Mg', Cu: 'Cu', Fe3: 'Fe', Pb: 'Pb' };
  return m[id] || id;
}
function needsParen(sym) { return /[A-Z].*[A-Z]/.test(sym) || /\d/.test(sym); }
function wrap(sym, count, paren) {
  if (count === 1) return sym;
  return (paren ? `(${sym})` : sym) + count;
}
function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }
