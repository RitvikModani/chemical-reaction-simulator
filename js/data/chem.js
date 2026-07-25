/* ============================================================
   chem.js — chemistry knowledge base for product prediction.

   Provides:
   - ion tables (cations / anions with charges)
   - a generated SALT_INDEX so any standard ionic compound can be
     decomposed back into its ions (bases, oxides, carbonates, salts)
   - an acid registry
   - a metal activity series + halogen reactivity order
   - species classification
   - a curated KNOWN_REACTIONS dataset for exact-match lookup
   ============================================================ */

/* ---------- ion arithmetic ---------- */
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }
function needsParen(sym) { return /[A-Z].*[A-Z]/.test(sym) || /\d/.test(sym); }
function wrap(sym, n) { return n === 1 ? sym : (needsParen(sym) ? `(${sym})` : sym) + n; }

/** Build a neutral formula from a cation and anion with their charges. */
export function combineIons(catSym, cCharge, anSym, aCharge) {
  const g = gcd(cCharge, aCharge);
  const nCat = aCharge / g;
  const nAn = cCharge / g;
  return wrap(catSym, nCat) + wrap(anSym, nAn);
}

/* ---------- ion tables ---------- */
// metal:true marks cations that are elemental metals (for displacement).
export const CATIONS = [
  { sym: 'H',   charge: 1, name: 'Hydrogen',  metal: false },
  { sym: 'Li',  charge: 1, name: 'Lithium',   metal: true },
  { sym: 'Na',  charge: 1, name: 'Sodium',    metal: true },
  { sym: 'K',   charge: 1, name: 'Potassium', metal: true },
  { sym: 'Rb',  charge: 1, name: 'Rubidium',  metal: true },
  { sym: 'Cs',  charge: 1, name: 'Caesium',   metal: true },
  { sym: 'Ag',  charge: 1, name: 'Silver',    metal: true },
  { sym: 'NH4', charge: 1, name: 'Ammonium',  metal: false },
  { sym: 'Mg',  charge: 2, name: 'Magnesium', metal: true },
  { sym: 'Ca',  charge: 2, name: 'Calcium',   metal: true },
  { sym: 'Sr',  charge: 2, name: 'Strontium', metal: true },
  { sym: 'Ba',  charge: 2, name: 'Barium',    metal: true },
  { sym: 'Zn',  charge: 2, name: 'Zinc',      metal: true },
  { sym: 'Ni',  charge: 2, name: 'Nickel',    metal: true },
  { sym: 'Sn',  charge: 2, name: 'Tin',       metal: true },
  { sym: 'Pb',  charge: 2, name: 'Lead',      metal: true },
  { sym: 'Cu',  charge: 2, name: 'Copper',    metal: true },
  { sym: 'Fe',  charge: 2, name: 'Iron',      metal: true },
  { sym: 'Mn',  charge: 2, name: 'Manganese', metal: true },
  { sym: 'Al',  charge: 3, name: 'Aluminium', metal: true },
];

export const ANIONS = [
  { sym: 'F',       charge: 1, name: 'Fluoride' },
  { sym: 'Cl',      charge: 1, name: 'Chloride' },
  { sym: 'Br',      charge: 1, name: 'Bromide' },
  { sym: 'I',       charge: 1, name: 'Iodide' },
  { sym: 'OH',      charge: 1, name: 'Hydroxide' },
  { sym: 'NO3',     charge: 1, name: 'Nitrate' },
  { sym: 'NO2',     charge: 1, name: 'Nitrite' },
  { sym: 'HCO3',    charge: 1, name: 'Hydrogencarbonate' },
  { sym: 'CH3COO',  charge: 1, name: 'Ethanoate' },
  { sym: 'MnO4',    charge: 1, name: 'Permanganate' },
  { sym: 'O',       charge: 2, name: 'Oxide' },
  { sym: 'S',       charge: 2, name: 'Sulfide' },
  { sym: 'SO4',     charge: 2, name: 'Sulfate' },
  { sym: 'SO3',     charge: 2, name: 'Sulfite' },
  { sym: 'CO3',     charge: 2, name: 'Carbonate' },
  { sym: 'CrO4',    charge: 2, name: 'Chromate' },
  { sym: 'PO4',     charge: 3, name: 'Phosphate' },
  { sym: 'N',       charge: 3, name: 'Nitride' },
];

