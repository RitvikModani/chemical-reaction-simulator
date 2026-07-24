/* ============================================================
   predictor.js — predict the products of a reaction from just
   the reactants, using a chemistry knowledge base + rules, then
   verify the result is balanceable.

   Returns one of:
     { ok:true,  products:[...], type, energy, note, matched }
     { ok:true,  noReaction:true, reason }         // understood, no reaction
     { ok:false, reason }                          // couldn't predict
   ============================================================ */
import { parseFormula, FormulaError } from './formula.js';
import { balance } from './balancer.js';
import {
  classifySpecies, combineIons, CATION_CHARGE,
  KNOWN_INDEX, reactantKey, activityRank, halogenRank, HALOGEN_MOLECULE,
} from '../data/chem.js';

/* ---------- lightweight solubility (for double displacement) ---------- */
const GROUP1 = ['Li', 'Na', 'K', 'Rb', 'Cs', 'NH4'];
function soluble(cat, an) {
  if (an === 'NO3' || an === 'CH3COO' || an === 'NO2') return true;
  if (GROUP1.includes(cat)) return true;
  if (['Cl', 'Br', 'I'].includes(an)) return !['Ag', 'Pb'].includes(cat);
  if (an === 'SO4') return !['Ba', 'Pb', 'Ca', 'Sr'].includes(cat);
  if (['CO3', 'PO4', 'S', 'O'].includes(an)) return false;
  if (an === 'OH') return cat === 'Ba';
  return true;
}

function counts(formula) { try { return parseFormula(formula); } catch { return null; } }

/**
 * @param {string[]} reactants
 * @returns prediction object (see file header)
 */
export function predictProducts(reactants) {
  const R = reactants.map(s => s.replace(/\s/g, '')).filter(Boolean);
  if (R.length === 0) return { ok: false, reason: 'Enter at least one reactant.' };

  // validate formulas
  for (const f of R) {
    try { parseFormula(f); }
    catch (e) {
      const msg = e instanceof FormulaError ? e.message : 'invalid formula';
      return { ok: false, reason: `Can't read “${f}”: ${msg}` };
    }
  }

  // 1) exact dataset match (order independent)
  const known = KNOWN_INDEX[reactantKey(R)];
  if (known) return finalize(R, known.products, known.type, known.energy, known.name, true);

  const sp = R.map(classifySpecies);

  // 2) single-reactant decomposition
  if (R.length === 1) return predictDecomposition(R, sp[0]);

  // 3) two-reactant rules
  if (R.length === 2) return predictBinary(R, sp);

  // 3+) more reactants: only dataset matches are supported
  return { ok: false, reason: 'For three or more reactants, use a known preset or enter the products yourself and press Balance.' };
}

function predictDecomposition(R, s) {
  if (s.kind === 'carbonate') {
    return finalize(R, [combineIons(s.cation, s.cCharge, 'O', 2), 'CO2'], 'Decomposition', 'endo',
      'Metal carbonate → metal oxide + carbon dioxide');
  }
  if (s.kind === 'bicarbonate') {
    return finalize(R, [combineIons(s.cation, s.cCharge, 'CO3', 2), 'H2O', 'CO2'], 'Decomposition', 'endo',
      'Hydrogencarbonate → carbonate + water + carbon dioxide');
  }
  if (s.kind === 'hydroxide') {
    return finalize(R, [combineIons(s.cation, s.cCharge, 'O', 2), 'H2O'], 'Decomposition', 'endo',
      'Metal hydroxide → metal oxide + water');
  }
  return { ok: false, reason: `Couldn't predict how ${R[0]} decomposes. Try entering the products and pressing Balance.` };
}

