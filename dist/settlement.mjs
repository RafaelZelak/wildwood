import { treeForm } from './canopy.mjs';
import { wet, wooded, fruiting } from './habitat.mjs';
import { crop, provision } from './nutrition.mjs';

export function placeResources(landscape, random) {
  const { halfWidth: XMAX, halfDepth: ZMAX } = landscape;
  const bins = new Map();
  const shelters = [],
    plants = [],
    fruits = [],
    scenery = [];
  const reserve = (cell, radius) => {
    if (cell.barrier) return;
    const x = cell.x + random() * 0.6 - 0.3,
      z = cell.z + random() * 0.6 - 0.3;
    if (Math.abs(x) + radius > XMAX || Math.abs(z) + radius > ZMAX) return;
    const column = Math.floor(x / 4),
      row = Math.floor(z / 4);
    for (let east = column - 1; east <= column + 1; east++) {
      for (let south = row - 1; south <= row + 1; south++) {
        const adjacent = bins.get(east + south * 100);
        if (
          adjacent?.some(
            (site) => (x - site.x) ** 2 + (z - site.z) ** 2 < (radius + site.clearance + 0.21) ** 2,
          )
        )
          return;
      }
    }
    const site = { x, z, home: cell.home, clearance: radius };
    const key = column + row * 100;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(site);
    return site;
  };
  function scatter(density, place) {
    for (const [habitat, tiles] of landscape.tiles.entries()) {
      let remaining = Math.round(tiles.length * density(habitat));
      for (let attempt = remaining * 15; attempt > 0 && remaining > 0; attempt--) {
        if (place(tiles[Math.floor(random() * tiles.length)])) remaining--;
      }
    }
  }
  scatter(
    () => 1 / 183,
    (cell) => {
      const cave = random() < 0.28 + cell.altitude * 0.67;
      const radius = cave ? 1.42 : 1.08;
      const site = reserve(cell, radius);
      if (!site) return;
      const baseKind = cave ? 'Cave' : 'Hollow';
      return shelters.push({
        ...site,
        radius,
        baseKind,
        kind: wet(cell.home) ? 'Rock pool' : baseKind,
        id: shelters.length + 1,
        capacity: cave ? 2 : 1,
        quality: 0.46 + random() * 0.52,
        occupants: [],
        disputes: 0,
      });
    },
  );
  scatter(
    (home) => 0.016 * fruiting[home],
    (cell) => {
      const site = reserve(cell, 0.97);
      if (!site) return;
      const tier = Math.floor(random() ** 1.48 * 3),
        height = [0.55, 1.16, 1.82][tier];
      return fruits.push(
        provision({ ...site, tier, height, initialHeight: height, food: random() < 0.34 }, random),
      );
    },
  );
  scatter(
    (home) => (wooded(home) ? 0.069 : 0.016),
    (cell) => {
      if (wet(cell.home)) return;
      const site = reserve(cell, 1.08);
      if (!site) return;
      return scenery.push({
        ...site,
        tree: true,
        size: 4.25 + 1.15 * random(),
        variant: Math.floor(random() * 5),
      });
    },
  );
  scatter(
    (home) =>
      [
        0.12, 0.113, 0.112, 0.081, 0.097, 0.136, 0.088, 0.095, 0.075, 0.097, 0.125, 0.114, 0.106, 0.102,
        0.09, 0.04,
      ][home],
    (cell) => {
      if (cell.texture < -0.49 && random() < 0.83) return;
      const site = reserve(cell, 0.64);
      if (!site) return;
      return plants.push(
        provision({ ...site, food: random() < 0.73, kind: crop(cell.home, random) }, random),
      );
    },
  );
  scatter(
    () => 0.037,
    (cell) => {
      const site = reserve(cell, 0.46);
      if (!site) return;
      return scenery.push({
        ...site,
        tree: false,
        size: 1.2 + 0.58 * random(),
        variant: Math.floor(random() * 5),
      });
    },
  );
  return { shelters, plants, fruits, scenery };
}

export function refreshResources(world, random) {
  const { landscape, plants, fruits, shelters, scenery } = world;
  for (const site of shelters) {
    site.home = landscape.biome(site.x, site.z);
    site.kind = wet(site.home) ? 'Rock pool' : site.baseKind;
  }
  for (const plant of plants) {
    const home = landscape.biome(plant.x, plant.z);
    if (home === plant.home) continue;
    plant.home = home;
    if (world.uniform || world.seeds) continue;
    const kind = crop(home, random);
    if (kind !== plant.kind) provision(Object.assign(plant, { kind, food: false }), random);
  }
  for (const fruit of fruits) {
    fruit.home = landscape.biome(fruit.x, fruit.z);
    if (wet(fruit.home)) fruit.food = false;
  }
  for (const prop of scenery) {
    const home = (prop.home = landscape.biome(prop.x, prop.z));
    const dry = home === 3 || home === 9;
    const cell = landscape.at(prop.x, prop.z);
    const tree = prop.tree ? treeForm(prop, cell) : null;
    prop.hidden =
      (prop.recoverAt || 0) > world.day || cell.scar > 0.5 || wet(home) || (prop.tree && !tree);
    prop.kind = prop.tree
      ? tree
      : dry
        ? 'cactus'
        : home === 8 || home === 15 || home === 4 || prop.variant < 2
          ? 'rock'
          : prop.variant === 2
            ? 'flower'
            : 'bush';
  }
}