export const CATION_CHARGE = Object.fromEntries(CATIONS.map(c => [c.sym, c.charge]));
export const ANION_CHARGE = Object.fromEntries(ANIONS.map(a => [a.sym, a.charge]));
export const CATION_META = Object.fromEntries(CATIONS.map(c => [c.sym, c]));
export const ANION_META = Object.fromEntries(ANIONS.map(a => [a.sym, a]));

/* ---------- generated salt index (decomposition) ---------- */
/** formula string -> { cation, cCharge, anion, aCharge } for every cation×anion salt. */
export const SALT_INDEX = (() => {
  const idx = {};
  for (const c of CATIONS) {
    for (const a of ANIONS) {
      const f = combineIons(c.sym, c.charge, a.sym, a.charge);
      // don't let a plain acid/element formula collide (e.g. water handled elsewhere)
      if (!(f in idx)) idx[f] = { cation: c.sym, cCharge: c.charge, anion: a.sym, aCharge: a.charge };
    }
  }
  return idx;
})();

/* ---------- acids ---------- */
export const ACIDS = {
  HCl:     { anion: 'Cl',      aCharge: 1, protons: 1, name: 'Hydrochloric acid', strong: true },
  HBr:     { anion: 'Br',      aCharge: 1, protons: 1, name: 'Hydrobromic acid',  strong: true },
  HI:      { anion: 'I',       aCharge: 1, protons: 1, name: 'Hydroiodic acid',   strong: true },
  HF:      { anion: 'F',       aCharge: 1, protons: 1, name: 'Hydrofluoric acid', strong: false },
  HNO3:    { anion: 'NO3',     aCharge: 1, protons: 1, name: 'Nitric acid',       strong: true },
  HNO2:    { anion: 'NO2',     aCharge: 1, protons: 1, name: 'Nitrous acid',      strong: false },
  H2SO4:   { anion: 'SO4',     aCharge: 2, protons: 2, name: 'Sulfuric acid',     strong: true },
  H2SO3:   { anion: 'SO3',     aCharge: 2, protons: 2, name: 'Sulfurous acid',    strong: false },
  H2CO3:   { anion: 'CO3',     aCharge: 2, protons: 2, name: 'Carbonic acid',     strong: false },
  H3PO4:   { anion: 'PO4',     aCharge: 3, protons: 3, name: 'Phosphoric acid',   strong: false },
  HClO4:   { anion: 'ClO4',    aCharge: 1, protons: 1, name: 'Perchloric acid',   strong: true },
  CH3COOH: { anion: 'CH3COO',  aCharge: 1, protons: 1, name: 'Ethanoic acid',     strong: false },
};

/* ---------- reactivity ---------- */
// Metal activity series, most reactive first. H is the reference point.
export const ACTIVITY = ['K', 'Na', 'Li', 'Ca', 'Mg', 'Al', 'Zn', 'Fe', 'Ni', 'Sn', 'Pb', 'H', 'Cu', 'Ag', 'Au', 'Pt'];
export const HALOGENS = ['F', 'Cl', 'Br', 'I'];
export const DIATOMIC = new Set(['H2', 'N2', 'O2', 'F2', 'Cl2', 'Br2', 'I2']);
export const HALOGEN_MOLECULE = { F: 'F2', Cl: 'Cl2', Br: 'Br2', I: 'I2' };

export function activityRank(metal) { const i = ACTIVITY.indexOf(metal); return i === -1 ? Infinity : i; }
export function halogenRank(x) { const i = HALOGENS.indexOf(x); return i === -1 ? Infinity : i; }

/* ---------- species classification ---------- */
const ELEMENT_ONLY = /^[A-Z][a-z]?$/;

/**
 * Classify a formula into a chemical role used by the predictor.
 * @returns {{kind:string, [k:string]:any}}
 */
export function classifySpecies(formula) {
  const f = formula.replace(/\s|\(s\)|\(l\)|\(g\)|\(aq\)/gi, '');
  if (f === 'H2O') return { kind: 'water', formula: f };
  if (f === 'O2') return { kind: 'oxygen', formula: f };
  if (f === 'H2') return { kind: 'hydrogen', formula: f };
  if (DIATOMIC.has(f) && f !== 'O2' && f !== 'H2' && f !== 'N2') {
    return { kind: 'halogen', element: f.replace('2', ''), formula: f };
  }
  if (f === 'N2') return { kind: 'element-gas', element: 'N', formula: f };
  if (f in ACIDS) return { kind: 'acid', formula: f, ...ACIDS[f] };
  if (ELEMENT_ONLY.test(f)) {
    const meta = CATION_META[f];
    if (meta && meta.metal) return { kind: 'metal', element: f, charge: meta.charge, formula: f };
    return { kind: 'nonmetal', element: f, formula: f };
  }
  if (f in SALT_INDEX) {
    const s = SALT_INDEX[f];
    let kind = 'salt';
    if (s.anion === 'OH') kind = 'hydroxide';
    else if (s.anion === 'O') kind = 'oxide';
    else if (s.anion === 'CO3') kind = 'carbonate';
    else if (s.anion === 'HCO3') kind = 'bicarbonate';
    return { kind, formula: f, ...s };
  }
  if (f === 'NH3') return { kind: 'ammonia', formula: f };
  return { kind: 'unknown', formula: f };
}

