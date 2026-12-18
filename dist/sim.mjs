import { foods, processing, growth, harvest, poisonRisk } from './nutrition.mjs';
export { diet, foods } from './nutrition.mjs';
import { classify } from './lineage.mjs';
import { touches, developBody, phenotype } from './adaptation.mjs';
import { initialGenome, cross, random } from './genome.mjs';
import { Experiment, divide, diversity } from './experiment.mjs';
export { founder, phenotype, organs } from './adaptation.mjs';
export { random } from './genome.mjs';
import { breed, prepare, allocate, restore, contest, claim, sunlight } from './life.mjs';
import { localTemp, habitats, LIMIT, fruiting, fertility, wet } from './habitat.mjs';
import { applyDisaster } from './impact.mjs';
import { Landscape } from './landscape.mjs';
import { placeResources, refreshResources } from './settlement.mjs';
import {
  develop,
  initialize,
  decide,
  indexWorld,
  transfer,
  resolve,
  observe,
  reward,
  maturity,
} from './behavior.mjs';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const weather = ['Seasonal', 'Rain', 'Drought', 'Cold snap'];
const distance = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function separate(group, w) {
  const { halfWidth: XMAX, halfDepth: ZMAX } = w.landscape;
  for (let i = 0; i < group.length; i++) {
    const a = group[i];
    for (let j = i + 1; j < group.length; j++) {
      const b = group[j],
        min = (a.p.radius + b.p.radius) * 1.02;
      const x = a.x - b.x,
        z = a.z - b.z;
      if (Math.abs(x) >= min || Math.abs(z) >= min) continue;
      if (w.separated(a, b)) continue;
      const d = Math.sqrt(x * x + z * z);
      if (d >= min) continue;
      const shift = (min - d) * 0.26;
      const dx = d ? (x / d) * shift : shift,
        dz = d ? (z / d) * shift : 0;
      const oldX = a.x,
        otherX = b.x;
      a.x = clamp(a.x + dx, -XMAX, XMAX);
      a.z = clamp(a.z + dz, -ZMAX, ZMAX);
      b.x = clamp(b.x - dx, -XMAX, XMAX);
      b.z = clamp(b.z - dz, -ZMAX, ZMAX);
      if (w.barrier) {
        if (a.x < divide !== oldX < divide) a.x = oldX;
        if (b.x < divide !== otherX < divide) b.x = otherX;
      }
    }
  }
}
import { edible, portion, carrionGain, infection, killShare } from './nutrition.mjs';
import { stress, exchange, expenditure } from './physiology.mjs';
export function burn(p, temp, pace) {
  return expenditure(p, temp, pace);
}
export function risk(p, corpse) {
  return infection(p, corpse);
}
export function startingPopulation(area) {
  return Math.round(68 * Math.max(1, area / 9184));
}

