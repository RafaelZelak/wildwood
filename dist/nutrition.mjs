import { bound } from './genome.mjs';
export const foods = [
  'Grass',
  'Fruit',
  'Prey',
  'Carrion',
  'Algae',
  'Seeds',
  'Roots',
  'Fungi',
  'Toxic blooms',
];
export const palette = [
  '#a1ee7f',
  '#ffc953',
  '#ff8e78',
  '#c6a1ff',
  '#6ae6e0',
  '#efda90',
  '#ffa577',
  '#e1a3c6',
  '#df74ff',
];
export const portions = [16, 22, 0, 0, 18, 19, 24, 18, 29];
export const growth = [1, 1, 1, 1, 1.2, 0.91, 0.8, 1.06, 0.9];
export function crop(h, r) {
  if (h === 2 || h === 7) return 4;
  const k = r();
  if (k < (h === 5 ? 0.22 : 0.09)) return 8;
  if (k < (h === 5 ? 0.55 : h === 1 ? 0.4 : 0.14)) return 7;
  if (k < (h === 4 ? 0.44 : h === 5 ? 0.64 : 0.31)) return 6;
  if (k < (h === 3 ? 0.76 : h === 5 ? 0.74 : 0.55)) return 5;
  return 0;
}
export function provision(p, r) {
  const k = p.tier === undefined ? p.kind : 1;
  p.kind = k;
  p.hardness = bound([0.09, 0.12, 0, 0, 0.03, 0.56, 0.39, 0.07, 0.09][k] + 0.45 * (r() - 0.5));
  p.anchor = bound((k === 6 ? 0.52 : k === 1 ? 0.17 : 0.08) + 0.3 * (r() - 0.5));
  p.water = bound((k === 4 ? 0.98 : k === 5 ? 0.14 : 0.5) + 0.45 * (r() - 0.5));
  p.protein = bound((k === 7 ? 0.65 : k === 5 ? 0.54 : 0.35) + 0.23 * (r() - 0.5));
  p.fiber = bound((k === 0 || k === 6 ? 0.62 : 0.23) + 0.36 * (r() - 0.5));
  p.dose = k === 8 ? 0.48 + r() * 0.82 : 0;
  p.energy = 1.33 * (portions[k] + (p.tier || 0) * 7) * (0.85 + 0.3 * r());
  p.bulk = 0.76 + 0.46 * r();
  return p;
}
export function harvest(a, b) {
  const p = a.p;
  const crushing = p.molars + 0.31 * p.rigid + 0.39 * p.force;
  const pull = p.grip + 0.45 * p.force + 0.2 * p.mass ** 0.3;
  const access =
    1 / (1 + 1.66 * Math.max(0, b.hardness * b.bulk - crushing) + 1.44 * Math.max(0, b.anchor - pull));
  const available = b.energy * access;
  const yieldRate =
    p.plantYield *
      (0.85 + 0.38 * p.fiber * b.fiber + 0.16 * p.gills * b.water + 0.35 * crushing * b.hardness) +
    0.42 * b.protein * p.detox * p.plantYield;
  return available * bound(yieldRate * (1 - 0.15 * b.fiber * (1 - p.fiber)), 0.04, 1);
}
export const poisonRisk = (p, dose = 1) =>
  1 - Math.exp((-1.45 * dose * (1 - p.resistance) ** 2) / Math.max(0.56, p.mass ** 0.42));
export const preference = (a, k) => Math.max(-1, Math.min(1, a.p.palate[k] * 0.76 + a.taste[k] * 0.68));
export function forageValue(a, b) {
  const benefit =
    harvest(a, b) * (1 + 0.41 * (1 - a.hydration) * b.water + 0.35 * (1 - a.nutrients) * b.protein);
  return benefit - poisonRisk(a.p, b.dose) * (a.energy < 24 ? 4 : 16) - b.anchor * (1 - a.p.grip);
}
export function diet(a) {
  const total = a.intake.reduce((s, t) => s + t, 0);
  if (!total) return 'Unfed';
  const meat = (a.intake[2] + a.intake[3]) / total;
  if (a.decayed / total >= 0.4 && a.rotMeals >= 2) return 'Rot specialist';
  if (a.intake[3] / total >= 0.6) return 'Scavenger';
  if (meat >= 0.8) return 'Carnivore';
  for (const i of [1, 4, 5, 6, 7, 8])
    if (a.intake[i] >= total * 0.6)
      return (
        { 1: 'Fruit', 4: 'Algae', 5: 'Seed', 6: 'Root', 7: 'Fungus', 8: 'Toxic bloom' }[i] +
        ' specialist'
      );
  return meat <= 0.2 ? 'Herbivore' : 'Omnivore';
}
export function processing(p, b) {
  return (
    (0.46 * b.fiber * b.bulk) / (0.42 + p.fiber + p.molars) +
    ((b.hardness * b.bulk) / (0.34 + p.molars + 0.31 * p.rigid + 0.39 * p.force) +
      b.anchor / (0.6 + p.grip)) *
      0.83
  );
}

export const edible = (a) => a.p.construction + Math.max(0, a.energy) + a.reserve;
export const biteSize = (p) => 32 + 19 * p.fangs + 12 * p.enzyme;
const recovery = (p, c) => p.meatYield * (1 - c.rot * 0.68 * (1 - p.detox));
export const portion = (a, c) =>
  Math.min(biteSize(a.p), c.energy, Math.max(0, 145 - a.energy) / recovery(a.p, c));
export const carrionGain = (a, c) => portion(a, c) * recovery(a.p, c);
export const infection = (p, c) => (0.03 + 0.92 * c.rot ** 1.4) * (1 - p.detox) ** 2;
export const killShare = 0.66;
