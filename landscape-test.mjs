import assert from 'node:assert/strict';
import { Landscape } from './dist/landscape.mjs';
import { World } from './dist/sim.mjs';
import { habitats } from './dist/habitat.mjs';

const signature = (landscape) =>
  landscape.cells.map((tile) => [tile.home, tile.height, tile.moisture, tile.heat]);
const initial = new Landscape(127);
const empty = new World(127, { start: 0 });
const populated = new World(127);
assert.notDeepEqual(
  initial.tiles.map((list) => list.length),
  new Landscape(128).tiles.map((list) => list.length),
);
for (let step = 0; step < 120 * 12; step++) {
  empty.step();
  populated.step();
}
initial.advance(120);
assert.deepEqual(signature(empty.landscape), signature(initial));
assert.deepEqual(signature(populated.landscape), signature(initial));
assert.deepEqual(initial.history, populated.landscape.history);
assert.equal(empty.animals.length, 0);
const events = new Set();
for (let seed = 127; seed < 132; seed++) {
  const world = new World(seed, { start: 0 });
  const map = world.landscape;
  const original = map.cells.map((cell) => cell.home);
  const sites = [...world.plants, ...world.fruits, ...world.shelters, ...world.scenery];
  for (const [index, site] of sites.entries()) {
    for (let next = index + 1; next < sites.length; next++) {
      const other = sites[next];
      assert(
        (site.x - other.x) ** 2 + (site.z - other.z) ** 2 >= (site.clearance + other.clearance) ** 2,
      );
    }
  }
  map.advance(12);
  assert(map.changed < map.cells.length * 0.03);
  for (let day = 120; day <= 1200; day += 120) {
    map.advance(day);
    assert.equal(map.tiles.flat().length, original.length);
    assert.equal(map.tiles.length, habitats.length);
    for (const cell of map.tiles[3]) {
      for (const dx of [-1, 0, 1])
        for (const dz of [-1, 0, 1]) assert.notEqual(map.biome(cell.x + dx, cell.z + dz), 4);
    }
    for (const event of map.history) events.add(event.kind);
  }
  const different = map.cells.filter((cell, index) => cell.home !== original[index]).length;
  assert(different > 0);
  if (map.history.some((event) => event.kind === 'Earthquake'))
    assert(map.cells.some((cell) => cell.uplift !== 0));
  console.log({ seed, different, sites: sites.length });
}
assert.equal(events.size, 6);
console.log('World isolation, climate, spacing, event coverage and geological drift passed');
