import { touches } from './adaptation.mjs';
import { combine, circuit, outputs } from './genome.mjs';
import {
  edible,
  carrionGain,
  infection,
  killShare,
  processing,
  foods,
  preference,
  forageValue,
} from './nutrition.mjs';
import { traits, kin as closeKin, choosePartner } from './life.mjs';
import { habitatResponse } from './physiology.mjs';
import { performance, habitats, cover as foliage, wet, wooded, LIMIT } from './habitat.mjs';
const bound = (v, l = -1, h = 1) => Math.min(h, Math.max(l, v));
const dist = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const names = [
  'proximity',
  'alignment',
  'kin',
  'young',
  'familiar',
  'aid',
  'transfer',
  'pursuit',
  'avoidance',
  'tempo',
  'turn',
  'pulse',
  'explore',
  'learning',
  'tractionCue',
  'obstacleCue',
  'depthCue',
  'food',
  'rest',
  'signal',
  'trust',
  'deflect',
  'range',
  'rhythm',
  ...traits,
];
export const baseGenes = () => Object.fromEntries(names.map((k) => [k, 0]));
export function develop(genome) {
  return Object.fromEntries(
    names.map((k, i) => [k, bound(((genome[0].brain[i] || 0) + (genome[1].brain[i] || 0)) * 0.5)]),
  );
}
export function initialize(a, parent, g) {
  Object.assign(a, {
    g,
    wiring: combine(a.genome, 'network'),
    motor: outputs.map(() => 0),
    reinforcement: 0,
    fatigue: (a.phase % 1) * 0.44,
    asleep: false,
    dormant: false,
    needs: { cold: 0, heat: 0, hunger: 0, danger: 0, hunt: 0, reach: 0, run: 0, courtship: 0, toxin: 0 },
    reserve: 0,
    capacity: 14 + 32 * a.p.storage + 24 * a.p.adipose,
    refuge: null,
    recovered: 0,
    site: null,
    shelter: 0,
    dispute: -99,
    rivalries: 0,
    wins: 0,
    alert: 0,
    dayTicks: 0,
    darkTicks: 0,
    slept: 0,
    winterSleep: 0,
    vision: 1,
    conceal: 0,
    root: parent?.root || a.id,
    juvenile: !!parent,
    home: a.home,
    mobility: performance(a.p),
    habits: habitats.map(() => 0),
    visits: habitats.map(() => 0),
    taste: foods.map(() => 0),
    associates: new Map(),
    alone: 0,
    observed: 0,
    assists: 0,
    given: 0,
    received: 0,
    guards: 0,
    partner: 0,
    attention: 0,
    alarm: 0,
    stress: 0,
    osc: a.phase,
    lastGift: -100,
    trail: [],
    socialTime: 0,
    youngSaved: 0,
    signal: 0,
    joined: 0,
    group: 0,
    vx: Math.cos(a.heading),
    vz: Math.sin(a.heading),
  });
}
export const maturity = (a) => (a.parent ? Math.min(1, a.progress) : 1);
export const learned = (a, i) => a.habits[i] * (0.78 + 0.65 * a.g.learning);
export function reward(a, amount, k) {
  const i = a.home;
  a.reinforcement = bound(a.reinforcement * 0.6 + amount / 25);
  const rate = 0.18 + 0.12 * a.g.learning;
  a.habits[i] = bound(a.habits[i] + rate * (bound(amount / 20) - a.habits[i]));
  if (k !== undefined) a.taste[k] = bound(a.taste[k] + rate * (bound(amount / 20) - a.taste[k]));
}
export function link(a, b, time) {
  let tie = a.associates.get(b.id);
  if (!tie) {
    tie = { time, first: time, strength: 0, help: 0, aligned: 0, days: 0, day: -1, lastHelp: -999 };
    a.associates.set(b.id, tie);
  }
  return tie;
}
function reinforce(a, b, time) {
  const t = link(a, b, time);
  t.strength = Math.min(1, t.strength + 0.4);
  t.time = t.lastHelp = time;
  t.help++;
}
function recordHelp(a, b, time) {
  reinforce(a, b, time);
  reinforce(b, a, time);
}
const cell = (x, z) => Math.floor(x / 6) + 100 * Math.floor(z / 6);
export function spatial(items) {
  const map = new Map();
  for (const a of items) {
    const idx = cell(a.x, a.z);
    if (!map.has(idx)) map.set(idx, []);
    map.get(idx).push(a);
  }
  return map;
}
function vicinity(map, a, range) {
  const found = [];
  const x1 = Math.floor((a.x - range) / 6),
    x2 = Math.floor((a.x + range) / 6);
  for (let z = Math.floor((a.z - range) / 6); z <= Math.floor((a.z + range) / 6); z++) {
    for (let x = x1; x <= x2; x++) {
      const list = map.get(x + z * 100);
      if (list) for (const b of list) if (a !== b && dist(a, b) < range * range) found.push(b);
    }
  }
  return found;
}
export function indexWorld(w, group) {
  const animals = spatial(group),
    food = spatial([...w.plants.filter((p) => p.food), ...w.fruits.filter((p) => p.food), ...w.carrion]);
  for (const a of group) {
    a.home = w.landscape.biome(a.x, a.z);
    a.juvenile = maturity(a) < 1;
    a.former = a.intent?.target;
    a.lastKind = a.intent?.kind;
    const crowd = vicinity(animals, a, 4).filter((b) => !w.separated(a, b)).length;
    if (a.energy < 59 - 6 * a.g.court + Math.max(0, crowd - 3) * 7.5) a.ready = false;
    a.previousMate = a.partner;
    const quarry = a.intent?.prey;
    if (quarry && !quarry.dead) {
      const gap = Math.sqrt(dist(a, quarry));
      const continuing = a.trackId === quarry.id;
      const progress = continuing ? a.lastGap - gap : 0;
      a.delay = continuing ? Math.max(0, a.delay * 0.92 + (progress < 0 && gap > 1 ? 1 : -0.35)) : 0;
      a.lastGap = gap;
      a.trackId = quarry.id;
    } else {
      a.trackId = 0;
      a.delay = 0;
    }
    a.previous = quarry;
    a.signal = a.intent?.signal || 0;
    a.alarm = a.intent?.risk || 0;
    a.call = a.intent?.call || 0;
    a.escapeX = a.intent?.escapeX || 0;
    a.escapeZ = a.intent?.escapeZ || 0;
    a.vx = Math.cos(a.heading);
    a.vz = Math.sin(a.heading);
  }
  return { animals, food, partners: spatial(group.filter((a) => a.ready)) };
}
export function decide(w, a, grid) {
  const { p, g } = a,
    r = w.r,
    h = a.home;
  if (a.asleep) {
    return {
      heading: a.heading,
      pace: 0,
      risk: 0,
      rest: true,
      action: a.dormant ? 'Hibernating' : a.shelter > 0.3 ? 'Resting in shelter' : 'Sleeping',
    };
  }
  const range = Math.min(
    10,
    ((p.sight * a.vision) / (1 + (a.obscurity || 0))) *
      (wooded(h) ? 0.69 + 0.22 * p.grip : wet(h) ? 0.76 + 0.24 * p.gills : 1),
  );
  const near = vicinity(grid.animals, a, range * (1 + 0.72 * p.motion + 0.28 * p.focus)).filter((b) => {
    if (w.separated(a, b)) return false;
    const cover = wooded(b.home) ? 0.73 + 0.22 * p.grip : wet(b.home) ? 0.71 + 0.28 * p.gills : 1;
    const moving = Math.min(1, b.pace * b.p.speed * 0.44);
    const reach = Math.max(
      0.9,
      range * cover * (1 - b.conceal * 0.9 + 0.72 * moving * p.motion + 0.28 * moving * p.focus),
    );
    return dist(a, b) < reach * reach;
  });
  const available = a.ready
    ? vicinity(grid.partners, a, (w.animals.length < 125 ? 21 : 11) + g.court * 3 + g.signal * 2).filter(
        (b) => !w.separated(a, b),
      )
    : null;
  let mate = a.ready ? choosePartner(a, available, w) : null;
  a.partner = mate?.id || 0;
  const hunger = bound((98 - a.energy) / 70, 0, 1);
  const contrast = a.p.sensors * w.light * Math.sin((w.hour * Math.PI) / 12 - a.heading);
  const signals = [
    hunger,
    a.fatigue,
    contrast,
    a.alarm,
    Math.min(1, near.length * 0.2),
    +near.some((b) => closeKin(a, b)),
    a.signal,
    +near.some((b) => dist(a, b) < 2),
    a.reinforcement,
    a.pace * 0.6,
    w.light - 0.5,
    a.stress,
  ];
  const motor = circuit(a, signals);
  a.reinforcement *= 0.87;
  const bias = habitats.map((_, i) => habitatResponse(a, i, w.air ?? w.temp, w.light));
  for (let i = 0; i < bias.length; i++) bias[i] = 1.42 * bias[i] + 1.43 * learned(a, i);
  const resources = vicinity(grid.food, a, range + 12 * p.scent);
  let best = 0,
    target,
    kind,
    prey,
    affinity = 0,
    bond,
    offer,
    offerScore = 0.52,
    screen,
    screenScore = 0.27;
  let rival,
    reason,
    priority = 0.5,
    warn = 0;
  let sx = 0,
    sz = 0,
    fx = 0,
    fz = 0,
    risk = 0,
    alignX = 0,
    alignZ = 0,
    density = 0,
    closest = Infinity;
  const bids = new Map();
  for (const b of near) {
    const d = Math.sqrt(dist(a, b)) || 0.001;
    const dx = (b.x - a.x) / d,
      dz = (b.z - a.z) / d;
    const kin = closeKin(a, b) ? 1 : 0;
    const prior = a.associates.get(b.id);
    const known = prior?.strength || 0;
    const young = 1 - maturity(b);
    const att =
      motor[7] * 0.6 +
      g.proximity +
      kin * g.kin +
      g.young * young +
      known * g.familiar +
      g.trust * b.signal * 0.32;
    if (b.call > 0.08 && g.vigilance > 0) {
      warn = Math.max(warn, b.call * g.vigilance);
      fx += b.escapeX * warn;
      fz += b.escapeZ * warn;
    }
    const active = b.previous === a;
    const threat = b.asleep
      ? 0
      : active
        ? 1.5
        : b === mate || b.ready
          ? 0
          : b.p.attack > 0.78 * p.armor && b.energy < 82
            ? 0.67
            : 0;
    const danger = threat * bound(1.2 - d / (range * (1 + 0.58 * p.motion)), 0.05, 1) * (1 - 0.45 * kin);
    if (danger > 0) {
      fx -= dx * danger;
      fz -= dz * danger;
      risk = Math.max(risk, danger);
    }
    if (b !== mate && d < 3.4 && !b.asleep) {
      const shared =
        a.former && a.former === b.former && a.lastKind !== 2 && (a.former.food || a.former.energy > 0);
      const ownership = a.site && dist(a.site, b) < 9 ? a.site.value * Math.max(0, g.site) : 0;
      const contest = (shared ? 0.44 + hunger * 0.42 + 0.4 * preference(a, a.lastKind) : 0) + ownership;
      const resolve =
        contest *
        (0.24 +
          g.challenge -
          0.46 * g.yield -
          0.29 * att -
          0.2 * kin +
          0.13 * Math.log(p.mass / b.p.mass));
      if (resolve > priority && w.time - a.dispute > 9) {
        priority = resolve;
        rival = b;
        reason = shared ? foods[a.lastKind] + ' dispute' : 'Territory dispute';
      }
      if (contest > 0 && resolve < 0) {
        sx += dx * resolve;
        sz += dz * resolve;
      }
    }
    if (d < 3.5) {
      closest = Math.min(closest, d);
      const t = link(a, b, w.time);
      if (t.day !== w.day) {
        t.day = w.day;
        t.days++;
      }
      t.time = w.time;
      const travel = a.pace > 0.42 && b.pace > 0.42 && a.vx * b.vx + a.vz * b.vz > 0.63;
      if (travel && (att / (1 + d * 0.38) > 0.14 || g.alignment > 0.3))
        t.aligned = Math.min(16, t.aligned + 1);
      t.strength = Math.min(1, t.strength + (travel ? 0.037 : 0.012));
      const share =
        motor[3] * 0.74 +
        g.transfer +
        0.34 * att +
        0.33 * bound((a.energy - b.energy) / 65) +
        0.4 * young * g.young +
        0.32 * kin * g.kin;
      if (d < 1.86 && share > offerScore && a.energy > b.energy + 15 && w.time - a.lastGift > 10) {
        offer = b;
        offerScore = share;
      }
    }
    const weight = 1 / (1 + d * 0.38);
    const pull = (att - 0.88 * Math.max(0, 1.35 - d)) * weight;
    sx += dx * pull;
    sz += dz * pull;
    density += weight;
    alignX += b.vx * weight;
    alignZ += b.vz * weight;
    if (att * weight > affinity) {
      bond = b;
      affinity = att * weight;
    }
    if (known > 0.22 && g.trust > 0 && d < 2.7) {
      const rate = 0.018 * known * g.trust;
      for (let j = 0; j < habitats.length; j++) a.habits[j] += rate * (b.habits[j] - a.habits[j]);
    }
    if (b.previous && b.previous !== a && dist(a, b.previous) < range ** 2) {
      const weight = bound(0.65 * g.pursuit + 0.45 * att + 0.34 * b.signal * g.trust, 0, 1.5);
      bids.set(b.previous, (bids.get(b.previous) || 0) + weight);
    }
    if (b.alarm > 0.15 || b.stress > 0.1) {
      const response =
        ((g.aid + 0.48 * att + g.deflect * 0.44 + kin * g.kin * 0.56 + young * g.young * 0.5) *
          Math.max(b.alarm, b.stress)) /
        (1 + d * 0.24);
      if (response > screenScore) {
        screen = b;
        screenScore = response;
      }
    }
  }
  function score(b, k, value, bonus = 0, work = 0) {
    const m = Math.sqrt(dist(a, b)),
      terrain = b.home ?? w.landscape.biome(b.x, b.z);
    const travel = m / Math.max(0.4, p.speed * a.mobility[terrain] * a.output);
    const net = Math.min(value, 145 - a.energy) - travel * (p.upkeep + 0.68) * 0.08;
    if (!(net > 0)) return;
    const rate = net / (1 + travel * 1.16 + work * 0.06);
    const opportunity =
      (a.returnRate || 0) * bound((a.energy - 27) / 66, 0, 1) * (0.9 + 0.46 * g.learning);
    if (rate < opportunity + p.upkeep * bound((a.energy - 18) / 36, 0, 1)) return;
    const utility =
      rate * (1 + preference(a, k) * 0.88) * Math.exp(0.43 * (bias[terrain] - bias[h])) + bonus;
    if (utility > best) {
      best = utility;
      target = b;
      kind = k;
    }
  }
  for (const b of resources) {
    if (w.separated(a, b) || (!b.source && dist(a, b) > range * range)) continue;
    if (b.source) {
      if (w.time <= b.born + 1 || b.energy <= 0 || b.rot >= 1) continue;
      const value = carrionGain(a, b);
      score(b, 3, value - infection(p, b) * (a.energy < 22 ? 2 : 14));
    } else if (b.tier === undefined || b.height <= p.height) {
      const k = b.kind;
      if (b.dose) a.needs.toxin++;
      if (preference(a, k) > -0.64 || a.energy < 28) score(b, k, forageValue(a, b), 0, processing(p, b));
    } else if (hunger > 0.42) a.needs.reach++;
  }
  if (p.attack > 0.18 && !mate && a.handling <= 0 && a.energy < 145) {
    for (const b of near) {
      if (b === mate || (b.juvenile && closeKin(a, b) && a.energy > 12)) continue;
      const assist = bids.get(b) || 0;
      const estimate =
        (p.attack * (1 + Math.max(0, g.pursuit) * 0.36 + assist * 0.7)) /
        (b.p.armor * (0.65 + 0.35 * maturity(b)));
      const demand = bound((39 + 32 * p.meatYield - a.energy + 9 * g.food) / 20, 0, 1);
      const gain =
        Math.min(145 - a.energy, (edible(b) * killShare * p.meatYield) / (1 + assist)) * demand;
      const chance = bound((estimate - 0.52) * (0.78 + 0.22 * hunger + 0.23 * p.focus), 0, 1);
      const strikes = Math.min(
        8,
        Math.max(1, (1 - b.stress) / Math.max(0.12, (estimate - 0.52) * 0.62)),
      );
      const closing = (a.velocity + 0.6) / (b.velocity + 0.6);
      const tracking = a.previous === b;
      const confidence = tracking ? 1 + 0.4 * p.focus + 0.26 * g.pursuit : 1;
      const value =
        gain * chance * confidence * bound(0.75 + 0.25 * closing, 0.6, 1.12) -
        (0.15 + 0.2 * b.p.armor) * strikes;
      const familiarity = (a.associates.get(b.id)?.strength || 0) + (closeKin(a, b) ? 1.6 : 0);
      if (value > 0)
        score(
          b,
          2,
          value * (1 - 0.55 * b.shelter) * Math.exp(-familiarity * (1.15 + g.kin)),
          assist * demand * 3,
          strikes + (tracking ? a.delay : 0),
        );
    }
  }
  a.osc += (0.65 + 0.28 * g.rhythm) * (0.6 + a.pace * 0.5);
  const detected = risk;
  risk = Math.max(risk, warn);
  if (warn > 0.2 && a.alert < 0.18) w.stats.alerts++;
  a.alert = Math.max(a.alert, risk);
  if (risk > 0.72 || a.stress > 0.4) mate = null;
  a.partner = mate?.id || 0;
  if (a.site && a.site.value < 0.06) a.site = null;
  const tired = bound((a.energy - 76) / 30, 0, 1);
  const drive = bound(0.48 + 0.54 * motor[8] + hunger * 0.82 + 0.55 * g.food - 0.41 * tired, 0.07, 1.9);
  const aim = bound(best * 0.4, 0.1, 2) * drive;
  let tx = 0,
    tz = 0;
  if (target) {
    const d = Math.sqrt(dist(a, target)) || 0.001;
    tx = ((target.x - a.x) / d) * aim;
    tz = ((target.z - a.z) / d) * aim;
    if (kind === 2) {
      prey = target;
      const lead =
        bound(0.43 * p.focus + g.lead, -1, 1) *
        Math.min(2, (d * target.velocity) / Math.max(0.6, a.velocity));
      const side = g.flank * Math.max(0, d - 1.3) * 0.69;
      const dx = target.x - a.x + lead * target.vx - side * tz;
      const dz = target.z - a.z + lead * target.vz + side * tx;
      const k = aim / (Math.hypot(dx, dz) || 1);
      tx = dx * k;
      tz = dz * k;
    }
  }
  const avoid = bound(1.6 + g.avoidance * 1.8, 0.1, 3.5);
  const norm = 1 / Math.sqrt(Math.max(1, density));
  const social = 1.6 * norm * (1 - 0.43 * hunger) * (prey ? 1 - 0.6 * p.focus : 1);
  const ax = social * (sx + g.alignment * alignX * 0.62);
  const az = social * (sz + g.alignment * alignZ * 0.62);
  let x = tx + ax + avoid * fx,
    z = tz + az + avoid * fz;
  if (mate) {
    const d = Math.sqrt(dist(a, mate)) || 1;
    const urge = 3.8 + motor[6] + g.court * 0.85;
    x = x * 0.18 + (urge * (mate.x - a.x)) / d;
    z = z * 0.18 + (urge * (mate.z - a.z)) / d;
    prey = null;
    target = null;
    rival = null;
  } else if (rival) {
    x += priority * (rival.x - a.x);
    z += priority * (rival.z - a.z);
  }
  if (a.site && g.site > 0 && !mate) {
    const d = Math.sqrt(dist(a, a.site)) || 1;
    const pull = g.site * a.site.value * Math.min(1.6, d * 0.36);
    x += (pull * (a.site.x - a.x)) / d;
    z += (pull * (a.site.z - a.z)) / d;
  }
  if (a.retreat?.until > w.time) {
    x += 2 * (a.x - a.retreat.x);
    z += 2 * (a.z - a.retreat.z);
  }
  if (screen && !mate) {
    const pull = (screenScore * 2.6) / (Math.sqrt(dist(a, screen)) || 1);
    x += pull * (screen.x - a.x);
    z += pull * (screen.z - a.z);
  }
  if (a.destination && !mate && a.energy > 21) {
    const d = Math.sqrt(dist(a, a.destination)) || 1;
    const pull = a.restDrive * (a.shelter ? 1.4 : 3.2);
    x += (pull * (a.destination.x - a.x)) / d;
    z += (pull * (a.destination.z - a.z)) / d;
  }
  const noise = (r() - 0.5) * (0.47 + 0.38 * g.explore);
  const roaming = a.heading + noise + 0.82 * g.sweep * Math.sin(a.osc * 0.53);
  const momentum = 0.21 + 0.27 * (1 - g.turn);
  x += Math.cos(roaming) * momentum;
  z += Math.sin(roaming) * momentum;
  const goal =
    Math.atan2(z, x) +
    contrast * (0.3 + a.motor[0]) +
    motor[0] * 0.64 +
    g.weave * Math.sin(a.osc * 2.1) * Math.min(1, risk + (!target && !mate ? 0.4 : 0));
  let heading = goal,
    high = -Infinity;
  for (const offset of [0, 0.9, -0.9, 1.9, -1.9, 3.14]) {
    const angle = goal + offset,
      look = 1.6 + g.range * 0.9;
    const X = a.x + look * Math.cos(angle),
      Z = a.z + look * Math.sin(angle);
    const tile = w.landscape.at(X, Z);
    const land = tile.home;
    const exposure =
      tile.dust * (1 - p.filtration) + tile.snow * (1 - p.fur) + tile.wind * (1 - p.balance);
    const fit =
      -g.avoidance * exposure -
      Math.max(0, tile.height - w.landscape.at(a.x, a.z).height) * 0.14 * (1 - p.balance) +
      (w.separated(a, { x: X, z: Z }) ? -12 : 0) +
      Math.cos(offset) * Math.max(0.64, Math.hypot(x, z)) +
      (mate ? 0.14 : 0.76) * bias[land] +
      foliage[land] * 2.6 * g.cover * risk * 2 +
      0.18 * Math.cos(angle - a.heading) -
      (Math.abs(X) > w.landscape.halfWidth || Math.abs(Z) > w.landscape.halfDepth ? 2 : 0);
    if (fit > high) {
      high = fit;
      heading = angle;
    }
  }
  const change = bound(
    (0.88 + 0.57 * g.turn + 0.24 * Math.min(1, risk) + 0.22 * p.grip) / Math.sqrt(p.look.stretch),
    0.29,
    1.95,
  );
  heading = a.heading + bound(delta(heading, a.heading), -change, change);
  const socialWeight = Math.hypot(ax, az);
  const active = target && aim > socialWeight * 0.68;
  const urgency = bound(risk * avoid, 0, 1);
  let pace = bound(
    0.77 +
      0.5 * motor[1] +
      g.tempo * 0.34 +
      0.35 * hunger +
      0.45 * urgency +
      (prey ? 0.36 : 0) +
      0.28 * g.pulse * Math.sin(a.osc) -
      tired * (0.53 + 0.32 * g.rest),
    0.08,
    1.86,
  );
  const gap = target ? Math.sqrt(dist(a, target)) : Infinity;
  const stalk = prey && gap > 1.8 && gap < range * 0.8 ? Math.max(0, g.stealth) : 0;
  const rush = (prey && gap < 2.5) || risk > 0.46;
  const cover = bound(g.cover * 0.7 + g.stealth * 0.49 + a.shelter * 0.5, 0, 1);
  const hiding =
    !mate && risk > 0.08 && risk < 1.2 && cover * (0.54 + foliage[h] * 2.45) > 0.53 && a.stress < 0.18;
  pace *= 1 - 0.66 * stalk;
  pace *= 1 + g.burst * (rush ? 0.46 : 0.22 * Math.sin(a.osc * 0.62));
  if (gap < 1.4 && !prey) pace *= 1 - 0.43 * g.brake;
  if (a.shelter && a.restDrive > 0.43 && !mate) pace *= 0.2;
  if (mate) pace = 1.22 + 0.24 * g.court;
  if (hiding) {
    pace = 0.04;
    prey = null;
    target = null;
    rival = null;
  }
  pace = bound(pace * (1 - 0.27 * a.fatigue), 0.04, 2.15);
  const action = hiding
    ? 'Hiding'
    : a.destination && !mate && a.restDrive > 0.43
      ? a.shelter
        ? 'Sheltering'
        : 'Seeking shelter'
      : risk * avoid > aim && risk > 0.1
        ? 'Evading'
        : mate
          ? 'Seeking mate'
          : screen && screenScore > 0.4
            ? 'Closing in'
            : rival
              ? 'Challenging'
              : stalk > 0.32
                ? 'Stalking'
                : prey && rush && g.burst > 0.24
                  ? 'Lunging'
                  : active
                    ? [
                        'Grazing',
                        'Picking fruit',
                        'Pursuing',
                        'Scavenging',
                        'Gathering algae',
                        'Collecting seeds',
                        'Digging roots',
                        'Foraging fungi',
                        'Seeking blooms',
                      ][kind]
                    : socialWeight > 0.44
                      ? affinity > 0.14
                        ? 'Following'
                        : 'Dispersing'
                      : 'Exploring';
  const rest = false;
  if (closest > 3.5) a.alone++;
  a.observed++;
  if (bond && affinity > 0.15 && socialWeight > 0.33) a.socialTime++;
  return {
    heading,
    target,
    kind,
    prey,
    pace,
    risk,
    action,
    offer,
    screen: mate ? null : screen,
    bond,
    affinity,
    mate,
    rival,
    reason,
    call: bound(g.warning * detected, 0, 1),
    escapeX: bound(fx),
    escapeZ: bound(fz),
    signal: bound(motor[4] + g.signal * (risk + (prey ? 0.8 : 0)), 0, 1),
    rest,
  };
}
export function socialEvent(w, kind, a, b, others = []) {
  const ids = [a.id, b.id, ...others.map((o) => o.id)];
  w.contacts.unshift({ day: w.day, time: w.time, kind, ids, x: b.x, z: b.z });
  while (w.contacts.length && w.contacts.at(-1).time < w.time - 96) w.contacts.pop();
}
export function transfer(w, a) {
  const b = a.intent.offer;
  if (!b || b.dead || a.dead || a.energy < b.energy + 12 || a.energy < 29 || dist(a, b) > 4) return;
  const n = Math.min(10, (a.energy - b.energy) * 0.18);
  a.energy -= n;
  b.energy += Math.min(Math.max(0, 145 - b.energy), n * 0.9);
  a.lastGift = w.time;
  a.given += n;
  b.received += 0.9 * n;
  recordHelp(a, b, w.time);
  w.stats.gifts++;
  socialEvent(w, 'Energy transfer', a, b);
}
export function resolve(w, group) {
  const shields = new Map(),
    attacks = new Map();
  for (const a of group) {
    if (a.dead || a.asleep) continue;
    const { screen, prey } = a.intent;
    if (screen && !screen.dead && dist(a, screen) < 3.7 && a.energy > 12) {
      if (!shields.has(screen)) shields.set(screen, []);
      shields.get(screen).push(a);
    }
    if (prey && !prey.dead && touches(a, prey, 0.29)) {
      const pressure =
        a.p.attack * (1 + 0.32 * a.motor[2] + 0.12 * a.p.focus) * (0.7 + 0.3 * maturity(a));
      if (!attacks.has(prey)) attacks.set(prey, []);
      attacks.get(prey).push({ a, pressure });
      a.energy -= 0.15 + 0.2 * prey.p.armor;
      a.intent.action = 'Striking';
    }
  }
  for (const [prey, hits] of attacks) {
    if (prey.dead) continue;
    const fighters = hits.filter((v) => !v.a.dead);
    if (!fighters.length) continue;
    const armor = prey.p.armor * (0.65 + 0.35 * maturity(prey)) * (1 + prey.shelter * 0.88);
    const power = fighters.reduce((v, b) => v + b.pressure, 0);
    const guards = (shields.get(prey) || []).filter((a) => !a.dead && a.intent.prey !== prey);
    const block = guards.reduce((v, a) => v + 0.65 * a.p.armor, 0);
    const before = prey.stress;
    const strike = Math.max(0, power / armor - 0.52) * 0.62;
    prey.stress += Math.max(0, power / (armor + block) - 0.52) * 0.62;
    if (block) {
      for (const a of guards) {
        a.energy -= 0.32;
        a.intent.action = 'Shielding';
        recordHelp(a, prey, w.time);
      }
      if (before + strike >= 1 && prey.stress < 1 && w.time - (prey.lastBlock ?? -999) > 12) {
        prey.lastBlock = w.time;
        const defender = guards.find((a) => prey.parents.includes(a.id)) || guards[0];
        const child = prey.juvenile && prey.parents.includes(defender.id);
        defender.guards++;
        w.stats.blocks++;
        if (child) {
          w.stats.parentBlocks++;
          defender.youngSaved++;
        }
        socialEvent(w, child ? 'Parent shield' : 'Blocked strike', defender, prey);
      }
    }
    for (const { a, pressure } of fighters) {
      const hit = prey.hits.get(a.id);
      prey.hits.set(a.id, {
        a,
        t: w.time,
        effort: pressure + (hit && hit.t >= w.time - 6 ? hit.effort : 0),
      });
    }
    if (prey.stress >= 1) {
      const team = [...prey.hits.values()]
        .filter((t) => !t.a.dead && t.t >= w.time - 6 && dist(t.a, prey) < 9)
        .sort((a, b) => b.effort - a.effort);
      const hunters = team.map((t) => t.a);
      if (hunters.length > 1) {
        w.stats.teamKills++;
        const required =
          fighters.length > 1 &&
          fighters.every((f) => before + Math.max(0, f.pressure / (armor + block) - 0.52) * 0.62 < 1);
        if (required) w.stats.combined++;
        for (const a of hunters) {
          a.joined++;
          for (const b of hunters) if (a.id < b.id) recordHelp(a, b, w.time);
        }
        socialEvent(w, required ? 'Combined force' : 'Joint kill', hunters[0], prey, hunters.slice(1));
      }
      w.die(prey, 'Predation', hunters[0], hunters);
    }
  }
  for (const a of group) {
    if (!attacks.has(a)) a.stress *= 0.76;
    for (const [id, h] of a.hits) if (h.t < w.time - 6 || h.a.dead) a.hits.delete(id);
  }
}
export function observe(w) {
  const alive = new Map(w.animals.map((a) => [a.id, a]));
  const links = [],
    groups = [],
    adj = new Map(),
    seen = new Set();
  for (const a of w.animals) {
    a.group = 0;
    for (const [id, t] of a.associates) {
      const b = alive.get(id);
      if (!b || w.time - t.time > 72) {
        a.associates.delete(id);
        continue;
      }
      if (w.time - t.time > 6) t.strength *= 0.73;
      t.aligned = Math.max(0, t.aligned - 1);
    }
  }
  for (const a of w.animals) {
    for (const [id, t] of a.associates) {
      const b = alive.get(id);
      if (a.id >= id || t.strength < 0.34 || t.days < 2 || w.time - t.time > 18) continue;
      const other = b.associates.get(a.id);
      if (!other || other.days < 2 || other.strength < 0.3 || w.time - other.time > 18) continue;
      const movement = Math.max(t.aligned, other.aligned) >= 5;
      const help = t.lastHelp >= w.time - 84;
      if (!movement && !help) continue;
      links.push({ a, b, help });
      for (const [x, y] of [
        [a, b],
        [b, a],
      ]) {
        if (!adj.has(x)) adj.set(x, []);
        adj.get(x).push(y);
      }
    }
  }
  for (const a of adj.keys()) {
    if (seen.has(a)) continue;
    const members = new Set([a]);
    for (const b of members) {
      seen.add(b);
      for (const c of adj.get(b)) members.add(c);
    }
    if (members.size < 3) continue;
    const prev = w.groups
      .filter((g) => !g.used)
      .map((g) => ({ g, n: g.members.filter((b) => members.has(b)).length }))
      .sort((a, b) => b.n - a.n)[0];
    const prior =
      prev && prev.n >= Math.max(2, Math.min(members.size, prev.g.members.length) * 0.5) ? prev.g : null;
    if (prior) prior.used = true;
    const id = prior?.id ?? ++w.groupId;
    const list = [...members],
      age = (prior?.age || 0) + 1;
    const events = w.contacts.filter(
      (e) =>
        e.time >= w.time - 12 * Math.min(8, age) &&
        e.ids.filter((k) => members.has(alive.get(k))).length >= 2,
    );
    const helpers = new Set(
      events.flatMap((e) => [e.ids[0], ...e.ids.slice(2)]).filter((k) => members.has(alive.get(k))),
    );
    const generations = new Set(list.map((m) => m.generation)).size;
    const community =
      age >= 6 &&
      list.length >= 4 &&
      generations >= 2 &&
      helpers.size >= 2 &&
      new Set(events.map((e) => e.day)).size >= 2;
    if (community && !prior?.community) w.log('Cooperative community · ' + id);
    for (const m of list) m.group = id;
    groups.push({ id, members: list, age, community, generations, helpers: helpers.size });
  }
  w.links = links;
  w.groups = groups;
  w.solitary = w.animals.filter((a) => a.observed >= 48 && a.alone / a.observed > 0.68 && !a.group);
  w.stats.peakGroups = Math.max(w.stats.peakGroups, groups.length);
  w.stats.peakCommunities = Math.max(w.stats.peakCommunities, groups.filter((g) => g.community).length);
}
