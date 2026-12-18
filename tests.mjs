import assert from 'node:assert/strict';
import { World, founder, random, burn, phenotype, diet, organs, risk } from './dist/sim.mjs';
const days = (w, n) => {
  for (let i = 0; i < n * 12; i++) w.step();
};
const baseline = founder();
const control = new World(127);
assert.equal(control.animals.length, 68);
for (const a of control.animals) assert.deepEqual(a.body, baseline);
control.mutation = 0;
const start = control.animals.map((a) => [a.x, a.z]);
control.step();
assert(control.animals.every((a, i) => a.asleep || a.x !== start[i][0] || a.z !== start[i][1]));
days(control, 120);
assert(control.stats.meals > 0 && control.stats.born > 0);
assert.equal(control.counts()[1], 1);
assert.equal(control.stats.mutations, 0);
assert.equal(control.stats.hunted, 0);
assert(control.animals.every((a) => a.body.length === 1));
assert.equal(diversity(control.animals), 0);

import { initialGenome, cross } from './dist/genome.mjs';
import { developBody, lightResponse, standard, transmission } from './dist/adaptation.mjs';
import { isolation, diversity } from './dist/experiment.mjs';
import { frontier, trial as setup, assay, equalChoice, intervene } from './dist/assay.mjs';
import { harvest, processing } from './dist/nutrition.mjs';
import { choosePartner } from './dist/life.mjs';
import { traitsPanel } from './dist/profile.mjs';
const simple = phenotype(founder());
const variants = initialGenome();
variants[0].blocks[0].w[0] = 1;
variants[1].blocks[6].w[1] = 1;
variants[1].blocks[8].w[4] = -2;
const developed = developBody(variants);
assert.deepEqual(developed, developBody(variants));
assert(developed.length > 1 && developed.length <= 32);
assert(developed.some((t) => t.light !== developed[0].light));
assert(developBody(variants, { ...standard, budget: 1 }).length === 1);
assert(developBody(variants, standard, 1)[0].capped);
assert(phenotype(developBody(variants, { ...standard, temp: 0 })).fur > phenotype(developed).fur);
assert(lightResponse(developed, 0, 1) > 0 && lightResponse(developed, 1, 0) < 0);
for (const block of ['sense', 'relay', 'motor']) assert.equal(lightResponse(developed, 0, 1, block), 0);
const severed = structuredClone(developed);
for (const c of severed) c.link = 0;
assert(transmission(severed) < transmission(developed));
const enlarged = initialGenome();
enlarged[0].blocks[18].w[0] = 1;
const large = phenotype(developBody(enlarged));
assert(Math.abs(large.area / simple.area - (large.mass / simple.mass) ** (2 / 3)) < 1e-8);
const food = {
  energy: 30,
  hardness: 0.1,
  water: 0.4,
  protein: 0.42,
  fiber: 0.54,
  bulk: 1.3,
  anchor: 0.11,
};
const hard = { ...food, hardness: 0.94 };
assert(harvest({ p: simple }, food) > harvest({ p: simple }, hard));
assert(processing(simple, food) < processing(simple, hard));
assert(harvest({ p: large }, food) <= food.energy);
assert.equal(divergence(simple, phenotype(founder())), 0);
const collection = [{ values: [1, 1] }, { values: [2, 1] }, { values: [1, 2] }];
assert.deepEqual(frontier(collection), collection.slice(1));
const cold = new World(10),
  hot = new World(10);
cold.climate = 3;
hot.climate = 2;
for (const a of cold.animals) Object.assign(a.needs, { cold: 900, hunger: 1000, hunt: 700 });
assert.deepEqual(
  cold.spawn(...cold.animals.slice(0, 2)).genome,
  hot.spawn(...hot.animals.slice(0, 2)).genome,
);
const plain = new World(82),
  labeled = new World(82);
