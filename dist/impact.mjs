import { wet } from './habitat.mjs';

const stressors = {
  Earthquake: { damage: 67, recovery: 72, defense: (body) => body.balance * 0.6 + body.shell * 0.4 },
  Flood: { damage: 38, recovery: 28, defense: (body) => body.fins * 0.6 + body.gills * 0.4 },
  Thunderstorm: { damage: 25, recovery: 21, defense: (body) => body.grip * 0.6 + body.shell * 0.4 },
  Blizzard: {
    damage: 30,
    recovery: 28,
    defense: (body) => body.fur * 0.5 + body.adipose * 0.3 + body.heat * 0.2,
  },
  'Dust storm': { damage: 22, recovery: 23, defense: (body) => body.filtration },
  Drought: {
    damage: 16,
    recovery: 50,
    defense: (body) => body.waterRetention * 0.65 + body.seal * 0.35,
  },
};

export function applyDisaster(world, event, standingTrees) {
  const report = { lost: 0, trees: 0, buried: 0, injured: 0, deaths: 0 };
  const hazard = stressors[event.kind];
  const quake = event.kind === 'Earthquake';
  const exposure = (site) => {
    const radiusSquared = (site.x - event.x) ** 2 + (site.z - event.z) ** 2;
    const power = event.power * Math.max(0, 1 - radiusSquared / event.radius ** 2);
    if (!power) return 0;
    if (event.kind === 'Flood' || event.kind === 'Drought') {
      if (wet(site.home)) return 0;
      if (event.kind === 'Flood') return power * (1 - world.landscape.at(site.x, site.z).altitude);
    }
    return power;
  };
  for (const site of world.shelters) {
    if (quake && world.landscape.at(site.x, site.z).scar > 0.5 && !site.buried) {
      site.buried = true;
      report.buried++;
    }
  }
  for (const site of [...world.plants, ...world.fruits, ...world.scenery]) {
    const force = exposure(site);
    if (!force) continue;
    const ground = world.landscape.at(site.x, site.z);
    const resistance = 0.16 + 0.41 * (0.5 + 0.5 * Math.sin(site.x * 17 + site.z * 53 + event.angle));
    if (force < resistance && ground.scar <= 0.5) continue;
    if (site.tree && (quake || event.kind === 'Thunderstorm' || event.kind === 'Flood')) {
      if (standingTrees ? standingTrees.has(site) : !site.hidden) report.trees++;
      site.hidden = true;
      site.recoverAt = world.day + Math.ceil(force * 180);
    }
    if (site.food !== undefined) {
      if (site.food) report.lost++;
      site.food = false;
      site.recoverAt = Math.max(site.recoverAt || 0, world.day + Math.ceil(force * hazard.recovery));
    }
  }
  for (const animal of world.animals) {
    const force = exposure(animal);
    if (force <= 0) continue;
    const protection = Math.min(0.9, hazard.defense(animal.p) * 0.8);
    const shelter = quake ? 0 : animal.shelter;
    const damage = hazard.damage * force * (1 - protection) * (1 - 0.8 * shelter);
    animal.energy -= damage;
    animal.alarm = Math.max(animal.alarm, force);
    animal.lastImpact = world.time;
    if (animal.energy <= 0) {
      world.die(animal, 'Natural disaster');
      report.deaths++;
    } else report.injured++;
  }
  if (report.deaths) world.animals = world.animals.filter((animal) => !animal.dead);
  return report;
}
