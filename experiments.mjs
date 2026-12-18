import { trial, intervene, assay, modes, equalChoice } from './dist/assay.mjs';
import { diversity } from './dist/experiment.mjs';
const days = +(process.argv[4] || 60);
for (let i = +(process.argv[2] || 0); i < 30; i += +(process.argv[3] || 1)) {
  for (let j = 0; j < modes.length; j++) {
    const w = trial(971 + i, j, days);
    let before;
    for (let t = 0; t < days * 12; t++) {
      if (t === Math.floor(days / 2) * 12) before = [w.stats.fruit, w.stats.mutations];
      intervene(w);
      w.step();
    }
    const pop = w.animals,
      n = pop.length,
      common = pop.map((a) => assay(a));
    const mean = (arr, f) => (arr.length ? arr.reduce((s, t) => s + f(t), 0) / arr.length : null);
    const cohorts = w.experiment.bins.filter((t) => t.day > days / 2);
    const sum = (key) => cohorts.reduce((v, b) => v + b[key], 0);
    const result = {
      seed: w.seed,
      mode: j,
      days,
      n,
      generation: w.generation,
      born: w.stats.born,
      failed: w.stats.failed,
      blocked: w.stats.blocked,
      limited: w.stats.limited,
      diversity: diversity(pop),
      fruit: w.stats.fruit - before[0],
      newChanges: w.stats.mutations - before[1],
      force: mean(common, (t) => t.p.force),
      area: mean(common, (t) => t.p.area),
      height: mean(common, (t) => t.p.height),
      processing: mean(pop, (a) => a.processed / (a.plants || 1)),
      water: mean(pop, (a) => (a.visits[2] + a.visits[7]) / (a.visits.reduce((v, b) => v + b, 0) || 1)),
      cost: mean(pop, (a) => a.cost || 0),
      diet: w.stats.tastes,
      choice: equalChoice(pop),
      pairs: sum('pairs'),
      paired: sum('paired'),
      expected: sum('localPairs'),
      accepted: sum('accepted'),
      observed: sum('mixedAccepted'),
      mixedAdult: sum('mixedAdult'),
      mixedFertile: sum('mixedFertile'),
      next: sum('next'),
      grandparents: [...w.tree.values()].filter(
        (t) => t.day <= days / 2 && t.offspring.some((k) => w.tree.get(k).offspring.length),
      ).length,
    };
    console.log(JSON.stringify(result));
  }
}