function predictBinary(R, sp) {
  const [a, b] = sp;
  const kinds = [a.kind, b.kind];
  const has = k => kinds.includes(k);
  const other = k => (a.kind === k ? b : a);

  // --- combustion: X (with C or H) + O2 ---
  if (has('oxygen')) {
    const fuel = other('oxygen');
    if (fuel.kind !== 'oxygen') {
      const c = counts(fuel.formula);
      if (c && (c.C || c.H)) {
        const prod = [];
        if (c.C) prod.push('CO2');
        if (c.H) prod.push('H2O');
        if (c.S) prod.push('SO2');
        if (prod.length) return finalize(R, prod, 'Combustion', 'exo', 'Fuel burns in oxygen');
      }
      // element + O2 -> oxide
      const ox = elementOxide(fuel);
      if (ox) return finalize(R, [ox], 'Synthesis', 'exo', 'Element + oxygen → oxide');
    }
  }

  // --- metal + halogen molecule -> salt ---
  if ((a.kind === 'metal' && b.kind === 'halogen') || (b.kind === 'metal' && a.kind === 'halogen')) {
    const metal = a.kind === 'metal' ? a : b;
    const hal = a.kind === 'halogen' ? a : b;
    return finalize(R, [combineIons(metal.element, CATION_CHARGE[metal.element] || metal.charge, hal.element, 1)],
      'Synthesis', 'exo', 'Metal + halogen → metal halide');
  }

  // --- H2 + halogen -> HX ---
  if ((a.kind === 'hydrogen' && b.kind === 'halogen') || (b.kind === 'hydrogen' && a.kind === 'halogen')) {
    const hal = a.kind === 'halogen' ? a : b;
    return finalize(R, ['H' + hal.element], 'Synthesis', 'exo', 'Hydrogen + halogen → hydrogen halide');
  }

  // --- acid reactions ---
  if (has('acid')) {
    const acid = a.kind === 'acid' ? a : b;
    const partner = a.kind === 'acid' ? b : a;
    const salt = (cat, cCharge) => combineIons(cat, cCharge, acid.anion, acid.aCharge);

    if (partner.kind === 'hydroxide')
      return finalize(R, [salt(partner.cation, partner.cCharge), 'H2O'], 'Neutralisation', 'exo', 'Acid + base → salt + water');
    if (partner.kind === 'oxide')
      return finalize(R, [salt(partner.cation, partner.cCharge), 'H2O'], 'Neutralisation', 'exo', 'Acid + metal oxide → salt + water');
    if (partner.kind === 'carbonate')
      return finalize(R, [salt(partner.cation, partner.cCharge), 'H2O', 'CO2'], 'Acid–carbonate', 'exo', 'Acid + carbonate → salt + water + CO₂');
    if (partner.kind === 'bicarbonate')
      return finalize(R, [salt(partner.cation, partner.cCharge), 'H2O', 'CO2'], 'Acid–carbonate', 'exo', 'Acid + hydrogencarbonate → salt + water + CO₂');
    if (partner.kind === 'ammonia')
      return finalize(R, [combineIons('NH4', 1, acid.anion, acid.aCharge)], 'Neutralisation', 'exo', 'Acid + ammonia → ammonium salt');
    if (partner.kind === 'metal') {
      if (activityRank(partner.element) < activityRank('H'))
        return finalize(R, [salt(partner.element, CATION_CHARGE[partner.element] || partner.charge), 'H2'], 'Single replacement', 'exo', 'Reactive metal + acid → salt + hydrogen');
      return { ok: true, noReaction: true, reason: `${partner.element} is less reactive than hydrogen, so it doesn't react with this acid.` };
    }
  }

  // --- metal + water -> hydroxide + H2 (reactive metals) ---
  if ((a.kind === 'metal' && b.kind === 'water') || (b.kind === 'metal' && a.kind === 'water')) {
    const metal = a.kind === 'metal' ? a : b;
    if (activityRank(metal.element) <= activityRank('Ca'))
      return finalize(R, [combineIons(metal.element, CATION_CHARGE[metal.element] || metal.charge, 'OH', 1), 'H2'],
        'Single replacement', 'exo', 'Reactive metal + water → hydroxide + hydrogen');
    return { ok: true, noReaction: true, reason: `${metal.element} is not reactive enough to displace hydrogen from cold water.` };
  }

  // --- single displacement: metal + salt ---
  const saltA = isIonic(a), saltB = isIonic(b);
  if (a.kind === 'metal' && saltB && b.cation) {
    return metalDisplacement(R, a, b);
  }
  if (b.kind === 'metal' && saltA && a.cation) {
    return metalDisplacement(R, b, a);
  }

  // --- halogen displacement: halogen + halide salt ---
  if (a.kind === 'halogen' && saltB && ['Cl', 'Br', 'I', 'F'].includes(b.anion)) {
    return halogenDisplacement(R, a, b);
  }
  if (b.kind === 'halogen' && saltA && ['Cl', 'Br', 'I', 'F'].includes(a.anion)) {
    return halogenDisplacement(R, b, a);
  }

  // --- double displacement: two ionic compounds ---
  if (saltA && saltB && a.cation && b.cation) {
    const p1 = combineIons(a.cation, a.cCharge, b.anion, b.aCharge);
    const p2 = combineIons(b.cation, b.cCharge, a.anion, a.aCharge);
    const precip = !soluble(a.cation, b.anion) || !soluble(b.cation, a.anion);
    const gasOrWater = [p1, p2].some(p => ['H2O', 'CO2'].includes(p));
    if (precip || gasOrWater) {
      return finalize(R, [p1, p2], 'Double replacement', 'neutral',
        precip ? 'Ions swap partners — a precipitate forms' : 'Ions swap partners');
    }
    return { ok: true, noReaction: true, reason: 'No reaction — all ions stay dissolved (no precipitate, gas or water forms).' };
  }

  return { ok: false, reason: 'Couldn\'t predict these products. Try a known preset, or enter the products yourself and press Balance.' };
}