for (let i = 0; i < 720; i++) {
  if (i % 24 === 0) {
    for (const a of labeled.animals) {
      a.form = 9000 - a.id;
      a.diet = 'Unused';
      a.species = 'Unused';
    }
    const a = labeled.animals[0];
    traitsPanel(a);
    raster(a.body);
    equalChoice(labeled.animals);
    assay(a);
  }
  plain.step();
  labeled.step();
}
const snapshot = (w) =>
  w.animals.map((a) => [a.id, a.parents, a.x, a.z, a.energy, a.partner, a.action, a.change]);
assert.deepEqual(snapshot(plain), snapshot(labeled));
assert.deepEqual(plain.stats, labeled.stats);
assert.deepEqual(plain.experiment.bins, labeled.experiment.bins);
const [chooser, b, c] = plain.animals;
for (const a of [chooser, b, c])
  Object.assign(a, {
    x: 1,
    z: 2,
    ready: true,
    energy: 75,
    parents: [],
    previousMate: 0,
    conceal: 0,
    vision: 1,
  });
chooser.g.choosy = 1;
b.p.look.hue = chooser.p.look.hue;
c.p.look.hue = chooser.p.look.hue + 180;
assert.equal(choosePartner(chooser, [b, c]).id, b.id);
b.p.look.hue += 180;
c.p.look.hue -= 180;
assert.equal(choosePartner(chooser, [b, c]).id, c.id);
const sealed = setup(971, 1),
  open = setup(971, 2),
  clone = setup(971, 9);
days(sealed, 30);
days(open, 30);
assert.deepEqual(snapshot(sealed), snapshot(open));
days(sealed, 30);
days(open, 30);
assert(!open.barrier && sealed.barrier);
for (const bin of sealed.experiment.bins) {
  assert.equal(bin.mixedAccepted, 0);
  assert.equal(isolation(bin), null);
}
assert.equal(isolation({ localPairs: 40, accepted: 100, mixedAccepted: 8 }), 0.8);
assert(isolation({ localPairs: 40, accepted: 100, mixedAccepted: 60 }) < 0);
days(clone, 30);
const low = clone.stats.fruit;
intervene(clone);
days(clone, 30);
assert(clone.elevated && clone.stats.fruit === low && clone.stats.mutations === 0);
function variance(n) {
  let sum = 0;
  for (let seed = 0; seed < 30; seed++) {
    const r = random(891 + seed);
    let group = Array.from({ length: n }, () => {
      const g = initialGenome();
      g[0].markers[0] = 1;
      return g;
    });
    for (let t = 0; t < 10; t++)
      group = group.map(
        () => cross(group[Math.floor(r() * n)], group[Math.floor(r() * n)], r, 0, t).genome,
      );
    sum += (group.flat().reduce((s, h) => s + h.markers[0], 0) / (2 * n) - 0.5) ** 2;
  }
  return sum / 30;
}
assert(variance(8) > variance(64));
console.log('Genetics, controls, reproduction, anatomy and drift passed');
const w = new World(127);
days(w, 270);
const s = w.stats;
assert(w.animals.length > 0 && s.born > 0 && s.mutations > 0 && s.neutral > 0);
assert(w.animals.every((a) => Number.isFinite(a.energy + a.p.mass + a.velocity)));
assert(w.animals.some((a) => a.body.length > 1));
const evolved = { ...simple, detox: 0.92, meatYield: 0.93 };
const rain = new World(),
  drought = new World();
rain.climate = 1;
drought.climate = 2;
days(rain, 30);
days(drought, 30);
assert(rain.temp < drought.temp);
assert(rain.counts()[2] > drought.counts()[2]);
console.log('Rain and drought', rain.counts(), drought.counts());
assert.equal(control.stats.high, 0);
assert(risk(simple, { rot: 0.9 }) > risk(simple, { rot: 0.1 }));
assert(risk(simple, { rot: 0.9 }) > risk(evolved, { rot: 0.9 }));
const test = new World(),
  predator = test.animals[0],
  prey = test.animals[1];
