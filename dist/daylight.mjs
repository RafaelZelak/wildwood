const smooth = (t) => t * t * (3 - 2 * t);
export function lightTarget(hour, season, speed, steady = false) {
  if (steady || speed >= 5) return 0;
  const length = [12, 15, 12, 9][season];
  const t = (Math.abs(hour - 12) - length / 2 + 4.5) / 9;
  return smooth(Math.min(1, Math.max(0, t))) * (speed >= 2 ? 0.24 : 0.8);
}
export function illumination(shade, hour, season, speed, steady, dt) {
  const target = lightTarget(hour, season, speed, steady);
  const rate = target === 0 ? 1.8 : 1.35;
  return shade + (target - shade) * (1 - Math.exp(-rate * Math.min(0.1, Math.max(0, dt))));
}
