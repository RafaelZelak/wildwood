const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;
const palette = {
  Earthquake: ['112,61,28', '#ffbf69'],
  Thunderstorm: ['25,38,75', '#c5dfff'],
  Blizzard: ['215,240,255', '#fff'],
  Flood: ['35,108,167', '#bbfaff'],
  Drought: ['234,140,27', '#ffe9aa'],
  'Dust storm': ['200,113,24', '#ffda98'],
};

export function shake(view, world, clock) {
  const quake = world.landscape.events.find((event) => event.kind === 'Earthquake');
  let transform = '';
  if (quake && !reducedMotion.matches) {
    if (view.lastQuake !== quake) {
      view.lastQuake = quake;
      view.shockStart = clock;
    }
    const seconds = clock - view.shockStart;
    const distance = Math.hypot(quake.x - view.x, quake.z - view.z);
    const strength =
      Math.max(0, 1 - seconds / 1.3) * quake.power * (distance < quake.radius * 1.5 ? 10 : 3);
    if (strength > 0 && view.previousClock !== clock) {
      transform =
        'translate(' +
        Math.sin(79 * seconds) * strength +
        'px,' +
        Math.cos(57 * seconds) * strength * 0.69 +
        'px) scale(1.025)';
    }
  }
  view.previousClock = clock;
  if (view.el.style.transform !== transform) view.el.style.transform = transform;
}

function ring(context, radius, progress, color) {
  context.globalAlpha = 1 - progress;
  context.strokeStyle = color;
  context.lineWidth = 2 + 5 * (1 - progress);
  context.beginPath();
  context.arc(0, 0, radius * progress, 0, tau);
  context.stroke();
  context.globalAlpha = 1;
}

export function paintWeather(view, world, clock) {
  const context = view.c;
  for (const event of world.landscape.events) {
    const [x, y] = view.project(event.x, event.z);
    const radius = event.radius * view.unit;
    if (x + radius < 0 || x - radius > innerWidth || y + radius < 0 || y - radius > innerHeight)
      continue;
    const [haze, highlight] = palette[event.kind];
    const quake = event.kind === 'Earthquake',
      flood = event.kind === 'Flood',
      storm = event.kind === 'Thunderstorm';
    const dust = event.kind === 'Dust storm',
      snow = event.kind === 'Blizzard';
    const time = reducedMotion.matches ? 0.23 : clock;
    context.save();
    context.translate(x, y);
    context.scale(1, 0.61);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, 'rgba(' + haze + ',' + (quake ? 0.12 : 0.5) + ')');
    gradient.addColorStop(0.66, 'rgba(' + haze + ',.24)');
    gradient.addColorStop(1, 'rgba(' + haze + ',0)');
    context.fillStyle = gradient;
    context.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    context.beginPath();
    context.arc(0, 0, radius, 0, tau);
    context.clip();
    if (quake || flood) {
      for (let wave = 0; wave < 3; wave++)
        ring(context, radius, (time * (quake ? 0.66 : 0.24) + wave / 3) % 1, highlight);
    }
    context.fillStyle = highlight;
    for (let i = 1; i <= 260; i++) {
      const progress = (i * 0.37 + time * (quake ? 0.74 : storm ? 0.81 : 0.15)) % 1;
      let east = (((i * 0.618 + time * (dust ? 0.39 : 0.04)) % 1) * 2 - 1) * radius;
      let north = (progress * 2 - 1) * radius;
      if (quake) {
        const angle = i * 2.4;
        east = Math.cos(angle) * radius * (0.21 + 0.42 * progress);
        north =
          Math.sin(angle) * radius * (0.21 + 0.42 * progress) -
          Math.sin(progress * Math.PI) * radius * 0.23;
        context.fillStyle = i % 3 ? '#b48354' : '#564738';
      }
      context.globalAlpha = (1 - progress) * 0.86;
      context.fillRect(
        east,
        north,
        quake ? 6 : flood ? 22 : dust ? 31 : snow ? 4 : 2,
        quake ? 9 : snow ? 7 : storm ? 24 : 3,
      );
    }
    context.globalAlpha = 1;
    if (storm && time % 2.8 < 0.28 && !reducedMotion.matches) {
      const strike = Math.floor(time / 2.8);
      context.beginPath();
      context.moveTo(0, -radius);
      for (let segment = 1; segment < 12; segment++)
        context.lineTo(
          Math.cos(strike + segment * 2.6) * radius * 0.07 + ((strike % 3) - 1) * radius * 0.26,
          radius * (segment / 10 - 1),
        );
      context.shadowColor = '#8fcfff';
      context.shadowBlur = 18;
      context.strokeStyle = 'white';
      context.lineWidth = 3;
      context.stroke();
    }
    context.restore();
  }
}
