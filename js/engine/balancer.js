/* ============================================================
   balancer.js — balance chemical equations by solving the
   null space of the element-count matrix over the rationals.

   Given reactant + product formulas, finds the smallest positive
   integer coefficients c such that atoms are conserved, i.e.
   A·c = 0 where A[i][j] = (count of element i in species j) with
   + sign for reactants and - sign for products.
   ============================================================ */
import { parseFormula, FormulaError } from './formula.js';

/* ---------- rational arithmetic ---------- */
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }

class Frac {
  constructor(n, d = 1) {
    if (d === 0) throw new Error('division by zero');
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    this.n = n / g; this.d = d / g;
  }
  add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
  div(o) { return new Frac(this.n * o.d, this.d * o.n); }
  isZero() { return this.n === 0; }
  neg() { return new Frac(-this.n, this.d); }
}
const F = (n, d) => new Frac(n, d);

function lcm(a, b) { return Math.abs(a * b) / gcd(a, b); }

export class BalanceError extends Error {
  constructor(msg) { super(msg); this.name = 'BalanceError'; }
}

/**
 * @param {string[]} reactants  formula strings
 * @param {string[]} products   formula strings
 * @returns {{coeffs:number[], reactants:string[], products:string[]}}
 */
export function balance(reactants, products) {
  reactants = reactants.map(s => s.trim()).filter(Boolean);
  products = products.map(s => s.trim()).filter(Boolean);
  if (reactants.length === 0 || products.length === 0) {
    throw new BalanceError('Need at least one reactant and one product.');
  }
  const species = [...reactants, ...products];
  const nR = reactants.length;

  // Parse all species; collect elements.
  const parsed = species.map(f => {
    try { return parseFormula(f); }
    catch (e) {
      if (e instanceof FormulaError) throw new BalanceError(`Can't read "${f}": ${e.message}`);
      throw e;
    }
  });
  const elements = [...new Set(parsed.flatMap(p => Object.keys(p)))];

  // Element-conservation: elements present on only one side can't balance.
  for (const el of elements) {
    const inR = parsed.slice(0, nR).some(p => p[el]);
    const inP = parsed.slice(nR).some(p => p[el]);
    if (inR !== inP) {
      throw new BalanceError(`Element ${el} appears on only one side — this reaction can't be balanced.`);
    }
  }

  // Build matrix A (elements × species) with signs.
  const m = elements.length, n = species.length;
  const A = elements.map((el, i) =>
    parsed.map((p, j) => {
      const v = p[el] || 0;
      return F(j < nR ? v : -v);
    })
  );

  // Gaussian elimination to reduced row echelon form.
  const pivots = [];
  let row = 0;
  for (let col = 0; col < n && row < m; col++) {
    // find pivot
    let sel = -1;
    for (let r = row; r < m; r++) if (!A[r][col].isZero()) { sel = r; break; }
    if (sel === -1) continue;
    [A[row], A[sel]] = [A[sel], A[row]];
    // normalize pivot row
    const pv = A[row][col];
    for (let c = 0; c < n; c++) A[row][c] = A[row][c].div(pv);
    // eliminate other rows
    for (let r = 0; r < m; r++) {
      if (r === row) continue;
      const factor = A[r][col];
      if (factor.isZero()) continue;
      for (let c = 0; c < n; c++) A[r][c] = A[r][c].sub(factor.mul(A[row][c]));
    }
    pivots.push(col);
    row++;
  }

  const freeCols = [];
  for (let c = 0; c < n; c++) if (!pivots.includes(c)) freeCols.push(c);

  if (freeCols.length === 0) {
    throw new BalanceError('No non-trivial solution — check the formulas.');
  }
  if (freeCols.length > 1) {
    throw new BalanceError('Ambiguous: this set has more than one independent balance. Try a single reaction.');
  }

  // One free variable: set it to 1, solve pivots.
  const free = freeCols[0];
  const x = new Array(n).fill(null);
  x[free] = F(1);
  for (let p = 0; p < pivots.length; p++) {
    const col = pivots[p];
    // pivot row is p (rows are in pivot order after elimination)
    // x[col] = -sum over free of A[p][free]*x[free]
    x[col] = A[p][free].mul(F(-1)); // since x[free] = 1
  }

  // Scale to integers: multiply by LCM of denominators.
  let L = 1;
  for (const v of x) L = lcm(L, v.d);
  let ints = x.map(v => (v.n * L) / v.d);
  // ensure positivity by flipping sign if needed
  if (ints.some(v => v < 0) && ints.every(v => v <= 0)) ints = ints.map(v => -v);
  if (ints.some(v => v < 0)) {
    // mixed signs shouldn't happen for a valid single reaction
    ints = ints.map(Math.abs);
  }
  // reduce by overall gcd
  let g = 0;
  for (const v of ints) g = gcd(g, v);
  if (g > 1) ints = ints.map(v => v / g);

  if (ints.some(v => v <= 0)) throw new BalanceError('Could not find positive integer coefficients.');

  // Verify mass balance.
  if (!verify(parsed, ints, nR)) {
    throw new BalanceError('Balancing failed the conservation check.');
  }

  return { coeffs: ints, reactants, products };
}

