import { bound as clip, expression, combine, materials, initialGenome } from './genome.mjs';
const zero = () => materials.map(() => 0);
const pos = (x) => Math.max(0, x);
export const standard = { temp: 18, light: 0.5, supply: 0.5, budget: 48 };
const mag = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const origin = (x, y, z, parent, size) => ({ x, y, z, parent, size, state: zero() });
const axes = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
export function developBody(genome, env = standard, limit = 32) {
  const core = origin(0, 0, 0, -1, 1),
    cells = [core],
    pattern = combine(genome, 'pattern');
  let remaining = env.budget * 0.38,
    capped = false;
  for (let age = 0; age < 9; age++) {
    const next = cells.map((c, i) =>
      expression(
        genome,
        env,
        c,
        cells.filter((b, j) => i !== j && (b.parent === i || c.parent === j)),
        c.state,
        age,
      ),
    );
    for (const [i, c] of cells.entries()) c.state = next[i];
    const buds = [];
    for (const [index, c] of cells.entries()) {
      const s = c.state;
      const growth =
        2.2 * s[0] +
        0.52 * Math.abs(s[1]) +
        0.42 * Math.abs(s[17]) +
        0.6 * pos(s[12]) +
        0.36 * pos(s[20]) +
        0.23 * pos(s[21]);
      if (s[4] < -0.85 && index > 0 && !cells.some((q) => q.parent === index)) {
        c.lost = true;
        continue;
      }
      if (growth < 0.19 + 0.16 * age || age === 8 || age < Math.floor(pos(-s[21]) * 3)) continue;
      let best = -Infinity,
        bud;
      for (const [dx, dy, dz] of axes) {
        const size = clip(c.size * (0.72 + 0.2 * s[18] + 0.16 * s[0]), 0.24, 0.92);
        const d = (c.size + size) * 0.46;
        const t = origin(c.x + dx * d, c.y + dy * d, c.z + dz * d, index, size);
        if (cells.some((q) => q !== c && mag(q, t) < 0.42 * (t.size + q.size))) continue;
        const score =
          dy * (s[17] + 0.54 * s[1]) +
          0.3 * dx +
          Math.abs(dz) * s[12] +
          0.4 * Math.sin(index * 5 + dx + 3 * dy + 6 * dz + age * 1.7) +
          0.43 * (dx * c.x + dy * c.y + dz * c.z);
        if (score > best) {
          best = score;
          bud = t;
        }
      }
      if (bud) buds.push(bud);
    }
    for (const t of buds) {
      if (cells.length >= limit) {
        capped = true;
        break;
      }
      const cost = 0.85 + 2 * t.size ** 3;
      if (
        remaining < cost ||
        cells.some((c, i) => i !== t.parent && mag(c, t) < 0.4 * (c.size + t.size))
      )
        continue;
      cells.push(t);
      remaining -= cost;
    }
    for (let i = cells.length - 1; i > 0; i--)
      if (cells[i].lost) {
        cells.splice(i, 1);
        for (const c of cells) if (c.parent > i) c.parent--;
      }
    if (age >= 3 && !buds.length && cells.length === 1) break;
  }
  const hue =
    (193 +
      pattern[0] * 144 +
      core.state[13] * 169 +
      87 * core.state[0] +
      72 * core.state[2] +
      41 * core.state[9] +
      3600) %
    360;
  const pigment = [
    hue,
    ...pattern
      .slice(1)
      .map((v, k) => clip(0.5 + 0.45 * v + 0.5 * core.state[(k * 3 + 1) % materials.length])),
  ];
  for (const [i, c] of cells.entries()) {
    const s = c.state;
    c.size *= clip(1 + s[18] * 0.6 + 0.23 * s[1], 0.46, 1.94);
    c.x *= 1 + 0.54 * s[1];
    c.y *= 1 + 0.46 * s[20];
    c.z *= 1 + 0.33 * s[12];
    if (i) c.y += s[17] * Math.abs(c.x) * 0.36;
    const factor = 1 + 0.48 * s[1];
    c.rx = 0.5 * c.size * factor;
    c.ry = (0.5 * c.size * (1 + 0.36 * s[20])) / Math.sqrt(factor);
    c.rz = (0.5 * c.size * (1 + 0.35 * s[12])) / Math.sqrt(factor);
    c.volume = 8 * c.rx * c.ry * c.rz;
    c.area =
      8 *
      (c.rx * c.ry + c.rx * c.rz + c.ry * c.rz) *
      (1 -
        0.07 * Math.min(5, cells.filter((q) => q.parent === i || c.parent === cells.indexOf(q)).length));
    c.mass = c.volume * (1 + 0.32 * s[2] + 0.1 * s[14]);
    c.rigid = clip(0.27 + 0.76 * s[2]);
    c.elastic = clip(0.46 + 0.5 * s[3]);
    c.force = clip(0.46 + 0.5 * s[5] + 0.11 * s[3]);
    c.grip = clip(0.16 + 0.75 * s[4] + 0.32 * Math.abs(s[17]));
    c.filament = clip(pos(s[8]) * (0.72 + pos(s[12])) + 0.18 * pos(s[12]));
    c.light = clip(0.36 + 0.59 * s[6] + 0.17 * s[19]);
    c.link = clip(0.47 + 0.53 * s[7]);
    c.hue = hue;
    c.role = s.map((v, i) => [Math.abs(v), i]).sort((a, b) => b[0] - a[0])[0][1];
  }
  Object.assign(core, { pattern: pigment, palate: combine(genome, 'taste'), capped });
  return cells;
}
export const founder = () => developBody(initialGenome());
export function transmission(body, block = '') {
  if (block === 'sense' || block === 'relay' || block === 'motor') return 0;
  let total = 0;
  const path = [];
  for (const [i, c] of body.entries()) {
    const motor = c.force * (0.4 + 0.6 * c.link);
    path[i] = c.parent < 0 ? motor : 0.45 * motor + 0.55 * c.link * path[c.parent];
    total += c.light * path[i] * c.area;
  }
  return total / body.reduce((s, t) => s + t.area, 0);
}
export const organs = (c) => {
  const s = c.state;
  return [
    c.rigid > 0.51 && 'Rigid tissue',
    c.rigid > 0.42 && c.grip > 0.31 && 'Curved tip',
    c.force > 0.65 && 'Contractile tissue',
    c.filament > 0.18 && 'Filaments',
    s[12] > 0.25 && 'Branches',
    c.light > 0.55 && 'Light receptors',
    s[19] > 0.28 && 'Low-light sensitivity',
    s[11] > 0.26 && 'Chemical binding',
    s[10] > 0.26 && 'Permeable tissue',
    s[9] > 0.26 && 'Secretory tissue',
    s[14] > 0.26 && 'Energy stores',
    c.link > 0.66 && 'Signal relay',
    c.elastic > 0.68 && 'Elastic tissue',
    c.grip > 0.38 && 'Adhesion',
  ].filter(Boolean);
};
export const newOrgans = [
  'Rigid tissue',
  'Curved tip',
  'Contractile tissue',
  'Filaments',
  'Branches',
  'Light receptors',
  'Low-light sensitivity',
  'Chemical binding',
  'Permeable tissue',
  'Secretory tissue',
  'Energy stores',
  'Signal relay',
  'Elastic tissue',
  'Adhesion',
];
export function phenotype(body) {
  const n = body.length,
    root = body[0],
    s = root.state;
  const sum = (f) => body.reduce((v, c) => v + f(c), 0),
    max = (f) => Math.max(...body.map(f));
  const mass = sum((c) => c.mass),
    area = sum((c) => c.area),
    mean = (f) => sum((c) => f(c) * c.volume) / sum((c) => c.volume);
  const width = max((c) => c.z + c.rz) + max((c) => c.rz - c.z);
  const length = max((c) => c.x + c.rx) + max((c) => c.rx - c.x);
  const vertical = max((c) => c.y + c.ry) + max((c) => c.ry - c.y);
  const rigid = mean((c) => c.rigid),
    elastic = mean((c) => c.elastic),
    force = mean((c) => c.force),
    sensors = transmission(body);
  const tip = max((c) => (c.rigid * (0.36 + c.grip + 0.38 * Math.abs(c.state[17]))) / (0.55 + c.ry));
  const grip = clip((max((c) => c.grip) - 0.16) * 1.42);
  const storage = pos(mean((c) => c.state[14])),
    fur = mean((c) => c.filament),
    scales = clip((rigid - 0.27) * 1.67);
  const plume = fur * pos(s[12]),
    shell = scales * clip(1 - elastic);
  const adipose = clip(0.57 * storage + 0.86 * pos(mean((c) => c.state[24])));
  const seal = clip(
    0.63 * shell +
      0.25 * scales +
      0.83 * pos(mean((c) => c.state[25])) -
      0.33 * mean((c) => c.state[10]),
  );
  const heat = clip(pos(mean((c) => c.state[26])) + 0.33 * pos(s[15]));
  const pigmentation = clip(0.5 + 0.5 * mean((c) => c.state[13]));
  const fluidity = mean((c) => 1.68 * c.state[22] - 0.93 * c.state[23] + 0.47 * c.state[3]);
  const stability = mean((c) => 2.1 * c.state[23] - 1.3 * c.state[22] + 0.5 * c.state[2]);
  const lowLight = pos(s[19]),
    motion = clip((sensors - 0.115) * 3 + pos(s[7]) * 0.32);
  const legs = clip(0.73 * (vertical - 1) + 0.9 * pos(s[20]) + 0.4 * pos(s[5]));
  const pads = clip((width - 0.9) * 0.31 + elastic - 0.5);
  const stride = clip(legs * (0.35 + rigid + force) * (1 - 0.45 * grip));
  const fins = clip(0.55 * (width - 1) + elastic - 0.46 + 0.16 * pos(s[12]));
  const cooling = clip(
    (area / (6 * mass) - 1) * 0.35 + pos(-s[8]) * 0.6 + 0.96 * pos(mean((c) => c.state[27])),
  );
  const gills = clip(pos(s[10]) * (1 + fins));
  const detox = clip(pos(s[11]) + 0.31 * pos(s[9])),
    resistance = clip(0.92 * pos(s[11]) + 0.32 * pos(-s[10]));
  const enzyme = clip(pos(s[9]) * 1.23 + 0.38 * pos(s[15]));
  const fangs = clip((tip - 0.134) * 1.54);
  const molars = clip(1.6 * (rigid - 0.27) + pads * 0.43 - 0.37 * grip);
  const fiber = clip(pos(-s[9]) + 0.47 * pos(s[10]));
  const claw = clip(grip * (0.5 + rigid) + pos(mean((c) => c.state[17])) * rigid);
  const focus = clip(motion * (0.53 + 0.55 * fangs) + 0.56 * pos(s[6]));
  const scent = clip(
    0.82 * pos(mean((c) => c.state[11])) + 0.61 * pos(s[7]) + 0.33 * pos(s[9]) + 0.2 * pos(s[10]),
  );
  const allocation = clip(
    1.22 * enzyme + 0.63 * fangs + 0.19 * claw + 0.08 * detox - 0.25 * fiber - 0.15 * molars,
  );
  const plantYield = clip(
    (0.97 + 0.22 * fiber - 0.09 * resistance) * (1 - allocation) ** 3.4,
    0.045,
    1.19,
  );
  const meatYield = clip(
    0.18 + 0.91 * enzyme + 0.78 * detox + 0.54 * fangs + 0.17 * claw - 0.27 * molars,
    0.04,
    1,
  );
  const drive = mean((c) => (c.force / 0.46) * c.size ** 0.4) * mass ** 0.64;
  const speed =
    (2.52 * (drive / mass) ** 0.54 * (length / width) ** 0.12) /
    (1 + 0.18 * shell + 0.1 * adipose + 0.055 * claw + 0.11 * fur + 0.08 * scales);
  const coat = 0.36 + 0.8 * fur + 0.16 * scales;
  const leak = area / (6 * mass * (0.64 + coat + 0.4 * storage));
  const attack = clip(
    (1.34 * enzyme + 1.64 * fangs + 0.72 * claw + 0.18 * grip + 0.39 * pos(s[5])) *
      (0.7 + 0.65 * force) *
      mass ** 0.17,
    0,
    5,
  );
  const armor = 0.64 + 0.51 * mass ** 0.62 + 0.69 * scales + 0.51 * shell + 0.15 * fur;
  const sight = clip(3.5 + 18 * sensors, 3, 12);
  const height = clip(0.61 * vertical + 0.49 * legs + 0.58 * pos(s[20]) + pos(s[1]) * 0.5, 0.39, 3.7);
  const brood = pos(-s[16]),
    investment = clip(24 + 8 * s[16], 15, 33);
  const construction =
    3.3 * mass + 0.57 * (n - 1) + 0.6 * scales + 0.83 * adipose + 0.75 * shell + 0.43 * fur;
  const mature = clip(3.7 + 0.6 * construction + (0.42 * investment) / 24 + 1.35 * s[16], 3, 18);
  const cycle = clip(1.12 + investment * 0.131 + 0.083 * construction, 2.8, 11);
  const filtration = clip(
    0.44 * fur + 0.36 * seal + 0.57 * pos(mean((cell) => cell.state[8] - cell.state[10])),
  );
  const balance = clip(0.54 * grip + 0.4 * pads + 0.26 * elastic + (0.28 * width) / (length + width));
  const waterRetention = clip(0.67 * storage + 0.63 * pos(mean((cell) => cell.state[25])));
  const upkeep =
    0.06 * filtration +
    0.055 * balance +
    0.05 * waterRetention +
    1.06 +
    0.56 * mass ** 0.63 +
    (0.22 * area) / 6 +
    0.05 * (n - 1) ** 0.5 +
    mean((c) => c.state.reduce((v, k) => v + k * k * 0.145, 0)) +
    0.22 * enzyme +
    0.13 * detox +
    0.07 * focus +
    0.05 * scent +
    0.13 * heat +
    0.08 * seal +
    0.06 * cooling +
    0.09 * adipose;
  const [
    hue,
    build,
    crest,
    tail,
    pattern,
    curve,
    fin,
    accent,
    grain,
    fringe,
    flare,
    limbs,
    waist,
    mask,
  ] = root.pattern;
  const complexity = clip(
    (n - 1) * 0.74 +
      sum((c) => c.state.reduce((v, k) => v + Math.abs(k), 0)) * 0.7 +
      Math.abs(hue - 193) * 0.028,
  );
  const stretch = clip(length / vertical, 0.35, 3.5);
  const span = clip(0.76 * Math.max(length, width * 0.84, vertical) * (1 + 0.14 * fur), 0.4, 3.25);
  const radius = clip(0.205 * (length + width), 0.22, 1.25),
    reach = clip(0.4 * length, 0.23, 1.68);
  const look = {
    hue,
    build,
    crest,
    tail,
    pattern,
    curve,
    fin,
    accent,
    grain,
    fringe,
    flare,
    limbs,
    waist,
    mask,
    complexity,
    stretch,
    span,
    legs,
    eyes: motion,
    lift: height - 0.61,
  };
  return {
    filtration,
    balance,
    waterRetention,
    claw,
    focus,
    scent,
    fluidity,
    stability,
    adipose,
    seal,
    heat,
    pigmentation,
    n,
    area,
    mass,
    width,
    length,
    drive,
    rigid,
    elastic,
    force,
    sensors,
    construction,
    investment,
    cycle,
    mature,
    brood,
    palate: root.palate,
    lowLight,
    fins,
    gills,
    motion,
    grip,
    storage,
    fur,
    plume,
    scales,
    shell,
    cooling,
    stride,
    pads,
    resistance,
    fangs,
    fiber,
    molars,
    look,
    radius,
    height,
    detox,
    meatYield,
    plantYield,
    speed,
    sight,
    upkeep,
    leak,
    attack,
    armor,
    reach,
    coat,
    enzyme,
  };
}
function extent(a, angle) {
  const c = Math.cos(angle - a.heading),
    s = Math.sin(angle - a.heading);
  let edge = 0;
  for (const t of a.body)
    edge = Math.max(edge, c * t.x + s * t.z + Math.sqrt((c * t.rx) ** 2 + (s * t.rz) ** 2));
  return Math.max(0.2, edge * 0.82);
}
export function touches(a, b, extra = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    angle = Math.atan2(dz, dx);
  return (
    dx * dx + dz * dz < (extent(a, angle) + (b.body ? extent(b, angle + Math.PI) : 0.32) + extra) ** 2
  );
}
export function lightResponse(body, left, right, block = '') {
  return transmission(body, block) * (right - left);
}
