export const XMAX = 56,
  ZMAX = 41,
  LIMIT = 420;
export const habitats = [
  'Plains',
  'Forest',
  'River',
  'Desert',
  'Permafrost',
  'Jungle',
  'Beach',
  'Lake',
  'Mountains',
  'Caatinga',
  'Marsh',
  'Savanna',
  'Taiga',
  'Steppe',
  'Highlands',
  'Extreme hills',
];
export const environmentCues = [
  'tractionCue',
  'obstacleCue',
  'depthCue',
  'warmingCue',
  'slowingCue',
  'damageCue',
  'roughnessCue',
  'thirstCue',
];
export const colors = [
  '#a8d964',
  '#4ca35a',
  '#50dcd5',
  '#f2ba61',
  '#d6f1ff',
  '#169c7b',
  '#ffe8a6',
  '#469ede',
  '#969698',
  '#caaa68',
  '#699f84',
  '#d0bc56',
  '#60978c',
  '#a8b47d',
  '#92ad66',
  '#807b72',
];
export const cover = [
  0.06, 0.37, 0.18, 0.02, 0.09, 0.5, 0.05, 0.24, 0.13, 0.23, 0.46, 0.15, 0.41, 0.09, 0.21, 0.06,
];
export const fertility = [
  1.04, 0.87, 1.28, 0.83, 0.87, 1.37, 0.96, 1.12, 0.78, 0.88, 1.19, 1, 0.91, 0.93, 1, 0.55,
];
export const fruiting = [
  0.94, 1.16, 0, 0.62, 0.58, 1.32, 0.83, 0, 0.36, 0.7, 0.68, 0.87, 0.65, 0.53, 0.79, 0.12,
];
export const wet = (h) => h === 2 || h === 7;
export const wooded = (h) => h === 1 || h === 5 || h === 12;
const slopes = [1, 0.76, 0.54, 1.12, 0.61, 0.46, 0.7, 0.39, 0.8, 1, 0.66, 0.94, 0.76, 0.91, 0.88, 0.68],
  offsets = [0, 3, 7, 7, -14, 16, 8, 10, -5, 9, 10, 8, -5, 0, -2, -9];
export const localTemp = (temp, h) => temp * slopes[h] + offsets[h];
export const terrain = [
  [0, 0.94, 0.04, 0.22],
  [0, 0.67, 0.38, 0.57],
  [0.71, 0.26, 0.05, 0.54],
  [0, 0.34, 0.03, 0.19],
  [0, 0.24, 0.08, 0.35],
  [0, 0.56, 0.56, 0.74],
  [0.1, 0.44, 0.04, 0.26],
  [1, 0.1, 0.01, 0.12],
  [0, 0.41, 0.31, 1],
  [0, 0.53, 0.28, 0.52],
  [0.55, 0.27, 0.46, 0.62],
  [0, 0.81, 0.16, 0.29],
  [0, 0.45, 0.44, 0.62],
  [0, 0.71, 0.09, 0.36],
  [0, 0.68, 0.21, 0.81],
  [0, 0.23, 0.52, 1.8],
];
export function performance(p) {
  return terrain.map(([depth, traction, obstacles, rough]) => {
    const purchase = traction + 0.31 * p.pads + 0.33 * p.grip * rough;
    const land =
      (0.68 + 0.36 * purchase + 0.53 * p.stride * purchase + 0.19 * p.grip * rough - 0.16 * p.fins) /
      (1 + obstacles * (0.6 + 0.28 * p.width - 0.53 * p.grip));
    const swim =
      (0.63 + p.fins * 0.83 + 0.34 * p.gills + 0.26 * (p.elastic - 0.46)) /
      (1 + 0.44 * p.look.legs + 0.26 * p.fur + 0.15 * p.stride + (0.19 * p.width) / p.length);
    return Math.max(0.24, land * (1 - depth) + swim * depth);
  });
}
