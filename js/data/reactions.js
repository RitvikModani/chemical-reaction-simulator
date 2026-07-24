/* ============================================================
   reactions.js — curated reaction presets for the Reaction
   Builder. Each preset lists reactants/products (unbalanced is
   fine; the balancer solves it) plus display metadata.
   `energy`: 'exo' | 'endo' | 'neutral'
   ============================================================ */

export const REACTION_PRESETS = [
  {
    id: 'water',
    name: 'Formation of water',
    reactants: ['H2', 'O2'],
    products: ['H2O'],
    energy: 'exo',
    note: 'Hydrogen burns in oxygen — the reaction that powers rocket engines.',
  },
  {
    id: 'propane',
    name: 'Combustion of propane',
    reactants: ['C3H8', 'O2'],
    products: ['CO2', 'H2O'],
    energy: 'exo',
    note: 'A hydrocarbon fuel burning completely to carbon dioxide and water.',
  },
  {
    id: 'rust',
    name: 'Rusting of iron',
    reactants: ['Fe', 'O2'],
    products: ['Fe2O3'],
    energy: 'exo',
    note: 'Slow oxidation of iron into iron(III) oxide — rust.',
  },
  {
    id: 'photosynthesis',
    name: 'Photosynthesis',
    reactants: ['CO2', 'H2O'],
    products: ['C6H12O6', 'O2'],
    energy: 'endo',
    note: 'Plants capture light energy to build glucose from CO₂ and water.',
  },
  {
    id: 'thermite',
    name: 'Thermite reaction',
    reactants: ['Al', 'Fe2O3'],
    products: ['Al2O3', 'Fe'],
    energy: 'exo',
    note: 'Aluminium reduces iron oxide, releasing enough heat to weld steel.',
  },
  {
    id: 'ammonia',
    name: 'Haber process (ammonia)',
    reactants: ['N2', 'H2'],
    products: ['NH3'],
    energy: 'exo',
    note: 'Industrial synthesis of ammonia that feeds half the planet.',
  },
  {
    id: 'neutralise',
    name: 'Acid–base neutralisation',
    reactants: ['HCl', 'NaOH'],
    products: ['NaCl', 'H2O'],
    energy: 'exo',
    note: 'A strong acid and strong base make salt and water.',
  },
  {
    id: 'baking-soda',
    name: 'Baking soda + vinegar',
    reactants: ['NaHCO3', 'CH3COOH'],
    products: ['NaCH3COO', 'H2O', 'CO2'],
    energy: 'endo',
    note: 'The classic fizzing volcano — carbon dioxide bubbles out.',
  },
  {
    id: 'permanganate',
    name: 'Permanganate + HCl (redox)',
    reactants: ['KMnO4', 'HCl'],
    products: ['KCl', 'MnCl2', 'H2O', 'Cl2'],
    energy: 'exo',
    note: 'A tough redox reaction — great stress-test for the balancer.',
  },
  {
    id: 'decompose-water',
    name: 'Electrolysis of water',
    reactants: ['H2O'],
    products: ['H2', 'O2'],
    energy: 'endo',
    note: 'Electricity splits water back into hydrogen and oxygen gas.',
  },
  {
    id: 'silver-nitrate',
    name: 'Silver nitrate + sodium chloride',
    reactants: ['AgNO3', 'NaCl'],
    products: ['AgCl', 'NaNO3'],
    energy: 'neutral',
    note: 'A double replacement that drops white silver chloride precipitate.',
  },
  {
    id: 'limestone',
    name: 'Decomposition of limestone',
    reactants: ['CaCO3'],
    products: ['CaO', 'CO2'],
    energy: 'endo',
    note: 'Heating limestone drives off CO₂ to make quicklime.',
  },
];

/** Per-species render color for the particle animation (neon-tinted). */
export const SPECIES_COLOR = {
  H2: '#a3e635', O2: '#fb7185', H2O: '#22d3ee', CO2: '#94a3b8', N2: '#34d399',
  NH3: '#4ade80', Fe: '#f59e0b', Fe2O3: '#c2410c', Al: '#cbd5e1', Al2O3: '#e2e8f0',
  C3H8: '#facc15', C6H12O6: '#fbbf24', HCl: '#2dd4bf', NaOH: '#60a5fa', NaCl: '#e2e8f0',
  KMnO4: '#a855f7', MnCl2: '#f472b6', KCl: '#e5e7eb', Cl2: '#4ade80', CaCO3: '#d1d5db',
  CaO: '#f3f4f6', AgNO3: '#e5e7eb', AgCl: '#f9fafb', NaNO3: '#cbd5e1',
  NaHCO3: '#e5e7eb', CH3COOH: '#fcd34d', NaCH3COO: '#d1d5db',
  _default: '#34d399',
};

export function speciesColor(f) {
  return SPECIES_COLOR[f.replace(/\s/g, '')] || SPECIES_COLOR._default;
}
