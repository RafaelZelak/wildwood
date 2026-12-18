# Working on Wildwood

These instructions cover the entire project. Read [README.md](README.md) before running the game or changing simulation rules.

## Scope and conventions

- Treat `dist/` as the source of the static application. Never delete it as build output.
- Keep the game runnable through a local static server. Use native browser modules and Node built-ins for tests. Discuss new runtime dependencies, network calls or build steps before adding them.
- Write identifiers, code strings, documentation and technical comments in English. Keep Brazilian Portuguese UI translations in `dist/pt-BR.json`. Check dynamic text, plural forms, tooltips and accessibility labels through `language.mjs`.
- Follow the formatting of adjacent modules. Avoid broad reformatting, emojis and comments that repeat the code.
- Keep credentials, deployment metadata, temporary logs and local experiment outputs out of distribution archives.

## Model invariants

1. Preserve the common simple founder. Build structure through inherited variation and developmental expression. Derive performance from the resulting anatomy. Avoid species presets, fixed roles, diet quotas and forced population recovery.
2. Keep selection local. Climate, terrain, resource availability, competition and individual physiology affect costs and opportunities. Avoid global habitat rankings and mutations targeted at a desired outcome.
3. Diet labels describe energy already acquired. Never use dashboard classifications to choose prey, mating partners, body parts or mutations. Keep inherited traits separate from individual experience.
4. Account for energy transfers. When multiple attackers share prey, subtract consumed biomass once, respect storage limits and leave the remainder available as carrion. Test full and hungry attackers together.
5. Keep rendering and observation independent of world decisions. Use the seeded world random stream for simulation changes. Drawing frames, inspecting relatives and opening panels must leave that stream untouched.
6. Derive movement and silhouette from anatomy. Preserve family resemblance across scales and avoid hard-coded animations for named animals.

## Change workflow

Run commands from the repository root with Node.js 24. Use the smallest relevant tests while iterating.

| Change | Required checks |
| --- | --- |
| Food, energy, capture or scavenging | `node feeding-test.mjs` and `node tests.mjs` |
| Genome, climate, reproduction or behavior | `node tests.mjs` and `node regression.mjs` |
| Population summaries or diet thresholds | `node dashboard-test.mjs` and manual checks with empty, rare and mixed groups |
| Sprites, motion, combat or localization | `node graphics-test.mjs` and browser inspection at multiple zoom levels |
| Laboratory treatments | Run the experiment and summary commands in README.md in a disposable copy before replacing the bundled data |

For browser checks, start the README server, verify the map renders, toggle playback, open a creature and inspect the global dashboard. Check the console for module failures and confirm the simulation advances after closing panels.

## Evaluating ecological changes

- Compare identical seeds, elapsed days and settings against an untouched copy. Use 127–129 for development and additional seeds for validation. Report early declines, extinctions and variation between runs.
- For hunting changes, follow the continuity procedure in README.md. Compare qualifying offspring as a fraction of eligible offspring alongside live counts, deaths, births and population size. Avoid tuning toward a target percentage.
- Investigate the first divergent checkpoint before updating any baseline. A deliberate change in simulation dynamics may invalidate exact counts. UI-only changes should preserve them.
- Keep historical records in `reference.json`. When adopting a new model, append reviewed checkpoints, align the model label in `continuity.mjs`, the export in `dist/lab.mjs` and the selectors in `regression.mjs` and `graphics-test.mjs`. Run the tests again against the new records.
- Summarize the mechanism changed, observed trade-offs, commands run and any checks left unverified. Distinguish observations from biological claims.

## Landscape boundaries

- Keep the terrain generator independent of the simulation, rendering and organism state. Preserve separate streams for geography, disturbances, resources and genetics.
- Use instance-specific tile lookups. Never assume a named biome occurs at a fixed position or that every seed contains every habitat.
- Maintain stable habitat indices for recorded data. When adding a biome, update the climate, cover, terrain, productivity, colors, translation and dashboard tables together.
- Run `node landscape-test.mjs` after terrain or placement changes. Compare worlds with and without organisms and inspect the atlas before and after an event.
