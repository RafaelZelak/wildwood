const flora = [
  ['oak', 'birch', 'acacia', 'bloom'],
  ['oak', 'birch', 'pine', 'bloom', 'spruce'],
  [],
  ['yucca', 'acacia'],
  ['spruce', 'larch'],
  ['palm', 'kapok', 'bloom', 'fig'],
  ['palm', 'yucca', 'fig'],
  [],
  ['larch', 'spruce', 'pine'],
  ['yucca', 'acacia', 'baobab'],
  ['willow', 'cypress', 'fig'],
  ['baobab', 'acacia', 'bloom'],
  ['spruce', 'pine', 'larch', 'birch'],
  ['birch', 'acacia', 'larch'],
  ['larch', 'pine', 'oak', 'birch'],
  ['spruce', 'larch'],
];

export function treeForm(site, cell) {
  const options = flora[cell.home];
  if (!options?.length) return null;
  if ((cell.home === 4 && cell.heat < 0.1) || cell.altitude > 0.92 || cell.moisture < 0.1) return null;
  const index = Math.floor(
    ((((Math.sin(site.x * 183 + site.z * 67) * 431.71) % 1) + 1) % 1) * options.length,
  );
  return options[index];
}

const crowns = {
  birch: ['f1e0bc', '83c65a', 8, 4, 8],
  bloom: ['674134', 'f583a2', 6, 6, 5],
  acacia: ['785436', 'afb943', 8, 7, 3],
  baobab: ['ae7044', '7faa39', 9, 5, 4],
  yucca: ['ab8551', '7a9e50', 5, 3, 4],
  spruce: ['63432e', '245b56', 3, 5, 14],
  larch: ['743f29', '669243', 5, 4, 10],
  fig: ['634a3a', '29904c', 6, 7, 6],
  kapok: ['906837', '358549', 10, 6, 5],
  willow: ['685436', '60a34a', 7, 6, 5],
  cypress: ['65503a', '2e724e', 4, 3, 12],
};

export const branchingTree = (kind) => Object.hasOwn(crowns, kind);

export function buildTree(kind, variant, season, random, box, tint) {
  const [bark, green, base, radius, height] = crowns[kind];
  const conical = height > 9;
  const autumn = season === 2 && ['birch', 'larch', 'bloom'].includes(kind);
  const foliage = autumn ? ['e39a2c', 'd46332', 'eed260'][variant % 3] : green;
  const trunk = kind === 'baobab' ? 4 : kind === 'birch' ? 1 : 2;
  const crownBase = base + (variant % 3) - 1;
  const offset = Math.floor(trunk / 2);
  box(-offset, 0, -offset, trunk, crownBase + 2, trunk, bark);
  if (kind === 'birch') for (let y = 1; y < crownBase; y += 3) box(0, y, 0, 1, 1, 1, '544e43');
  if (kind === 'kapok' || kind === 'baobab' || kind === 'willow') {
    for (const sign of [-1, 1])
      for (let step = 0; step < 4; step++) {
        box(sign * step, crownBase - 3 + step, 0, 1, 2, 1, bark);
        box(sign * step, 0, 0, 1, 4 - step, 1, bark);
      }
  }
  for (let layer = 0; layer < height; layer++) {
    const fraction = (layer + 0.4) / height;
    const breadth =
      radius *
      (conical
        ? (1 - fraction) * (0.83 + 0.27 * (layer % 3 === 0)) + 0.11
        : Math.sqrt(1 - (2 * fraction - 1) ** 2));
    for (let east = -radius; east <= radius; east++)
      for (let south = -radius; south <= radius; south++) {
        const distance = Math.hypot(east, south);
        if (distance > breadth + random() * 0.82) continue;
        const shade = 0.79 + fraction * 0.32 + random() * 0.14;
        const drop =
          kind === 'willow' && distance > 3 && random() < 0.5 ? 1 + Math.floor(random() * 5) : 0;
        box(east, crownBase + layer - drop, south, 1, 1 + drop, 1, tint(foliage, shade).slice(1));
      }
  }
}
