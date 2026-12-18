const duration = {
  target: 0.43,
  flee: 0.54,
  alert: 0.36,
  hunt: 0.51,
  guard: 0.56,
  duel: 0.58,
  strike: 0.64,
  wound: 0.72,
};
const strength = {
  target: 0.39,
  flee: 0.59,
  alert: 0.26,
  hunt: 0.76,
  guard: 0.65,
  duel: 0.85,
  strike: 0.91,
  wound: 1,
};
export class CombatView {
  constructor() {
    this.active = new Map();
    this.world = null;
  }
  capture(w, clock, speed = 1) {
    if (this.world !== w) {
      this.active.clear();
      this.world = w;
      this.lastDispute = null;
      this.lastKill = null;
    }
    const scale = 1 / (1 + 0.1 * (speed - 1));
    for (const [id, m] of this.active) if (clock - m.time >= m.duration) this.active.delete(id);
    const mark = (id, type) => {
      const last = this.active.get(id);
      if (last && strength[last.type] > strength[type] && clock - last.time < last.duration * 0.72)
        return;
      const start = last?.type === type ? last.start : clock;
      this.active.set(id, { type, time: clock, start, duration: duration[type] * scale });
    };
    for (const a of w.animals) {
      if (a.asleep) continue;
      const target = a.intent?.prey;
      if (target && !target.dead) {
        mark(a.id, 'hunt');
        mark(target.id, target.action === 'Evading' ? 'flee' : 'target');
      }
      if (a.retreat?.until >= w.time) mark(a.id, 'flee');
      else if (a.action === 'Evading' && a.intent?.risk > 0.38) mark(a.id, 'alert');
      if (a.action === 'Shielding') mark(a.id, 'guard');
      if (a.action === 'Striking') mark(a.id, 'strike');
      for (const hit of a.hits.values())
        if (hit.t === w.time - 1) {
          mark(hit.a.id, 'strike');
          mark(a.id, 'wound');
        }
    }
    for (const event of w.disputes) {
      if (event === this.lastDispute) break;
      for (const id of event.ids) mark(id, 'duel');
    }
    this.lastDispute = w.disputes[0];
    for (const event of w.kills) {
      if (event === this.lastKill) break;
      mark(event.predator, 'strike');
      mark(event.prey, 'wound');
      for (const a of w.animals) if (a.intent?.prey?.id === event.prey) mark(a.id, 'strike');
    }
    this.lastKill = w.kills[0];
  }
  effect(a, clock) {
    const m = this.active.get(a.id);
    if (!m) return null;
    const t = (clock - m.time) / m.duration;
    if (t >= 1) return null;
    const age = clock - m.start;
    const fade = Math.min(1, (1 - t) * 1.82);
    const pulse = 0.92 + 0.08 * Math.cos(12 * age);
    return { type: m.type, age, alpha: strength[m.type] * fade * pulse };
  }
}
const redFrames = new WeakMap();
function crimson(img) {
  let painted = redFrames.get(img);
  if (painted) return painted;
  painted = document.createElement('canvas');
  painted.width = img.width;
  painted.height = img.height;
  const ctx = painted.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const patch = ctx.getImageData(0, 0, img.width, img.height);
  const pix = patch.data;
  for (let i = 0; i < pix.length; i += 4) {
    if (!pix[i + 3]) continue;
    const value = (0.24 * pix[i] + 0.56 * pix[i + 1] + 0.2 * pix[i + 2]) / 255;
    pix[i] = value < 0.19 ? 68 : Math.min(255, 159 + value * 194);
    pix[i + 1] = 10 + 158 * value ** 4;
    pix[i + 2] = 26 + 97 * value ** 3;
  }
  ctx.putImageData(patch, 0, 0);
  redFrames.set(img, painted);
  return painted;
}
export function paintCombat(c, img, w, h, e) {
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * e.alpha;
  c.drawImage(crimson(img), -w * 0.5, -h * 0.95, w, h);
  c.globalAlpha = alpha;
}
export function drawAction(c, x, y, w, h, flip, e) {
  const k = Math.max(0.7, Math.min(1.5, Math.max(w, h) / 34));
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  c.globalAlpha = Math.min(1, e.alpha * 1.4);
  c.lineCap = 'round';
  const line = (x, y, dx, dy, color) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.strokeStyle = '#7b152c';
    c.lineWidth = 3.5;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 1.7;
    c.stroke();
  };
  const top = (-h * 0.59) / k;
  if (e.type === 'flee' || e.type === 'alert') {
    const X = (-0.47 * w) / k - 1 - 2 * Math.sin(e.age * 15);
    line(X, 1, -7, 1, '#ffbf86');
    line(X + 2, -3, -4, 0, '#fff3cc');
  } else if (e.type === 'wound' || e.type === 'duel' || e.type === 'strike') {
    const t = Math.min(1, e.age * 2.3);
    const shift = e.type === 'wound' ? 0 : (0.24 * w) / k;
    for (let j = 0; j < 3; j++) {
      const angle = (j - 1) * 0.84,
        dx = Math.sin(angle),
        dy = -Math.cos(angle);
      const r = 2 + t * 4;
      line(
        shift + dx * r,
        top + dy * r,
        dx * (5 - t * 2),
        dy * (5 - t * 2),
        j === 1 ? '#fff5c9' : '#ff6844',
      );
    }
  }
  c.restore();
}