/** Verify that atom counts match on both sides for given integer coeffs. */
function verify(parsed, coeffs, nR) {
  const left = Object.create(null), right = Object.create(null);
  parsed.forEach((p, j) => {
    const target = j < nR ? left : right;
    for (const el in p) target[el] = (target[el] || 0) + p[el] * coeffs[j];
  });
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const k of keys) if ((left[k] || 0) !== (right[k] || 0)) return false;
  return true;
}

/**
 * Classify a reaction by structural pattern.
 * @returns {string} human-readable type
 */
export function classifyReaction(reactants, products) {
  const R = reactants.length, P = products.length;
  const rp = reactants.map(s => s.replace(/\s/g, ''));
  const pp = products.map(s => s.replace(/\s/g, ''));
  const hasO2 = rp.includes('O2');
  const producesOxides = pp.some(f => /CO2|H2O/.test(f));

  if (hasO2 && producesOxides) return 'Combustion';
  if (R >= 2 && P === 1) return 'Synthesis (combination)';
  if (R === 1 && P >= 2) return 'Decomposition';
  if (R === 2 && P === 2) {
    // element present → single replacement
    const singleElement = rp.some(f => /^[A-Z][a-z]?\d*$/.test(f) && !/\d/.test(f.replace(/^[A-Z][a-z]?/, '')));
    return singleElement ? 'Single replacement' : 'Double replacement';
  }
  return 'General';
}

/* ---------- inline self-checks ---------- */
export function __selfTest() {
  const cases = [
    { r: ['H2', 'O2'], p: ['H2O'], want: [2, 1, 2] },
    { r: ['C3H8', 'O2'], p: ['CO2', 'H2O'], want: [1, 5, 3, 4] },
    { r: ['Fe', 'O2'], p: ['Fe2O3'], want: [4, 3, 2] },
    { r: ['Al', 'HCl'], p: ['AlCl3', 'H2'], want: [2, 6, 2, 3] },
    { r: ['KMnO4', 'HCl'], p: ['KCl', 'MnCl2', 'H2O', 'Cl2'], want: [2, 16, 2, 2, 8, 5] },
    { r: ['C6H12O6', 'O2'], p: ['CO2', 'H2O'], want: [1, 6, 6, 6] },
  ];
  const fails = [];
  for (const c of cases) {
    try {
      const { coeffs } = balance(c.r, c.p);
      if (JSON.stringify(coeffs) !== JSON.stringify(c.want)) {
        fails.push({ eq: `${c.r} -> ${c.p}`, got: coeffs, want: c.want });
      }
    } catch (e) {
      fails.push({ eq: `${c.r} -> ${c.p}`, error: e.message });
    }
  }
  return fails;
}
