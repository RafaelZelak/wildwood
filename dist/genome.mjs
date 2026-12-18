export const bound = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const materials = [
  'growth',
  'extent',
  'rigidity',
  'elasticity',
  'adhesion',
  'tension',
  'receptor',
  'relay',
  'surface',
  'secretion',
  'porosity',
  'binding',
  'branching',
  'pigment',
  'retention',
  'metabolism',
  'investment',
  'curvature',
  'thickness',
  'lightGain',
  'arm',
  'timing',
  'fluidity',
  'stability',
  'lipid',
  'barrier',
  'thermogenesis',
  'evaporation',
];
export const cues = [
  'constant',
  'axial',
  'vertical',
  'exposure',
  'temperature',
  'light',
  'nutrients',
  'neighbor',
  'previous',
  'lateral',
];
export const inputs = [
  'hunger',
  'fatigue',
  'contrast',
  'threat',
  'company',
  'kin',
  'signal',
  'contact',
  'reward',
  'motion',
  'light',
  'strain',
];
export const outputs = [
  'turn',
  'thrust',
  'contact',
  'share',
  'call',
  'rest',
  'court',
  'approach',
  'feed',
  'display',
];
const size = inputs.length * outputs.length;
const zeros = (n) => Array(n).fill(0);
const pick = (r, n) => Math.floor(r() * n);
const step = (r) => (r() + r() + r() - 1.5) * (r() < 0.16 ? 2.1 : 0.95);
const base = () => ({
  blocks: materials.map((_, i) => ({ id: i, origin: i, target: i, source: i, w: zeros(cues.length) })),
  markers: zeros(16),
  taste: zeros(9),
  network: zeros(size),
  brain: {},
  pattern: zeros(14),
});
export const initialGenome = () => [base(), base()];
function gamete(pair, r) {
  const cut = r() * materials.length,
    start = pick(r, 2);
  const side = (i) => start ^ Number(i >= cut);
  const blocks = pair.flatMap((h, i) => h.blocks.filter((b) => side(b.origin) === i));
  const segment = (key) =>
    pair[0][key].map((_, i) => pair[side((i * materials.length) / pair[0][key].length)][key][i]);
  const brain = {};
  for (const k of new Set(pair.flatMap((h) => Object.keys(h.brain))))
    brain[k] = pair[side((k * materials.length) / 48)].brain[k] || 0;
  return {
    blocks,
    ancestry: pair[0].ancestry ? segment('ancestry') : zeros(16),
    markers: segment('markers'),
    taste: segment('taste'),
    pattern: segment('pattern'),
    network: segment('network'),
    brain,
  };
}
function poisson(r, rate) {
  let n = 0,
    product = r(),
    limit = Math.exp(-rate);
  while (product > limit) {
    n++;
    product *= r();
  }
  return n;
}
export function cross(a, b, r, intensity, id) {
  const genome = [gamete(a, r), gamete(b, r)],
    events = [];
  for (const h of genome) {
    const count = poisson(
      r,
      intensity * 0.018 * (materials.length / 22) * (0.55 + (0.45 * h.blocks.length) / materials.length),
    );
    for (let j = 0; j < count; j++) {
      const v = r(),
        delta = step(r);
      if (v < 0.48 && h.blocks.length) {
        const index = pick(r, h.blocks.length),
          old = h.blocks[index];
        const m = (h.blocks[index] = { ...old, w: old.w.slice() });
        if (v < 0.046 && h.blocks.length < 55) {
          h.blocks.push({ ...m, id: id * 1000 + events.length + 100, copy: m.id, w: m.w.slice() });
          events.push('Duplicated ' + materials[m.target]);
        } else if (v < 0.073 && h.blocks.length > 2) {
          h.blocks.splice(index, 1);
          events.push('Lost ' + materials[m.target]);
        } else if (v < 0.103) {
          m.source = pick(r, materials.length);
          m.w[7] = delta * 2;
          events.push('Rewired ' + materials[m.target]);
        } else {
          const c = r() < 0.52 ? 0 : pick(r, cues.length);
          m.w[c] = bound(m.w[c] + delta * 2.35, -4, 4);
          events.push(materials[m.target] + ' · ' + cues[c]);
        }
      } else if (v < 0.55) {
        const k = pick(r, 16);
        h.markers[k] = 1 - h.markers[k];
        events.push('Neutral marker');
      } else if (v < 0.66) {
        const k = pick(r, 14);
        h.pattern[k] = bound(h.pattern[k] + 2 * delta, -2, 2);
        events.push('Pigment pattern');
      } else if (v < 0.73) {
        const k = pick(r, 9);
        h.taste[k] = bound(h.taste[k] + delta * 2, -2, 2);
        events.push('Taste');
      } else if (v < 0.86) {
        const k = pick(r, size);
        h.network[k] = bound(h.network[k] + delta * 2, -3, 3);
        events.push(inputs[k % inputs.length] + ' / ' + outputs[Math.floor(k / inputs.length)]);
      } else {
        for (let l = 0; l < 4; l++) {
          const k = pick(r, 48);
          h.brain[k] = bound((h.brain[k] || 0) + step(r) * 1.65, -2, 2);
        }
        events.push('Response weights');
      }
    }
  }
  return { genome, events };
}
export function combine(genome, key) {
  return genome[0][key].map((v, i) => 0.5 * (v + genome[1][key][i]));
}
export function circuit(a, signals) {
  const out = a.motor,
    weights = a.wiring;
  for (let j = 0; j < out.length; j++) {
    let total = 0;
    for (let k = 0; k < signals.length; k++) total += weights[j * inputs.length + k] * signals[k];
    out[j] = out[j] * 0.45 + 0.55 * Math.tanh(total);
  }
  return out;
}
export function expression(genome, env, node, near, previous, age) {
  const state = zeros(materials.length);
  const x = [
    1,
    Math.tanh(node.x + 0.28),
    Math.tanh(node.y - 0.23),
    1 / (1 + near.length),
    bound((env.temp - 18) / 22, -1, 1),
    env.light - 0.5,
    env.supply - 0.5,
    0,
    0,
    Math.tanh(node.z + 0.19),
  ];
  for (const h of genome)
    for (const m of h.blocks) {
      const w = m.w,
        k = m.target;
      let sum =
        w[0] +
        w[1] * x[1] +
        w[2] * x[2] +
        w[3] * x[3] +
        w[4] * x[4] +
        w[5] * x[5] +
        w[6] * x[6] +
        w[8] * previous[k] +
        w[9] * x[9];
      if (w[7])
        sum += w[7] * (near.reduce((s, q) => s + q.state[m.source], 0) / (near.length || 1) + 0.2);
      state[k] += 0.5 * (sum + 0.075);
    }
  for (let k = 0; k < state.length; k++) state[k] = Math.tanh(state[k] - 0.075 + 0.24 * previous[k]);
  return state;
}
