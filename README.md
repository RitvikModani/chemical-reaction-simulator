# ⚗️ Reactor — Interactive Chemical Reaction Simulator

A visually-rich, zero-dependency chemistry simulator that explores six areas of chemistry in
one place. Everything is real chemistry: equations are balanced by solving a conservation
matrix, pH comes from a full charge-balance equation, and precipitation follows the standard
solubility rules.

> **No build step, no dependencies, works offline.** Just open it in a browser.

## ✨ The six labs

| Lab | What it explores |
| --- | --- |
| **⚗️ Reaction Builder** | **Predict mode** works out the products from just the reactants using a chemistry knowledge base (combustion, neutralisation, acid + carbonate/metal/oxide, single & double displacement, precipitation, synthesis, decomposition) — or **Balance mode** balances an equation you type. Either way it uses the matrix null-space method, classifies the reaction type, shows molar mass, and animates the molecules. |
| **🧪 Acids & Bases** | Titrate strong/weak acids with strong/weak bases. Live pH (solved numerically), universal-indicator colour, and a real titration curve with the equivalence point. |
| **💧 Precipitation** | Mix two ionic solutions; solubility rules decide whether a precipitate forms, with the net ionic equation and a settling animation. |
| **🔥 Kinetics & Energy** | Temperature, concentration and a catalyst drive an Arrhenius reaction rate, a live particle-collision count, and an energy-profile diagram (Ea + ΔH). |
| **🧬 Organic Chemistry** | Functional-group explorer, classic organic reactions (addition, substitution, esterification…), and an alkane combustion calculator. |
| **🔬 Periodic Table** | All 118 elements, colour-coded by family, searchable, with a detail card. |

## 🚀 Run it

Because it uses ES modules, open it through a local web server (not `file://`):

```bash
# from the project root
python3 -m http.server 8000
# then visit http://localhost:8000
```

Any static server works. There is nothing to install or build.

## 🎨 Design

- Dark "lab" theme with emerald / amber / cyan / coral neon accents (no blue-purple gradients).
- Fully responsive; the sidebar collapses to a menu on small screens.
- Accessible: keyboard shortcuts (`1`–`6`), focus rings, ARIA labels, and it honours
  `prefers-reduced-motion` (particle animation is disabled for users who ask for reduced motion).

## 🧠 How the chemistry works

- **Balancing** (`js/engine/balancer.js`) builds the element × species matrix, reduces it to
  RREF with exact rational arithmetic, takes the null-space vector, and scales it to the
  smallest positive integers — then verifies mass balance before displaying. It handles hard
  cases like `KMnO₄ + HCl → KCl + MnCl₂ + H₂O + Cl₂`.
- **Formula parsing** (`js/engine/formula.js`) is a recursive-descent parser that handles nested
  brackets and hydrates, e.g. `Fe₂(SO₄)₃` and `CuSO₄·5H₂O`.
- **pH** (`js/modules/acidbase.js`) is found by bisection on a charge-balance proton condition,
  so weak acids/bases and buffer regions behave correctly.
- **Solubility** (`js/data/solubility.js`) encodes the qualitative solubility rules.
- **Product prediction** (`js/engine/predictor.js` + `js/data/chem.js`) classifies the reactants
  (using an ion table, an auto-generated salt index, an acid registry, and the metal activity
  series), applies reaction rules to generate products, checks a curated known-reactions dataset,
  and verifies the result balances before showing it. Unpredictable or invalid input fails
  gracefully with a helpful message.

Both engines ship with inline self-tests that run in the browser console on load
(look for `✓ Reactor engine self-tests passed`).

## 📁 Structure

```
index.html            App shell (sidebar nav + viewport)
css/                  tokens · base · components
js/
  main.js             Router, nav, keyboard shortcuts
  engine/             formula parser · balancer · particle engine
  data/               elements · reactions · solubility · organic
  modules/            the six labs
```
