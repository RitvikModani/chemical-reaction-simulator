/* ============================================================
   organic.js — functional groups + organic reaction templates.
   ============================================================ */

export const FUNCTIONAL_GROUPS = [
  { id: 'alkane',   name: 'Alkane',           suffix: '-ane',  general: 'CₙH₂ₙ₊₂', example: 'CH4', exName: 'Methane', desc: 'Saturated hydrocarbons with single C–C bonds. Fairly unreactive; burn readily.' },
  { id: 'alkene',   name: 'Alkene',           suffix: '-ene',  general: 'CₙH₂ₙ',   example: 'C2H4', exName: 'Ethene', desc: 'Contain a reactive C=C double bond; undergo addition reactions.' },
  { id: 'alkyne',   name: 'Alkyne',           suffix: '-yne',  general: 'CₙH₂ₙ₋₂', example: 'C2H2', exName: 'Ethyne', desc: 'Contain a C≡C triple bond; even more reactive than alkenes.' },
  { id: 'alcohol',  name: 'Alcohol',          suffix: '-ol',   general: 'R–OH',    example: 'C2H5OH', exName: 'Ethanol', desc: 'Have a hydroxyl (–OH) group; can be oxidised to acids.' },
  { id: 'aldehyde', name: 'Aldehyde',         suffix: '-al',   general: 'R–CHO',   example: 'CH3CHO', exName: 'Ethanal', desc: 'Carbonyl (C=O) at the end of the chain.' },
  { id: 'ketone',   name: 'Ketone',           suffix: '-one',  general: 'R–CO–R',  example: 'CH3COCH3', exName: 'Propanone', desc: 'Carbonyl group between two carbons (acetone is the simplest).' },
  { id: 'acid',     name: 'Carboxylic acid',  suffix: '-oic acid', general: 'R–COOH', example: 'CH3COOH', exName: 'Ethanoic acid', desc: 'Weakly acidic –COOH group; found in vinegar.' },
  { id: 'ester',    name: 'Ester',            suffix: '-oate', general: 'R–COO–R', example: 'CH3COOC2H5', exName: 'Ethyl ethanoate', desc: 'Sweet-smelling; formed from an acid + alcohol.' },
  { id: 'haloalkane',name:'Haloalkane',       suffix: 'halo-', general: 'R–X',     example: 'CH3Cl', exName: 'Chloromethane', desc: 'Alkane with a halogen; undergoes substitution.' },
  { id: 'amine',    name: 'Amine',            suffix: '-amine',general: 'R–NH₂',   example: 'CH3NH2', exName: 'Methylamine', desc: 'Contain nitrogen; basic and derived from ammonia.' },
];

/** The first ten straight-chain alkanes for the combustion demo. */
export const ALKANES = [
  { n: 1, name: 'Methane', formula: 'CH4' },
  { n: 2, name: 'Ethane', formula: 'C2H6' },
  { n: 3, name: 'Propane', formula: 'C3H8' },
  { n: 4, name: 'Butane', formula: 'C4H10' },
  { n: 5, name: 'Pentane', formula: 'C5H12' },
  { n: 6, name: 'Hexane', formula: 'C6H14' },
  { n: 7, name: 'Heptane', formula: 'C7H16' },
  { n: 8, name: 'Octane', formula: 'C8H18' },
  { n: 9, name: 'Nonane', formula: 'C9H20' },
  { n: 10, name: 'Decane', formula: 'C10H22' },
];

export const ORGANIC_REACTIONS = [
  {
    id: 'combustion',
    name: 'Complete combustion',
    type: 'Oxidation',
    reactants: ['C2H6', 'O2'],
    products: ['CO2', 'H2O'],
    condition: 'Plenty of O₂, spark',
    note: 'Hydrocarbon + oxygen → carbon dioxide + water, releasing energy.',
  },
  {
    id: 'hydrogenation',
    name: 'Hydrogenation of ethene',
    type: 'Addition',
    reactants: ['C2H4', 'H2'],
    products: ['C2H6'],
    condition: 'Ni catalyst, 150 °C',
    note: 'H₂ adds across the C=C double bond, turning an alkene into an alkane.',
  },
  {
    id: 'bromination',
    name: 'Bromination of ethene',
    type: 'Addition',
    reactants: ['C2H4', 'Br2'],
    products: ['C2H4Br2'],
    condition: 'Room temperature',
    note: 'Bromine water decolourises — the classic test for a C=C bond.',
  },
  {
    id: 'substitution',
    name: 'Halogenation of methane',
    type: 'Substitution',
    reactants: ['CH4', 'Cl2'],
    products: ['CH3Cl', 'HCl'],
    condition: 'UV light',
    note: 'A hydrogen is swapped for chlorine in a free-radical substitution.',
  },
  {
    id: 'esterification',
    name: 'Esterification',
    type: 'Condensation',
    reactants: ['CH3COOH', 'C2H5OH'],
    products: ['CH3COOC2H5', 'H2O'],
    condition: 'Conc. H₂SO₄ catalyst',
    note: 'Acid + alcohol → ester + water, giving a sweet, fruity smell.',
  },
  {
    id: 'fermentation',
    name: 'Fermentation of glucose',
    type: 'Biochemical',
    reactants: ['C6H12O6'],
    products: ['C2H5OH', 'CO2'],
    condition: 'Yeast, anaerobic',
    note: 'Yeast converts sugar into ethanol and carbon dioxide.',
  },
];
