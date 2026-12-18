import { XMAX, ZMAX, habitats, localTemp } from './habitat.mjs';

export const mapSizes = Object.freeze({
  small: [80, 58],
  normal: [2 * XMAX, 2 * ZMAX],
  large: [160, 116],
  giant: [224, 164],
});
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = (value) => value * value * (3 - 2 * value);
const mix = (left, right, weight) => left + (right - left) * weight;
function stream(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function field(random, scale) {
  const samples = Float32Array.from({ length: 4096 }, () => random() * 2 - 1);
  return (x, z) => {
    const east = x / scale + 28,
      south = z / scale + 28;
    const column = Math.floor(east),
      row = Math.floor(south);
    const start = row * 64 + column,
      weight = smooth(east - column);
    return mix(
      mix(samples[start], samples[start + 1], weight),
      mix(samples[start + 64], samples[start + 65], weight),
      smooth(south - row),
    );
  };
}

function classify(cell) {
  const { channel, lake, waterLevel, heat, moisture, altitude } = cell;
  if (waterLevel > 0) return channel < lake ? 2 : 7;
  if (cell.cliff > 0.49) return 15;
  if (heat < 0.21) return 4;
  if (altitude > 0.74) return 8;
  if (waterLevel > -1.65 && heat > 0.32) return moisture > 0.64 ? 10 : 6;
  if (heat < 0.36) return moisture > 0.38 ? 12 : 13;
  if (altitude > 0.55) return 14;
  if (moisture < 0.24 && heat > 0.62) return 3;
  if (moisture < 0.38) return heat > 0.59 ? 9 : 13;
  if (moisture > 0.73 && altitude < 0.24) return 10;
  if (heat > 0.63 && moisture > 0.65) return 5;
  if (moisture > 0.54) return 1;
  return heat > 0.61 ? 11 : 0;
}

export class Landscape {
  constructor(seed, size = 'normal') {
    if (!Object.hasOwn(mapSizes, size)) throw new RangeError('Unknown landscape size');
    this.size = size;
    const [width, height] = mapSizes[size];
    this.halfWidth = width / 2;
    this.halfDepth = height / 2;
    const scale = width / 112;
    this.seed = seed;
    this.day = 0;
    this.revision = 0;
    this.changed = 0;
    this.history = [];
    this.events = [];
    this.cells = [];
    this.random = stream(seed ^ 0xaf31cd17);
    this.nextEvent = 18 + Math.floor(20 * this.random());
    const random = stream(seed ^ 0x157afb21);
    const moisture = field(random, 21),
      hills = field(random, 14),
      detail = field(random, 5);
    const temperature = field(random, 25),
      rainfall = field(random, 16);
    const orientation = (random() - 0.5) * 1.48 + Math.PI * (random() < 0.5 ? 0 : 1);
    const phase = random() * 6.28,
      bend = random() * 6.28,
      riverOffset = (random() * 42 - 21) * scale;
    const riverAt = (z) =>
      riverOffset + 8 * Math.sin(z * 0.1 + phase) + 3 * Math.sin(z * 0.22 + bend) + z * 0.2;
    const lakeZ = (random() * 48 - 24) * scale,
      lakeX = riverAt(lakeZ);
    const lakeWidth = 8 + random() * 7,
      lakeHeight = 6 + random() * 5;
    const faultAngle = random() * Math.PI,
      faultOffset = (random() * 36 - 18) * scale;
    const polarDirection = Math.sin(orientation),
      crossDirection = Math.cos(orientation);
    const rainSign = random() < 0.5 ? -1 : 1;
    for (let z = 0.5 - this.halfDepth; z < this.halfDepth; z++)
      for (let x = 0.5 - this.halfWidth; x < this.halfWidth; x++) {
        const fine = detail(x, z);
        const channel = Math.abs(x - riverAt(z)) - 2.1 - 0.65 * fine;
        const lake =
          (Math.hypot((x - lakeX) / lakeWidth, (z - lakeZ) / lakeHeight) - 1) * lakeHeight + fine * 0.8;
        const bank = Math.min(channel, lake);
        const fault =
          x * Math.cos(faultAngle) + z * Math.sin(faultAngle) - faultOffset + 4 * hills(x, z);
        const ridge = Math.exp(-Math.abs(fault) / 9);
        const bed = 0.22 + 0.26 * hills(x, z) + 0.075 * fine + 0.66 * ridge;
        const latitude = (z * crossDirection + x * polarDirection) / (46 * scale);
        const longitude = (x * crossDirection - z * polarDirection) / (54 * scale);
        this.cells.push({
          x,
          z,
          channel,
          lake,
          bank,
          fault,
          bed,
          ridge:
            Math.exp(-Math.abs(fault) / 3.4) *
            (0.86 +
              0.24 * Math.sin((x * Math.sin(faultAngle) - z * Math.cos(faultAngle)) * 0.21 + phase) +
              0.19 * fine),
          crater: 0,
          fracture: 0,
          rim: 0,
          scar: 0,
          warmth: 0.54 + 0.52 * latitude + 0.12 * temperature(x, z),
          rain: 0.5 + rainSign * longitude * 0.31 + 0.23 * moisture(x, z) + 0.065 * fine,
          phase: phase + 2 * rainfall(x, z),
          texture: fine,
          uplift: 0,
          soil: 0,
          flood: 0,
          dust: 0,
          snow: 0,
          wind: 0,
          shaking: 0,
        });
      }
    this.rebuild();
    this.original = Uint8Array.from(this.cells, (cell) => cell.home);
  }
  at(x, z) {
    const { halfWidth: XMAX, halfDepth: ZMAX } = this;
    const width = XMAX * 2;
    return this.cells[
      (clamp(Math.floor(z), -ZMAX, ZMAX - 1) + ZMAX) * width +
        clamp(Math.floor(x), -XMAX, XMAX - 1) +
        XMAX
    ];
  }
  biome(x, z) {
    return this.at(x, z).home;
  }
  elevation(x, z) {
    const left = Math.floor(x - 0.5) + 0.5,
      top = Math.floor(z - 0.5) + 0.5;
    return mix(
      mix(this.at(left, top).height, this.at(left + 1, top).height, x - left),
      mix(this.at(left, top + 1).height, this.at(left + 1, top + 1).height, x - left),
      z - top,
    );
  }
  obstructed(from, to) {
    const origin = this.at(from.x, from.z),
      target = this.at(to.x, to.z);
    if (origin === target) return false;
    const climb = (from.p?.grip || 0) * 0.62 + (from.p?.balance || 0) * 0.55;
    if (target.barrier && !origin.barrier && climb < 0.73) return true;
    return target.height - origin.height > 1.55 + climb * 2 && !origin.barrier;
  }
  temperature(air, x, z) {
    const cell = this.at(x, z);
    return localTemp(air, cell.home) + cell.anomaly;
  }
  rebuild() {
    this.tiles = habitats.map(() => []);
    const years = this.day / 120;
    for (const cell of this.cells) {
      const cycle = Math.sin(years * 0.42 + cell.phase) - Math.sin(cell.phase);
      cell.waterLevel = -cell.bank + cell.flood + cell.soil * 2 + 0.36 * cycle - cell.uplift * 4;
      const drainage = smooth(clamp(-cell.waterLevel / 9));
      cell.cliff = cell.ridge * drainage;
      cell.altitude = clamp((cell.bed + cell.uplift + 0.18 * cell.cliff) * drainage);
      cell.heat = clamp(cell.warmth - 0.24 * cell.altitude + 0.039 * cycle);
      cell.moisture = clamp(cell.rain + cell.soil + 0.08 * cycle + 0.16 * (1 - drainage));
      cell.height =
        (cell.waterLevel > 0
          ? -0.13
          : 4.6 * cell.altitude ** 1.7 + 4.1 * cell.cliff + 0.27 * clamp(-cell.waterLevel / 2)) +
        cell.rim -
        cell.crater;
      cell.barrier = cell.cliff > 0.56 || cell.crater > 1.55 || cell.fracture > 0.76;
      cell.scar = Math.max(cell.crater / 3, cell.fracture);
      const home = classify(cell);
      if (cell.home !== undefined && home !== cell.home) this.changed++;
      cell.home = home;
      this.tiles[home].push(cell);
      cell.anomaly =
        (cell.heat - 0.5) * 5 - 3 * cell.altitude + cell.dust * 5 - cell.snow * 8 - cell.wind * 2;
      cell.productivity = clamp(
        0.95 + cell.moisture * 0.31 - cell.dust * 0.5 - cell.snow * 0.47 - cell.shaking * 0.38,
        0.22,
        1.3,
      );
    }
    this.revision++;
  }
  startEvent(season) {
    const random = this.random;
    let center,
      best = -1;
    for (let attempt = 0; attempt < 9; attempt++) {
      const candidate = this.cells[Math.floor(random() * this.cells.length)];
      const exposure = Math.abs(candidate.heat - 0.5) + Math.abs(candidate.moisture - 0.5);
      const score = random() + 0.65 * exposure + 0.24 * Math.exp(-Math.abs(candidate.fault) / 5);
      if (score > best) {
        center = candidate;
        best = score;
      }
    }
    const { heat, moisture, bank, fault, x, z } = center;
    const choices = [
      ['Earthquake', 0.03 + 1.8 * Math.exp(-Math.abs(fault) / 5), 6],
      ['Blizzard', heat < 0.43 ? (1 - heat) * (season === 3 ? 4 : 1) : 0, 18],
      ['Dust storm', heat > 0.53 && moisture < 0.45 ? 2 * (1 - moisture) : 0, 16],
      ['Drought', heat > 0.36 ? (1 - moisture) * (season === 1 ? 2.3 : 0.91) : 0, 60],
      ['Flood', Math.abs(bank) < 7 ? 1.9 : 0, 32],
      ['Thunderstorm', 0.18 + moisture ** 2, 14],
    ];
    let roll = random() * choices.reduce((sum, choice) => sum + choice[1], 0);
    const [kind, , duration] = choices.find((choice) => (roll -= choice[1]) < 0) ?? choices.at(-1);
    const event = {
      kind,
      x,
      z,
      origin: center.home,
      start: this.day,
      duration,
      radius: 7 + random() * 10,
      power: 0.65 + 0.35 * random(),
      angle: random() * Math.PI,
    };
    if (kind === 'Earthquake') this.rupture(event);
    this.events.push(event);
    this.history.unshift(event);
    this.history.length = Math.min(this.history.length, 40);
    this.nextEvent = this.day + 19 + Math.floor(random() * 28);
  }
  rupture(event) {
    const extent = event.radius * (0.29 + 0.09 * event.power);
    for (const cell of this.cells) {
      const dx = cell.x - event.x,
        dz = cell.z - event.z;
      const along = dx * Math.cos(event.angle) + dz * Math.sin(event.angle);
      const across = dz * Math.cos(event.angle) - dx * Math.sin(event.angle);
      const distance = Math.hypot(dx, dz);
      if (distance > event.radius) continue;
      const normal = (distance / extent) * (1 + 0.13 * cell.texture);
      const drop = smooth(clamp((1 - normal) * 2.4));
      const crack =
        clamp(1 - Math.abs(across + 1.1 * Math.sin(along * 1.4) + cell.texture) / 1.22) *
        clamp(2 * (1 - distance / event.radius));
      cell.fracture = Math.max(cell.fracture, crack);
      cell.crater = Math.max(cell.crater, (3.3 * drop + crack) * event.power);
      cell.rim = Math.max(cell.rim, 0.95 * clamp(1 - Math.abs(normal - 1.04) * 3.8) * event.power);
      cell.uplift = clamp(
        cell.uplift + 0.34 * event.power * (1 - distance / event.radius) * Math.tanh(across),
        -0.55,
        0.65,
      );
    }
    this.rebuild();
  }
  advance(day, seasonOffset = 0, weather = 0) {
    while (this.day < day) {
      this.day++;
      if (this.day === this.nextEvent)
        this.startEvent((Math.floor((this.day - 1) / 30) + seasonOffset) % 4);
      this.events = this.events.filter((event) => this.day - event.start < event.duration);
      if (this.day % 6 !== 0) continue;
      for (const cell of this.cells) {
        cell.flood *= 0.68;
        cell.soil = clamp(cell.soil * 0.989 + [0, 0.009, -0.012, -0.002][weather], -0.38, 0.38);
        cell.dust = cell.snow = cell.wind = cell.shaking = 0;
      }
      for (const event of this.events) {
        const { x, z, radius, kind, angle } = event;
        for (const cell of this.cells) {
          const dx = cell.x - x,
            dz = cell.z - z;
          const intensity = event.power * (1 - (dx * dx + dz * dz) / (radius * radius));
          if (intensity <= 0) continue;
          if (kind === 'Earthquake') {
            cell.shaking = intensity;
          } else if (kind === 'Flood' || kind === 'Thunderstorm') {
            cell.wind = intensity;
            cell.flood += intensity * (kind === 'Flood' ? 3.5 : 1.05);
            cell.soil += 0.03 * intensity;
          } else if (kind === 'Blizzard') {
            cell.snow = intensity;
            cell.soil += 0.023 * intensity;
          } else {
            if (kind === 'Dust storm') cell.dust = intensity;
            cell.soil -= 0.032 * intensity;
          }
        }
      }
      this.rebuild();
    }
  }
}