test.animals = [predator, prey];
predator.p = evolved;
test.die(prey, 'Predation', predator);
const corpse = test.carrion[0];
assert.equal(test.kills[0].prey, prey.id);
assert.equal(test.kills[0].predator, predator.id);
assert(corpse.energy > 0 && predator.intake[2] > 0);
corpse.rot = 0.82;
const eater = test.spawn();
const other = test.spawn();
other.p = evolved;
test.r = () => 0.35;
test.scavenge(eater, { ...corpse });
test.scavenge(other, { ...corpse });
assert(eater.sick > 0 && !other.sick);
assert(other.intake[3] > eater.intake[3]);
test.scavenge(other, { ...corpse });
assert.equal(diet(other), 'Rot specialist');
import { raster } from './dist/creature.mjs';
const samples = random(879);
function checkSprite(body, step) {
  const { left, top, right, bottom, data, width, height } = raster(body, step);
  assert(left > 0 && top > 0 && right < width - 1 && bottom < height - 1);
  const pixels = new Set();
  for (let n = 0; n < data.length / 4; n++) if (data[n * 4 + 3]) pixels.add(n);
  assert(pixels.size > 0);
  const connectedPixels = new Set([pixels.values().next().value]);
  for (const i of connectedPixels) {
    for (const d of [1, -1, width, -width, width - 1, width + 1, 1 - width, -width - 1]) {
      if (pixels.has(i + d)) connectedPixels.add(i + d);
    }
  }
  assert.equal(connectedPixels.size, pixels.size);
  return Array.from(pixels).join(',');
}

let genome = initialGenome(),
  duplicated = false,
  lost = false;
for (let i = 0; i < 500; i++) {
  const before = JSON.stringify(genome);
  const child = cross(genome, initialGenome(), samples, 100, i + 1);
  assert.equal(JSON.stringify(genome), before);
  genome = child.genome;
  duplicated ||= child.events.some((e) => e.startsWith('Duplicated'));
  lost ||= child.events.some((e) => e.startsWith('Lost'));
  const body = developBody(genome);
  assert(body.every((c, j) => (j === 0 ? c.parent === -1 : c.parent >= 0 && c.parent < j)));
  checkSprite(body, i % 4);
}
assert(duplicated && lost);
const silhouettes = new Set(w.animals.map((a) => checkSprite(a.body, 0)));
assert(silhouettes.size > 5);
import { baseGenes, develop, reward, resolve, indexWorld, decide, observe } from './dist/behavior.mjs';
import { performance as mobility, habitats, localTemp } from './dist/habitat.mjs';
const sandbox = new World();
sandbox.plants = [];
sandbox.fruits = [];
const [alpha, beta, gamma] = sandbox.animals;
sandbox.animals = [alpha, beta, gamma];
for (const [i, a] of sandbox.animals.entries()) {
  Object.assign(a, { x: i * 1.5 - 8, z: 0, heading: 0, energy: 67 });
}
alpha.home = sandbox.landscape.biome(alpha.x, alpha.z);
reward(alpha, 20, 0);

assert(alpha.habits[alpha.home] > 0);
reward(alpha, -20, 0);
assert(alpha.habits[alpha.home] < 0);
assert.deepEqual(
  beta.habits,
  habitats.map(() => 0),
);
for (let t = 0; t < 36; t++) {
  const grid = indexWorld(sandbox, sandbox.animals);
  for (const a of sandbox.animals) a.intent = decide(sandbox, a, grid);
  sandbox.time++;
  if (sandbox.time % 12 === 0) observe(sandbox);
}
assert.equal(sandbox.links.length, 0);
for (const a of sandbox.animals) a.g.alignment = 0.8;
for (let t = 0; t < 12; t++) {
  const grid = indexWorld(sandbox, sandbox.animals);
  for (const a of sandbox.animals) a.intent = decide(sandbox, a, grid);
  sandbox.time++;
}
observe(sandbox);
assert.equal(sandbox.groups.length, 1);
assert.equal(sandbox.groups[0].community, false);
const encounter = new World();
const [first, second, victim] = encounter.animals;
encounter.animals = [first, second, victim];
for (const a of encounter.animals) Object.assign(a, { x: 2, z: 3, intent: {} });
for (const a of [first, second]) {
  a.p = { ...a.p, attack: 1.2 * victim.p.armor };
  a.intent.prey = victim;
}
resolve(encounter, encounter.animals);
assert.equal(encounter.stats.combined, 1);
assert(first.intake[2] > 0 && second.intake[2] > 0);
console.log('Behavior, inheritance, learning, movement and joint predation passed');

