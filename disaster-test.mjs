import assert from 'node:assert/strict';
import { World } from './dist/sim.mjs';
import { mapSizes } from './dist/landscape.mjs';
import { applyDisaster } from './dist/impact.mjs';
for (const [size, [width, depth]] of Object.entries(mapSizes)) {
  const world = new World(127, { mapSize: size });
  const map = world.landscape;
  assert.equal(map.cells.length, width * depth);
  assert.equal(map.at(-1e5, -1e5), map.cells[0]);
  assert.equal(map.at(1e5, 1e5), map.cells.at(-1));
  assert(map.cells.every((cell) => Number.isFinite(cell.height + cell.moisture + cell.heat)));
  const peak = map.tiles[15].find((cell) => cell.barrier);
  assert(peak);
  const start = map.cells.find((cell) => !cell.barrier);
  assert(map.obstructed(start, peak));
  const forms = new Set(
    world.scenery.filter((site) => site.tree && !site.hidden).map((site) => site.kind),
  );
  assert(forms.size > 4);
  for (let tick = 0; tick < 120; tick++) world.step();
  assert(
    world.animals.every((animal) => Math.abs(animal.x) <= width / 2 && Math.abs(animal.z) <= depth / 2),
  );
  console.log(
    size,
    map.cells.length,
    forms.size,
    world.animals.length,
    Math.max(...map.cells.map((c) => c.height)),
  );
}
const version16FoodSites = 8323;
let foodSites = 0;
for (let seed = 127; seed < 132; seed++) {
  const current = new World(seed);
  foodSites += current.plants.length + current.fruits.length;
  assert(current.plants.length + current.fruits.length < 1100);
}
assert(foodSites < 0.7 * version16FoodSites);
console.log({ version16FoodSites, foodSites });
const world = new World(127);
const target = world.shelters[0];
const event = { kind: 'Earthquake', x: target.x, z: target.z, radius: 12, power: 1, angle: 0, start: 1 };
Object.assign(world.animals[0], { x: event.x, z: event.z, energy: 1 });
const original = world.landscape.at(target.x, target.z).height;
world.landscape.rupture(event);
const report = applyDisaster(world, event);
assert(target.buried && report.deaths >= 1 && report.lost > 0);
const center = world.landscape.at(target.x, target.z);
assert(center.height < original - 2);
world.landscape.advance(240);
assert(center.crater > 2);
console.log(report);