function isIonic(s) { return ['salt', 'hydroxide', 'oxide', 'carbonate', 'bicarbonate'].includes(s.kind); }

function elementOxide(s) {
  if (s.kind === 'metal') return combineIons(s.element, CATION_CHARGE[s.element] || s.charge, 'O', 2);
  if (s.kind === 'nonmetal' || s.kind === 'element-gas') {
    const map = { C: 'CO2', S: 'SO2', P: 'P2O5', N: 'NO', H: 'H2O' };
    return map[s.element] || null;
  }
  return null;
}

function metalDisplacement(R, metal, salt) {
  if (activityRank(metal.element) < activityRank(salt.cation)) {
    const newSalt = combineIons(metal.element, CATION_CHARGE[metal.element] || metal.charge, salt.anion, salt.aCharge);
    return finalize(R, [newSalt, salt.cation], 'Single replacement', 'exo',
      `${metal.element} is more reactive, so it displaces ${salt.cation}`);
  }
  return { ok: true, noReaction: true, reason: `${metal.element} is less reactive than ${salt.cation}, so no displacement occurs.` };
}

function halogenDisplacement(R, halogen, salt) {
  if (halogenRank(halogen.element) < halogenRank(salt.anion)) {
    const newSalt = combineIons(salt.cation, salt.cCharge, halogen.element, 1);
    return finalize(R, [newSalt, HALOGEN_MOLECULE[salt.anion]], 'Single replacement', 'exo',
      `${halogen.element} is more reactive, so it displaces ${salt.anion}`);
  }
  return { ok: true, noReaction: true, reason: `${halogen.element} is less reactive than ${salt.anion}, so no displacement occurs.` };
}

/** De-dupe products, verify the equation balances, and package the result. */
function finalize(reactants, products, type, energy, note, matched = false) {
  const uniq = [...new Set(products.filter(Boolean))];
  try {
    balance(reactants, uniq);
  } catch (e) {
    return { ok: false, reason: `Predicted ${uniq.join(' + ')} but it wouldn't balance — try entering products manually.` };
  }
  return { ok: true, products: uniq, type, energy, note, matched };
}

/* ---------- inline self-tests ---------- */
export function __selfTest() {
  const cases = [
    { r: ['CH4', 'O2'], want: ['CO2', 'H2O'] },
    { r: ['HCl', 'NaOH'], want: ['NaCl', 'H2O'] },
    { r: ['H2SO4', 'NaOH'], want: ['Na2SO4', 'H2O'] },
    { r: ['HCl', 'CaCO3'], want: ['CaCl2', 'H2O', 'CO2'] },
    { r: ['Zn', 'HCl'], want: ['ZnCl2', 'H2'] },
    { r: ['AgNO3', 'NaCl'], want: ['AgCl', 'NaNO3'] },
    { r: ['Mg', 'O2'], want: ['MgO'] },
    { r: ['Cl2', 'NaBr'], want: ['NaCl', 'Br2'] },
    { r: ['Zn', 'CuSO4'], want: ['ZnSO4', 'Cu'] },
    { r: ['CaCO3'], want: ['CaO', 'CO2'] },
    { r: ['Na', 'H2O'], want: ['NaOH', 'H2'] },
    { r: ['HCl', 'NH3'], want: ['NH4Cl'] },
  ];
  const fails = [];
  for (const c of cases) {
    const res = predictProducts(c.r);
    const got = res.ok && res.products ? res.products : (res.noReaction ? 'noReaction' : res.reason);
    if (JSON.stringify(got) !== JSON.stringify(c.want)) fails.push({ r: c.r, got, want: c.want });
  }
  // no-reaction cases
  const cu = predictProducts(['Cu', 'HCl']);
  if (!cu.noReaction) fails.push({ r: ['Cu', 'HCl'], got: cu, want: 'noReaction' });
  return fails;
}