export class World {
  constructor(seed = 127, options = {}) {
    this.experiment = new Experiment();
    this.limit = options.limit || LIMIT;
    this.cellLimit = options.cells || 32;
    this.genetic = random(seed ^ 0xbb891a);
    this.climateRng = random(seed ^ 0x412fc);
    this.scenario = options.scenario || 'open';
    this.uniform = !!options.uniform;
    this.reconnect = options.reconnect || 121;
    this.barrier = this.scenario === 'barrier' || this.scenario === 'rejoin';
    this.seeds = !!options.seeds;
    this.elevated = false;
    this.noSignals = !!options.noSignals;
    const supply = random(seed ^ 0x338de);

    this.seed = seed;
    this.r = random(seed);
    this.time = 0;
    this.id = 0;
    this.mutation = 68;
    this.growth = 100;
    this.climate = 0;
    this.offset = 0;
    this.history = [];
    this.animals = [];
    this.plants = [];
    this.events = [];
    this.generation = 1;
    this.carrion = [];
    this.fruits = [];
    this.kills = [];
    this.fruiting = 100;
    this.groups = [];
    this.links = [];
    this.solitary = [];
    this.contacts = [];
    this.groupId = 0;
    this.births = [];
    this.disputes = [];
    this.tree = new Map();
    this.forms = new Map();
    this.formId = 0;
    this.stats = {
      blocked: 0,
      limited: 0,
      neutral: 0,
      failed: 0,
      poisonings: 0,
      tastes: foods.map(() => 0),
      torpors: 0,
      shelterDisputes: 0,
      restored: 0,
      contests: 0,
      grazers: 0,
      alerts: 0,
      behavior: 0,
      combined: 0,
      blocks: 0,
      parentBlocks: 0,
      gifts: 0,
      teamKills: 0,
      peakGroups: 0,
      peakCommunities: 0,
      fruit: 0,
      high: 0,
      scavenged: 0,
      rotten: 0,
      illness: 0,
      disease: 0,
      born: 0,
      hunted: 0,
      starved: 0,
      aged: 0,
      mutations: 0,
      meals: 0,
      founders: 0,
    };
    this.landscape = new Landscape(seed, options.mapSize);
    this.damage = new Map();
    this.stats.disasters = 0;
    this.succession = random(seed ^ 0xc907);
    Object.assign(this, placeResources(this.landscape, supply));
    refreshResources(this, this.succession);
    for (const p of this.plants) {
      if (this.uniform && p.tier === undefined)
        Object.assign(p, {
          anchor: 0.11,
          hardness: 0.16,
          water: 0.55,
          protein: 0.42,
          energy: 17,
          dose: 0,
          bulk: 1,
          fiber: 0.4,
          kind: 0,
        });
    }
    if (this.seeds)
      this.plants.forEach((p, i) => {
        Object.assign(p, {
          kind: 5,
          energy: i % 2 ? 26 : 14,
          hardness: i % 2 ? 0.82 : 0.14,
          anchor: 0.08,
          bulk: i % 2 ? 1.3 : 0.72,
          dose: 0,
          protein: 0.49,
          water: 0.25,
          fiber: 0.39,
        });
      });
    this.add(options.start ?? startingPopulation(this.landscape.cells.length));
    this.record();
  }
  separated(a, b) {
    return (this.barrier && a.x < divide !== b.x < divide) || this.landscape.obstructed(a, b);
  }
  elevate(value) {
    this.elevated = value;
    for (const p of this.fruits) p.height = p.initialHeight + (value ? 0.73 : 0);
  }
  get day() {
    return Math.floor(this.time / 12) + 1;
  }
  get season() {
    return (Math.floor(this.time / 360) + this.offset) % 4;
  }
  get hour() {
    return (8 + this.time * 2) % 24;
  }
  get light() {
    return sunlight(this.hour, this.season);
  }
  get temp() {
    return Math.round(
      [21, 27, 17, 11][this.season] +
        4 * Math.cos(((this.hour - 14) * Math.PI) / 12) +
        [0, -3, 10, -10][this.climate] +
        2 * Math.sin(this.day * 0.4),
    );
  }
  point() {
    const { halfWidth: XMAX, halfDepth: ZMAX } = this.landscape;
    let x, z;
    do {
      x = (this.r() * 2 - 1) * XMAX;
      z = (this.r() * 2 - 1) * ZMAX;
    } while (wet(this.landscape.biome(x, z)) || this.landscape.at(x, z).barrier);
    return { x, z };
  }
  log(message) {
    this.events.unshift({ day: this.day, message });
    this.events.length = Math.min(50, this.events.length);
  }
  add(n) {
    const count = Math.min(n, this.limit - this.animals.length);
    for (let i = 0; i < count; i++) this.spawn();
    return count;
  }
  spawn(parent, mate, copy) {
    if (parent && (!mate || mate === parent)) throw new Error('Two distinct parents required');
    const r = this.r,
      id = ++this.id;
    if (parent && r() < 0.5) [parent, mate] = [mate, parent];
    const parents = parent ? [parent.id, mate.id] : [];
    const { genome, events: changes } = parent
      ? cross(parent.genome, mate.genome, this.genetic, this.mutation, id)
      : { genome: copy || initialGenome(), events: [] };
    const heading = r() * Math.PI * 2;
    const { halfWidth: XMAX, halfDepth: ZMAX } = this.landscape;
    const generation = parent ? Math.max(parent.generation, mate.generation) + 1 : 1;
    const pos = parent
      ? {
          x: clamp((parent.x + mate.x) / 2 + 0.55 * Math.cos(heading), -XMAX, XMAX),
          z: clamp((parent.z + mate.z) / 2 + 0.55 * Math.sin(heading), -ZMAX, ZMAX),
        }
      : this.point();
    if (parent && this.separated(parent, pos)) Object.assign(pos, { x: parent.x, z: parent.z });
    if (!parent && !copy) for (const h of genome) h.ancestry = Array(16).fill(+(pos.x >= divide));
    const ancestry = genome.reduce((v, h) => v + h.ancestry.reduce((s, x) => s + x, 0), 0) / 32;
    const origin = ancestry === 0.5 ? (parent?.origin ?? 0) : +(ancestry > 0.5);
    let energy = copy ? 55 : 42 + r() * 17;
    if (parent) {
      this.experiment.accept(parent, mate);
      energy = 0;
      for (const adult of [parent, mate]) {
        const share = adult.p.investment + Math.min(8, Math.max(0, (adult.energy - 60) * 0.13));
        adult.energy -= share;
        energy += share - 2;
        adult.cool = adult.p.cycle;
        adult.nutrients = Math.max(0, adult.nutrients - 0.1);
      }
    }
    const env = {
      temp: this.landscape.temperature(this.temp, pos.x, pos.z),
      light: this.light,
      supply: parent ? (parent.nutrients + mate.nutrients) * 0.5 : 0.5,
      budget: energy,
    };
    const body = developBody(genome, env, this.cellLimit),
      p = phenotype(body);
    if (body[0].capped) this.stats.limited++;
    if (parent) {
      if (energy <= p.construction + 3 || p.force < 0.032 || p.sensors < 0.001) {
        this.stats.failed++;
        this.experiment.now.failed++;
        return null;
      }
      this.experiment.birth(parent, mate);
      parent.children++;
      mate.children++;
      this.stats.born++;
      if (body.length > 1 && !this.firstCluster) {
        this.firstCluster = true;
        this.log('First multicellular birth · #' + id);
      }
    } else this.stats.founders++;
    energy -= p.construction;
    const g = develop(genome);
    if (changes.length) this.stats.mutations++;
    this.stats.neutral += changes.filter((k) => k === 'Neutral marker').length;
    if (changes.some((k) => k === 'Response weights' || k.includes(' / '))) this.stats.behavior++;
    const form = classify(this, p);
    const record = {
      parents,
      origin,
      ancestry,
      markers: genome.map((h) => h.markers.join('')),
      offspring: [],
      form,
      body,
      change: parent ? changes.join(' + ') || 'Recombination' : 'Founder',
      id,
      generation,
      day: this.day,
    };
    this.tree.set(id, record);
    for (const k of parents) this.tree.get(k).offspring.push(id);
    const a = {
      ...pos,
      form,
      parents,
      born: this.time,
      id,
      body,
      p,
      genome,
      env,
      origin,
      ancestry,
      mixed: !!parent && parent.origin !== mate.origin,
      handling: 0,
      processed: 0,
      progress: parent ? 0 : 1,
      hydration: 0.85,
      nutrients: 0.75,
      load: 0,
      coreTemp: env.temp,
      velocity: 0,
      generation,
      change: record.change,
      parent: parent?.id,
      children: 0,
      age: 0,
      lifespan: (69 + r() * 28) * (1 - 0.31 * p.brood),
      energy,
      heading,
      cool: parent ? 4 : 2 + r() * 4,
      action: 'Searching',
      pace: 1,
      phase: r() * 6,
      plants: 0,
      kills: 0,
      intake: foods.map(() => 0),
      poisonings: 0,
      sick: 0,
      infections: 0,
      decayed: 0,
      rotMeals: 0,
      highFruit: 0,
    };
    if (parent) {
      a.cohort = this.experiment.now;
      a.cohort.born++;
      if (a.mixed) a.cohort.mixedBorn++;
      for (const h of genome) h.markers.forEach((value, i) => (a.cohort.markers[i] += value));
    }
    a.home = this.landscape.biome(a.x, a.z);
    initialize(a, parent, g);
    a.hits = new Map();
    this.animals.push(a);
    this.generation = Math.max(this.generation, generation);
    return a;
  }
  counts() {
    return [
      this.animals.length,
      new Set(this.animals.map((a) => a.form)).size,
      this.plants.filter((p) => p.food).length,
      this.fruits.filter((p) => p.food).length,
      this.carrion.length,
    ];
  }
  record() {
    const means = ['n', 'speed', 'sight', 'mass', 'coat', 'enzyme', 'height', 'detox'].map(
      (k) => this.animals.reduce((s, a) => s + a.p[k], 0) / (this.animals.length || 1),
    );
    this.history.push({
      diversity: diversity(this.animals),
      cap: this.stats.blocked,
      asleep: this.animals.filter((a) => a.asleep).length,
      dormant: this.animals.filter((a) => a.dormant).length,
      births: this.stats.born,
      contests: this.stats.contests,
      population: habitats.map((_, i) => this.animals.filter((a) => a.home === i).length),
      groups: this.groups.length,
      communities: this.groups.filter((g) => g.community).length,
      alone: this.solitary.length,
      joint: this.stats.teamKills,
      gifts: this.stats.gifts,
      defense: this.stats.parentBlocks,
      day: this.day,
      weather: this.climate,
      season: this.season,
      mutationRate: this.mutation,
      barrier: this.barrier,
      elevated: this.elevated,
      counts: this.counts(),
      means,
      temp: this.temp,
      kills: this.stats.hunted,
      scavenged: this.stats.scavenged,
      illness: this.stats.illness,
      mutations: this.stats.mutations,
    });
    if (this.history.length > 480) this.history.shift();
  }
  die(a, cause, killer, hunters = [killer]) {
    if (a.dead) return;
    Object.assign(this.tree.get(a.id), {
      death: this.day,
      cause,
      killer: killer?.id,
      intake: a.intake.slice(),
      visits: a.visits.slice(),
    });
    a.dead = cause;
    a.killer = killer?.id;
    a.deathDay = this.day;
    a.intent = null;
    a.previous = null;
    a.hits.clear();
    a.associates.clear();
    const remains = { x: a.x, z: a.z, source: a, rot: 0, energy: edible(a), born: this.time };
    a.remains = remains;
    if (killer) {
      const share = (remains.energy * killShare) / hunters.length;
      for (const b of hunters) {
        const bite = Math.min(share, Math.max(0, 145 - b.energy) / b.p.meatYield);
        remains.energy -= bite;
        this.feed(b, 2, bite * b.p.meatYield);
        b.handling += bite / (16 + 21 * b.p.fangs + 18 * b.p.enzyme);
        b.kills++;
        if (b.intent) b.intent.action = 'Feeding';
      }
      this.stats.hunted++;
      const message = hunters.map((b) => '#' + b.id).join(' + ') + ' hunted #' + a.id;
      this.kills.unshift({ day: this.day, message, prey: a.id, predator: killer.id, x: a.x, z: a.z });
      if (this.kills.length > 100) this.kills.pop();
      this.log(message);
    } else if (cause === 'Natural disaster') this.stats.disasters++;
    else this.stats[{ Starvation: 'starved', 'Old age': 'aged', Illness: 'disease' }[cause]]++;
    this.carrion.push(remains);
  }
  feed(a, index, energy) {
    const gain = Math.max(0, Math.min(145 - a.energy, energy));
    const interval = Math.max(1, (this.time - (a.lastMeal ?? a.born)) / 12);
    a.returnRate = (a.returnRate || 0) * 0.73 + (0.27 * gain) / interval;
    a.lastMeal = this.time;
    const stored = Math.min(Math.max(0, a.capacity - a.reserve), gain * (a.energy < 26 ? 0.05 : 0.19));
    this.stats.tastes[index]++;
    if (index === 2 || index === 3) {
      a.nutrients = clamp(a.nutrients + (0.36 * gain) / 20, 0, 1);
      a.hydration = clamp(a.hydration + (0.2 * gain) / 20, 0, 1);
    }
    a.intake[index] += gain;
    a.energy += gain - stored;
    a.reserve += stored;
    claim(a, gain);
    reward(a, gain, index);
  }
  eatPlant(a, target, kind) {
    target.food = false;
    a.plants++;
    this.stats.meals++;
    if (kind === 1) {
      this.stats.fruit++;
      if (target.tier > 0) {
        this.stats.high++;
        a.highFruit++;
      }
    }
    a.handling = processing(a.p, target);
    a.processed += a.handling;
    const gain = harvest(a, target);
    this.feed(a, kind, gain);
    a.hydration = clamp(a.hydration + 0.47 * target.water, 0, 1);
    a.nutrients = clamp(a.nutrients + 0.63 * target.protein, 0, 1);
    a.load += target.dose;
    if (target.dose && this.r() < poisonRisk(a.p, a.load)) {
      a.poisonings++;
      this.stats.poisonings++;
      a.sick = Math.max(a.sick, 4.6 * (1 - a.p.resistance));
      reward(a, -30, 8);
      a.taste[8] = Math.max(-1, a.taste[8] - 0.52);
      this.log('#' + a.id + ' was poisoned by a bloom');
    }
  }
  scavenge(a, c) {
    if (c.energy <= 0 || c.rot >= 1) return;
    const bite = portion(a, c);
    if (bite <= 0) return;
    const before = a.intake[3];
    this.feed(a, 3, carrionGain(a, c));
    c.energy -= bite;
    this.stats.scavenged++;
    if (c.rot >= 0.45) {
      this.stats.rotten++;
      a.rotMeals++;
      a.decayed += a.intake[3] - before;
    }
    if (this.r() < risk(a.p, c)) {
      a.sick = Math.max(a.sick, 3 + 4 * c.rot);
      reward(a, -20, 3);
      a.infections++;
      this.stats.illness++;
      this.log('#' + a.id + ' fell ill after eating #' + c.source.id);
    }
  }
  step() {
    const { halfWidth: XMAX, halfDepth: ZMAX } = this.landscape;
    const r = this.r,
      s = this.season,
      temp = this.temp;
    this.ground ??= habitats.map((_, i) => localTemp(temp, i));
    for (let i = 0; i < this.ground.length; i++)
      this.ground[i] += 0.025 * (localTemp(temp, i) - this.ground[i]);
    if (this.barrier && this.scenario === 'rejoin' && this.day >= this.reconnect) {
      this.barrier = false;
      this.log('Barrier removed');
    }
    if (this.time % 12 === 0) {
      const revision = this.landscape.revision;
      const beforeImpact =
        this.day === this.landscape.nextEvent
          ? new Set(this.scenery.filter((site) => site.tree && !site.hidden))
          : null;
      this.landscape.advance(this.day, this.offset, this.climate);
      if (revision !== this.landscape.revision) refreshResources(this, this.succession);
      for (const event of this.landscape.events)
        if (event.start === this.day) {
          this.damage.set(event.start, applyDisaster(this, event, beforeImpact));
          if (this.damage.size > 40) this.damage.delete(this.damage.keys().next().value);
        }
      const damp = [1, 1.8, 0.09, 0.28][this.climate];
      const grow = ([0.09, 0.069, 0.065, 0.072][s] * damp * this.growth) / 100;
      const ripen = ([0.069, 0.143, 0.24, 0.108][s] * damp * this.fruiting) / 100;
      for (const p of this.fruits) {
        if ((p.recoverAt || 0) > this.day || this.landscape.at(p.x, p.z).scar > 0.5) {
          p.food = false;
          continue;
        }
        if (!p.food)
          p.food =
            this.climateRng() < ripen * fruiting[p.home] * this.landscape.at(p.x, p.z).productivity;
        else if (this.climateRng() < (s === 3 ? 0.052 : this.climate === 2 ? 0.15 : 0.046))
          p.food = false;
      }
      for (const p of this.plants) {
        const chance = this.climateRng();
        if ((p.recoverAt || 0) > this.day || this.landscape.at(p.x, p.z).scar > 0.5) {
          p.food = false;
          continue;
        }
        if (!p.food)
          p.food =
            chance <
            grow * fertility[p.home] * growth[p.kind] * this.landscape.at(p.x, p.z).productivity;
        else if (this.climate === 2 && chance < 0.04) p.food = false;
      }
    }
    for (const c of this.carrion)
      c.rot += clamp(1 + (this.landscape.temperature(temp, c.x, c.z) - 18) * 0.029, 0.38, 1.85) / 132;
    this.carrion = this.carrion.filter((c) => c.energy > 0.01 && c.rot < 1);
    for (const a of this.animals) {
      a.age += 1 / 12;
      a.cool -= 1 / 12;
      a.home = this.landscape.biome(a.x, a.z);
      a.visits[a.home]++;
      const terrain = this.landscape.at(a.x, a.z);
      a.localAnomaly = terrain.anomaly;
      a.aridity = Math.max(0, 0.48 - terrain.moisture);
      const resistance = a.p;
      const shelterFactor = 1 - 0.75 * a.shelter;
      const looseSoil =
        terrain.altitude * 0.46 + terrain.shaking + terrain.wind * 0.35 + terrain.snow * 0.5;
      const dustExposure = terrain.dust * (1 - resistance.filtration) * shelterFactor;
      a.obscurity = dustExposure + terrain.snow * 0.48 + terrain.wind * 0.19;
      a.footing = 1 / (1 + looseSoil * (1 - resistance.balance) * shelterFactor + dustExposure * 0.45);
      if (a.progress < 1) {
        a.progress +=
          Math.min(1, 0.45 + a.nutrients, 0.48 + a.hydration, a.energy / 12) / 12 / a.p.mature;
        if (a.progress >= 1) {
          this.tree.get(a.id).adult = this.day;
          a.cohort.adult++;
          if (a.mixed) a.cohort.mixedAdult++;
        }
      }
      a.juvenile = maturity(a) < 1;
      prepare(this, a);
      if (a.site) a.site.value *= 0.992;
    }
    allocate(this, this.animals);
    for (const a of this.animals) {
      a.ground = this.ground;
      const exchangeNow = exchange(a, a.home, temp, this.light, a.shelter, a.asleep ? 0 : a.pace);
      a.coreTemp = exchangeNow.core;
      a.hydration = wet(a.home) ? 1 : Math.max(0, a.hydration - exchangeNow.loss / 12);
      a.output = stress(a.p, a.coreTemp).output * a.footing;
      a.heatCost = exchangeNow.heat * 1.25;
      a.nutrients = Math.max(0, a.nutrients - (a.juvenile ? 0.05 : 0.031) / 12);
      const cleared = Math.min(a.load, 0.022 + 0.073 * a.p.resistance);
      a.load -= cleared;
      const cost =
        a.heatCost +
        burn(a.p, a.coreTemp, a.asleep ? 0 : a.pace) *
          (a.asleep ? 0.73 - 0.57 * a.savings : 1) *
          (1 + 0.16 * (1 - a.mobility[a.home])) +
        (a.sick > 0 ? 4.2 : 0) +
        cleared * 6 +
        Math.max(0, 0.23 - a.hydration) * 6 +
        (0.07 * a.reserve) / 14;
      a.cost = cost;
      a.energy -= cost / 12;
      restore(a, cost);
      this.stats.restored += a.recovered;
      a.sick = Math.max(0, a.sick - 1 / 12);
      if (a.energy <= 0 || a.age > a.lifespan) {
        this.die(a, a.energy <= 0 ? (a.sick ? 'Illness' : 'Starvation') : 'Old age');
        continue;
      }
      if (this.time % 12 === 0) {
        for (let i = 0; i < habitats.length; i++) a.habits[i] *= 0.94;
        for (let i = 0; i < foods.length; i++) a.taste[i] *= 0.96;
        reward(a, -cost * 0.6);
      }
    }
    const group = this.animals.filter((a) => !a.dead);
    this.air = temp;
    const grid = indexWorld(this, group);
    this.experiment.begin(this);
    if (this.noSignals)
      for (const a of group) {
        a.signal = 0;
        a.call = 0;
      }
    const intentions = group.map((a) => decide(this, a, grid));
    for (let i = 0; i < group.length; i++) group[i].intent = intentions[i];
    for (const a of group) transfer(this, a);
    contest(this, group);
    resolve(this, group);
    for (let i = group.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
    const start = 0;
    for (let i = 0; i < group.length; i++) {
      const a = group[(i + start) % group.length];
      if (a.dead) continue;
      const p = a.p,
        { target, kind, rest } = a.intent;
      let { pace, action } = a.intent;
      a.prevHeading = a.heading;
      a.heading = a.intent.heading;
      if (a.handling > 0) {
        a.handling -= 1;
        if (!rest) {
          pace *= 0.55;
          action = 'Processing food';
        }
      } else if (
        !rest &&
        target &&
        kind !== 2 &&
        (target.food || (target.source && target.energy > 0)) &&
        (target.height === undefined || target.height <= a.p.height) &&
        touches(a, target)
      ) {
        if (kind === 3) this.scavenge(a, target);
        else this.eatPlant(a, target, kind);
        action = 'Feeding';
        pace = 0.14;
      }
      if (rest) pace = 0;
      else if (pace > 0.18)
        pace += (a.pace - pace) * clamp(0.27 + 0.23 * a.g.inertia + 0.08 * (p.mass - 1), 0.04, 0.72);
      const loaded = 1 + (a.reserve * 0.012 + 0.06 * Math.max(0, a.handling)) / (p.mass + 0.4);
      const thermal = a.output;
      const targetSpeed =
        (thermal *
          (a.sick ? 0.58 : 1) *
          pace *
          p.speed *
          a.mobility[a.home] *
          (0.72 + 0.28 * maturity(a)) *
          (0.8 + 0.2 * Math.min(1, a.hydration * 4))) /
        loaded;
      const acceleration = clamp((0.54 * p.drive) / (p.mass * loaded), 0.14, 1.7);
      a.velocity = rest
        ? 0
        : a.velocity + clamp(targetSpeed - a.velocity, -1.6 * acceleration, acceleration);
      const move = a.velocity / 12;
      if (move > 0.17 && (a.home === 0 || a.home === 3) && !a.intent.prey) a.needs.run++;
      if (a.intent.mate) a.needs.courtship++;
      a.prevX = a.x;
      a.prevZ = a.z;
      a.prevPhase = a.phase;
      a.x += move * Math.cos(a.heading);
      a.z += move * Math.sin(a.heading);
      if (this.landscape.obstructed({ x: a.prevX, z: a.prevZ, p }, a)) {
        a.x = a.prevX;
        a.z = a.prevZ;
        a.velocity = 0;
        a.heading += Math.PI * 0.6;
      }
      if (this.barrier && a.x < divide !== a.prevX < divide) {
        a.x = a.prevX;
        a.heading = Math.PI - a.heading;
      }
      if (Math.abs(a.x) > XMAX) {
        a.x = clamp(a.x, -XMAX, XMAX);
        a.heading = Math.PI - a.heading;
      }
      if (Math.abs(a.z) > ZMAX) {
        a.z = clamp(a.z, -ZMAX, ZMAX);
        a.heading = -a.heading;
      }
      if (this.time % 3 === 0) {
        a.trail.push({ x: a.x, z: a.z });
        if (a.trail.length > 14) a.trail.shift();
      }
      a.phase += move * (4 + 1.9 * a.g.rhythm);
      a.action = action;
      a.pace = pace;
    }
    this.animals = this.animals.filter((a) => !a.dead);
    if (this.time % 12 === 0) {
      const living = new Set(this.animals.map((a) => a.form));
      for (const id of this.forms.keys()) if (!living.has(id)) this.forms.delete(id);
    }
    for (const s of this.shelters) s.occupants = s.occupants.filter((a) => !a.dead);
    this.experiment.potential(this, group);
    breed(this, group);
    separate(this.animals, this);
    for (const a of this.animals) a.home = this.landscape.biome(a.x, a.z);
    this.carrion = this.carrion.filter((c) => c.energy > 0.01);
    this.time++;
    if (this.time % 12 === 0) {
      observe(this);
      this.record();
      if (this.season !== s) this.log(seasons[this.season] + ' began');
      if (this.history.at(-2).counts[0] && !this.animals.length) this.log('Population extinct');
    }
  }
}
