import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [dir = 'dist', seed = 127, end = 1200, version = 17] = process.argv.slice(2);
const { World } = await import(pathToFileURL(resolve(dir, 'sim.mjs')));
const w = new World(+seed),
  history = new Map();
for (let day = 1; day <= end; day++) {
  for (let i = 0; i < 12; i++) w.step();
  if (day % 120 === 0) {
    const pop = w.animals;
    console.log(
      JSON.stringify({
        version: +version,
        seed: +seed,
        elapsedDays: day,
        population: pop.length,
        forms: w.counts()[1],
        generation: w.generation,
        births: w.stats.born,
        predation: w.stats.hunted,
        starvation: w.stats.starved,
        failed: w.stats.failed,
        blocked: w.stats.blocked,
        limited: w.stats.limited,
        multicellular: pop.filter((a) => a.p.n > 1).length,
      }),
    );
  }
  if (day % 120 === 0 && w.landscape)
    console.error(
      'biomes',
      day,
      w.landscape.tiles.map((tiles, i) => w.animals.filter((a) => a.home === i).length).join(','),
    );
  if (day % 30) continue;
  let live = 0;
  for (const a of w.animals) {
    if (a.age < 10) continue;
    const total = a.intake.reduce((s, x) => s + x, 0);
    const hunter = a.kills > 0 && a.intake[2] + a.intake[3] >= 0.8 * total && total > 0;
    live += +hunter;
    const prev = history.get(a.id);
    history.set(a.id, { hunter: hunter || prev?.hunter || false, parents: a.parents });
  }
  if (day >= 300) console.error(day, live);
}
let links = 0,
  eligible = 0,
  depth = 0,
  hunters = 0;
const chain = new Map();
for (const [id, a] of [...history].sort((a, b) => a[0] - b[0])) {
  const parent = Math.max(0, ...a.parents.map((k) => chain.get(k) || 0));
  if (parent) eligible++;
  if (!a.hunter) continue;
  hunters++;
  if (parent) links++;
  chain.set(id, parent + 1);
  depth = Math.max(depth, parent + 1);
}
console.error(JSON.stringify({ seed: +seed, hunters, links, eligible, depth }));
