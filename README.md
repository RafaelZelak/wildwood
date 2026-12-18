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
node continuity.mjs dist 127 1200 15 > checkpoints.jsonl 2> hunters.log
```

Arguments are the module directory, seed, elapsed days and model label. The label only tags output. To compare earlier code, supply its actual module directory. Standard output contains demographic checkpoints every 120 days. The log contains hunter counts every 30 days starting at day 300 and a final JSON summary.

The study samples animals aged at least ten days every 30 days. A hunter must have a recorded kill and at least 80% of lifetime energy from meat at a sample. The dashboard also includes scavengers without kills. Short-lived animals can escape sampling.

- `hunters` counts unique qualifying individuals across samples.
- `eligible` counts sampled offspring with at least one qualifying parent.
- `links` counts those offspring that also qualified, once per offspring.
- `depth` measures the longest observed chain of qualifying individuals in consecutive generations.

See `continuity-results.json` for five paired seeds across models 14 and 15. These are simulation outcomes. Different seeds can produce different ecological histories.

### Rebuild laboratory data

```sh
node experiments.mjs 0 1 > trials.jsonl
node summarize.mjs trials.jsonl
```

The first command runs all 14 treatments across 30 seeds. The second validates coverage and **overwrites** `dist/trials.json`. Keep a copy before experimenting. See [AGENTS.md](AGENTS.md) for model and regression rules.