import { sunlight, prepare, breed, allocate, restore } from './dist/life.mjs';
assert(sunlight(6, 1) > sunlight(6, 3));
assert(sunlight(12, 0) > sunlight(0, 0));
const solo = new World();
solo.animals = solo.animals.slice(0, 1);
solo.animals[0].energy = 125;
days(solo, 15);
assert.equal(solo.stats.born, 0);
assert(solo.animals[0].slept > 0);
const pair = new World();
pair.animals = pair.animals.slice(0, 2);
const [left, right] = pair.animals;
for (const a of pair.animals) Object.assign(a, { x: -4, z: 1, energy: 110, cool: 0, age: 12 });
right.x = -3.2;
left.intent = { mate: right };
right.intent = {};
breed(pair, pair.animals);
assert.equal(pair.stats.born, 0);
right.intent.mate = left;
right.x = 5;
breed(pair, pair.animals);
assert.equal(pair.stats.born, 0);
right.x = -3.2;
right.g.tempo = 1;
left.g.tempo = -1;
pair.mutation = 0;
breed(pair, pair.animals.slice());
assert.equal(pair.stats.born, 1);
const baby = pair.animals.at(-1);
assert(baby.juvenile && baby.parents.includes(left.id) && baby.parents.includes(right.id));
assert(left.energy + right.energy + baby.energy < 220 && left.children === 1 && right.children === 1);
assert.equal(baby.g.tempo, 0);
assert.throws(() => pair.spawn(left));
const winter = new World();
winter.offset = 3;
const [dayAnimal, nightAnimal] = winter.animals;
nightAnimal.g.night = 1;
nightAnimal.p = { ...nightAnimal.p, lowLight: 1 };
for (const a of [dayAnimal, nightAnimal]) a.fatigue = 0.6;
winter.time = 8;
prepare(winter, dayAnimal);
prepare(winter, nightAnimal);
assert(dayAnimal.asleep && !nightAnimal.asleep && dayAnimal.vision < nightAnimal.vision);
dayAnimal.g.torpor = 1;
dayAnimal.home = 4;
dayAnimal.energy = 85;
dayAnimal.coreTemp = -3;
prepare(winter, dayAnimal);
assert(dayAnimal.dormant);
winter.offset = 1;
dayAnimal.home = 0;
dayAnimal.coreTemp = 24;
prepare(winter, dayAnimal);
assert(!dayAnimal.dormant);
const tiles = winter.landscape.tiles;
assert.equal(tiles.length, habitats.length);
assert(tiles.every((list, i) => list.every((p) => winter.landscape.biome(p.x, p.z) === i)));
assert(localTemp(11, 4) < 0 && localTemp(11, 5) > 17);
const refuge = winter.shelters.find((s) => s.capacity === 1);
const siteSnapshot = winter.shelters.map((s) => [s.x, s.z, s.quality, s.capacity]);
for (const a of [dayAnimal, nightAnimal]) {
  Object.assign(a, {
    x: refuge.x,
    z: refuge.z,
    home: refuge.home,
    asleep: true,
    energy: 60,
    reserve: 12,
  });
}
dayAnimal.g.challenge = 1;
nightAnimal.g.challenge = -1;
allocate(winter, [dayAnimal, nightAnimal]);
assert.equal(refuge.occupants.length, 1);
assert.equal(winter.stats.shelterDisputes, 1);
assert.equal(dayAnimal.refuge, refuge.id);
assert.equal(nightAnimal.shelter, 0);
restore(dayAnimal, 2);
restore(nightAnimal, 2);
assert(dayAnimal.energy > nightAnimal.energy && nightAnimal.energy > 60);
assert(Math.abs(dayAnimal.energy + dayAnimal.reserve - 72) < 1e-9);
days(winter, 3);
assert.deepEqual(
  winter.shelters.map((s) => [s.x, s.z, s.quality, s.capacity]),
  siteSnapshot,
);
assert(winter.shelters.every((s) => s.occupants.length <= s.capacity));
import { relatives, distance as divergence } from './dist/lineage.mjs';
import { preference, poisonRisk, foods } from './dist/nutrition.mjs';
const roots = new World(991);
const [mother, father] = roots.animals;
roots.mutation = 0;
const son = roots.spawn(mother, father),
  daughter = roots.spawn(mother, father);
