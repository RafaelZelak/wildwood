import { mechanics, motionAt, joint, advance, immersion } from './motion.mjs';
import { phenotype } from './adaptation.mjs';
const W = 120,
  H = 100;
const neighbors = [-1, 1, -W, W, W - 1, W + 1, 1 - W, -1 - W];
const cache = new WeakMap(),
  shapes = new WeakMap();
const { sin, cos, PI, round, min, max, abs, sqrt, hypot, tanh } = Math;
const clip = (v, a = 0, b = 1) => max(a, min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
function color(h, s, l) {
  const channel = (n) => {
    const k = (n + (h + 720) / 30) % 12;
    return round(255 * (l - s * min(l, 1 - l) * max(-1, min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4), 255];
}
export function morphology(body) {
  if (shapes.has(body)) return shapes.get(body);
  const p = phenotype(body),
    a = p.look;
  const tissues = body.map((c) => ({
    x: c.x + 0.48 * c.z,
    y: -c.y + 0.16 * c.z,
    w: hypot(c.rx, 0.38 * c.rz),
    h: c.ry,
    m: c.mass / p.mass,
    c,
  }));
  const mean = (f) => tissues.reduce((s, t) => s + t.m * f(t), 0);
  const X = mean((t) => t.x),
    Y = mean((t) => t.y);
  const extent = (k) =>
    max(...tissues.map((t) => t[k] + t[k === 'x' ? 'w' : 'h'])) -
    min(...tissues.map((t) => t[k] - t[k === 'x' ? 'w' : 'h']));
  const L = extent('x'),
    D = extent('y');
  for (const t of tissues) {
    t.x = (t.x - X) / L;
    t.y = (t.y - Y) / D;
  }
  const polarity = mean((t) => t.x * (1 + 4 * t.c.light) - t.y * t.c.link);
  const bend = clip(10 * mean((t) => t.x * t.y), -0.8, 0.8);
  const states = body[0].state.map((_, k) => mean((t) => t.c.state[k]));
  const genes = [
    ...states,
    ...body[0].pattern.slice(1).map((x) => 2 * x - 1),
    sin(((a.hue - 193) * PI) / 180),
    bend,
    polarity,
    ...body[0].palate.map((x) => x * 0.42),
  ];
  const strength = genes.reduce((s, x) => s + x * x, 0);
  const v = clip(1.6 * sqrt(strength) + 0.39 * Math.log2(p.n));
  const axes = Array.from({ length: 20 }, (_, i) => {
    let sum = 0;
    for (let j = 0; j < genes.length; j++)
      sum += genes[j] * sin(3.07 * (j + 2) * (i + 1.23) + 0.227 * j * j + 0.871 * i * i);
    return tanh((sum * 1.5) / sqrt(0.55 + strength * 0.47));
  });
  const [
    frame,
    stance,
    face,
    neck,
    sail,
    tail,
    fluke,
    tuft,
    lean,
    cheek,
    mottle,
    slope,
    dye,
    contrast,
    ear,
    shape,
    tip,
    track,
    head,
    foot,
  ] = axes;
  const long = clip(0.7 * Math.log(L / D) + 0.6 * frame, -1, 1);
  const u = v * (0.63 + 0.37 * clip(0.32 * Math.log2(p.n) + 0.73 * sqrt(strength)));
  const swim = clip(p.fins * 0.74 + p.gills * 0.44 + 0.22 * fluke - 0.14 * stance);
  const support = clip(a.legs * 0.72 + p.stride * 0.46 + 0.46 * stance + 0.28 * p.grip - 0.49 * swim);
  const leg = u * clip(support + 0.22 * p.claw * (1 - swim)) * (7 + 3 * track + 3 * p.stride);
  const tall = clip(0.53 * Math.log(D / L) + 0.6 * neck + 0.22 * a.lift, -1, 1);
  const rx = 12 + u * (1.4 + 5.6 * long + 1.4 * shape + 1.9 * p.focus + 1.6 * p.scent),
    ry =
      10 +
      u *
        (-2 -
          2.55 * long +
          2 * stance +
          1.75 * p.shell +
          1.45 * p.adipose +
          1.7 * p.fiber +
          1.1 * p.molars -
          0.84 * p.focus);
  const rise = u * (3.2 + (tall < 0 ? 5.3 : 10) * tall + 1.15 * stance);
  const hr = clip(ry * 0.39 + 3.45 + 2.25 * head, 4.9, 9.5);
  const hx = rx * (0.4 + u * (0.43 + 0.18 * face)) + 0.18 * abs(rise);
  const hy = -rise;
  const tailLength = u * (3 + 6 * a.tail + 6 * tail + 4 * swim);
  const fan = clip(0.64 * swim + 0.48 * fluke + 0.24 * p.plume);
  const plume = clip(0.48 * sail + 0.48 * p.fur + 0.36 * p.scales + 0.36 * a.crest - 0.18);
  const hue =
    (a.hue + 70 * dye + 34 * states[12] - 29 * states[11] + 31 * states[15] + 19 * states[4] + 360) %
    360;
  const sat = clip(0.71 + 0.12 * contrast - 0.18 * p.shell, 0.42, 0.84);
  const accent = hue + (a.accent > 0.55 ? 1 : -1) * (37 + 108 * a.accent + 24 * cheek);
  const ink = color(hue + 28, 0.38, 0.135);
  const palette = [
    null,
    ink,
    color(hue + 18, sat * 0.66, 0.25),
    color(hue + 10, sat * 0.84, 0.365),
    color(hue, sat, 0.515),
    color(hue - 7, sat, 0.646),
    color(hue - 11, sat * 0.91, 0.765),
    color(hue - 22, 0.56, 0.9),
    color(accent + 11, 0.58, 0.31),
    color(accent, 0.78, 0.52),
    color(accent - 6, 0.85, 0.69),
    color(accent - 13, 0.88, 0.81),
    [255, 253, 231, 255],
    [25, 24, 44, 255],
    [255, 151, 135, 255],
    color(hue + 3, 0.35, 0.68),
    color(hue - 12, 0.44, 0.82),
    color(hue - 8, 0.5, 0.93),
  ];
  const traits = {
    p,
    a,
    tissues,
    v,
    u,
    bend,
    leg,
    rx,
    ry,
    rise,
    hr,
    hx,
    hy,
    tailLength,
    fan,
    plume,
    horn: clip(0.57 * ear + 0.28 * p.rigid + 0.21 * p.motion + 0.26 - 0.18 * swim),
    swim,
    palette,
    axes,
  };
  shapes.set(body, traits);
  return traits;
}
export function raster(body, phase = 0, pose = null) {
  const shapeData = morphology(body);
  const { p, a, tissues, u, v, bend, leg, hr, tailLength, fan, plume, horn, swim, palette, axes } =
    shapeData;
  pose ??= motionAt(mechanics(shapeData), phase, 0);
  const rx = shapeData.rx * pose.stretch,
    ry = shapeData.ry / Math.sqrt(pose.stretch);
  const hx = shapeData.hx * pose.stretch,
    hy = shapeData.hy + pose.head;
  const [
    frame,
    stance,
    face,
    neck,
    sail,
    tail,
    fluke,
    tuft,
    lean,
    cheek,
    mottle,
    slope,
    dye,
    contrast,
    ear,
    shape,
    tip,
    track,
    head,
    foot,
  ] = axes;
  const pixels = new Uint8Array(W * H);
  const cx = 65,
    cy = 49;
  function dot(x, y, c) {
    const i = round(x) + cx,
      j = round(y) + cy;
    if (i > 1 && j > 1 && i < W - 2 && j < H - 2) pixels[i + W * j] = c;
  }
  function oval(x, y, w, h, c) {
    w = max(0.55, w);
    h = max(0.55, h);
    for (let j = Math.ceil(y - h); j <= y + h; j++) {
      const dx = w * sqrt(max(0, 1 - ((j - y) / h) ** 2));
      for (let i = Math.ceil(x - dx); i <= x + dx; i++) dot(i, j, c);
    }
  }
  function sweep(x, y, X, Y, tx, ty, r, b, e, c) {
    const steps = Math.ceil(1.6 * (hypot(X - x, Y - y) + hypot(tx - X, ty - Y))) + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        l = (1 - t) ** 2,
        m = 2 * t * (1 - t),
        n = t * t,
        w = r * l + b * m + e * n;
      oval(x * l + X * m + tx * n, y * l + Y * m + ty * n, w, w, c);
    }
  }
  const spine = (x) =>
    u * (ry * (0.21 * bend * x + 0.26 * lean * (1 - x * x)) + 0.24 * hy * x * clip(x));
  const rows = [];
  for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
    const t = x / rx;
    let weight = 0,
      offset = 0,
      bulk = 0;
    for (const cell of tissues) {
      const f = cell.m * Math.exp(-((t - cell.x * 2) ** 2) * 4);
      offset += cell.y * f;
      bulk += cell.h * f;
      weight += f;
    }
    const mid = spine(t) + pose.roll - pose.flex(t) + ry * clip(offset / (0.22 + weight), -0.24, 0.24);
    const size =
      ry *
      pose.compress(t) *
      (1 + 0.16 * shape * t + 0.11 * frame * cos(PI * t) + (0.17 * bulk) / (0.2 + weight) - 0.08);
    const rad = size * sqrt(max(0, 1 - abs(t) ** (2 + u * 0.55 * foot)));
    rows.push({ x, mid, rad });
  }
  const at = (t) => rows[round(clip(t * 0.5 + 0.5) * (rows.length - 1))];
  const rump = at(-0.66),
    ax = rump.x,
    ay = rump.mid - 0.14 * ry;
  const tx = ax - 4 - tailLength,
    ty = ay + u * (11 * tuft - 4 * tail + pose.tail);
  const hook = ay + u * (9 * lean + 4 * fluke - 2 + pose.base);
  if (tailLength > 1.4) {
    const base = ry * (0.28 + 0.25 * swim + 0.12 * shape);
    const thick = 1.1 + 1.7 * fan + 1.6 * p.fur;
    sweep(ax, ay, tx + 3, hook, tx, ty, base, thick, 0.73 + 1.2 * fan, 3);
    sweep(ax, ay - 1, tx + 3, hook - 1, tx, ty - 1, base * 0.7, thick * 0.68, 0.6, 5);
    if (fan > 0.2 || p.fur > 0.35) {
      const count = 1 + round(3 * fan + 1.2 * p.fur),
        r = clip(1 + fan + p.fur, 0.8, 2.4);
      for (let j = 0; j < count; j++) {
        const q = j / (count - 1 || 1) - 0.5;
        sweep(
          tx + 1,
          ty,
          tx - 2,
          ty + q * 6,
          tx - 3 - 4 * fan + q * lean * 5,
          ty + q * (5 + 10 * fan) * pose.fan + 0.3 * pose.tail,
          r,
          r + 1,
          0.55,
          j === 0 ? 10 : j === count - 1 ? 8 : 9,
        );
      }
    } else if (tip > 0.3) oval(tx, ty, 1.5 + tip * 1.4, 1.3 + tip, 9);
  }
  const { stations } = pose.rig;
  const floor = max(...rows.map((t) => t.mid + t.rad)) - pose.roll;
  function supports(front) {
    if (leg < 0.9) return;
    for (let j = 0; j < stations; j++) {
      const q = stations === 1 ? 0.13 : mix(-0.55, 0.54, j / (stations - 1));
      const root = at(q);
      const x = root.x + (front ? -1 : 1),
        y = root.mid + root.rad * (front ? 0.37 : 0.09);
      const { knee, kneeY, endX, endY } = joint(pose, j, front, q, x, y, floor);
      const r = clip(ry * 0.185 + foot * 0.83 + 0.87 * p.grip + 0.56 * p.claw, 1.3, 3.25);
      const c = front ? 3 : 2;
      sweep(x, y, knee, kneeY - 1, knee, kneeY, r * 1.42, r, r * 0.79, c);
      sweep(knee, kneeY, knee, endY - 1, endX, endY, r * 0.8, r * 0.54, r * 0.66, c);
      if (front) sweep(x - 1, y, knee - 1, kneeY - 1, knee - 1, kneeY, r * 0.88, 0.54, 0.65, 4);
      oval(
        endX + 0.6,
        endY,
        r * 0.83 + 0.85,
        1.18 + 0.54 * p.grip,
        front ? (p.scales > 0.37 ? 8 : 3) : 2,
      );
      if (p.claw > 0.12) {
        const reach = 1.2 + 3.4 * p.claw,
          base = endX + 0.64 * r;
        for (let toe = 0; toe < 1 + round(1.4 * p.claw); toe++) {
          const x = base - toe * 1.5,
            y = endY - 0.75 * toe;
          sweep(x, y, x + reach, y - 1, x + 0.87 * reach, y + 1.2, 0.92, 0.71, 0.4, front ? 7 : 3);
        }
      }
      if (front) dot(endX + 1, endY - 1, p.grip > 0.32 ? 11 : 5);
    }
  }
  supports(false);
  const crest = u * plume * (6 + 5 * a.fringe);
  if (crest > 1.1) {
    const count = round(2 + clip(rx * 0.26 + 2 * tuft, 0, 5));
    for (let j = 0; j < count; j++) {
      const q = j / (count - 1),
        t = at(mix(-0.78, 0.54, q)),
        x = t.x,
        y = t.mid - t.rad;
      const h = crest * (0.39 + 0.61 * sin(q * 2.55 + 0.18));
      sweep(
        x,
        y + 2,
        x - 1 - 0.47 * h,
        y - h * 0.63,
        x - h * (0.45 + 0.53 * lean),
        y - h,
        2.5,
        1.3 + 1.4 * swim,
        0.44,
        8,
      );
      sweep(
        x,
        y + 1,
        x - 0.5 - 0.41 * h,
        y - h * 0.59,
        x - h * (0.45 + 0.53 * lean) + 0.6,
        y - h + 0.7,
        1.9,
        1 + swim,
        0.47,
        9,
      );
    }
  }
  const crown = u * horn * (6 + 5 * a.crest),
    brow = hx - 0.18 * hr;
  if (crown > 1.2) {
    for (const side of [1, -1]) {
      const X = brow + side * hr * 0.43,
        Y = hy - 0.52 * hr;
      sweep(
        X,
        Y,
        X + lean * crown * 0.6,
        Y - crown * 0.6,
        X + lean * crown - 2 + side * 1.3,
        Y - crown,
        2.8,
        1.8 + 1.55 * cheek,
        0.55,
        side === 1 ? 3 : 4,
      );
      if (side === -1)
        sweep(
          X,
          Y,
          X + lean * crown * 0.6,
          Y - crown * 0.49,
          X + lean * crown - 1.7,
          Y - crown + 1,
          1.4,
          1,
          0.55,
          10,
        );
    }
  }
  const nose = u * (2.05 + 1.82 * tip + 1.28 * p.enzyme + 1.9 * p.fangs + 3.4 * p.scent);
  const fw = hr * (1 + 0.18 * face),
    fh = hr * (1 - 0.18 * frame);
  const snout = hx + fw * 0.72 + nose,
    chin = hy + fh * (0.29 + 0.15 * cheek);
  const snoutR = clip(fh * (0.51 + 0.22 * p.molars + 0.18 * foot - 0.25 * tip), 1.94, 5.8);
  const half = Math.ceil(rx),
    extent = Math.ceil(max(rx, snout + snoutR, hx + fw)) + 2;
  const blend = (x, y, r) => max(x, y) + max(0, r - abs(x - y)) ** 2 / (4 * r);
  const neckBase = at(0.31),
    nx = neckBase.x,
    ny = neckBase.mid;
  const dx = hx - nx,
    dy = hy - ny,
    dd = dx * dx + dy * dy || 1;
  const skin = [];
  for (let x = -half; x <= extent; x++) {
    const row = rows[x + half];
    const edge = [];
    for (let y = -32; y < 25; y++) {
      let field = row && row.rad > 0 ? row.rad - abs(y - row.mid) : -10;
      const f = clip(((x - nx) * dx + (y - ny) * dy) / dd);
      const path = mix(0.63 * ry, hr * 0.71, f) - hypot(x - nx - f * dx, y - ny - f * dy);
      const skull = hr * (1 - hypot((x - hx) / fw, (y - hy) / fh));
      const jaw =
        snoutR * (1 - hypot((x - mix(hx, snout, 0.72)) / (snoutR + 0.41 * nose), (y - chin) / snoutR));
      const upper = blend(blend(path, skull, 2), jaw, 1.35);
      field = blend(field, upper - (1 - u) * 11, 3.1);
      if (field >= 0) edge.push(y);
    }
    if (edge.length) skin.push({ x, top: edge[0], bottom: edge.at(-1) });
  }
  const freq = 0.39 + 0.26 * a.grain + 0.18 * contrast;
  for (const [i, col] of skin.entries()) {
    const { x, top, bottom } = col;
    const flank = x / rx;
    const crestSlope = ((skin[i + 1] || col).top - (skin[i - 1] || col).top) * 0.5;
    for (let y = top; y <= bottom; y++) {
      const z = (y - top) / (bottom - top || 1);
      const glint = 0.09 * sin(x * 0.21 + lean * 2) + 0.095 * crestSlope - 0.13 * abs(flank + 0.28);
      const light = 1 - z + glint;
      let ink = light < 0.06 ? 2 : light < 0.23 ? 3 : light < 0.59 ? 4 : light < 0.83 ? 5 : 6;
      const stripe = cos(x * freq + y * 0.25 * lean + sin(y * 0.32 + track) * mottle + 3 * slope);
      const spot = sin(y * 0.91 + sin(x * 0.5) + frame * 2);
      const band = stripe + (0.55 + 0.55 * mottle) * spot;
      const mark = band > 1.51 - 0.71 * abs(mottle) - 0.23 * contrast && z < 0.69 && x < hx - hr * 0.57;
      if (u > 0.25 && mark) ink = light < 0.32 ? 8 : light < 0.68 ? 9 : 10;
      if (z > 0.71 + 0.09 * cheek + 0.045 * sin(x * 0.5 + lean) && y < bottom && u > 0.17)
        ink = z > 0.89 ? 15 : 16;
      if (y === top && light > 0.76 && stripe > -0.32) ink = 7;
      if (y === bottom) ink = 2;
      dot(x, y, ink);
    }
    if (p.shell > 0.13 && flank > -0.94 && flank < 0.54) {
      const width = 3 + round(4 * p.shell + 2 * a.grain);
      const ridge = 1 + round(4 * p.shell * (1 - flank * flank));
      const seam = i % width === 0;
      for (let y = 0; y <= ridge; y++) dot(x, top - y, seam ? 2 : y === ridge ? 7 : y === 0 ? 3 : 5);
    }
    if (p.fur > 0.18 && x < hx - hr * 0.57 && i % 3 === 1) {
      const len = 1 + 3 * p.fur * (0.63 + 0.37 * cos(i * 4));
      sweep(x, top + 1, x - 1, top, x - len, top - len * 0.73, 1.3, 0.95, 0.44, i % 2 ? 5 : 6);
    }
    if (p.scales > 0.24 && i % 4 === 2 && x < rx * 0.52) {
      const y = top + (bottom - top) * (0.39 + 0.12 * cos(i));
      dot(x, y, 3);
      dot(x - 1, y - 1, 6);
      dot(x + 1, y - 1, 5);
    }
  }
  supports(true);
  const finSize = u * clip(0.98 * swim + 0.54 * p.plume + 0.23 * fluke + 0.14 * sail);
  if (finSize > 0.13) {
    const t = at(0.1),
      x = t.x,
      y = t.mid;
    const len = finSize * (rx * 0.83 + 4) * (1 + pose.reach),
      spread = finSize * (5.6 + 4.5 * fluke) * pose.fan,
      angle = lean * 0.65 + pose.pitch;
    for (let j = 2; j >= 0; j--) {
      const end = x - len * (0.83 + 0.15 * j),
        edge = y + len * angle + (j - 1) * spread * 0.55;
      sweep(
        x,
        y,
        x - len * 0.36,
        y + (j - 1) * spread + 0.34 * len * angle,
        end,
        edge,
        2.2,
        2.5 + finSize,
        0.53,
        [5, 4, 2][j],
      );
      sweep(
        x,
        y,
        x - len * 0.41,
        y + (j - 1) * spread + 0.34 * len * angle,
        end + 0.6,
        edge,
        1.5,
        1.64,
        0.55,
        [10, 9, 8][j],
      );
    }
  }
  const ex = mix(4.3, hx + fw * (0.23 + 0.24 * p.focus - 0.11 * p.fiber), u),
    ey = mix(-0.6 + pose.head, hy - 0.11 * fh, u);
  const er = clip(2.18 + 0.68 * p.motion + 0.54 * p.focus + 0.44 * head + 0.42 * p.lowLight, 1.65, 3.14);
  if (cheek > 0.19 && u > 0.4) {
    sweep(ex, ey, ex - hr * 0.61, ey + 1.8, ex - hr * 1.28, ey - hr * 0.2, er, 2.21, 0.53, 3);
  }
  if (p.sensors > 0.008) {
    oval(ex, ey, er + 1.08, er + 1.22, 2);
    oval(ex + 0.2, ey + 0.38, er + 0.58, er + 0.74, 12);
    oval(ex + 0.78, ey + 0.38, er * (0.96 - 0.37 * p.focus), er + 0.12, 13);
    dot(ex + 0.81, ey + er - 0.2, 9);
    oval(ex + 0.18, ey - 0.61, er * 0.38, er * 0.42, 12);
  }
  if (u > 0.33 && nose > 1.75) {
    const x = snout - 0.21 * nose,
      y = chin + 0.18 * snoutR;
    oval(x, y - 1.7, 0.55 + 1.5 * p.scent, 0.55 + 0.86 * p.scent, 2);
    dot(x, y - 1.7, 1);
    sweep(x, y, x - 1, y + 1, x - 2.8, y + 0.31, 0.52, 0.56, 0.45, 2);
    if (p.molars > 0.22) oval(x - 2.1, y + 1, 1.1 * p.molars + 0.64, 0.84, 7);
    if (p.fangs > 0.15)
      for (let tooth = 0; tooth < 1 + round(1.7 * p.fangs); tooth++) {
        const base = x - 1.2 - tooth * 1.9;
        sweep(
          base,
          y + 0.4,
          base + 0.45,
          y + 1,
          base - 0.5,
          y + 1 + p.fangs * (3.6 - 0.81 * tooth),
          0.93,
          0.67,
          0.36,
          12,
        );
      }
  } else {
    oval(ex - 2.4, ey + er + 1.3, 1.47, 0.81, 14);
    dot(ex + 2, ey + er + 1.1, 2);
    dot(ex + 3, ey + er + 0.8, 2);
  }
  const start = cy * W + cx;
  const seen = new Uint8Array(W * H),
    queue = [start];
  seen[start] = 1;
  for (const i of queue)
    for (const d of neighbors) {
      if (pixels[i + d] && !seen[i + d]) {
        seen[i + d] = 1;
        queue.push(i + d);
      }
    }
  const data = new Uint8ClampedArray(W * H * 4);
  let left = W,
    right = 0,
    top = H,
    bottom = 0;
  for (const i of queue) {
    if (seen[i] === 1)
      for (let j = 0; j < 4; j++) {
        const n = i + neighbors[j];
        if (!seen[n]) {
          seen[n] = 2;
          queue.push(n);
        }
      }
    const ink = seen[i] === 1 ? pixels[i] : 1;
    if (!ink) continue;
    const x = i % W,
      y = Math.floor(i / W);
    left = min(left, x);
    right = max(right, x);
    top = min(top, y);
    bottom = max(bottom, y);
    data.set(palette[ink], i * 4);
  }
  return { data, left, top, right, bottom, width: W, height: H };
}
function imageOf({ data }, { left, top, right, bottom }) {
  const el = document.createElement('canvas');
  el.width = right - left + 1;
  el.height = bottom - top + 1;
  el.getContext('2d').putImageData(new ImageData(data, W, H), -left, -top);
  return el;
}
function still(body) {
  if (!cache.has(body)) {
    const frame = raster(body);
    const { left, top, right, bottom } = frame;
    const pixels = max(right - left + 1, (bottom - top + 1) * 0.89);
    cache.set(body, { img: imageOf(frame, frame), pixels, left, top, right, bottom, x: 0, y: 0 });
  }
  return cache.get(body);
}
export function creature(body) {
  return still(body).img;
}
const tracks = new WeakMap();
export function movingSprite(animal, water, travel, clock, span) {
  const body = animal.body;
  let state = tracks.get(animal);
  if (!state) {
    const shape = morphology(body);
    state = {
      travel,
      clock,
      phase: (animal.phase / (2 * PI)) % 1,
      depth: +water,
      neutral: still(body),
      rigs: Array.from({ length: 5 }, (_, i) => mechanics(shape, i / 4)),
      images: new Map(),
    };
    tracks.set(animal, state);
  }
  state.depth = immersion(state.depth, water, clock - state.clock);
  const level = round(state.depth * 4),
    rig = state.rigs[level];
  const { pixels, left, top, right, bottom } = state.neutral;
  const phase = advance(state, travel, clock, span, rig, pixels, animal.g.rhythm);
  if (animal.asleep || animal.velocity <= 0.025 || animal.pace <= 0.04) {
    return { img: state.neutral.img, pixels, x: 0, y: 0, depth: state.depth };
  }
  const count = 12 + 2 * rig.stations;
  const index = round(phase * count) % count,
    key = index + 32 * level;
  let sample = state.images.get(key);
  if (!sample) {
    const pose = motionAt(rig, index / count);
    const frame = raster(body, index / count, pose);
    const img = imageOf(frame, frame);
    const x = 0.5 * (frame.left + frame.right - left - right);
    const y = (frame.bottom - bottom) * 0.95 + (frame.top - top) * 0.05 + pose.float;
    sample = { img, pixels, x, y };
    if (level === 0 || level === 4) state.images.set(key, sample);
  }
  return { ...sample, depth: state.depth };
}
export function portrait(body) {
  const img = creature(body),
    el = document.createElement('canvas');
  el.width = el.height = 180;
  const ctx = el.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const k = 159 / Math.max(img.width, img.height);
  ctx.drawImage(
    img,
    (180 - img.width * k) / 2,
    (180 - img.height * k) / 2,
    img.width * k,
    img.height * k,
  );
  return el;
}
