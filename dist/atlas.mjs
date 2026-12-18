import { markup } from './language.mjs';
import { habitats, colors } from './habitat.mjs';
const base = document.createElement('canvas');
const layer = base.getContext('2d');
let lastLandscape, revision;
function renderTerrain(landscape) {
  if (lastLandscape === landscape && revision === landscape.revision) return;
  const { halfWidth: XMAX, halfDepth: ZMAX } = landscape;
  base.width = XMAX * 4;
  base.height = ZMAX * 4;
  lastLandscape = landscape;
  revision = landscape.revision;
  const tiles = landscape.tiles;
  for (let i = 0; i < habitats.length; i++) {
    for (const { x, z, scar, height } of tiles[i]) {
      const left = (x + XMAX) * 2 - 1,
        top = (z + ZMAX) * 2 - 1;
      layer.fillStyle = scar > 0.46 ? '#442c29' : colors[i];
      layer.fillRect(left, top, 2, 2);
      layer.fillStyle =
        'rgba(16,44,43,' +
        (0.08 + height * 0.025 + 0.07 * Math.cos(x * 0.73 + z * 0.32) + 0.05 * Math.sin(z * 0.32)) +
        ')';
      layer.fillRect(left, top, 2, 2);
    }
  }
}
export function paint(canvas, w, view, full = false) {
  renderTerrain(w.landscape);
  const W = base.width,
    H = base.height;
  const c = canvas.getContext('2d');
  c.save();
  c.scale(canvas.width / W, canvas.height / H);
  c.imageSmoothingEnabled = false;
  c.drawImage(base, 0, 0);
  c.translate(W / 2, H / 2);
  for (const event of w.landscape.events) {
    c.strokeStyle = '#ffefaf';
    c.lineWidth = 1.7;
    c.fillStyle = '#ea821e44';
    c.beginPath();
    c.arc(event.x * 2, event.z * 2, event.radius * 2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  if (w.barrier) {
    c.fillStyle = '#583716';
    c.fillRect(11, -H / 2, 2, H);
  }
  if (full) {
    for (const s of w.shelters) {
      if (s.buried) continue;
      c.fillStyle = '#143636';
      c.strokeStyle = '#eff9f4';
      c.lineWidth = 0.47;
      c.beginPath();
      c.moveTo(s.x * 2 - 1.7, s.z * 2 + 1.3);
      c.lineTo(s.x * 2, s.z * 2 - 1.6);
      c.lineTo(s.x * 2 + 1.7, s.z * 2 + 1.3);
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
  for (const a of w.animals) {
    const x = a.x * 2,
      z = a.z * 2;
    c.fillStyle = '#183b4099';
    c.fillRect(x - 1.3, z - 1.3, 2.6, 2.6);
    c.fillStyle = a.asleep ? '#c6defd' : '#ffffff';
    c.fillRect(x - 0.8, z - 0.8, 1.6, 1.6);
  }
  c.translate(view.x * 2, view.z * 2);
  c.rotate(-view.angle);
  const dx = innerWidth / (view.unit || 32),
    dz = innerHeight / 0.61 / (view.unit || 32);
  for (const [stroke, width] of [
    ['#142c36aa', 2.8],
    ['white', 1.3],
  ]) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.strokeRect(-dx, -dz, 2 * dx, 2 * dz);
  }
  c.restore();
}
export function openAtlas(w, view, panel, dialog, jump) {
  panel(
    'World atlas',
    'atlas',
    '<p>Select a biome or a point on the map. Dots show organisms and triangles mark natural shelters.</p><canvas id="overview" width="672" height="492"></canvas><div id="atlasGrid"></div>',
    true,
  );
  const { tiles, events, history, halfWidth: XMAX, halfDepth: ZMAX } = w.landscape;
  const { cells, original } = w.landscape;
  const changed = cells.filter((cell, index) => cell.home !== original[index]).length;
  const log = document.createElement('section');
  log.id = 'earthLog';
  log.innerHTML = markup(
    '<strong>' +
      XMAX * 2 +
      ' × ' +
      ZMAX * 2 +
      ' · Seed ' +
      w.seed +
      ' · ' +
      changed +
      ' / ' +
      cells.length +
      ' changed tiles</strong><small>Local events</small>',
  );
  for (const event of history.slice(0, 5)) {
    const button = document.createElement('button');
    button.innerHTML = markup(
      '<b>' +
        event.kind +
        '</b><span>' +
        habitats[event.origin] +
        ' · Day ' +
        event.start +
        '</span>' +
        (events.includes(event) ? '<em>Live</em>' : ''),
    );
    const damage = w.damage.get(event.start);
    if (damage)
      button.insertAdjacentHTML(
        'beforeend',
        markup(
          '<small>' +
            damage.lost +
            ' patches lost · ' +
            damage.trees +
            ' fallen trees · ' +
            damage.buried +
            ' buried shelters · ' +
            damage.injured +
            ' injured · ' +
            damage.deaths +
            ' deaths</small>',
        ),
      );
    button.onclick = () => jump(event.x, event.z, null, 1.06);
    log.append(button);
  }
  if (!history.length)
    log.insertAdjacentHTML('beforeend', markup('<small>No events recorded yet</small>'));
  dialog.querySelector('#atlasGrid').before(log);
  const atlas = dialog.querySelector('#overview');
  atlas.width = XMAX * 12;
  atlas.height = ZMAX * 12;
  const controls = document.createElement('div');
  controls.className = 'options';
  controls.innerHTML = markup(
    '<button class="active">Current map</button><button>Initial terrain</button><button>Changed terrain</button>',
  );
  atlas.before(controls);
  const buttons = Array.from(controls.children);
  const terrainCanvas = atlas.getContext('2d');
  function display(mode) {
    buttons.forEach((button, index) => button.classList.toggle('active', index === mode));
    if (mode === 0) return paint(atlas, w, view, true);
    cells.forEach(({ x, z, home }, index) => {
      terrainCanvas.fillStyle =
        mode === 1 ? colors[original[index]] : home === original[index] ? '#263e3a' : colors[home];
      terrainCanvas.fillRect((x + XMAX - 0.5) * 6, (z + ZMAX - 0.5) * 6, 6, 6);
    });
  }
  buttons.forEach((button, index) => (button.onclick = () => display(index)));
  display(0);
  atlas.onclick = (e) => {
    const x = ((e.offsetX / atlas.clientWidth) * 2 - 1) * XMAX,
      z = ((e.offsetY / atlas.clientHeight) * 2 - 1) * ZMAX;
    const site = w.shelters.find((s) => !s.buried && (s.x - x) ** 2 + (s.z - z) ** 2 < 1.3);
    jump(site?.x ?? x, site?.z ?? z, site);
  };
  for (const [i, name] of habitats.entries()) {
    if (!tiles[i].length) continue;
    const residents = w.animals.filter((a) => a.home === i);
    const b = document.createElement('button');
    const spots = w.shelters.filter((s) => !s.buried && s.home === i);
    let point,
      best = -Infinity;
    for (const tile of tiles[i]) {
      const { x, z } = tile;
      const margin = Math.min(20, XMAX - Math.abs(x), ZMAX - Math.abs(z));
      const nearby = (o) => Math.max(0, 1 - ((x - o.x) ** 2 + (z - o.z) ** 2) / 100);
      let score = margin * 1.6;
      for (const site of spots) score += nearby(site) * (1 + site.quality);
      for (const a of residents) score += nearby(a) * 0.45;
      for (const dx of [-6, 0, 6])
        for (const dz of [-6, 0, 6]) if (w.landscape.biome(x + dx, z + dz) === i) score++;
      if (score > best) {
        best = score;
        point = tile;
      }
    }
    b.innerHTML = markup(
      '<i style="background:' +
        colors[i] +
        '"></i><span>' +
        name +
        '<small>' +
        residents.length +
        ' alive · ' +
        spots.length +
        ' shelters</small></span><b>' +
        Math.round(w.landscape.temperature(w.temp, point.x, point.z)) +
        '°C</b>',
    );
    b.onclick = () => jump(point.x, point.z, null, 1.58);
    dialog.querySelector('#atlasGrid').append(b);
  }
}
export const label = (view, w) => habitats[w.landscape.biome(view.x, view.z)];
