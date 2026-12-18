import { World } from './dist/sim.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const references = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url)));
for (const seed of process.argv.length > 2 ? process.argv.slice(2).map(Number) : [127, 128, 129]) {
  const w = new World(seed);
  const records = references.filter((t) => t.seed === seed && t.version === 17);
  assert(records.length);
  for (const row of records) {
    while (w.time < row.elapsedDays * 12) w.step();
    const actual = {
      population: w.animals.length,
      forms: w.counts()[1],
      generation: w.generation,
      births: w.stats.born,
      predation: w.stats.hunted,
      starvation: w.stats.starved,
      failed: w.stats.failed,
      blocked: w.stats.blocked,
      limited: w.stats.limited,
      multicellular: w.animals.filter((a) => a.p.n > 1).length,
    };
    for (const [key, value] of Object.entries(actual))
      assert.equal(value, row[key], key + ' at ' + row.elapsedDays + ' days');
    console.log(seed, row.elapsedDays, actual.population);
  }
}
