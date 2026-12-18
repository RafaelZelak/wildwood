import { developBody, phenotype, standard } from './adaptation.mjs';
import { performance } from './habitat.mjs';
import { harvest, processing } from './nutrition.mjs';
import { burn, World } from './sim.mjs';
import { choosePartner } from './life.mjs';
import { divide } from './experiment.mjs';
export const tasks = ['Sprint', 'Swim', 'Hard seed', 'Cold endurance'];
export const modes = [
  'Open shore',
  'Permanent barrier',
  'Reconnection',
  'Uniform · open',
  'Uniform · barrier',
  'Uniform · rejoin',
  'Seeds · divided',
  'Seeds · competition',
  'Low fruit · clones',
  'High fruit · clones',
  'Low fruit · standing variation',
  'High fruit · standing variation',
  'Signals off',
  'Higher limits',
];
export function trial(seed, index, days = 60, size = 36) {
  const w = new World(seed, {
    start: 0,
    scenario: [1, 4, 6].includes(index) ? 'barrier' : [2, 5, 7].includes(index) ? 'rejoin' : 'open',
    seeds: index === 6 || index === 7,
    uniform: index >= 3 && index <= 5,
    reconnect: Math.floor(days / 2) + 1,
    noSignals: index === 12,
    ...(index === 13 ? { cells: 64, limit: 840 } : {}),
  });
  if (index < 8 || index >= 12) {
    w.fruits = [];
    const avg = w.plants.reduce((s, b) => s + b.energy, 0) / w.plants.length;
    for (const b of w.plants) b.energy *= 17 / avg;
  }
  w.point = () => ({ x: divide + (w.r() - 0.5) * 28, z: 14 + (w.r() - 0.5) * 21 });
  w.add(size);
  w.history = [];
  w.record();
  if (index === 8 || index === 9) w.mutation = 0;
  w.treatment = index;
  w.duration = days;
  return w;
}
export function intervene(w) {
  if (w.treatment >= 8 && w.treatment <= 11 && w.time === Math.floor(w.duration / 2) * 12) {
    w.mutation = 0;
    w.elevate(w.treatment % 2 === 1);
  }
}
const seed = {
  energy: 20,
  hardness: 0.86,
  anchor: 0.1,
  bulk: 1.2,
  fiber: 0.3,
  water: 0.2,
  protein: 0.46,
};
export function assay(a, env = standard) {
  const body = developBody(a.genome, env),
    p = phenotype(body),
    m = performance(p);
  return {
    id: a.id,
    p,
    body,
    origin: a.origin,
    values: [
      p.speed * m[0],
      p.speed * m[7],
      harvest({ p }, seed) / (1 + processing(p, seed)),
      48 / burn(p, 0, 0),
    ],
  };
}
export function frontier(points) {
  return points.filter(
    (a) =>
      !points.some(
        (b) => b.values.every((v, i) => v >= a.values[i]) && b.values.some((v, i) => v > a.values[i]),
      ),
  );
}
export function equalChoice(pop) {
  const groups = [[], []];
  for (const a of pop)
    if (!a.juvenile)
      groups[a.origin].push({
        ...a,
        x: 0,
        z: 0,
        energy: 80,
        ready: true,
        vision: 1,
        conceal: 0,
        associates: new Map(),
        previousMate: 0,
      });
  let mixed = 0,
    total = 0;
  for (const side of groups)
    for (const a of side) {
      const local = side.filter((b) => b !== a),
        other = groups[1 - a.origin];
      for (let i = 0; i < Math.min(local.length, other.length, 8); i++) {
        const pair = [local[i], other[i]];
        for (const order of [pair, [...pair].reverse()]) {
          total++;
          if (choosePartner(a, order)?.origin !== a.origin) mixed++;
        }
      }
    }
  return { mixed, total };
}
export function networks(w) {
  const parents = new Map();
  function root(k) {
    if (!parents.has(k)) parents.set(k, k);
    while (parents.get(k) !== k) k = parents.get(k);
    return k;
  }
  for (const record of [...w.tree.values()].reverse()) {
    if (record.day < w.day - 29) break;
    for (const p of record.parents) parents.set(root(record.id), root(p));
  }
  return new Set([...parents.keys()].map(root)).size;
}
export function transplant(source) {
  const bins = [[], []];
  for (const a of source.animals) {
    const life = a.visits.reduce((s, v) => s + v, 0);
    if (life < 12 || a.juvenile) continue;
    const wet = (a.visits[2] + a.visits[7]) / life;
    if (wet < 0.25 || wet > 0.5) bins[+(wet > 0.5)].push(a);
  }
  const n = Math.min(10, bins[0].length, bins[1].length);
  if (n < 2) return null;
  const sample = [];
  for (let j = 0; j < n; j++)
    for (const group of bins) sample.push(group[Math.floor(((j + 0.5) * group.length) / n)]);
  const cells = [[], []];
  const runs = [0, 1].map((i) => {
    const w = new World(source.seed ^ source.time, { start: 0 });
    w.mutation = 0;
    const sites = w.landscape.tiles[i ? 7 : 0];
    const candidates =
      sites.length >= sample.length
        ? sites
        : w.landscape.cells.filter((tile) => (i ? tile.waterLevel > 0 : tile.waterLevel < 0));
    const center = candidates.reduce((best, cell) =>
      i ? (cell.lake < best.lake ? cell : best) : cell.bank > best.bank ? cell : best,
    );
    const distance = (cell) => (cell.x - center.x) ** 2 + (cell.z - center.z) ** 2;
    const nearby = candidates.slice().sort((left, right) => distance(left) - distance(right));
    for (const [k, s] of sample.entries()) {
      const { x, z } = nearby[k];
      const pos = { x, z };
      w.point = () => pos;
      const a = w.spawn(null, null, structuredClone(s.genome));
      cells[i].push(a);
    }
    w.history = [];
    w.record();
    return w;
  });
  return {
    n,
    runs,
    outcomes: () =>
      cells.map((batch, side) =>
        [0, 1].map((i) => {
          const group = batch.filter((_, k) => k % 2 === i);
          return {
            alive: group.filter((a) => !a.dead).length,
            offspring: group.reduce((s, a) => s + a.children, 0),
            adults: group.reduce(
              (s, a) =>
                s +
                runs[side].tree.get(a.id).offspring.filter((k) => runs[side].tree.get(k).adult).length,
              0,
            ),
          };
        }),
      ),
  };
}
