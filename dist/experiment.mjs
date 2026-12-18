import { kin } from './life.mjs';
export const divide = 6;
const bin = (day) => ({
  day,
  byDay: {},
  markers: Array(16).fill(0),
  available: 0,
  encounters: 0,
  mixed: 0,
  expected: 0,
  global: 0,
  chosen: 0,
  choices: 0,
  accepted: 0,
  mixedAccepted: 0,
  possible: 0,
  localPairs: 0,
  remotePairs: 0,
  pairs: 0,
  paired: 0,
  born: 0,
  mixedBorn: 0,
  adult: 0,
  mixedAdult: 0,
  fertile: 0,
  mixedFertile: 0,
  next: 0,
  failed: 0,
});
export class Experiment {
  constructor() {
    this.bins = [bin(1)];
    this.now = this.bins[0];
  }
  begin(w) {
    if (w.day - this.now.day >= 30) {
      this.now = bin(w.day);
      this.bins.push(this.now);
    }
    this.day = w.day;
    this.ready = [0, 0];
    for (const a of w.animals) if (a.ready && !a.dead) this.ready[a.origin]++;
  }
  observe(a, near, match) {
    const t = this.now;
    t.available++;
    const others = this.ready[1 - a.origin];
    t.global += others / Math.max(1, this.ready[0] + this.ready[1] - 1);
    let mass = 0,
      cross = 0;
    for (const b of near)
      if (b.ready) {
        const weight = (kin(a, b) ? 0.24 : 1) / (1 + Math.hypot(a.x - b.x, a.z - b.z) * 0.52);
        mass += weight;
        t.encounters++;
        if (a.origin !== b.origin) {
          t.mixed++;
          cross += weight;
        }
      }
    if (match) {
      t.choices++;
      t.expected += cross / (mass || 1);
      if (match.origin !== a.origin) t.chosen++;
    }
  }
  potential(w, group) {
    const ready = group.filter((a) => a.ready && !a.dead && !a.asleep);
    let m = 0,
      c = 0;
    for (let i = 0; i < ready.length; i++) {
      const a = ready[i];
      for (let j = 0; j < i; j++) {
        const b = ready[j];
        if (w.separated(a, b)) continue;
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (gap > a.p.radius + b.p.radius + 0.68) continue;
        const value = (kin(a, b) ? 0.24 : 1) ** 2 / (1 + gap * 0.52) ** 2;
        m += value;
        if (a.origin !== b.origin) c += value;
      }
    }
    const n = ready.length;
    this.local = c / (m || 1);
    this.global =
      (2 * ready.filter((a) => a.origin === 0).length * ready.filter((a) => a.origin === 1).length) /
      Math.max(1, n * (n - 1));
    this.now.possible += +(c > 0);
  }
  accept(a, b) {
    const t = this.now;
    const d = (t.byDay[this.day] ??= { mixed: 0, expected: 0 });
    d.mixed += +(a.origin !== b.origin);
    d.expected += this.local || 0;
    t.accepted++;
    if (a.origin !== b.origin) t.mixedAccepted++;
    t.localPairs += this.local || 0;
    t.remotePairs += this.global || 0;
  }
  birth(a, b) {
    const t = this.now;
    t.pairs++;
    if (a.origin !== b.origin) t.paired++;
    for (const p of [a, b])
      if (p.cohort) {
        if (!p.children) {
          p.cohort.fertile++;
          if (p.mixed) p.cohort.mixedFertile++;
        }
        if (p.mixed) p.cohort.next++;
      }
  }
}
export function isolation(t) {
  return t.localPairs >= 10 && t.accepted >= 40 ? 1 - t.mixedAccepted / t.localPairs : null;
}
export function diversity(animals) {
  if (!animals.length) return 0;
  const n = animals.length * 2,
    counts = Array(16).fill(0);
  for (const a of animals) for (const h of a.genome) h.markers.forEach((v, i) => (counts[i] += v));
  return counts.reduce((s, k) => s + (2 * k * (n - k)) / (n * n), 0) / 16;
}

export function sensitivity(t) {
  const days = Object.values(t.byDay);
  if (isolation(t) === null || days.length < 5) return null;
  const values = days
    .filter((d) => t.localPairs > d.expected)
    .map((d) => 1 - (t.mixedAccepted - d.mixed) / (t.localPairs - d.expected));
  if (values.length !== days.length) return null;
  return [Math.min(...values), Math.max(...values)];
}
