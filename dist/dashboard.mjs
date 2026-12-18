import { diet, foods } from './nutrition.mjs';
import { habitats } from './habitat.mjs';
import { organs, newOrgans } from './adaptation.mjs';

const groups = ['Herbivores', 'Carnivores', 'Omnivores', 'No meals'];
const colors = ['#a3ed88', '#ff9388', '#f7c66b', '#99b2b1'];
const features = {
  filtration: 'Dust filtration',
  balance: 'Stability on slopes',
  waterRetention: 'Water retention',
  fur: 'Fur',
  shell: 'Shell',
  scales: 'Scales',
  adipose: 'Fat tissue',
  heat: 'Heat production',
  cooling: 'Evaporative cooling',
  seal: 'Water barrier',
  lowLight: 'Night vision',
  fins: 'Fins',
  gills: 'Gills',
  stride: 'Running',
  fangs: 'Fangs',
  claw: 'Claws',
  molars: 'Molars',
  scent: 'Sense of smell',
  focus: 'Motion focus',
  fiber: 'Fiber digestion',
  detox: 'Rot tolerance',
  resistance: 'Toxin resistance',
};
export function census(animals, full = false) {
  const counts = [0, 0, 0, 0],
    sub = groups.map(() => new Map()),
    regions = habitats.map(() => 0);
  const traits = Object.fromEntries(Object.values(features).map((k) => [k, 0]));
  const tissues = Object.fromEntries(newOrgans.map((k) => [k, 0]));
  let young = 0,
    sleep = 0,
    sick = 0;
  for (const a of animals) {
    const total = a.intake.reduce((s, v) => s + v, 0);
    const meat = (a.intake[2] + a.intake[3]) / total;
    const i = !total ? 3 : meat <= 0.2 ? 0 : meat >= 0.8 ? 1 : 2;
    counts[i]++;
    if (!full) continue;
    const name = diet(a);
    const dominant = foods[a.intake.indexOf(Math.max(...a.intake))];
    const label = ['Scavenger', 'Rot specialist'].includes(name) ? name : dominant;
    if (total) sub[i].set(label, (sub[i].get(label) || 0) + 1);
    regions[a.home]++;
    young += Number(!!a.juvenile);
    sleep += Number(!!a.asleep);
    sick += Number(!!a.sick);
    for (const key in features) if (a.p[key] >= 0.25) traits[features[key]]++;
    for (const k of new Set(a.body.flatMap(organs))) tissues[k]++;
  }
  return { counts, sub, regions, traits, tissues, young, sleep, sick, n: animals.length };
}
const dot = (i) => '<i style="background:' + colors[i] + '"></i>';
export function summary({ counts }) {
  return counts
    .slice(0, 3)
    .map((v, i) => '<span>' + dot(i) + ['Herb.', 'Carn.', 'Omn.'][i] + ' <b>' + v + '</b></span>')
    .join('');
}
export function dashboard({ counts, sub, regions, traits, tissues, young, sleep, sick, n }) {
  const pct = (v) =>
    (v > 0 && v * 200 < n ? ((100 * v) / n).toFixed(1) : Math.round((100 * v) / (n || 1))) + '%';
  const rows = (data) =>
    Object.entries(data)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([k, v]) =>
          '<div class="cRow"><span>' +
          k +
          '</span><em><i style="width:' +
          pct(v) +
          '"></i></em><b>' +
          v +
          '</b></div>',
      )
      .join('');
  const diets = groups
    .map(
      (k, i) =>
        '<div class="cGroup">' +
        dot(i) +
        k +
        '<small>' +
        pct(counts[i]) +
        '</small><b>' +
        counts[i] +
        '</b></div>' +
        [...sub[i]]
          .sort((a, b) => b[1] - a[1])
          .map(([label, v]) => '<div class="cSub">' + label + '<b>' + v + '</b></div>')
          .join(''),
    )
    .join('');
  const head =
    '<div class="cGroup">Living population<b>' +
    n +
    '</b></div><div class="cBar">' +
    counts.map((v, i) => '<i style="flex:' + v + ';background:' + colors[i] + '"></i>').join('') +
    '</div>';
  return [
    head +
      diets +
      '<small>Based on lifetime energy. Up to 20% meat, at least 80% meat, or mixed. Subgroups show the main food or scavenging specialty.</small>',
    rows(traits),
    rows({ Juveniles: young, Asleep: sleep, Ill: sick }) +
      '<h3>Habitats</h3>' +
      rows(Object.fromEntries(habitats.map((h, i) => [h, regions[i]]))),
    rows(tissues),
  ];
}
