# Wildwood

Wildwood is a browser-based ecosystem simulator. Start with a population of simple organisms and follow how inherited traits affect movement, feeding, reproduction and survival across habitats and seasons. The interface is in Brazilian Portuguese.

## Run locally

Use Python 3.11 or newer and a recent browser that supports ES modules and JSON import attributes. The game ships with its assets and runs directly from `dist/`. No package installation, build, database or API key is required.

1. Extract the ZIP and open a terminal in the `wildwood` folder containing this file.
2. Start the server with the command for your platform.
3. Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in your browser. Keep the terminal open. Press Ctrl+C there to stop the server.

**Linux and macOS**

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

**Windows PowerShell**

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

If the port is busy, change 8000 in both the command and URL. A directory listing usually means the server is pointing at the project root. If the screen stays blank, check that you used HTTP, that the browser is current and that the server returns JavaScript for `.mjs` and JSON for `.json`. Opening the HTML file directly can block module imports.

## First observation

- Drag to pan and use the wheel or pinch to zoom. Space toggles playback and Escape closes the side panel when no dialog is open.
- Select an organism to inspect its anatomy, food intake and relatives. Similar bodies can have different ancestors.
- Open the global dashboard to compare living organisms. The diet groups use lifetime energy intake. Meat includes prey and carrion. Up to 20% counts as herbivory, 80% or more as carnivory, and intermediate values as omnivory. Organisms with no intake are counted separately.
- An organism can have multiple adaptations. The dashboard counts each trait at or above 25% intensity, so adaptation counts can exceed population size.
- Use the evolution laboratory to compare treatments and export observations. Record the seed, elapsed days and interventions before comparing runs.

## Project map

| Location | Purpose |
| --- | --- |
| `dist/index.html`, `app.mjs`, `style.css` | Browser entry point, controls and layout |
| `dist/sim.mjs` | World state and simulation steps, 12 per day |
| `dist/genome.mjs`, `adaptation.mjs` | Inheritance, gene expression, tissue development and physical traits |
| `dist/habitat.mjs`, `physiology.mjs`, `nutrition.mjs` | Terrain, thermal exchange, energy and food |
| `dist/behavior.mjs`, `life.mjs` | Perception, decisions, interactions, rest and reproduction |
| `dist/creature.mjs`, `motion.mjs`, `view.mjs` | Procedural sprites, movement and scene rendering |
| `dist/dashboard.mjs`, `lab.mjs`, `family.mjs` | Population statistics, experiments and ancestry |
| `dist/language.mjs`, `pt-BR.json` | Localization |
| Root scripts and JSON files | Tests, experiment runners and recorded comparisons |

The editable application source lives in `dist/`. Keep this folder when cleaning the project. To host the game elsewhere, publish that directory as a static site. Preserve `dist/licenses.txt` with the assets.

## Development and tests

Use Node.js 24 for the command-line tools. Run these commands from the project root. Each test exits with a nonzero status on failure.

```sh
node feeding-test.mjs
node dashboard-test.mjs
node tests.mjs
node graphics-test.mjs
node regression.mjs 127
```

Run `node regression.mjs` without arguments for all three reference seeds. Long simulations can take several minutes. The graphics test checks deterministic frames and events. Also inspect the running game after UI changes.

### Measure hunting across generations

```sh
node continuity.mjs dist 127 1200 17 > checkpoints.jsonl 2> hunters.log
```

Arguments are the module directory, seed, elapsed days and model label. The label only tags output. To compare earlier code, supply its actual module directory. Standard output contains demographic checkpoints every 120 days. The log contains hunter counts every 30 days starting at day 300 and a final JSON summary.

The study samples animals aged at least ten days every 30 days. A hunter must have a recorded kill and at least 80% of lifetime energy from meat at a sample. The dashboard also includes scavengers without kills. Short-lived animals can escape sampling.

- `hunters` counts unique qualifying individuals across samples.
- `eligible` counts sampled offspring with at least one qualifying parent.
- `links` counts those offspring that also qualified, once per offspring.
- `depth` measures the longest observed chain of qualifying individuals in consecutive generations.

See `landscape-results-v17.json` and `landscape-results.json` for version 17 and 16 populations by habitat and `continuity-results.json` for five paired seeds across models 14 and 15. These are simulation outcomes. Different seeds can produce different ecological histories.

### Rebuild laboratory data

```sh
node experiments.mjs 0 1 > trials.jsonl
node summarize.mjs trials.jsonl
```

The first command runs all 14 treatments across 30 seeds. The second validates coverage and **overwrites** `dist/trials.json`. Keep a copy before experimenting. See [AGENTS.md](AGENTS.md) for model and regression rules.

## Landscape model

Use Restart to enter an unsigned 32-bit seed or leave the field blank to generate one. Select the minimap to compare the current terrain with day one. The changes view highlights cells whose biome currently differs from its original classification. A cell that returned to its initial biome is no longer highlighted. The atlas also links to recent local events.

Choose the map size in Restart before starting a new run. Larger worlds require more CPU and memory, particularly at high speed. Use the same size and seed for comparisons.

| Map | Dimensions | Founders |
| --- | --- | --- |
| Small | 80 × 58 | 68 |
| Normal (default) | 112 × 82 | 68 |
| Large | 160 × 116 | 137 |
| Giant | 224 × 164 | 272 |

Extreme hills form along ridges. Grip and balance affect access to steep slopes. Earthquakes immediately deform terrain, leaving craters, raised rims and fractures. Select the event notice or a recent entry in the atlas to center the camera on the affected area. Seed 127 on Normal has an earthquake on day 26. Screen shake and lightning respect reduced-motion preferences.

The impact report counts direct losses at onset. Subsequent deaths from lost food or exposure are tracked separately. The lower density of food patches is paired with higher yield per patch, faster regrowth and greater acceptance of food when reserves are low. The five Normal runs with seeds 127 through 131 contained 4,874 food sites at initialization, compared with 8,323 in version 16. All five populations persisted for 1,200 days. These checks do not guarantee survival on other seeds.

One horizontal grid cell represents one world unit. Ground, organism spans and shelter footprints use that common projection. Sprite padding, perspective, markers and minimum hit targets can make screen dimensions differ from collision sizes.

The landscape has its own random stream. It advances without organisms or the browser. From the project root, inspect ten years with Node.js.

```sh
node --input-type=module -e "import { Landscape } from './dist/landscape.mjs'; const terrain = new Landscape(127); terrain.advance(1200); console.table(terrain.history)"
node landscape-test.mjs
node disaster-test.mjs
```

- `dist/landscape.mjs` builds seeded relief, waterways, latitude and rainfall fields. It applies local disturbances and updates soil, flooding, fault displacement and biome boundaries every six days. A season spans 30 days. The model abstracts hydrology and tectonics.
- `dist/impact.mjs` resolves local damage, recovery and shelter burial. `dist/weather.mjs` renders the events independently.
- `dist/canopy.mjs` selects and builds tree forms using habitat, local conditions and spatial variation.
- `dist/settlement.mjs` reserves spatial clearance for food, shelters and scenery. It updates resources when the underlying terrain changes.
- `dist/sim.mjs` reads exposure and resource availability. The landscape never reads animal counts, traits or fitness.
- `dist/habitat.mjs` defines the index order used by `byHabitat` in `landscape-results.json`. Values are counts of living individuals at each checkpoint. A visitor alone does not demonstrate inherited local adaptation.
