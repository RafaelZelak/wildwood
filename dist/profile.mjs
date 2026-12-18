import { stress } from './physiology.mjs';
import { assay } from './assay.mjs';
import { standard, transmission } from './adaptation.mjs';
import { foods, diet, preference, palette, poisonRisk } from './nutrition.mjs';
import { habitats, localTemp } from './habitat.mjs';
import { burn, risk } from './sim.mjs';
const percent = (v) => Math.round(v * 100) + '%';
const row = (name, value) => `<div class="detail">${name}<b>${value}</b></div>`;
const dot = (i) => '<span class="pip" style="background:' + palette[i] + '"></span>';
export function menu(a) {
  const total = a.intake.reduce((v, n) => v + n, 0);
  const taste = (i) => preference(a, i);
  const list = foods.map((_, i) => i).sort((i, j) => taste(j) - taste(i));
  return `<h3>${diet(a)} · lifetime energy</h3>
 <div class="dietbar">${a.intake.map((v, i) => '<div style="background:' + palette[i] + ';width:' + (100 * v) / (total || 1) + '%"></div>').join('')}</div>
 <div class="foodLine muted"><span>Food</span><span>Affinity</span><span>Intake</span></div>
 ${list.map((i) => `<div class="foodLine"><span>${dot(i)}${foods[i]}</span><b class="${taste(i) < -0.1 ? 'loss' : taste(i) > 0.1 ? 'gain' : 'muted'}">${taste(i) > 0.005 ? '+' : ''}${percent(taste(i))}</b><span>${percent(a.intake[i] / (total || 1))}</span></div>`).join('')}
 <small>Affinity combines inherited taste and experience. Hunger can override aversion.</small>
 <h3>Feeding anatomy</h3>
 ${row('Fangs / claws', percent(a.p.fangs) + ' / ' + percent(a.p.claw))}
 ${row('Molars / fiber digestion', percent(a.p.molars) + ' / ' + percent(a.p.fiber))}
 ${row('Motion focus / scent', percent(a.p.focus) + ' / ' + percent(a.p.scent))}
 ${row('Meat yield / rot tolerance', percent(a.p.meatYield) + ' / ' + percent(a.p.detox))}
 <small>Diet reflects energy actually absorbed. Teeth, grip and senses grow from inherited tissues. Chasing costs energy and rotten meat can spread disease.</small>
 ${row('Risk per toxin unit', percent(poisonRisk(a.p)))}${row('Poisonings', a.poisonings)}
 ${row('Carrion infections', a.infections)}${row('Feeding disputes won', a.foodWins || 0)}
 ${a.kills ? row('Kills', a.kills) : ''}${a.highFruit ? row('High fruit', a.highFruit) : ''}${a.rotMeals ? row('Decayed meals', a.rotMeals) : ''}`;
}
const diagrams = new WeakMap();
export function traitsPanel(a) {
  if (diagrams.has(a)) return diagrams.get(a);
  const p = a.p,
    common = assay(a),
    cold = assay(a, { ...standard, temp: 0 }),
    warm = assay(a, { ...standard, temp: 32 });
  const f = (v) => v.toFixed(2);
  const pair = (x, y) => f(x) + ' / ' + f(y);
  const map = a.body.map((c) => ({ x: c.x + 0.42 * c.z, y: -c.y + 0.22 * c.z, r: c.size }));
  const x = Math.min(...map.map((c) => c.x - c.r)),
    y = Math.min(...map.map((c) => c.y - c.r));
  const w = Math.max(...map.map((c) => c.x + c.r)) - x,
    h = Math.max(...map.map((c) => c.y + c.r)) - y;
  const nodes = map
    .map((c, i) => {
      const t = a.body[i],
        q = map[t.parent],
        color = t.light > t.force ? '#94d6ff' : t.rigid > t.force ? '#ffc47a' : '#aaf3af';
      return (
        (q
          ? '<line stroke="#a9c7b9" stroke-width=".12" x1="' +
            q.x +
            '" y1="' +
            q.y +
            '" x2="' +
            c.x +
            '" y2="' +
            c.y +
            '"/>'
          : '') +
        '<circle cx="' +
        c.x +
        '" cy="' +
        c.y +
        '" r="' +
        c.r * 0.36 +
        '" fill="' +
        color +
        '"/><text x="' +
        c.x +
        '" y="' +
        (c.y + 0.09 * c.r) +
        '" font-size="' +
        c.r * 0.27 +
        '" fill="#14261f" text-anchor="middle">' +
        (i + 1) +
        '</text>'
      );
    })
    .join('');
  const temperatures = [-10, 0, 10, 20, 30, 40, 50];
  const curve = temperatures
    .map((t) => {
      const value = percent(stress(p, t).output);
      return (
        '<div class="thermalRow"><span>' +
        t +
        '°C</span><i><b style="width:' +
        value +
        '"></b></i><strong>' +
        value +
        '</strong></div>'
      );
    })
    .join('');
  const html = `<h3>Tissue performance</h3>
 <small>Relative movement efficiency at different internal temperatures. Compare individuals in the same habitat.</small>
 <div class="thermalCurve">${curve}</div>
 ${row('Fur / shell', percent(p.fur) + ' / ' + percent(p.shell))}
 ${row('Fat storage / water barrier', percent(p.adipose) + ' / ' + percent(p.seal))}
 ${row('Heat production / evaporation', percent(p.heat) + ' / ' + percent(p.cooling))}
 <h3>Development · ${p.n} ${p.n === 1 ? 'region' : 'regions'}</h3>
 <svg class="bodygraph" viewBox="${x} ${y} ${w} ${h}">${nodes}</svg>
 <small>Connected regions by dominant activity. Green contracts, blue senses light and gold resists deformation.</small>
 ${row('Regulatory copies', a.genome.map((t) => t.blocks.length).join(' + '))}
 ${row('East ancestry', percent(a.ancestry))}
 ${row('Tissue mass / area', pair(p.mass, p.area))}
 ${row('Width / length', pair(p.width, p.length))}
 ${row('Construction cost', f(p.construction))}
 ${row('Tension / rigidity', pair(p.force, p.rigid))}
 ${row('Surface fibers / grip', pair(p.fur, p.grip))}
 ${row('Signal throughput', f(p.sensors))}
 ${row('Throughput · relay blocked', f(transmission(a.body, 'relay')))}
 <h3>Performance</h3>
 ${row('Dust filtration', percent(p.filtration))}
 ${row('Stability on slopes', percent(p.balance))}
 ${row('Water retention', percent(p.waterRetention))}
 ${row('Plains / lake speed', pair(p.speed * a.mobility[0], p.speed * a.mobility[7]))}
 ${row('Day / night sight', pair(p.sight * (1 - 0.48 * p.lowLight), p.sight * (0.39 + 0.81 * p.lowLight)))}
 ${row('Daily burn · 0°C / 20°C', pair(burn(p, 0, 1), burn(p, 20, 1)))}
 ${row('Attack / armor', pair(p.attack, p.armor))}
 ${row('Maturity / recovery', pair(p.mature, p.cycle) + ' d')}
 ${row('Fruit reach', f(p.height))}
 <h3>Same genome, different conditions</h3>
 <small>Copies grown at 0°C, 18°C and 32°C with the same light and nutrition. Each column uses the same inherited controls.</small>
 ${['mass', 'height', 'speed', 'coat'].map((k) => row(k[0].toUpperCase() + k.slice(1), [cold, common, warm].map((t) => f(t.p[k])).join(' · '))).join('')}
 <h3>At birth</h3><p>${a.change}</p>
 <small>Development began at ${f(a.env.temp)}°C with ${f(a.env.budget)} energy. Measured properties affect movement, digestion and metabolism.</small>`;
  diagrams.set(a, html);
  return html;
}
export function status(w, a) {
  const temp = w.landscape.temperature(w.temp, a.x, a.z),
    threshold = 59 - 6 * a.g.court,
    c = a.remains;
  if (a.dead)
    return (
      '<h3>' +
      a.dead +
      (a.killer ? ' · #' + a.killer : '') +
      '</h3>' +
      row('Death', 'Day ' + a.deathDay) +
      (c.energy > 0 && c.rot < 1
        ? row('Decay', percent(c.rot)) +
          row('Energy left', c.energy.toFixed(1)) +
          row('Illness risk · founder', percent(risk({ detox: 0 }, c)))
        : row('Remains', c.energy <= 0 ? 'Consumed' : 'Decomposed'))
    );
  const meter = (title, value, cap, color) =>
    row(title, Math.round(value) + ' / ' + Math.round(cap)) +
    '<div class="bar"><div style="background:' +
    color +
    ';width:' +
    percent(Math.max(0, Math.min(1, value / cap))) +
    '"></div></div>';
  return (
    '<h3>' +
    a.action +
    ' · ' +
    habitats[a.home] +
    ' · ' +
    Math.round(temp) +
    '°C</h3>' +
    meter('Energy', a.energy, 145, 'var(--mint)') +
    meter('Reserves', a.reserve, a.capacity, '#ffd47a') +
    row('Water / nutrients', percent(a.hydration) + ' / ' + percent(a.nutrients)) +
    row('Internal temperature', a.coreTemp.toFixed(1) + '°C') +
    row('Thermal efficiency', percent(stress(a.p, a.coreTemp).output)) +
    row('Fat insulation', percent((a.p.adipose * a.reserve) / a.capacity)) +
    row('Heating cost', (a.heatCost || 0).toFixed(2)) +
    (a.load ? row('Toxin load', a.load.toFixed(2)) : '') +
    row('Daily energy use', (a.cost ?? burn(a.p, temp, a.pace)).toFixed(1)) +
    row('Fatigue', percent(Math.min(1, a.fatigue))) +
    (a.asleep ? row('Recovery per step', '+' + a.recovered.toFixed(2)) : '') +
    (a.sick ? row('Illness', a.sick.toFixed(1) + ' days left') : '') +
    row('Shelter', a.refuge ? '#' + a.refuge + ' · ' + percent(a.shelter) : 'Outside') +
    row(
      'Courtship',
      a.asleep
        ? 'Resting'
        : a.juvenile
          ? 'Immature'
          : a.sick
            ? 'Ill'
            : a.cool > 0
              ? 'Recovering'
              : a.intent?.mate
                ? 'Seeking #' + a.intent.mate.id
                : a.ready
                  ? 'Available'
                  : 'Building reserves',
    ) +
    (a.lastMate ? row('Last mate', '#' + a.lastMate) : '') +
    (a.group ? row('Group', '#' + a.group) : '') +
    row('Disputes won', a.wins + ' / ' + a.rivalries)
  );
}
