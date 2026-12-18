const { sin, cos, PI, round, min, max, hypot, sqrt } = Math;
const tau = 2 * PI;
const unit = (x) => max(0, min(1, x));
const wrap = (x) => x - Math.floor(x);
const ease = (t) => t * t * (3 - 2 * t);

export function mechanics(shape, water = 0) {
  const { leg, p, axes, rx, ry, swim, tailLength } = shape;
  const stations =
    1 +
    round(
      2 *
        unit(
          (0.77 +
            0.34 * axes[17] +
            0.37 * axes[0] +
            0.28 * p.stride +
            0.087 * Math.log2(p.n) -
            0.48 * swim) /
            2,
        ),
    );
  const spring = unit(0.32 + 0.58 * p.elastic - 0.27 * p.rigid + 0.16 * p.force);
  const support = leg < 0.9 ? 0 : unit(0.3 + leg / (0.87 * ry + 1));
  const grip = unit(0.46 * p.grip + 0.34 * p.pads + 0.2 * p.rigid);
  const duty = 0.55 + 0.18 * grip + 0.09 * (1 - spring) - 0.06 * p.stride;
  const sweep = min(rx * 0.73, 2.6 + leg * (0.76 + 0.25 * p.force));
  const walk = support * (1 - water),
    crawl = (1 - support) * (1 - water);
  const fins = unit(0.68 * swim + 0.32 * p.fins);
  const stride =
    (walk * sweep) / duty +
    crawl * rx * (0.65 + 0.56 * spring) +
    water * (rx * 1.3 + tailLength * 0.42) * (1 + 0.36 * fins);
  const lag = 0.5 + 0.16 * axes[17] - 0.16 * p.stride + 0.12 * grip;
  const waves = 0.58 + 0.64 * spring + 0.45 * unit(rx / ry - 1) + 0.15 * axes[0];
  return { water, stations, spring, grip, duty, sweep, walk, crawl, fins, stride, lag, waves, leg };
}

export function motionAt(rig, phase, effort = 1) {
  const { water, walk, crawl, spring, fins, waves, leg } = rig;
  const a = phase * tau,
    flap = a + 0.57 * sin(a) * fins;
  const amplitude = effort * (0.52 + 0.65 * spring);
  const roll = amplitude * walk * min(1.3, leg * 0.14) * cos(2 * a);
  const wave = (x) => sin(a + (x - 0.84) * PI * waves);
  const flex = (x) =>
    amplitude *
    (crawl * (1.1 - 1.2 * wave(x)) + water * (0.56 + 1.15 * (1 - x)) * (1 - 0.32 * fins) * wave(x));
  const sway = amplitude * water * (1.6 + 4 * fins);
  return {
    phase,
    effort,
    rig,
    roll,
    flex,
    stretch: 1 + amplitude * (0.102 * crawl * cos(a) + 0.035 * water * cos(2 * a)),
    compress: (x) => 1 + amplitude * crawl * 0.16 * wave(x),
    head: 0.36 * roll - flex(0.95) * 0.57 + 0.54 * water * sin(a) * effort,
    tail: amplitude * (walk * 1.5 * sin(a - 0.46) + crawl * 2 * wave(-1.6)) + sway * wave(-1.45),
    base: amplitude * (walk * 0.73 * sin(a) + crawl * wave(-1.1)) + sway * 0.45 * wave(-1.06),
    reach: amplitude * water * (0.1 + 0.25 * fins) * sin(flap),
    pitch:
      amplitude *
      (0.09 * walk * sin(a) + 0.19 * crawl * sin(a) + water * (0.24 + 0.54 * fins) * cos(flap)),
    fan: 1 + amplitude * water * (0.21 + 0.43 * fins) * sin(flap - 0.38),
    float: amplitude * water * (0.48 + 0.65 * fins) * sin(a + 0.3),
  };
}

export function joint(pose, j, front, q, x, y, ground) {
  const { phase, effort, rig } = pose;
  const { lag, leg, sweep, duty, water, grip, spring } = rig;
  const t = wrap(phase + j * lag + (front ? 0 : 0.5));
  const swing = unit((t - duty) / (1 - duty));
  const slide = t <= duty ? 0.5 - t / duty : ease(swing) - 0.5;
  const height = sin(PI * swing) ** 2;
  const lift = min(0.63 * leg, 1.4 + 0.28 * leg + 0.62 * spring);
  const paddle = water * leg;
  const dx =
    (front ? 0 : 1.6) +
    q * leg * 0.26 +
    effort * ((1 - water) * sweep * slide + paddle * 0.32 * sin(t * tau)) -
    paddle * 0.68;
  const dy =
    ground -
    y +
    leg -
    (front ? 0 : 1.18) -
    effort * (1 - water) * lift * height -
    paddle * (0.7 + effort * 0.28 * cos(t * tau));
  const d = max(0.1, hypot(dx, dy)),
    bend = j % 2 ? 1 : -1;
  const length = hypot(ground - y + leg + 1.45, sweep * 0.63);
  const upper = length * (0.47 + 0.07 * grip),
    lower = length - upper;
  const along = (d * d + upper * upper - lower * lower) / (2 * d);
  const side = sqrt(max(0, upper ** 2 - along ** 2)) * bend;
  return {
    endX: x + dx,
    endY: y + dy,
    knee: x + (along * dx - side * dy) / d,
    kneeY: y + (along * dy + side * dx) / d,
    contact: !water && t <= duty,
  };
}

export function immersion(level, wet, dt) {
  const change = max(0, dt) * 3.8;
  return unit(level + (wet ? change : -change));
}

export function advance(state, travel, clock, span, rig, pixels, rhythm) {
  const dt = max(0, clock - state.clock);
  if (dt > 0) {
    const distance = max(0, travel - state.travel);
    const turns = (distance * pixels) / (span * rig.stride);
    state.phase = wrap(state.phase + min(turns, dt * (2.85 + 0.51 * rhythm + 0.48 * rig.spring)));
    state.clock = clock;
    state.travel = travel;
  }
  return state.phase;
}
