import { buildTree, branchingTree } from './canopy.mjs';
import { paintWeather, shake } from './weather.mjs';
import { CombatView, paintCombat, drawAction } from './combat.mjs';
import { illumination } from './daylight.mjs';
import { wooded, colors, wet as aquatic } from './habitat.mjs';
import { maturity } from './behavior.mjs';
import { creature, movingSprite } from './creature.mjs';
import { random, clamp } from './sim.mjs';
const sin = Math.sin,
  cos = Math.cos,
  pi = Math.PI,
  H = 0.61,
  V = Math.sqrt(1 - H * H);
function canvas(w, h = w) {
  let el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}
function tint(color, f) {
  let n = parseInt(color, 16);
  return (
    '#' +
    [n >> 16, (n >> 8) & 255, n & 255]
      .map((v) =>
        Math.min(255, Math.round(v * f))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function face(c, points, color) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 0.55;
  c.strokeStyle = color;
  c.stroke();
}
function sprite(kind, angle, variant = 0, pose = 0, season = 0) {
  let tree = kind === 'pine' || kind === 'oak' || branchingTree(kind),
    size = tree ? 380 : 216;
  let el = canvas(size),
    c = el.getContext('2d'),
    A = cos(angle),
    B = sin(angle);
  let blocks = new Map(),
    r = random(3287 + variant * 18),
    unit = tree ? 13 : kind === 'fruit' ? 8 : 15;
  function box(x, y, z, w, h, d, color) {
    for (let i = x; i < x + w; i++)
      for (let j = y; j < y + h; j++)
        for (let k = z; k < z + d; k++) {
          blocks.set([i, j, k].join(), { i, j, k, color });
        }
  }
  if (branchingTree(kind)) buildTree(kind, variant, season, r, box, tint);
  else if (kind === 'crop') {
    for (let k = 0; k < 3; k++) {
      const x = k * 3 - 3,
        z = k % 2 ? 2 : 0;
      if (variant === 5) {
        box(x, 0, z, 1, 4 + k, 1, '909840');
        box(x, 3 + k, z, 2, 3, 1, 'f4ac32');
        box(x, 5 + k, z, 1, 2, 1, 'ffe68c');
      } else if (variant === 6) {
        box(x, 0, z, 3, 2, 2, 'db7438');
        box(x + 1, 2, z, 1, 3, 1, '699f30');
        box(x, 3, z, 3, 1, 1, 'b6dd44');
      } else if (variant === 7) {
        box(x, 0, z, 1, 2 + k, 1, 'ffe8af');
        box(x - 1, 2 + k, z - 1, 3, 1, 3, 'a5435a');
        box(x, 3 + k, z, 2, 1, 2, 'fc8796');
        box(x, 3 + k, z, 1, 1, 1, 'fff1cf');
      } else {
        box(x, 0, z, 1, 3 + k, 1, '327848');
        box(x - 1, 3 + k, z - 1, 3, 2, 3, 'ac29c7');
        box(x, 5 + k, z, 1, 1, 1, 'ffaeff');
      }
    }
  } else if (kind === 'cactus') {
    box(-1, 0, -1, 3, 10, 3, '349261');
    box(-3, 4, 0, 7, 2, 2, '3cab5f');
    box(-4, 4, 0, 2, 4, 2, '429a44');
    box(3, 4, 0, 2, 5, 2, '66a343');
    box(0, 10, 0, 2, 1, 2, 'f7725c');
  } else if (kind === 'palm') {
    box(-1, 0, -1, 2, 9, 2, 'a37438');
    for (let a = 0; a < 6; a++) {
      const angle = (a * pi) / 3;
      for (let k = 0; k <= 5; k++) {
        const x = Math.round(k * cos(angle)),
          z = Math.round(k * sin(angle));
        box(
          x - 1,
          9 - Math.floor((k * k) / 9),
          z - 1,
          k < 5 ? 3 : 2,
          1,
          k < 5 ? 3 : 2,
          a % 2 ? '51b553' : '208965',
        );
      }
    }
    box(0, 7, 1, 2, 2, 1, 'cf7736');
  } else if (kind === 'fruit') {
    const h = [5, 11, 17][variant];
    box(-1, 0, -1, 2, h, 2, '885434');
    for (let j = -5; j <= 5; j++)
      for (let k = -4; k <= 4; k++) {
        let rise = Math.round(5 - Math.hypot(j, k));
        if (rise > 0) box(j, h - 3, k, 1, rise + 1, 1, r() < 0.52 ? '62ac26' : '32863d');
      }
    if (pose)
      for (const [x, y, z] of [
        [-4, h - 1, 2],
        [1, h + 1, 2],
        [3, h - 2, -2],
      ]) {
        box(x, y, z, 3, 3, 3, 'f63033');
        box(x, y + 2, z + 2, 1, 1, 1, 'ffc06c');
        box(x + 1, y + 3, z, 1, 1, 1, '433623');
      }
  } else if (tree) {
    box(-1, 0, -1, 2, 12, 2, '865030');
    let pine = kind === 'pine';
    let colors = pine
      ? ['28754b', '329352', '227356', '438d38', '237958']
      : season === 2
        ? ['e57a22', 'f6ac23', 'c44722', 'ed9932', 'cb6b21']
        : ['8cc638', '61aa37', '9bcc39', '579c2f', '7db930'];
    let radii = pine ? [5, 5, 4, 3, 4, 4, 3, 2, 3, 3, 2, 2, 1, 1] : [3, 5, 6, 6, 6, 6, 5, 5, 4, 2];
    radii.forEach((rad, y) => {
      for (let x = -rad; x < rad; x++)
        for (let z = -rad; z < rad; z++) {
          if (
            Math.hypot(x + 0.5, z + 0.5) > rad + 0.15 ||
            (rad > 2 && Math.hypot(x + 0.5, z + 0.5) > rad - 0.8 && r() < 0.2)
          )
            continue;
          let f = 0.84 + y * 0.024 + Math.floor(r() * 4) * 0.043;
          box(x, y + 3, z, 1, 1, 1, tint(colors[variant], f).slice(1));
        }
    });
  } else if (kind === 'rock') {
    for (let x = -4; x < 4; x++)
      for (let z = -3; z < 3; z++) {
        let h = Math.floor(4.6 - ((x + 0.5) ** 2 + (z + 0.5) ** 2) * 0.24 + r());
        if (h > 0) box(x, 0, z, 1, h, 1, ['999994', 'a5a599', '919899'][variant % 3]);
      }
  } else if (kind === 'bush') {
    for (let x = -3; x < 3; x++)
      for (let z = -3; z < 3; z++) {
        let h = Math.floor(4.5 - ((x + 0.5) ** 2 + (z + 0.5) ** 2) * 0.39 + r());
        if (h > 0) {
          box(x, 0, z, 1, h, 1, r() < 0.45 ? '449134' : '57a629');
          if (r() < 0.16) box(x, h, z, 1, 1, 1, variant % 2 ? 'ff5754' : 'ffd450');
        }
      }
  } else {
    let food = kind === 'food',
      colors = ['fff8d8', 'ffbc25', 'ff8176', 'c595ff'];
    for (let j = 0; j < 6; j++) {
      let x = Math.floor(r() * 6) - 3,
        z = Math.floor(r() * 6) - 3,
        h = Math.floor(r() * 4) + 1;
      box(x, 0, z, 1, h, 1, j % 2 ? '68aa25' : '42902c');
      if (!food && j % 2) box(x, h, z, 1, 1, 1, colors[variant % 4]);
      if (food && j % 2) box(x, h, z, 1, 1, 1, 'b7df39');
    }
  }
  const project = (x, y, z) => [
    size / 2 + unit * (x * A - z * B),
    size * (tree ? 0.78 : kind === 'fruit' ? 0.82 : 0.68) + unit * ((x * B + z * A) * H - y * V),
  ];
  let voxels = Array.from(blocks.values());
  const depth = (b) => (b.i * B + b.k * A) * V + b.j * H;
  voxels.sort((a, b) => depth(a) - depth(b));
  for (let { i, j, k, color } of voxels) {
    let dx = B > 0 ? 1 : -1,
      dz = A > 0 ? 1 : -1;
    let p = (x, y, z) => project(i + x, j + y, k + z);
    let x = dx > 0 ? 1 : 0,
      z = dz > 0 ? 1 : 0;
    let exposed = !blocks.has([i, j + 1, k].join());
    if (season === 3 && exposed && (tree || kind === 'bush' || kind === 'rock')) color = 'eaf6ff';
    const shade = (f) => tint(color, f);
    if (!blocks.has([i + dx, j, k].join()))
      face(c, [p(x, 0, 0), p(x, 1, 0), p(x, 1, 1), p(x, 0, 1)], shade(0.79 - 0.16 * dx * A));
    if (!blocks.has([i, j, k + dz].join()))
      face(c, [p(0, 0, z), p(1, 0, z), p(1, 1, z), p(0, 1, z)], shade(0.79 + 0.16 * dz * B));
    if (exposed) face(c, [p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], shade(1.05));
  }
  return el;
}
const sprites = new Map();
export function model(kind, angle, variant, pose = 0, s = 0) {
  angle = Math.round((((angle % (2 * pi)) + 2 * pi) % (2 * pi)) * 1000) / 1000;
  let key = [kind, angle, variant, pose, s].join();
  if (!sprites.has(key)) {
    if (sprites.size >= 160) sprites.delete(sprites.keys().next().value);
    sprites.set(key, sprite(kind, angle, variant, pose, s));
  }
  return sprites.get(key);
}
function marker(c, x, y, color, ill) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, 10, 0, pi * 2);
  c.fill();
  c.strokeStyle = '#ffffffb0';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = 'white';
  if (ill === 'birth') {
    c.beginPath();
    c.moveTo(0, 5.8);
    c.bezierCurveTo(-12, -2, -3.9, -9, 0, -4.1);
    c.bezierCurveTo(3.9, -9, 12, -2, 0, 5.8);
    c.fill();
  } else if (ill === 'sleep' || ill === 'cold') {
    c.font = 'bold 13px Inter';
    c.textAlign = 'center';
    c.fillText(ill === 'sleep' ? 'Z' : 'H', 0, 4);
  } else if (ill) {
    c.fillRect(-5, -1.5, 10, 3);
    c.fillRect(-1.5, -5, 3, 10);
  } else {
    c.beginPath();
    c.arc(0, -1, 5.6, 0, pi * 2);
    c.fill();
    c.fillRect(-3, 1, 6, 5);
    c.fillStyle = color;
    for (let d of [-2.2, 2.2]) {
      c.beginPath();
      c.arc(d, -1, 1.5, 0, pi * 2);
      c.fill();
    }
    c.fillRect(-0.5, 4, 1, 2);
  }
  c.restore();
}
function drawRefuge(c, s, highlight) {
  const cave = s.kind === 'Cave',
    pool = s.kind === 'Rock pool';
  const base = pool ? '487c89' : cave ? '787775' : '88603d';
  c.fillStyle = '#21372a66';
  c.beginPath();
  c.ellipse(0, 0, 1.16, 0.57, 0, 0, pi * 2);
  c.fill();
  function stone(x, y, w, h, f) {
    const d = 0.15;
    faceBlock(
      [
        [x, y],
        [x + w, y],
        [x + w, y - h],
        [x, y - h],
      ],
      f,
    );
    faceBlock(
      [
        [x, y - h],
        [x + d, y - h - d],
        [x + w + d, y - h - d],
        [x + w, y - h],
      ],
      f * 1.33,
    );
    faceBlock(
      [
        [x + w, y - h],
        [x + w + d, y - h - d],
        [x + w + d, y - d],
        [x + w, y],
      ],
      f * 0.7,
    );
  }
  function faceBlock(points, f) {
    c.fillStyle = tint(base, f);
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  c.fillStyle = pool ? '#134669' : '#252329';
  c.beginPath();
  c.ellipse(0, -0.17, 0.74, cave ? 0.7 : 0.42, 0, 0, pi * 2);
  c.fill();
  const h = cave ? 1 : 0.61;
  for (const dir of [-1, 1]) {
    stone(dir * 0.71 - 0.21, 0.11, 0.41, h * 0.62, 0.86);
    stone(dir * 0.59 - 0.22, -h * 0.48, 0.39, h * 0.39, 1.04);
    stone(dir * 0.92 - 0.16, 0.19, 0.33, 0.34, 0.96);
  }
  stone(-0.57, -h * 0.73, 1.1, 0.29, 0.93);
  if (cave) stone(-0.32, -1.02, 0.66, 0.19, 1.05);
  if (!cave && !pool) {
    c.fillStyle = '#8ac452';
    c.fillRect(-0.45, -0.83, 0.76, 0.1);
  }
  if (highlight) {
    c.strokeStyle = s.occupants.length >= s.capacity ? '#ffc26d' : '#aaffde';
    c.lineWidth = 0.055;
    c.beginPath();
    c.ellipse(0, 0, 1.12, 0.55, 0, 0, pi * 2);
    c.stroke();
    for (let i = 0; i < s.capacity; i++) {
      c.fillStyle = i < s.occupants.length ? '#ffcc76' : '#e7fff4';
      c.beginPath();
      c.arc((i - (s.capacity - 1) / 2) * 0.31, -h - 0.61, 0.102, 0, 2 * pi);
      c.fill();
    }
  }
}
export class View {
  constructor(el) {
    this.combat = new CombatView();
    this.el = el;
    this.c = el.getContext('2d', { alpha: false });
    this.reset();
    this.scenery = [];
    this.hits = [];
  }
  reset() {
    this.x = 0;
    this.z = 0;
    this.angle = pi / 6;
    this.zoom = 0.88;
    this.bg = null;
  }
  resize() {
    let scale = Math.min(1.65, devicePixelRatio || 1);
    this.el.width = innerWidth * scale;
    this.el.height = innerHeight * scale;
    this.c.setTransform(scale, 0, 0, scale, 0, 0);
    this.scale = scale;
    this.bg = null;
  }
  pan(dx, dy) {
    const { halfWidth: XMAX, halfDepth: ZMAX } = this.landscape;
    this.x = clamp(
      this.x - (dx * cos(this.angle) + (dy * sin(this.angle)) / H) / this.unit,
      -XMAX,
      XMAX,
    );
    this.z = clamp(
      this.z - (-dx * sin(this.angle) + (dy * cos(this.angle)) / H) / this.unit,
      -ZMAX,
      ZMAX,
    );
    this.bg = null;
  }
  project(x, z) {
    let a = this.angle,
      u = this.unit;
    return [
      innerWidth / 2 + u * ((x - this.x) * cos(a) - (z - this.z) * sin(a)),
      innerHeight / 2 -
        u * V * (this.landscape.elevation(x, z) - this.cameraElevation) +
        u * H * ((z - this.z) * cos(a) + (x - this.x) * sin(a)),
    ];
  }
  background(w) {
    const { halfWidth: XMAX, halfDepth: ZMAX } = w.landscape;
    const u = (this.unit = clamp(Math.max(innerWidth / 47, innerHeight / 29), 19, 65) * this.zoom);
    const r = random(w.seed ^ 56789),
      s = w.season;
    this.cameraElevation = w.landscape.elevation(this.x, this.z);
    let bg = (this.bg = canvas(this.el.width, this.el.height)),
      c = bg.getContext('2d');
    c.scale(this.scale, this.scale);
    this.still = [];
    this.waves = [];
    const ground = [
      ['95ce50', 'a7ca52', 'baae58', '93b666'][s],
      ['71aa4c', '71a344', '9f9540', '73934b'][s],
      '41ccce',
      'edbc67',
      'c5e3f0',
      '429c61',
      'f6de98',
      '3e9ecb',
      ...colors.slice(8).map((color) => color.slice(1)),
    ];
    let floor = '355956';
    c.fillStyle = '#' + floor;
    c.fillRect(0, 0, innerWidth, innerHeight);
    const pt = (x, z, h = 0) => {
      let p = this.project(x, z);
      p[1] -= h * u * V;
      return p;
    };
    const tile = (x, z, size, h, col) =>
      face(c, [pt(x, z, h), pt(x + size, z, h), pt(x + size, z + size, h), pt(x, z + size, h)], col);
    let visible = (x, y, m) => x >= -m && y >= -m && x < innerWidth + m && y < innerHeight + m;
    const wet = (x, z) => aquatic(w.landscape.biome(x + 0.5, z + 0.5));
    const horizon = Math.hypot(innerWidth, innerHeight / H) / (2 * u) + 19;

    for (let i = -XMAX; i < XMAX; i++)
      for (let j = -ZMAX; j < ZMAX; j++) {
        let x = sin(this.angle) > 0 ? i : -i - 1,
          z = cos(this.angle) > 0 ? j : -j - 1;
        if (Math.abs(x - this.x) > horizon || Math.abs(z - this.z) > horizon) continue;
        let [a, b] = pt(x, z);
        if (!visible(a, b, u * 3)) continue;
        let pool = wet(x, z);

        const cell = w.landscape.at(x, z),
          habitat = cell.home;
        const slope = w.landscape.at(x - 1, z).height - w.landscape.at(x + 1, z).height;
        const relief = w.landscape.at(x, z - 1).height - w.landscape.at(x, z + 1).height;
        let f = 0.97 + 0.055 * sin(x * 0.5 + z * 0.24) + 0.033 * cos(z * 0.72) + 0.075 * r();
        let color = ground[habitat];
        if (habitat === 7) color = cell.waterLevel > 2.3 ? '308dc3' : '46c5d7';
        if (habitat === 3) f += 0.05 * cos(x * 0.4 + z * 0.53);
        if ((habitat === 4 && s === 3) || cell.snow > 0.22) color = 'e1f3fc';
        if (habitat === 8)
          color = cell.altitude > 0.91 ? 'dae6ed' : cell.altitude > 0.81 ? 'b8babc' : '8a9185';
        if (cell.dust > 0.21 || (w.climate === 2 && habitat < 2)) color = 'c6a561';
        if (w.climate === 3 && habitat === 0) color = 'a5c487';
        if (habitat === 15)
          color = cell.height > 7.2 ? 'ebf3f4' : cell.height > 5.9 ? 'aba69f' : '847c70';
        if (cell.rim > 0.13) color = 'a36741';
        if (cell.crater > 0.12) color = cell.crater > 1.9 ? '3d2d2a' : '73402b';
        if (cell.fracture > 0.48) color = '281e20';
        const h = 0;
        if (wooded(habitat)) f *= 0.93;
        f *= clamp(1 + 0.28 * slope + 0.21 * relief + cell.texture * 0.06, 0.63, 1.31);
        tile(x, z, 1, h, tint(color, f));
        if (cell.fracture > 0.28 || cell.crater > 1.45) {
          c.strokeStyle = cell.crater > 1.45 ? '#231619' : '#5c3827';
          c.lineWidth = Math.max(1, u * 0.075);
          c.beginPath();
          c.moveTo(...pt(x, z + 0.25));
          c.lineTo(...pt(x + 0.47, z + 0.5 + cell.texture * 0.19));
          c.lineTo(...pt(x + 0.72, z + 0.36));
          c.lineTo(...pt(x + 1, z + 0.69));
          c.stroke();
        }
        for (let k = 0; k < (u < 16 ? 0 : 2); k++)
          tile(
            x + r() * 0.82,
            z + r() * 0.82,
            0.07 + 0.12 * r(),
            h,
            tint(color, f * (r() < 0.5 ? 0.93 : 1.08)),
          );
        if (pool && r() < 0.58) this.waves.push([a, b + u * 0.45, r() * 6]);
      }
    for (let o of w.scenery) {
      if (o.hidden) continue;
      let [a, b] = pt(o.x, o.z);
      if (!visible(a, b, u * 10)) continue;
      let width = o.size * u * (o.kind === 'palm' ? 0.79 : o.kind === 'yucca' ? 0.69 : 1);
      const foliage =
        o.home === 4 || o.home === 15 || (o.home === 12 && s === 3)
          ? 3
          : [1, 12, 14].includes(o.home) && s === 2
            ? 2
            : 0;
      let img = model(o.kind, this.angle % (pi / 2), o.variant, 0, foliage);
      if (s === 3 && o.kind === 'flower') continue;
      this.still.push({ a, b, img, width, tree: o.tree });
      c.save();
      c.translate(a, b);
      c.scale(width, width);
      if (o.tree) {
        c.fillStyle = '#123d353e';
        c.beginPath();
        c.moveTo(-0.11, 0);
        c.lineTo(0.02, 0.08);
        c.lineTo(0.47, 0.2);
        c.lineTo(0.65, 0.1);
        c.lineTo(0.47, -0.03);
        c.lineTo(0.1, -0.1);
        c.fill();
      }
      c.beginPath();
      c.ellipse(0.035, 0.005, 0.24, 0.108, 0, 0, pi * 2);
      c.fillStyle = '#193c302e';
      c.fill();
      c.restore();
    }
    this.key = [s, w.climate, w.landscape.revision].join();
  }
  draw(w, clock, selected, alpha, speed = 1, steady = false, dt = 0) {
    const hour = (w.hour + alpha * 2) % 24;
    this.shade = illumination(this.shade ?? 0, hour, w.season, speed, steady, dt);
    if (this.landscape !== w.landscape) {
      this.landscape = w.landscape;
      this.bg = null;
    }
    if (!this.bg || this.key !== [w.season, w.climate, w.landscape.revision].join()) this.background(w);
    let c = this.c,
      u = this.unit;
    shake(this, w, clock);
    c.drawImage(this.bg, 0, 0, innerWidth, innerHeight);
    if (w.barrier) {
      c.save();
      c.beginPath();
      c.moveTo(...this.project(6, -w.landscape.halfDepth));
      c.lineTo(...this.project(6, w.landscape.halfDepth));
      c.strokeStyle = '#222b29b0';
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = '#ffdd9c';
      c.setLineDash([9, 5]);
      c.lineWidth = 3;
      c.stroke();
      c.restore();
    }
    for (let [x, y, p] of this.waves) {
      c.fillStyle = 'rgba(241,255,255,' + (0.4 + 0.35 * sin(clock * 2 + p)) + ')';
      c.fillRect(x + sin(clock + p) * u * 0.22, y, u * 0.39, u * 0.045);
    }
    let list = this.still.slice(),
      markers = [],
      actions = [];
    this.hits = [];
    for (const fruit of w.fruits) {
      if (aquatic(fruit.home) || fruit.recoverAt > w.day || w.landscape.at(fruit.x, fruit.z).scar > 0.5)
        continue;
      const [a, b] = this.project(fruit.x, fruit.z);
      if (selected === fruit) {
        c.strokeStyle = '#ffffad';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(a, b, u * 0.78, u * 0.78 * H, 0, 0, pi * 2);
        c.stroke();
      }
      if (a < -u * 3 || b < -u * 3 || a > innerWidth + u * 3 || b > innerHeight + u * 3) continue;
      const width = u * 2.82;
      c.fillStyle = '#213d3245';
      c.beginPath();
      c.ellipse(a + 0.1 * u, b, width * 0.21, width * 0.1, 0, 0, pi * 2);
      c.fill();
      const lift = (fruit.height - fruit.initialHeight) * u * 0.8;
      if (lift) {
        c.fillStyle = '#674627';
        c.fillRect(a - u * 0.065, b - lift, u * 0.13, lift);
      }
      list.push({
        a,
        b: b - lift,
        width,
        img: model('fruit', 0.53, fruit.tier, Number(fruit.food)),
        fruit: true,
      });
      if (fruit.food)
        this.hits.push({ a, b: b - fruit.height * u * 0.8, animal: fruit, r: Math.max(11, u * 0.42) });
    }
    for (const corpse of w.carrion) {
      let a = corpse.source;
      let [x, y] = this.project(corpse.x, corpse.z);
      if (a === selected) {
        const r = u * a.p.reach + 8;
        c.strokeStyle = '#ffffad';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(x, y, r, r * H, 0, 0, pi * 2);
        c.stroke();
      }
      const width = u * a.p.look.span;
      if (a === selected) {
        c.strokeStyle = '#ffffad';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(x, y, width * 0.64 + 5, width * 0.38 + 4, 0, 0, pi * 2);
        c.stroke();
      }
      list.push({
        a: x,
        b: y,
        width,
        img: creature(a.body),
        dead: corpse,
        effect: this.combat.effect(a, clock),
      });
      this.hits.push({ a: x, b: y - width * 0.18, animal: a, r: Math.max(12, width * 0.48) });
      markers.push({ x, y: y - width * 0.52 - 7, animal: a, color: a.killer ? '#d94432' : '#37403e' });
    }
    for (let p of w.plants)
      if (p.food) {
        let [a, b] = this.project(p.x, p.z);
        if (a < -u || b < -u || a > innerWidth + u || b > innerHeight + u) continue;
        this.hits.push({
          a,
          b: b + (p.kind === 4 ? 0.16 : -0.16) * u,
          r: Math.max(7, u * 0.36),
          animal: p,
        });
        if (aquatic(p.home)) {
          c.fillStyle = '#2b9362';
          c.beginPath();
          c.ellipse(a, b + u * 0.2, u * 0.28, u * 0.14, 0, 0, pi * 2);
          c.fill();
          c.fillStyle = '#aae34c';
          c.beginPath();
          c.ellipse(a - u * 0.02, b + u * 0.15, u * 0.24, u * 0.1, 0, 0, pi * 2);
          c.fill();
          c.fillStyle = '#fff1ab';
          c.fillRect(a - u * 0.08, b + u * 0.06, u * 0.12, u * 0.1);
        } else if (p.kind >= 5)
          list.push({ a, b, img: model('crop', this.angle % (pi / 2), p.kind), width: u * 1.33 });
        else
          list.push({
            a,
            b,
            img: model(p.home === 3 ? 'cactus' : 'food', this.angle % (pi / 2), 2),
            width: u * (p.home === 3 ? 1.24 : 1.51),
          });
      }
    for (const site of w.shelters) {
      if (site.buried) continue;
      const [x, y] = this.project(site.x, site.z);
      if (x < -3 * u || y < -3 * u || x > innerWidth + 3 * u || y > innerHeight + 3 * u) continue;
      const scale = u * site.radius;
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      drawRefuge(c, site, site === selected || this.layer === 'Habitats' || this.layer === 'Life');
      c.restore();
      this.hits.push({ a: x, b: y - scale * 0.52, r: Math.max(10, scale * 0.68), animal: site });
    }
    for (let animal of w.animals) {
      const x = animal.x * alpha + (animal.prevX ?? animal.x) * (1 - alpha),
        z = animal.z * alpha + (animal.prevZ ?? animal.z) * (1 - alpha);
      let [a, b] = this.project(x, z);
      const phase =
        animal.prevPhase === undefined
          ? animal.phase
          : animal.prevPhase * (1 - alpha) + animal.phase * alpha;
      const arc = animal.heading - (animal.prevHeading ?? animal.heading);
      const angle = animal.heading + this.angle - (1 - alpha) * Math.atan2(sin(arc), cos(arc));
      const span = animal.p.look.span * u * (0.64 + 0.36 * maturity(animal));
      if (a < -span || b < -span || a > innerWidth + span || b > innerHeight + span) continue;
      const wet = aquatic(w.landscape.biome(x, z));
      const scale = span / u,
        travel = phase / (4 + 1.9 * animal.g.rhythm);
      const pose = movingSprite(animal, wet, travel, clock, scale);
      if (pose.depth > 0) {
        b += u * 0.22 * pose.depth;
        c.globalAlpha = pose.depth;
        c.strokeStyle = '#e3fffbaf';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(a, b, span * 0.68, span * (0.22 + 0.03 * cos(phase)), 0, 0.32, 2.91);
        c.stroke();
        c.globalAlpha = 1;
      }
      const img = pose.img,
        k = span / pose.pixels;
      const breathing = animal.asleep ? 0.017 * sin(clock * (1.6 + 0.5 * animal.p.force)) : 0;
      const width = img.width * k * (1 + breathing),
        height =
          img.height *
          k *
          (1 - breathing) *
          (animal.dormant ? 0.5 : animal.asleep ? 0.7 : animal.action === 'Hiding' ? 0.68 : 1);
      const jump = -pose.y * k,
        flip = cos(angle) < 0;
      a += pose.x * k * (flip ? -1 : 1);
      if (w.time - animal.lastImpact < 8) {
        c.strokeStyle = '#ff6849';
        c.lineWidth = 2.5;
        c.beginPath();
        c.ellipse(a, b, span * 0.7, span * 0.36, 0, 0, 2 * pi);
        c.stroke();
      }
      if (animal.parents.length && w.time - animal.born < 10)
        markers.push({ x: a, y: b - height - 10, animal, color: '#e04c80', ill: 'birth' });
      else if (animal.asleep && (animal === selected || this.layer === 'Life' || this.zoom >= 2))
        markers.push({
          x: a,
          y: b - height - 9,
          animal,
          color: animal.dormant ? '#3179ae' : '#505991',
          ill: animal.dormant ? 'cold' : 'sleep',
        });
      else if (animal.sick)
        markers.push({ x: a, y: b - height - 8, animal, color: '#8a36b9', ill: true });
      c.fillStyle = '#102e3361';
      c.beginPath();
      c.ellipse(a + 0.05 * u, b, width * 0.51, width * 0.21, 0, 0, pi * 2);
      c.fill();
      if (animal === selected) {
        c.strokeStyle = '#ffffad';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(a, b, width * 0.59 + 5, width * 0.32 + 4, 0, 0, pi * 2);
        c.stroke();
      }
      this.hits.push({
        a,
        b: b - height * 0.45 - jump,
        animal,
        r: Math.max(13, width * 0.52, height * 0.54),
      });
      list.push({
        a,
        b,
        width,
        height,
        img,
        jump,
        effect: this.combat.effect(animal, clock),
        flip,
        opacity: animal === selected ? 1 : animal.action === 'Hiding' ? 0.48 : 1 - animal.shelter * 0.34,
      });
    }
    list.sort((l, r) => l.b - r.b);
    const focus = selected ? this.project(selected.x, selected.z) : null;
    const radius = selected ? u * (selected.p?.reach ?? 1) : 0;
    for (let { a, b, width, img, tree, jump = 0, height, flip, fruit, dead, opacity, effect } of list) {
      if (a + width < 0 || a - width > innerWidth || b + width < 0 || b - width > innerHeight) continue;
      if (dead) {
        c.save();
        c.globalAlpha = 0.89 - dead.rot * 0.35;
        c.filter = 'grayscale(1) brightness(.65)';
        const h = Math.min(width * 0.52, ((width * img.height) / img.width) * 0.65);
        c.drawImage(img, a - width / 2, b - h * 0.89, width, h);
        c.restore();
        if (effect) {
          c.save();
          c.translate(a, b + h * 0.06);
          paintCombat(c, img, width, h, effect);
          c.restore();
          actions.push([a, b - h * 0.35, width, h, false, effect]);
        }
        continue;
      }
      if (height) {
        c.save();
        c.globalAlpha = opacity;
        c.translate(Math.round(a), Math.round(b - jump));
        if (flip) c.scale(-1, 1);
        c.imageSmoothingEnabled = width < img.width * 0.95;
        c.drawImage(img, -width * 0.5, -height * 0.95, width, height);
        if (effect) {
          paintCombat(c, img, width, height, effect);
          actions.push([a, b - jump - height * 0.45, width, height, flip, effect]);
        }
        c.restore();
        continue;
      }
      if (this.layer && tree) c.globalAlpha = 0.28;
      if (
        focus &&
        tree &&
        Math.abs(a - focus[0]) < width * 0.3 + radius &&
        b > focus[1] - radius &&
        b - focus[1] < width * 0.77 + radius
      )
        c.globalAlpha = 0.16;
      c.drawImage(
        img,
        a - width / 2,
        b - width * (tree ? 0.78 : fruit ? 0.82 : 0.68) - jump,
        width,
        width,
      );
      if (tree) c.globalAlpha = 1;
    }
    if (this.shade > 0.001) {
      c.save();
      const dusk = 1 - Math.abs(this.shade * 2 - 1);
      c.fillStyle = 'rgba(255,141,62,' + dusk * 0.058 + ')';
      c.fillRect(0, 0, innerWidth, innerHeight);
      const sky = c.createLinearGradient(0, 0, innerWidth * 0.26, innerHeight);
      sky.addColorStop(0, 'rgba(13,22,77,' + 0.6 * this.shade + ')');
      sky.addColorStop(1, 'rgba(21,36,94,' + 0.48 * this.shade + ')');
      c.fillStyle = sky;
      c.fillRect(0, 0, innerWidth, innerHeight);
      if (this.shade > 0.4) {
        for (let i = 0; i < 278; i++) {
          const [x, y] = this.project(
            ((i * 37.2) % 112) - 56 + 0.42 * sin(clock + i),
            ((i * 13.7) % 82) - 41 + 0.37 * cos(clock + i),
          );
          c.fillStyle =
            'rgba(254,255,176,' + (this.shade - 0.4) * (0.7 + 0.66 * sin(clock * 2 + i)) + ')';
          c.fillRect(x, y, 2, 2);
        }
      }
      c.restore();
    }
    if (this.layer || (selected?.p && !selected.dead)) {
      c.save();
      c.lineCap = 'round';
      c.lineWidth = 2;
      const link = (l, r, color, thick = 2) => {
        const [x, y] = this.project(l.x, l.z),
          [X, Y] = this.project(r.x, r.z);
        c.strokeStyle = color;
        c.lineWidth = thick;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(X, Y);
        c.stroke();
      };
      if (this.layer === 'Habitats' || this.layer === 'Groups') {
        for (const a of w.animals) {
          if (this.layer === 'Groups' && !a.group) continue;
          const color =
            this.layer === 'Groups' ? 'hsl(' + a.group * 137.5 + ' 93% 70%)' : colors[a.home];
          const [x, y] = this.project(a.x, a.z);
          c.strokeStyle = '#13242b91';
          c.lineWidth = 4;
          c.beginPath();
          c.ellipse(x, y, u * 0.5, u * 0.27, 0, 0, pi * 2);
          c.stroke();
          c.lineWidth = 2;
          c.strokeStyle = color;
          c.stroke();
        }
      }
      if (this.layer === 'Groups' || selected?.p) {
        for (const { a, b, help } of w.links) {
          if (a.dead || b.dead || (!this.layer && a !== selected && b !== selected)) continue;
          if (this.layer && (!a.group || a.group !== b.group)) continue;
          link(a, b, '#1726278c', 4);
          link(a, b, help ? '#fff6ae' : '#a1f9e8', 1.8);
        }
      }
      if (this.layer === 'Events' || selected?.p) {
        for (const a of w.animals) {
          const b = a.intent?.prey,
            t = a.intent?.screen;
          if (this.layer !== 'Events' && a !== selected && selected !== b && selected !== t) continue;
          if (b && !b.dead) link(a, b, '#ff6862', 2.7);
          if (t && !t.dead) link(a, t, '#ffe07a', 2.7);
        }
      }
      if (this.layer === 'Life' || selected?.p) {
        for (const a of w.animals) {
          const mate = a.intent?.mate,
            rival = a.intent?.rival;
          if (this.layer !== 'Life' && a !== selected && mate !== selected && rival !== selected)
            continue;
          if (mate && !mate.dead) {
            c.setLineDash(mate.intent?.mate === a ? [] : [4, 6]);
            link(a, mate, '#ff96c3', 2.2);
            c.setLineDash([]);
          }
          if (rival && !rival.dead) link(a, rival, '#ffa561', 2.6);
          if (a.site && a.g.site > 0.32 && a.site.value > 0.21) {
            const [x, y] = this.project(a.site.x, a.site.z);
            c.fillStyle = '#ffd0611c';
            c.strokeStyle = '#ffcd6aa1';
            c.lineWidth = 1.4;
            c.beginPath();
            c.ellipse(x, y, 3 * u, 3 * u * H, 0, 0, pi * 2);
            c.fill();
            c.stroke();
          }
        }
      }
      if (selected?.trail && !selected.dead) {
        c.lineWidth = 2.5;
        c.strokeStyle = '#fffccddd';
        c.setLineDash([4, 5]);
        c.beginPath();
        for (const point of selected.trail) c.lineTo(...this.project(point.x, point.z));
        c.lineTo(...this.project(selected.x, selected.z));
        c.stroke();
      }
      c.restore();
    }
    for (const args of actions) drawAction(c, ...args);
    for (const m of markers) {
      marker(c, m.x, m.y, m.color, m.ill);
      this.hits.push({ a: m.x, b: m.y, r: 12, animal: m.animal });
    }
    paintWeather(this, w, clock);
    if (w.climate === 1 || w.landscape.temperature(w.temp, this.x, this.z) < 1) {
      let rain = w.climate === 1;
      if (rain) {
        c.fillStyle = '#264a6340';
        c.fillRect(0, 0, innerWidth, innerHeight);
      }
      c.fillStyle = '#ffffffbc';
      for (let i = 0; i < 340; i++)
        c.fillRect(
          (i * 743 + clock * 24) % innerWidth,
          (i * 377 + clock * (rain ? 390 : 45)) % innerHeight,
          rain ? 1 : 3,
          rain ? 11 : 3,
        );
    }
  }
  hit(x, y) {
    let d = Infinity,
      result;
    for (let h of this.hits) {
      let l = Math.hypot(h.a - x, h.b - y);
      if (l < h.r && l < d) {
        d = l;
        result = h.animal;
      }
    }
    return result;
  }
}
