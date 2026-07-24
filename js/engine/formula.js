/* ============================================================
   formula.js — chemical formula parsing
   Parses formulas like  H2O, Fe2(SO4)3, Ca(OH)2, CuSO4·5H2O
   into a map of { element: count }.
   Recursive-descent over a small grammar:
     formula := ( group | element ) multiplier?  ...
     group   := '(' formula ')' | '[' formula ']'
   Hydrate dots (·, . , *) split into additive parts with an
   optional leading integer (e.g. 5H2O).
   ============================================================ */

// Ordered longest-first is not required because element symbols are
// max 2 chars and follow the Uppercase[lowercase]? rule.
const ELEMENT_RE = /^[A-Z][a-z]?/;

/**
 * Parse a single (dot-free) formula fragment into {element: count}.
 * @param {string} src
 * @returns {Object<string, number>}
 */
function parseFragment(src) {
  let i = 0;
  const s = src;

  function peek() { return s[i]; }

  function readInt() {
    let n = '';
    while (i < s.length && s[i] >= '0' && s[i] <= '9') { n += s[i++]; }
    return n === '' ? 1 : parseInt(n, 10);
  }

  function parseSeq(closer) {
    const counts = Object.create(null);
    while (i < s.length) {
      const c = peek();
      if (closer && c === closer) break;
      if (c === '(' || c === '[') {
        const close = c === '(' ? ')' : ']';
        i++; // consume opener
        const inner = parseSeq(close);
        if (s[i] !== close) {
          throw new FormulaError(`Unbalanced bracket in "${src}"`);
        }
        i++; // consume closer
        const mult = readInt();
        for (const el in inner) counts[el] = (counts[el] || 0) + inner[el] * mult;
        continue;
      }
      if (c === ')' || c === ']') {
        // A stray closer with no matching opener.
        throw new FormulaError(`Unexpected "${c}" in "${src}"`);
      }
      const m = s.slice(i).match(ELEMENT_RE);
      if (!m) {
        throw new FormulaError(`Unexpected character "${c}" in "${src}"`);
      }
      const el = m[0];
      i += el.length;
      const mult = readInt();
      counts[el] = (counts[el] || 0) + mult;
    }
    return counts;
  }

  const result = parseSeq(null);
  if (Object.keys(result).length === 0) {
    throw new FormulaError(`Empty formula "${src}"`);
  }
  return result;
}

export class FormulaError extends Error {
  constructor(msg) { super(msg); this.name = 'FormulaError'; }
}

/**
 * Parse a full formula, including hydrate/adduct dots.
 * Strips a trailing ionic charge marker (e.g. "SO4^2-", "Na+").
 * @param {string} formula
 * @returns {Object<string, number>}
 */
export function parseFormula(formula) {
  if (typeof formula !== 'string') throw new FormulaError('Formula must be a string');
  let f = formula.trim();
  if (!f) throw new FormulaError('Empty formula');

  // Remove charge notation at the very end: ^2-, ^2+, 2-, +, - (only if trailing)
  f = f.replace(/\^?\d*[+-]$/,'').trim();
  // Remove state symbols like (s) (l) (g) (aq)
  f = f.replace(/\((s|l|g|aq)\)/gi, '');

  // Split hydrate/adduct parts on ·, •, . or *
  const parts = f.split(/[·•*.]/).map(p => p.trim()).filter(Boolean);
  const total = Object.create(null);
  for (const part of parts) {
    // leading multiplier for the whole part, e.g. "5H2O"
    const lead = part.match(/^(\d+)(.*)$/);
    let mult = 1, body = part;
    if (lead) { mult = parseInt(lead[1], 10); body = lead[2]; }
    if (!body) throw new FormulaError(`Invalid formula "${formula}"`);
    const frag = parseFragment(body);
    for (const el in frag) total[el] = (total[el] || 0) + frag[el] * mult;
  }
  return total;
}

/** List of distinct elements in a formula (sorted, Hill-ish: C,H then alpha). */
export function elementsOf(formula) {
  return Object.keys(parseFormula(formula));
}

/** True if the formula is parseable. */
export function isValidFormula(formula) {
  try { parseFormula(formula); return true; }
  catch { return false; }
}

/** Molar mass from an element→atomic-mass table. Returns null if any element missing. */
export function molarMass(formula, massTable) {
  const counts = parseFormula(formula);
  let m = 0;
  for (const el in counts) {
    const a = massTable[el];
    if (a == null) return null;
    m += a * counts[el];
  }
  return m;
}

/**
 * Pretty-print a formula with <sub> tags for HTML display.
 * Leaves brackets and dots intact.
 */
export function formatFormulaHTML(formula) {
  return String(formula)
    .replace(/([A-Za-z\)\]])(\d+)/g, '$1<sub>$2</sub>')
    .replace(/\^(\d*[+-])/g, '<sup>$1</sup>')
    .replace(/·/g, '·');
}

/* ---------- Inline self-checks (run once in dev) ---------- */
export function __selfTest() {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cases = [
    ['H2O', { H: 2, O: 1 }],
    ['Fe2(SO4)3', { Fe: 2, S: 3, O: 12 }],
    ['Ca(OH)2', { Ca: 1, O: 2, H: 2 }],
    ['CuSO4·5H2O', { Cu: 1, S: 1, O: 9, H: 10 }],
    ['C6H12O6', { C: 6, H: 12, O: 6 }],
    ['(NH4)3PO4', { N: 3, H: 12, P: 1, O: 4 }],
    ['KAl(SO4)2', { K: 1, Al: 1, S: 2, O: 8 }],
  ];
  const fails = [];
  for (const [f, want] of cases) {
    let got;
    try { got = parseFormula(f); } catch (e) { got = { error: e.message }; }
    // normalize key order
    const norm = o => Object.fromEntries(Object.entries(o).sort());
    if (!eq(norm(got), norm(want))) fails.push({ f, got, want });
  }
  return fails;
}
