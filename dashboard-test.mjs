import assert from 'node:assert/strict';
import { World } from './dist/sim.mjs';
import { census, dashboard, summary } from './dist/dashboard.mjs';
import { markup } from './dist/language.mjs';
const w = new World(127);
const sum = (a) => a.reduce((a, b) => a + b, 0);
const sample = [0, 0.2, 0.21, 0.79, 0.8, 1].map((meat) => ({
  ...w.animals[0],
  intake: [1 - meat, 0, meat, 0, 0, 0, 0, 0, 0],
}));
assert.deepEqual(census(sample).counts, [2, 2, 2, 0]);
assert.deepEqual(census(w.animals).counts, [0, 0, 0, 68]);
assert(!dashboard(census([], true)).join('').includes('NaN'));
for (let i = 0; i < 720; i++) {
  w.step();
  const d = census(w.animals, true);
  assert.equal(sum(d.counts), d.n);
  assert.equal(sum(d.regions), d.n);
  for (let j = 0; j < 3; j++) assert.equal(sum([...d.sub[j].values()]), d.counts[j]);
  for (const n of Object.values(d.traits)) assert(n >= 0 && n <= d.n);
}
console.log(
  markup(summary(census(w.animals))),
  markup(dashboard(census(w.animals, true))[0]).slice(0, 650),
);
const sparse = census([...Array(223).fill(sample[0]), sample[5]], true);
assert(markup(dashboard(sparse)[0]).includes('0,4%'));