/* ---------- known reaction dataset ---------- */
/**
 * Canonical key for an unordered multiset of species (for lookup).
 */
export function reactantKey(list) {
  return list.map(s => s.replace(/\s/g, '')).sort().join(' + ');
}

// Curated dataset of well-known reactions. Products are unbalanced-friendly
// (the balancer scales them). Reactant order does not matter for lookup.
export const KNOWN_REACTIONS = [
  { reactants: ['H2', 'O2'], products: ['H2O'], type: 'Synthesis', energy: 'exo', name: 'Formation of water' },
  { reactants: ['N2', 'H2'], products: ['NH3'], type: 'Synthesis', energy: 'exo', name: 'Haber process' },
  { reactants: ['Fe', 'O2'], products: ['Fe2O3'], type: 'Synthesis', energy: 'exo', name: 'Rusting of iron' },
  { reactants: ['C', 'O2'], products: ['CO2'], type: 'Combustion', energy: 'exo', name: 'Burning carbon' },
  { reactants: ['S', 'O2'], products: ['SO2'], type: 'Combustion', energy: 'exo', name: 'Burning sulfur' },
  { reactants: ['Na', 'Cl2'], products: ['NaCl'], type: 'Synthesis', energy: 'exo', name: 'Sodium + chlorine' },
  { reactants: ['Al', 'Fe2O3'], products: ['Al2O3', 'Fe'], type: 'Single replacement', energy: 'exo', name: 'Thermite reaction' },
  { reactants: ['CaCO3'], products: ['CaO', 'CO2'], type: 'Decomposition', energy: 'endo', name: 'Decomposition of limestone' },
  { reactants: ['H2O2'], products: ['H2O', 'O2'], type: 'Decomposition', energy: 'exo', name: 'Decomposition of hydrogen peroxide' },
  { reactants: ['H2O'], products: ['H2', 'O2'], type: 'Decomposition', energy: 'endo', name: 'Electrolysis of water' },
  { reactants: ['CO2', 'H2O'], products: ['C6H12O6', 'O2'], type: 'Synthesis', energy: 'endo', name: 'Photosynthesis' },
  { reactants: ['C6H12O6', 'O2'], products: ['CO2', 'H2O'], type: 'Combustion', energy: 'exo', name: 'Respiration' },
  { reactants: ['NaHCO3', 'CH3COOH'], products: ['NaCH3COO', 'H2O', 'CO2'], type: 'Acid–carbonate', energy: 'endo', name: 'Baking soda + vinegar' },
  { reactants: ['KMnO4', 'HCl'], products: ['KCl', 'MnCl2', 'H2O', 'Cl2'], type: 'Redox', energy: 'exo', name: 'Permanganate + HCl' },
  { reactants: ['CH4', 'O2'], products: ['CO2', 'H2O'], type: 'Combustion', energy: 'exo', name: 'Burning methane' },
  { reactants: ['C3H8', 'O2'], products: ['CO2', 'H2O'], type: 'Combustion', energy: 'exo', name: 'Burning propane' },
  { reactants: ['NH3', 'O2'], products: ['NO', 'H2O'], type: 'Oxidation', energy: 'exo', name: 'Ostwald process (step 1)' },
  { reactants: ['SO2', 'O2'], products: ['SO3'], type: 'Synthesis', energy: 'exo', name: 'Contact process (step 2)' },
  { reactants: ['N2', 'O2'], products: ['NO'], type: 'Synthesis', energy: 'endo', name: 'Nitrogen + oxygen' },
  { reactants: ['P4', 'O2'], products: ['P4O10'], type: 'Combustion', energy: 'exo', name: 'Burning phosphorus' },
];
export const KNOWN_INDEX = Object.fromEntries(KNOWN_REACTIONS.map(r => [reactantKey(r.reactants), r]));