const next = roots.spawn(son, daughter);
assert.deepEqual([...relatives(roots, mother.id).keys()], [son.id, daughter.id, next.id]);
assert.equal(relatives(roots, next.id, true).size, 4);
roots.die(son, 'Old age');
assert.equal(roots.tree.get(son.id).death, roots.day);
assert.equal(relatives(roots, mother.id).get(next.id), 2);
assert.equal(roots.tree.get(father.id).offspring.length, 2);
assert.equal(roots.animals[0].form, next.form);
roots.r = () => 0.32;
mother.energy = father.energy = 40;
father.p = { ...father.p, resistance: 1 };
roots.eatPlant(mother, { ...food, food: true, dose: 1 }, 8);
roots.eatPlant(father, { ...food, food: true, dose: 1 }, 8);
assert(mother.sick && !father.sick && preference(mother, 8) < 0 && preference(father, 8) > 0);
console.log('Meals at 270 days', w.stats.tastes, w.stats.poisonings);
for (let day = 270; day < 720 && w.stats.tastes.includes(0); day += 30) days(w, 30);
console.log('Food coverage', w.day, w.stats.tastes);
assert(
  w.stats.tastes.length === foods.length && w.stats.tastes.every((n) => n > 0) && w.stats.poisonings > 0,
);
assert(w.counts()[1] > 1 && w.counts()[1] < w.animals.length);
console.log('Family graph, trade-offs, feeding, resistance and similarity passed');
import { transplant } from './dist/assay.mjs';
const old = snapshot(w);
const comparison = transplant(w);
assert(comparison);
for (const run of comparison.runs) days(run, 30);
assert.deepEqual(old, snapshot(w));
assert(
  comparison
    .outcomes()
    .flat()
    .every((r) => r.alive <= comparison.n && r.offspring >= r.adults),
);
console.log('Reciprocal transplant passed', comparison.outcomes());
import { exchange, stress, habitatResponse } from './dist/physiology.mjs';
import { initialGenome as unmodified } from './dist/genome.mjs';
import { developBody as growBody } from './dist/adaptation.mjs';
const express = (...keys) => {
  const alleles = unmodified();
  for (const copy of alleles) for (const key of keys) copy.blocks[key].w[0] = 1;
  return phenotype(growBody(alleles));
};
const flexible = express(22),
  stable = express(23);
assert(stress(flexible, -5).output > stress(stable, -5).output);
assert(stress(flexible, 38).output < stress(stable, 38).output);
const specimen = new World(745).animals[0];
const expose = (p, temp, water = 1, reserve = 0) =>
  exchange({ ...specimen, coreTemp: temp, p, hydration: water, reserve }, 3, 30, 1);
assert(expose(express(25), 25).loss < expose(express(), 25).loss);
assert(expose(express(27), 40).core < expose(express(), 40).core);
assert(expose(express(27), 40).loss > expose(express(), 40).loss);
assert.equal(expose(express(27), 40, 0).evaporation, 0);
assert(expose(express(24), 5, 1, 14).core < expose(express(24), 5).core);
assert(express(2).armor > express().armor);
assert(express(8).fur > express().fur);
for (let i = 0; i < habitats.length; i++) assert.equal(habitatResponse(specimen, i, 30, 1), 0);
console.log('Thermal crossover, water balance and neutral founder responses passed');
