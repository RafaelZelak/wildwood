import assert from 'node:assert/strict';
import { World } from './dist/sim.mjs';
import { initialGenome } from './dist/genome.mjs';
import { developBody, phenotype } from './dist/adaptation.mjs';
import { harvest, processing, edible, carrionGain, infection, portion } from './dist/nutrition.mjs';
import { distance } from './dist/lineage.mjs';
import { raster } from './dist/creature.mjs';

function grow(...indices) {
  const genome = initialGenome();
  for (const h of genome) for (const i of indices) h.blocks[i].w[0] = 1.1;
  const body = developBody(genome);
  return { p: phenotype(body), body, energy: 0 };
}
const original = grow(),
  binding = grow(11),
  secretory = grow(9),
  grasp = grow(4),
  optic = grow(6),
  hard = grow(2);
const fruit = {
  water: 0.5,
  fiber: 0.3,
  hardness: 0.1,
  anchor: 0.1,
  protein: 0.3,
  energy: 20,
  bulk: 0.8,
};
assert(harvest(original, fruit) > harvest(secretory, fruit));
assert(processing(original.p, fruit) > processing(original.p, { ...fruit, fiber: 0 }));
assert(binding.p.scent > original.p.scent);
assert(optic.p.focus > original.p.focus);
assert(grasp.p.claw > original.p.claw);
assert(hard.p.fangs > original.p.fangs);
for (const a of [binding, secretory, grasp, optic, hard]) {
  assert(distance(a.p, original.p) > 0);
  assert.notDeepEqual(raster(a.body).data, raster(original.body).data);
}
const carcass = { energy: 45, rot: 0.7 };
assert(carrionGain(binding, carcass) > carrionGain(original, carcass));
assert(infection(binding.p, carcass) < infection(original.p, carcass));
const w = new World(127),
  [first, second, victim] = w.animals;
first.energy = 145;
second.energy = 15;
const energy = edible(victim);
w.die(victim, 'Predation', first, [first, second]);
assert.equal(first.intake[2], 0);
assert(second.intake[2] > 0);
assert(Math.abs(second.intake[2] / second.p.meatYield + victim.remains.energy - energy) < 1e-7);
assert.equal(portion(first, carcass), 0);
w.scavenge(first, carcass);
assert.equal(carcass.energy, 45);
console.log('Tissue effects, anatomy, processing, infection and consumption passed');
assert(second.handling > 0);
assert(first.handling === 0);
assert(second.returnRate > 0);
const before = second.returnRate;
w.time += 120;
w.feed(second, 1, 1);
assert(second.returnRate < before);
