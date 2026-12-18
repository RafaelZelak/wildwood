import { mapSizes } from './landscape.mjs';
import { dashboard, census, summary } from './dashboard.mjs';
import { markup, translate, localizeShell } from './language.mjs';
import { laboratory } from './lab.mjs';
import { intervene } from './assay.mjs';
import { family } from './family.mjs';
import { status, menu, traitsPanel } from './profile.mjs';
import { palette, preference } from './nutrition.mjs';
import { openAtlas, paint, label } from './atlas.mjs';
import { newOrgans } from './adaptation.mjs';
import { habitats, localTemp, colors as habitatColors, terrain } from './habitat.mjs';
import {
  World,
  startingPopulation,
  seasons,
  weather,
  clamp,
  founder,
  burn,
  organs,
  risk,
  diet,
  foods,
} from './sim.mjs';
import { portrait } from './creature.mjs';
import { View, model } from './view.mjs';
import icons from './icons.mjs';
localizeShell();
let steadyLight = false;
const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s);
const icon = (name, n = 20) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
for (let el of all('[data-icon]')) el.innerHTML = markup(icon(el.dataset.icon));
const scene = $('#scene'),
  view = new View(scene),
  dlg = $('dialog'),
  aside = $('aside');
let world = new World(127),
  paused = false,
  speed = 1,
  selected = null,
  clock = 0,
  elapsed = 0,
  last = 0,
  nextUI = 0,
  mode = '',
  toastTimer,
  follow = false;
const names = ['Organisms', 'Forms', 'Forage', 'Fruit', 'Carrion'],
  colors = ['#80e4ff', '#dbb6ff', '#9beb82', '#ff9967', '#ffc8b8'];
const traits = ['Cells', 'Speed', 'Sensing', 'Mass', 'Coating', 'Digestion', 'Reach', 'Gut tolerance'];
const moon =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#d0caff" stroke-width="2"><path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/></svg>';
const heart =
  '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="#ff95b8" stroke-width="2" stroke-linejoin="round"><path d="M12 20 3.6 11C-.5 6.1 6.8-.2 12 6c5.2-6.2 12.5.1 8.4 5Z"/></svg>';
const skull =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M7 21v-4a9 9 0 1 1 10 0v4Z"/><circle cx="8.6" cy="11" r="1.5"/><circle cx="15.4" cy="11" r="1.5"/><path d="M10.5 18v3m3-3v3"/></svg>';
function badge(body, t = 0) {
  const div = document.createElement('div');
  div.className = 'portrait';
  if (t === 4) div.innerHTML = markup(skull);
  else if (body) div.append(portrait(body));
  else {
    const img = t === 3 ? model('fruit', 0.53, 1, 1) : model('food', 0.53, 2),
      el = img.cloneNode();
    el.getContext('2d').drawImage(img, 0, 0);
    div.classList.add('plant');
    div.append(el);
  }
  return div;
}
names.forEach((name, t) => {
  const row = document.createElement('button');
  row.className = 'row';
  row.append(badge(t >= 2 ? null : founder(), t));
  row.insertAdjacentHTML(
    'beforeend',
    markup(
      `<strong>${name}<small>${['Living', 'Similar builds', 'Wild foods', 'Ripe clusters', 'Bodies'][t]}</small></strong><span></span><b></b>`,
    ),
  );
  row.onclick = () => (t === 1 ? gallery() : insights(t));
  $('#rows').append(row);
});
function graph(values, t, width = 52, height = 27, label = names[t]) {
  let min = Math.min(...values),
    max = Math.max(...values);
  const points = values.map((v, i) => [
    (i * width) / (values.length - 1 || 1),
    max === min ? height / 2 : height - 4 - ((height - 8) * (v - min)) / (max - min),
  ]);
  if (points.length === 1) points.push([width, height / 2]);
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="max-width:100%;overflow:visible" aria-label="${label} trend"><path d="M0,${height} L${points.join(' ')} L${width},${height}Z" fill="${colors[t]}" opacity=".09"/><polyline fill="none" stroke="${colors[t]}" stroke-width="2" stroke-linejoin="round" points="${points.join(' ')}"/><circle cx="${width}" cy="${points.at(-1)[1]}" r="2.5" fill="${colors[t]}"/></svg>`;
}
function toast(message) {
  clearTimeout(toastTimer);
  $('#notice').textContent = translate(message);
  $('#notice').hidden = false;
  toastTimer = setTimeout(() => ($('#notice').hidden = true), 2600);
}
function playUI() {
  $('#play').innerHTML = markup(icon(paused ? 'play' : 'pause'));
  $('#play').title = translate(paused ? 'Play' : 'Pause');
  $('#play').setAttribute('aria-label', $('#play').title);
  $('#live').textContent = translate(paused ? 'Paused' : 'Live');
  $('#live').classList.toggle('off', paused);
  all('#speeds button').forEach((b) => b.classList.toggle('active', parseInt(b.textContent) === speed));
}
let lastNotice,
  noticeUntil = 0;
function refresh() {
  let w = world;
  const time = String((w.hour + Math.floor(elapsed * 2)) % 24).padStart(2, '0') + ':00';
  paint($('#mini'), w, view);
  const alert = document.querySelector('#weatherAlert');
  const recent = w.landscape.history[0];
  if (lastNotice !== recent) {
    lastNotice = recent;
    noticeUntil = clock + 5;
  }
  const event = clock < noticeUntil ? recent : w.landscape.events.at(-1);
  alert.hidden = !event;
  if (event) {
    alert.textContent = translate(event.kind) + ' · ' + translate(habitats[event.origin]);
    const damage = w.damage.get(event.start);
    if (damage)
      alert.textContent +=
        ' · ' + translate(damage.lost + ' patches lost · ' + damage.deaths + ' deaths') + ' →';
    alert.onclick = () => {
      view.zoom = 1.08;
      view.x = event.x;
      view.z = event.z;
      view.bg = null;
      follow = false;
    };
  }
  $('#region').textContent = translate(label(view, w));
  const fast = speed >= 5 && !paused;
  $('#climate').classList.toggle('night', !steadyLight && !fast && speed === 1 && w.light < 0.5);
  $('#climate').innerHTML = markup(
    icon(['sprout', 'sun', 'leaf', 'snowflake'][w.season]) +
      seasons[w.season] +
      '<div class="divider"></div>Day ' +
      w.day +
      '<div class="divider"></div>' +
      (fast
        ? '<span title="Fast forward">' + speed + '×</span>'
        : (w.light < 0.5 ? moon : icon('sun')) + time) +
      '<div class="divider"></div>' +
      w.temp +
      '°C',
  );
  let counts = w.counts();
  let largest = w.animals.reduce(
    (best, a) => (!best || a.body.length > best.body.length ? a : best),
    null,
  );
  if (largest && largest.id !== lastForm) {
    all('.row')[1].firstChild.replaceWith(badge(largest.body));
    lastForm = largest.id;
  }
  all('.row').forEach((row, t) => {
    row.querySelector('b').textContent = translate(counts[t]);
    row.querySelector('span').innerHTML = markup(
      graph([...w.history.slice(-22).map((h) => h.counts[t]), counts[t]], t),
    );
  });
  $('#generation').textContent = translate(w.generation);
  const birth = $('#birthLog');
  birth.hidden = !w.births.length;
  const baby = w.births[0];
  if (!baby) delete birth.dataset.key;
  if (baby && birth.dataset.key !== String(baby.id)) {
    birth.dataset.key = baby.id;
    birth.innerHTML = markup(
      heart +
        '<span>Newborn #' +
        baby.id +
        '<small>Day ' +
        baby.day +
        ' · Birth log</small></span><b>' +
        w.stats.born +
        '</b>',
    );
  }
  const log = $('#huntLog');
  log.hidden = !w.kills.length;
  const last = w.kills[0];
  if (!last) delete log.dataset.key;
  if (last && log.dataset.key !== last.message) {
    log.dataset.key = last.message;
    log.innerHTML = markup(
      skull +
        '<span>' +
        last.message +
        '<small>Day ' +
        last.day +
        ' · Predation log</small></span><b>' +
        w.stats.hunted +
        '</b>',
    );
    log.classList.remove('fresh');
    void log.offsetWidth;
    if (!fast) log.classList.add('fresh');
  }
  updateDashboard();
  if (selected) inspect();
  if (mode === 'behavior') updateLayer();
}
function updateDashboard() {
  const open = mode === 'overview';
  const stats = census(world.animals, open);
  const quick = markup(summary(stats));
  if ($('#quickDiet').innerHTML !== quick) $('#quickDiet').innerHTML = quick;
  if (open)
    dashboard(stats).forEach((html, i) => {
      const box = $('#census' + i);
      if (box) box.innerHTML = markup(html);
    });
}
$('#overviewOpen').onclick = () => {
  if (mode === 'overview') return closePanel();
  panel(
    'Global dashboard',
    'overview',
    '<div id="overview"><div id="census0"></div><h3>Adaptations</h3><small>Traits at 25% or higher. One organism can have several.</small><div id="census1"></div><details><summary>Life and habitats</summary><div id="census2"></div></details><details><summary>Cell specializations</summary><div id="census3"></div></details></div>',
  );
  updateDashboard();
};
function closePanel() {
  view.layer = null;
  $('#behavior').classList.remove('on');
  aside.hidden = true;
  selected = null;
  mode = '';
  follow = false;
}
function panel(title, key, content, modal = false) {
  closePanel();
  const el = modal ? dlg : aside;
  el.innerHTML = markup(`<h2>${title}<button aria-label="Close">${icon('x')}</button></h2>` + content);
  mode = key;
  el.querySelector('button').onclick = modal ? () => dlg.close() : closePanel;
  if (modal) {
    dlg.classList.toggle(
      'wide',
      key === 'lab' ||
        key === 'atlas' ||
        key === 'stats' ||
        key === 'gallery' ||
        key === 'brain' ||
        key === 'family',
    );
    dlg.showModal();
  } else el.hidden = false;
  el.scrollTop = 0;
}
function options(title, items, active, key) {
  return `<h3>${title}</h3><div class="options" id="${key}">${items.map((v, i) => `<button class="${i === active ? 'active' : ''}">${v}</button>`).join('')}</div>`;
}
function slider(title, key, max) {
  return `<label for="${key}">${title}<output>${world[key]}%</output></label><input id="${key}" type="range" min="0" max="${max}" value="${world[key]}">`;
}
function settings() {
  if (mode === 'settings') return closePanel();
  panel(
    'Environment',
    'settings',
    options('Season', seasons, world.season, 'seasons') +
      options('Weather', weather, world.climate, 'weather') +
      `<p id="effect"></p><label for="steady">Steady lighting<input type="checkbox" id="steady" ${steadyLight ? 'checked' : ''}></label><small>Automatic at 5× and above. Sleep, vision and temperature still follow the day and night cycle.</small>` +
      slider('Mutation intensity', 'mutation', 100) +
      '<small>Controls the rate of random genetic changes per birth. At zero, existing variants can still recombine. Parental needs never choose a mutation.</small>' +
      slider('Forage regrowth', 'growth', 250) +
      slider('Fruit ripening', 'fruiting', 250) +
      '<button class="widebtn" id="defaults">Restore defaults</button>',
  );
  $('#steady').onchange = (e) => {
    steadyLight = e.target.checked;
    refresh();
  };
  function sync() {
    all('#seasons button').forEach((b, i) => b.classList.toggle('active', i === world.season));
    all('#weather button').forEach((b, i) => b.classList.toggle('active', i === world.climate));
    $('#effect').textContent = translate(
      [
        'Seasons change every 30 days. Grass peaks in spring. Fruit ripens fastest in autumn.',
        'Rain cools the air and increases plant regrowth by 80%.',
        'Heat raises energy use. Plants wither and regrowth drops by 91%.',
        'Temperatures fall by 10°C. Better insulation reduces energy loss.',
      ][world.climate],
    );
  }
  sync();
  all('#seasons button').forEach(
    (b, i) =>
      (b.onclick = () => {
        world.offset = (i + 4 - (Math.floor(world.time / 360) % 4)) % 4;
        world.log('Season set to ' + seasons[i]);
        sync();
        refresh();
      }),
  );
  all('#weather button').forEach(
    (b, i) =>
      (b.onclick = () => {
        world.climate = i;
        world.log('Weather set to ' + weather[i]);
        sync();
        refresh();
      }),
  );
  for (let key of ['mutation', 'growth', 'fruiting'])
    $('#' + key).oninput = (e) => {
      world[key] = +e.target.value;
      e.target.previousElementSibling.querySelector('output').value = e.target.value + '%';
    };
  $('#defaults').onclick = () => {
    steadyLight = false;
    Object.assign(world, { mutation: 68, growth: 100, fruiting: 100, offset: 0, climate: 0 });
    closePanel();
    settings();
    refresh();
  };
}
let lastForm;
function addLife() {
  if (mode === 'add') return closePanel();
  panel(
    'Add life',
    'add',
    '<p>Founders always start with the same single cell. Offspring inherit traits from two parents.</p>',
  );
  for (const [name, amount] of [
    ['Founders', 5],
    ['Forage', 50],
    ['Fruit', 25],
  ]) {
    let b = document.createElement('button');
    b.className = 'addrow flex';
    b.append(badge(amount === 5 ? founder() : null, amount === 25 ? 3 : 0));
    b.insertAdjacentHTML('beforeend', markup(name + '<b>+ ' + amount + '</b>'));
    b.onclick = () => {
      let n = 0;
      if (amount === 5) n = world.add(5);
      else
        for (const p of amount === 25 ? world.fruits : world.plants)
          if (
            !p.food &&
            !(p.recoverAt > world.day) &&
            world.landscape.at(p.x, p.z).scar <= 0.5 &&
            n < amount
          ) {
            p.food = true;
            n++;
          }
      let msg = n ? n + ' ' + name.toLowerCase() + ' added' : 'Habitat limit reached';
      if (n) world.log(msg);
      toast(msg);
      refresh();
    };
    aside.append(b);
  }
}
function focusOn(a) {
  if (dlg.open) dlg.close();
  select(a);
  view.zoom = 1.8;
  view.x = a.x;
  view.z = a.z;
  view.bg = null;
}
function linkRow(el, title, value, click) {
  const b = document.createElement('button');
  b.className = 'lineitem';
  b.innerHTML = markup('<span>' + title + '</span><b>' + value + '</b>');
  b.onclick = click;
  el.append(b);
}
$('#birthLog').onclick = () => {
  panel(
    'Birth log',
    'births',
    '<p>Latest 80 births. Select a newborn to inspect it or revisit its birthplace.</p>',
    true,
  );
  for (const b of world.births) {
    const live = world.animals.find((a) => a.id === b.id);
    const btn = document.createElement('button');
    btn.className = 'variant history';
    btn.append(portrait(b.body));
    btn.insertAdjacentHTML(
      'beforeend',
      markup(
        '<span>#' +
          b.id +
          ' · Day ' +
          b.day +
          '<small>Parents #' +
          b.parents.join(' + #') +
          '</small></span><b>' +
          (live ? 'Inspect' : 'Location') +
          '</b>',
      ),
    );
    btn.onclick = () => {
      if (live) {
        paused = true;
        playUI();
        return focusOn(live);
      }
      dlg.close();
      center(b.x, b.z, 1.8);
      toast('Birthplace of #' + b.id);
    };
    dlg.append(btn);
  }
};
$('#huntLog').onclick = () => {
  panel(
    'Predation log',
    'log',
    '<p>Last 100 kills. Select an entry to locate the remains or revisit the kill site.</p>',
    true,
  );
  for (const kill of world.kills) {
    const body = world.carrion.find((c) => c.source.id === kill.prey);
    linkRow(
      dlg,
      kill.message + '<small>Day ' + kill.day + '</small>',
      body ? 'Body' : 'Location',
      () => {
        if (body) return focusOn(body.source);
        dlg.close();
        view.x = kill.x;
        view.z = kill.z;
        view.zoom = 1.85;
        view.bg = null;
        toast('Day ' + kill.day + ' · ' + kill.message);
      },
    );
  }
};
$('#atlas').onclick = () =>
  openAtlas(world, view, panel, dlg, (x, z, site, scale = 1.25) => {
    dlg.close();
    view.x = x;
    view.z = z;
    view.zoom = site ? 1.65 : scale;
    view.bg = null;
    if (site) select(site);
    else
      toast(
        habitats[world.landscape.biome(x, z)] +
          ' · ' +
          Math.round(world.landscape.temperature(world.temp, x, z)) +
          '°C',
      );
  });
const signed = (v) => (v > 0 ? '+' : '') + Math.round(100 * v);
const pin = (i) => '<span class="pip" style="background:' + habitatColors[i] + '"></span>';
const summaries = (items) =>
  '<div class="metrics">' +
  items.map(([num, label]) => '<div>' + num + '<small>' + label + '</small></div>').join('') +
  '</div>';
const habitatBar = (values) =>
  '<div id="habitatBar">' +
  values
    .map((n, i) => '<div style="flex:' + n + ';background:' + habitatColors[i] + '"></div>')
    .join('') +
  '</div>';
function openBehavior() {
  if (mode === 'behavior') return closePanel();
  panel(
    'Behavior',
    'behavior',
    '<div id="tabs"><button>Life</button><button>Groups</button><button>Habitats</button><button>Events</button></div><div id="observations"></div>',
  );
  $('#behavior').classList.add('on');
  for (const b of all('#tabs button'))
    b.onclick = () => {
      for (const item of all('#tabs button')) item.classList.toggle('active', item === b);
      view.layer = ['Life', 'Groups', 'Habitats', 'Events'][Array.from(all('#tabs button')).indexOf(b)];
      aside.scrollTop = 0;
      updateLayer(true);
    };
  $('#tabs button').click();
}
$('#behavior').onclick = openBehavior;
function center(x, z, zoom = 1.4) {
  paused = true;
  playUI();
  view.zoom = zoom;
  const off = innerWidth > 760 ? 2.1 : 0;
  view.x = x + Math.cos(view.angle) * off;
  view.z = z - Math.sin(view.angle) * off;
  view.bg = null;
}
let lastObservation = -1;
function updateLayer(force = false) {
  const stamp = view.layer === 'Life' ? world.time : world.day;
  if (!force && stamp === lastObservation) return;
  lastObservation = stamp;
  const el = $('#observations'),
    w = world,
    s = w.stats;
  if (view.layer === 'Life') {
    const active = w.animals.filter((a) => !a.asleep);
    const seeking = active.filter((a) => a.intent?.mate && !a.intent.mate.dead);
    const resting = w.animals.filter((a) => a.asleep);
    const dormant = resting.filter((a) => a.dormant);
    el.innerHTML = markup(
      summaries([
        [seeking.length, 'Courting'],
        [resting.length, 'Asleep'],
        [dormant.length, 'Hibernating'],
      ]) +
        '<p>Pink lines trace courtship. A solid line means both chose each other. Hearts mark newborns. Amber circles show feeding grounds and orange lines mark challenges. Select a cave, hollow or rock pool to inspect its occupants.</p>',
    );
    const example = (label, animals) => {
      if (!animals.length) return el.insertAdjacentHTML('beforeend', markup(detail(label, 0)));
      linkRow(el, label, animals.length + ' · Inspect', () => {
        const current = animals.find((a) => !a.dead);
        if (current) {
          paused = true;
          playUI();
          focusOn(current);
        }
      });
    };
    example('Seeking mates', seeking);
    example(
      'Sleeping',
      resting.filter((a) => !a.dormant),
    );
    example('Hibernating', dormant);
    example(
      'In shelter',
      w.animals.filter((a) => a.shelter > 0.45),
    );
    example(
      'Hiding',
      active.filter((a) => a.action === 'Hiding'),
    );
    example(
      'Active mostly at night',
      w.animals.filter((a) => a.darkTicks + a.dayTicks >= 36 && a.darkTicks > 1.2 * a.dayTicks),
    );
    el.insertAdjacentHTML(
      'beforeend',
      markup(
        '<h3>Since day one</h3>' +
          detail('Births', s.born) +
          detail('Disputes', s.contests) +
          detail('Both lacked attack power', s.grazers) +
          detail('Torpor episodes', s.torpors) +
          detail('Shelter disputes', s.shelterDisputes) +
          detail(
            'Occupied shelters',
            w.shelters.filter((t) => t.occupants.length).length + ' / ' + w.shelters.length,
          ) +
          detail('Energy restored', Math.round(s.restored)) +
          detail('Warnings followed', s.alerts),
      ),
    );
    if (w.disputes.length) el.insertAdjacentHTML('beforeend', markup('<h3>Recent disputes</h3>'));
    for (const d of w.disputes.slice(0, 10))
      linkRow(
        el,
        d.kind + '<small>#' + d.ids[0] + ' displaced #' + d.ids[1] + '</small>',
        'Day ' + d.day,
        () => {
          center(d.x, d.z, 1.8);
          toast(d.kind + ' · Day ' + d.day);
        },
      );
  } else if (view.layer === 'Groups') {
    const communities = w.groups.filter((g) => g.community).length;
    el.innerHTML = markup(
      summaries([
        [w.solitary.length, 'Solitary'],
        [w.groups.length, 'Groups'],
        [communities, 'Communities'],
      ]) +
        '<p>Mint lines show persistent ties, gold lines show recent help. Select a group to pause and locate its members.</p>',
    );
    if (!w.groups.length)
      el.insertAdjacentHTML(
        'beforeend',
        markup(
          '<p>No persistent groups today. Bonds form through repeated encounters, coordinated movement or help.</p>',
        ),
      );
    const sorted = w.groups
      .slice()
      .sort((a, b) => b.community - a.community || b.age - a.age || b.members.length - a.members.length);
    for (const g of sorted) {
      const name = (g.community ? 'Community ' : 'Group ') + g.id;
      linkRow(
        el,
        '<span class="pip" style="background:hsl(' +
          g.id * 137.5 +
          ' 93% 70%)"></span>' +
          name +
          '<small>' +
          g.age +
          (g.age === 1 ? ' day' : ' days') +
          ' · ' +
          g.generations +
          (g.generations === 1 ? ' generation' : ' generations') +
          '</small>',
        g.members.length + ' alive',
        () => {
          const members = g.members.filter((a) => !a.dead);
          if (!members.length) return updateLayer(true);
          const mid = (k) => members.reduce((n, a) => n + a[k], 0) / members.length;
          center(mid('x'), mid('z'), 1.4);
          if (innerWidth <= 660) closePanel();
          toast(
            name +
              ' · ' +
              members
                .map((m) => '#' + m.id)
                .slice(0, 7)
                .join(', '),
          );
        },
      );
    }
    if (w.solitary.length)
      linkRow(el, 'Most time alone', 'Inspect', () => {
        const a = w.solitary
          .filter((x) => !x.dead)
          .sort((a, b) => b.alone / b.observed - a.alone / a.observed)[0];
        if (a) {
          paused = true;
          playUI();
          focusOn(a);
        }
      });
    el.insertAdjacentHTML(
      'beforeend',
      markup(
        '<h3>Peak counts</h3>' +
          detail('Groups', s.peakGroups) +
          detail('Communities', s.peakCommunities) +
          '<p>Daily snapshots. Solitary organisms spent over 68% of at least four days outside close company. Communities require six days of continuity, four members, multiple generations and repeated cooperation by distinct members.</p>',
      ),
    );
  } else if (view.layer === 'Habitats') {
    const sets = habitats.map((_, i) => w.animals.filter((a) => a.home === i));
    el.innerHTML = markup(
      habitatBar(sets.map((g) => g.length)) +
        '<p>Rings mark current habitat. Select a habitat to find the current resident with the most time spent there.</p>',
    );
    for (let i = 0; i < habitats.length; i++) {
      if (!w.landscape.tiles[i].length) continue;
      const group = sets[i];
      const m = group.reduce((s, a) => s + a.mobility[i], 0) / (group.length || 1);
      const sites = w.shelters.filter((s) => !s.buried && s.home === i);
      linkRow(
        el,
        pin(i) +
          habitats[i] +
          '<small>' +
          Math.round(localTemp(w.temp, i)) +
          '°C · ' +
          (group.length ? m.toFixed(2) + '× mobility' : 'Empty') +
          '</small>',
        group.length + ' here',
        () => {
          const a = group.filter((a) => !a.dead).sort((a, b) => b.visits[i] - a.visits[i])[0];
          if (a) {
            paused = true;
            playUI();
            focusOn(a);
          } else {
            closePanel();
            const site = sites[0] ?? w.landscape.tiles[i][0];
            center(site.x, site.z, 1);
            toast('No current residents');
          }
        },
      );
      el.insertAdjacentHTML(
        'beforeend',
        markup(
          '<p>' +
            sites.filter((s) => s.occupants.length).length +
            ' / ' +
            sites.length +
            ' occupied shelters · Water depth ' +
            percent(terrain[i][0]) +
            ' · Traction ' +
            percent(terrain[i][1]) +
            ' · Obstacles ' +
            percent(terrain[i][2]) +
            '</p>',
        ),
      );
    }
    el.insertAdjacentHTML(
      'beforeend',
      markup(
        '<small>Mobility is the mean speed multiplier for the current residents, relative to their base speed.</small>',
      ),
    );
  } else {
    el.innerHTML = markup(
      summaries([
        [s.teamKills, 'Joint kills'],
        [s.parentBlocks, 'Parent blocks'],
        [s.gifts, 'Transfers'],
      ]) +
        detail('Combined force needed', s.combined) +
        detail('All blocks', s.blocks) +
        '<p>Joint kills include nearby attackers who struck within half a day. Combined force counts finishing strikes that required simultaneous attackers. Red lines show pursuits, gold lines show defensive responses. Select an event to revisit its location.</p>',
    );
    for (const e of w.contacts.slice(0, 25)) {
      const label =
        e.kind === 'Combined force' || e.kind === 'Joint kill'
          ? [e.ids[0], ...e.ids.slice(2)].map((id) => '#' + id).join(' + ') + ' hunted #' + e.ids[1]
          : '#' + e.ids[0] + ' with #' + e.ids[1];
      linkRow(el, e.kind + '<small>' + label + '</small>', 'Day ' + e.day, () => {
        center(e.x, e.z, 1.9);
        toast(e.kind + ' · ' + label);
        if (innerWidth <= 660) closePanel();
      });
    }
    if (!w.contacts.length)
      el.insertAdjacentHTML('beforeend', markup('<small>No recorded interaction yet.</small>'));
  }
}
const geneLabels = {
  night: 'Night activity',
  torpor: 'Torpor',
  refuge: 'Shelter use',
  warmingCue: 'Warming response',
  damageCue: 'Heat strain response',
  roughnessCue: 'Roughness response',
  slowingCue: 'Slowing response',
  thirstCue: 'Water deficit response',
  cover: 'Cover',
  site: 'Site fidelity',
  challenge: 'Challenge',
  yield: 'Retreat',
  lead: 'Interception',
  flank: 'Approach angle',
  burst: 'Burst speed',
  weave: 'Evasion',
  stealth: 'Stealth',
  choosy: 'Mate similarity',
  court: 'Courtship',
  warning: 'Warning calls',
  vigilance: 'Alert response',
  sweep: 'Search arcs',
  brake: 'Braking',
  inertia: 'Inertia',
  proximity: 'Proximity',
  alignment: 'Alignment',
  kin: 'Kin recognition',
  young: 'Youth bias',
  familiar: 'Familiarity',
  aid: 'Distress',
  transfer: 'Giving',
  pursuit: 'Pursuit',
  avoidance: 'Avoidance',
  tempo: 'Tempo',
  turn: 'Turning',
  pulse: 'Stride pulse',
  rhythm: 'Cadence',
  explore: 'Exploration',
  learning: 'Learning',
  food: 'Appetite',
  rest: 'Rest',
  signal: 'Signaling',
  trust: 'Trust',
  deflect: 'Interception',
  range: 'Lookahead',
  tractionCue: 'Grip response',
  obstacleCue: 'Obstacle response',
  depthCue: 'Depth response',
};
function brain(a) {
  panel('Behavior · #' + a.id, 'brain', '<p>Experience and inherited responses</p>', true);
  const visits = a.visits.reduce((s, x) => s + x, 0) || 1;
  dlg.insertAdjacentHTML(
    'beforeend',
    markup(
      habitatBar(a.visits) +
        habitats
          .map((h, i) =>
            detail(
              pin(i) + h,
              percent(a.visits[i] / visits) + ' · ' + a.mobility[i].toFixed(2) + '× speed',
            ),
          )
          .join('') +
        detail('Night activity', percent(a.darkTicks / (a.dayTicks + a.darkTicks || 1))) +
        detail('Time asleep', percent(a.slept / (a.slept + a.dayTicks + a.darkTicks || 1))) +
        detail('Hibernation', (a.winterSleep / 12).toFixed(1) + ' days') +
        detail('Disputes won / total', a.wins + ' / ' + a.rivalries) +
        detail('Time alone', percent(a.alone / (a.observed || 1))) +
        detail('Energy given / received', Math.round(a.given) + ' / ' + Math.round(a.received)) +
        detail('Group kills', a.joined) +
        detail('Blocked strikes', a.guards) +
        detail('Own offspring protected', a.youngSaved) +
        '<h3>Learned habitat scores</h3><p>Food raises a score. Metabolic costs and sickness lower it. Familiar neighbors can influence it through trust.</p>' +
        habitats.map((h, i) => detail(pin(i) + h, signed(a.habits[i]))).join('') +
        '<h3>Inherited responses</h3><p>Weights range from −100 to +100. Negative values oppose a cue or reduce its effect. Each inherited weight can mutate.</p><div class="genome">' +
        Object.keys(geneLabels)
          .map((k) => {
            const v = a.g[k];
            return (
              '<div class="gene"><span>' +
              geneLabels[k] +
              '</span><div><i style="left:' +
              Math.min(50, 50 + v * 50) +
              '%;width:' +
              Math.abs(v) * 50 +
              '%;background:' +
              (v < 0 ? '#ffad7d' : '#94edb5') +
              '"></i></div><b>' +
              signed(v) +
              '</b></div>'
            );
          })
          .join('') +
        '</div>',
    ),
  );
  dlg.onclose = () => {
    dlg.onclose = () => {
      if (aside.hidden) mode = '';
    };
    select(a);
  };
}

let profileTab = 0;
function select(a) {
  if (!a) return closePanel();
  if (a.occupants) {
    panel(a.kind + ' #' + a.id, 'shelter', '<div id="shelterInfo"></div>');
    selected = a;
    view.layer = 'Habitats';
    inspect();
    return;
  }
  if (a.food !== undefined && a.tier === undefined) {
    panel(foods[a.kind], 'crop', '<div id="cropInfo"></div>');
    selected = a;
    inspect();
    return;
  }
  if (a.tier !== undefined) {
    panel('Fruit cluster', 'fruit', '<div id="fruitInfo"></div>');
    selected = a;
    inspect();
    return;
  }
  panel(
    'Organism #' + a.id,
    'animal',
    `<div id="specimen"><div><strong>Gen ${a.generation} · Form ${a.form}</strong><small id="summary"></small><small id="parts"></small></div></div>
 <button id="lineage"><span>Family tree<small id="familyLabel"></small></span><span id="children"></span></button>
 <div class="inspectbuttons"><button class="active">Life</button><button>Traits</button><button>Diet</button></div>
 <div id="detail"></div><div class="options" id="tools"><button id="follow">Follow</button><button id="brain">Behavior</button></div>`,
  );
  selected = a;
  profileTab = 0;
  const parts = [...new Set(a.body.flatMap(organs))];
  $('#specimen').prepend(portrait(a.body));
  $('#parts').textContent = translate(
    parts.slice(0, 3).join(' · ') + (parts.length > 3 ? ' +' + (parts.length - 3) : '') || 'Simple body',
  );
  all('.inspectbuttons button').forEach(
    (b, i) =>
      (b.onclick = () => {
        profileTab = i;
        for (const button of all('.inspectbuttons button'))
          button.classList.toggle('active', button === b);
        inspect();
        aside.scrollTop = 0;
      }),
  );
  $('#follow').onclick = () => {
    follow = !follow;
    $('#follow').textContent = translate(follow ? 'Stop following' : 'Follow');
    if (follow) {
      view.zoom = Math.max(1.7, view.zoom);
      view.x = a.x;
      view.z = a.z;
    }
    view.bg = null;
  };
  $('#brain').onclick = () => brain(a);
  $('#lineage').onclick = () => {
    panel('Family tree · #' + a.id, 'family', '<div id="pedigree"></div>', true);
    family(world, a, dlg, (animal) => {
      paused = true;
      playUI();
      focusOn(animal);
    });
    dlg.onclose = () => {
      dlg.onclose = () => {
        if (aside.hidden) mode = '';
      };
      select(a);
    };
  };
  inspect();
}
const detail = (name, value) => `<div class="detail">${name}<b>${value}</b></div>`;
const percent = (v) => Math.round(v * 100) + '%';
function inspect() {
  const a = selected;
  if (mode === 'shelter') {
    const block = $('#shelterInfo');
    block.innerHTML = markup(
      detail('Biome', habitats[a.home]) +
        detail('Shelter quality', percent(a.quality)) +
        detail('Occupancy', a.occupants.length + ' / ' + a.capacity) +
        detail('Disputes', a.disputes) +
        '<p>Natural shelter reduces exposure and detection. Better cover speeds recovery during sleep.</p><h3>Occupants</h3>',
    );
    for (const animal of a.occupants)
      linkRow(block, '#' + animal.id + ' · ' + animal.action, 'Inspect', () => focusOn(animal));
    if (!a.occupants.length) block.insertAdjacentHTML('beforeend', markup('<p>Available</p>'));
    return;
  }
  if (mode === 'crop') {
    const k = a.kind;
    const fans = world.animals.filter((b) => preference(b, k) > 0.25);
    const reasons = {
      0: 'Fiber digestion improves energy yield.',
      4: 'Permeable surfaces improve yield from wet foods.',
      5: 'Hard coats take longer to process.',
      6: 'Adhesion and force help pull out roots.',
      7: 'Chemical binding helps process protein.',
      8: 'Toxins can cause illness. Resistant individuals face lower risk as their bodies clear accumulated toxins.',
    };
    $('#cropInfo').innerHTML = markup(
      detail('Habitat', habitats[a.home]) +
        detail('State', a.food ? 'Available' : 'Depleted') +
        detail('Gross energy', a.energy.toFixed(1)) +
        detail('Hardness / bulk', a.hardness.toFixed(2) + ' / ' + a.bulk.toFixed(2)) +
        detail('Water / protein', percent(a.water) + ' / ' + percent(a.protein)) +
        detail('Anchor / toxin', a.anchor.toFixed(2) + ' / ' + a.dose.toFixed(2)) +
        detail('Meals so far', world.stats.tastes[k]) +
        detail('Strong preference', fans.length + ' living') +
        '<p>' +
        reasons[k] +
        '</p>',
    );
    return;
  }
  if (mode === 'fruit') {
    const eligible = world.animals.filter((b) => b.p.height >= a.height);
    $('#fruitInfo').innerHTML = markup(
      detail('State', a.food ? 'Ripe' : 'Depleted') +
        detail('Height', a.height.toFixed(2)) +
        detail('Potential energy', a.energy.toFixed(1)) +
        detail('Within reach', eligible.length + ' of ' + world.animals.length) +
        '<p>Reach depends on body height and extension. Autumn brings the largest crop.</p>',
    );
    return;
  }
  $('#summary').textContent = translate(diet(a) + ' · ' + Math.floor(a.age) + ' days');
  const kids = world.tree.get(a.id).offspring;
  const box = $('#children');
  if (box.dataset.count !== String(kids.length)) {
    $('#familyLabel').textContent = translate(
      kids.length +
        ' ' +
        (kids.length === 1 ? 'child' : 'children') +
        ' · ' +
        (a.parents.length ? 'Parents #' + a.parents.join(' & #') : 'Founder'),
    );
    box.dataset.count = kids.length;
    box.replaceChildren(...kids.slice(-3).map((k) => portrait(world.tree.get(k).body)));
    if (!kids.length) box.innerHTML = markup(icon('dna'));
  }
  $('#detail').innerHTML = markup(
    profileTab === 0 ? status(world, a) : profileTab === 1 ? traitsPanel(a) : menu(a),
  );
  if (a.dead) {
    follow = false;
    $('#follow').disabled = true;
    $('#follow').textContent = translate('Dead');
  }
}
function gallery() {
  const groups = new Map();
  for (const a of world.animals) {
    const g = groups.get(a.form) || [];
    g.push(a);
    groups.set(a.form, g);
  }
  panel(
    'Living forms',
    'gallery',
    '<p>Day ' +
      world.day +
      ' · ' +
      groups.size +
      ' forms · Select a group to compare similar bodies</p><div id="gallery"></div>',
    true,
  );
  for (const group of [...groups.values()].sort(
    (a, b) => b.length - a.length || b[0].generation - a[0].generation,
  )) {
    const a = group[0];
    const b = document.createElement('button');
    b.append(portrait(a.body));
    b.insertAdjacentHTML(
      'beforeend',
      markup('<span>Form ' + a.form + '</span><small>' + group.length + ' living</small>'),
    );
    b.title = translate([...new Set(a.body.flatMap(organs))].join(', ') || 'Simple body');
    b.onclick = () => {
      const grid = $('#gallery');
      dlg.querySelector('p').textContent = translate(
        'Form ' + a.form + ' · Similar anatomy and proportions. Select an organism to inspect it.',
      );
      const back = document.createElement('button');
      back.textContent = translate('All forms');
      back.className = 'widebtn';
      back.onclick = () => {
        dlg.close();
        gallery();
      };
      grid.before(back);
      grid.replaceChildren();
      for (const m of group) {
        const el = document.createElement('button');
        el.append(portrait(m.body));
        el.insertAdjacentHTML(
          'beforeend',
          markup('<span>#' + m.id + ' · Gen ' + m.generation + '</span><small>' + diet(m) + '</small>'),
        );
        el.onclick = () => {
          paused = true;
          playUI();
          focusOn(m);
        };
        grid.append(el);
      }
      dlg.scrollTop = 0;
    };
    $('#gallery').append(b);
  }
  if (!groups.size) $('#gallery').textContent = translate('Population extinct');
}
function insights(t = 0) {
  const w = world,
    h = w.history,
    stats = w.stats;
  const groups = new Map();
  for (const a of w.animals) {
    if (!groups.has(a.form)) groups.set(a.form, []);
    groups.get(a.form).push(a);
  }
  const trends = ['Groups', 'Communities', 'Solitary', ...habitats, 'Asleep', 'Hibernating'];
  const summary = (name, n) => `<div>${n}<small>${name}</small></div>`;
  panel(
    'Evolution insights',
    'stats',
    `<small>Day ${w.day} · Seed ${w.seed} · Paused for analysis</small>
 <h3>Population history</h3>
 <div class="flex" id="series">${names.map((n, i) => `<button style="flex:1;color:${colors[i]}">${n}</button>`).join('')}</div>
 <div id="plot"></div>
 <div class="metrics">${summary('Births', stats.born) + summary('Mutated births', stats.mutations) + summary('Plant meals', stats.meals) + summary('Predation', stats.hunted) + summary('Starvation', stats.starved) + summary('Old age', stats.aged) + summary('High fruit', stats.high) + summary('Carrion meals', stats.scavenged) + summary('Decayed meals', stats.rotten) + summary('Illnesses', stats.illness) + summary('Sick deaths', stats.disease) + summary('Natural disaster', stats.disasters) + summary('Fruit meals', stats.fruit)}</div>
 <h3>Adaptation and shelter</h3>
 <div class="metrics">${summary('Marker changes', stats.neutral) + summary('Shelter disputes', stats.shelterDisputes) + summary('Energy restored', Math.round(stats.restored))}</div>
 <h3>Social history</h3>
 <div class="metrics">${summary('Joint kills', stats.teamKills) + summary('Parent blocks', stats.parentBlocks) + summary('Transfers', stats.gifts) + summary('Peak groups', stats.peakGroups) + summary('Peak communities', stats.peakCommunities) + summary('Behavior mutations', stats.behavior)}</div>
 <h3>Groups and habitat occupancy</h3>
 <div class="options" id="trends">${trends.map((n) => '<button>' + n + '</button>').join('')}</div>
 <div id="socialPlot"></div>
 <h3>Food sources · meals</h3>
 ${foods.map((name, i) => detail('<span><span class="pip" style="background:' + palette[i] + '"></span>' + name + '</span>', stats.tastes[i])).join('')}
 ${detail('Poisonings', stats.poisonings)}
 <h3>Observed diets</h3><small>Based on lifetime energy. Select a group to inspect a living example.</small><div id="diets"></div>
 <h3>Cell specializations</h3><small>Counts show living organisms with each function.</small><div id="roles"></div>
 <h3>Living body plans · ${groups.size}</h3><p>Body plans combine inherited proportions, markings and specialized organs. Select a representative to inspect its lineage.</p><div id="forms"></div>
 <h3>Average traits through time</h3>
 <div class="options" id="geneOptions">${traits.map((n) => '<button>' + n + '</button>').join('')}</div>
 <div id="geneChart"></div>
 ${
   w.events.length
     ? '<h3>Recent events</h3>' +
       w.events
         .slice(0, 6)
         .map((e) => '<p>Day ' + e.day + ' · ' + e.message + '</p>')
         .join('')
     : ''
 }
 <button class="widebtn" id="export">Export daily data (CSV)</button>`,
    true,
  );
  for (const name of new Set(w.animals.map(diet))) {
    const group = w.animals.filter((a) => diet(a) === name);
    if (group.length)
      linkRow($('#diets'), name, group.length, () =>
        focusOn(group.reduce((best, a) => (a.age > best.age ? a : best))),
      );
  }
  for (const name of newOrgans) {
    const group = w.animals.filter((a) => a.body.some((c) => organs(c).includes(name)));
    if (group.length) linkRow($('#roles'), name, group.length, () => focusOn(group[0]));
  }
  const forms = [...groups.values()].sort((a, b) => b.length - a.length);
  if (!forms.length)
    $('#forms').innerHTML = markup('<p>Extinct. Use Add life to reintroduce founders.</p>');
  const biggest = forms.reduce((max, g) => (g[0].p.n > (max?.[0].p.n || 0) ? g : max), null);
  for (const group of [...new Set([...forms.slice(0, 4), biggest])].filter(Boolean)) {
    const a = group[0],
      b = document.createElement('button');
    b.className = 'variant history';
    b.append(portrait(a.body));
    b.insertAdjacentHTML(
      'beforeend',
      markup(
        `<span>${a.p.n} ${a.p.n === 1 ? 'cell' : 'cells'} · #${a.id}<small>Mass ${a.p.mass.toFixed(2)} · Gen ${a.generation}</small></span><b>× ${group.length}</b>`,
      ),
    );
    b.onclick = () => {
      dlg.close();
      select(a);
      view.zoom = 1.8;
      view.x = a.x;
      view.z = a.z;
      view.bg = null;
    };
    $('#forms').append(b);
  }
  function chart(id, values, i, digits, label) {
    const low = Math.min(...values).toFixed(digits),
      high = Math.max(...values).toFixed(digits);
    $(id).innerHTML = markup(
      `<p>Days ${h[0].day}–${w.day} · Low ${low} · High ${high} · Latest ${values.at(-1).toFixed(digits)}</p>${graph(values, i, 460, 78, label)}`,
    );
  }
  function plot(i) {
    all('#series button').forEach((b, j) => b.classList.toggle('active', i === j));
    chart(
      '#plot',
      h.map((k) => k.counts[i]),
      i,
      0,
    );
  }
  function socialPlot(i) {
    all('#trends button').forEach((b, j) => b.classList.toggle('active', i === j));
    chart(
      '#socialPlot',
      h.map((d) => [d.groups, d.communities, d.alone, ...d.population, d.asleep, d.dormant][i]),
      i % 5,
      0,
      trends[i],
    );
  }
  all('#trends button').forEach((b, i) => (b.onclick = () => socialPlot(i)));
  socialPlot(0);
  function genePlot(i) {
    all('#geneOptions button').forEach((b, j) => b.classList.toggle('active', i === j));
    chart(
      '#geneChart',
      h.map((k) => k.means[i]),
      1,
      2,
      traits[i],
    );
  }
  all('#geneOptions button').forEach((b, i) => (b.onclick = () => genePlot(i)));
  genePlot(0);
  all('#series button').forEach((b, i) => (b.onclick = () => plot(i)));
  plot(t);
  $('#export').onclick = () => {
    const a = document.createElement('a');
    const csv = [
      [
        'Day',
        ...names,
        ...traits,
        'Temperature',
        'Predation',
        'Carrion meals',
        'Illnesses',
        'Mutated births',
        ...habitats,
        'Asleep',
        'Hibernating',
        'Births',
        'Disputes',
        'Groups',
        'Communities',
        'Solitary',
        'Joint kills',
        'Transfers',
        'Parent blocks',
      ],
      ...h.map((d) => [
        d.day,
        ...d.counts,
        ...d.means,
        d.temp,
        d.kills,
        d.scavenged,
        d.illness,
        d.mutations,
        ...d.population,
        d.asleep,
        d.dormant,
        d.births,
        d.contests,
        d.groups,
        d.communities,
        d.alone,
        d.joint,
        d.gifts,
        d.defense,
      ]),
    ]
      .map((r, i) => (i ? r : r.map(translate)).join(','))
      .join('\n');
    a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' }));
    a.download = 'wildwood-day-' + w.day + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
$('#guide').onclick = () =>
  panel(
    'Field guide',
    'help',
    `
<h3>Explore Wildwood</h3><p>Drag to pan, zoom with the wheel or pinch. Select a creature, shelter or food source. Use Forms to inspect similar bodies and Family tree to trace both parents and their descendants. One season lasts 30 days.</p>
<h3>One cell, many outcomes</h3><p>Every body begins with one mobile, sensitive unit. Two inherited chromosome sets regulate growth, branching and material properties. Local signals influence development. Copies, losses and changes in connections arise randomly.</p>
<h3>What survives</h3><p>Food, competitors and climate influence survival and reproduction. Reserves can fuel recovery during sleep. Rigid surfaces resist damage but add mass. Large bodies can reach more fruit and cost more to maintain.</p>
<h3>Climate and tissues</h3><p>Compare thermal curves in Traits. Fur slows heat exchange, stored fat insulates and armor limits water loss. Evaporation consumes water. Shelter buffers local fluctuations. Reproduction determines what persists.</p>
<h3>Tracking movement</h3><p>Zoom in and follow an organism at 1×. Watch its feet, body and tail as it crosses a shoreline. In fast forward, pause to see the exact time.</p>
<h3>Reading a chase</h3><p>A hunter turns crimson and its target takes on a lighter red tint. Motion streaks show escape. A bright red pulse with sparks marks a strike, defense or contest for a resource.</p>
<h3>Learning and courtship</h3><p>Inherited responses, perception and memories guide movement. Hungry animals can change their habits. Two healthy adults must approach, choose each other and invest reserves. A heart marks a birth. Remains can feed others and spread illness.</p>
<h3>Follow an experiment</h3><p>Open Evolution lab to compare performance, observe ancestry or restart under controlled conditions. Form and diet labels only describe observations. There is no automatic species threshold or rescue from extinction.</p>
<p>Default limits are 32 tissue regions and 420 organisms. Insights keeps 480 days. Reloading restarts the original seed.</p>`,
    true,
  );
$('#labOpen').onclick = () => {
  panel('Evolution lab', 'lab', '<div id="lab"></div>', true);
  laboratory(
    $('#lab'),
    world,
    (a) => {
      paused = true;
      playUI();
      focusOn(a);
    },
    (next) => {
      world = next;
      lastForm = null;
      view.reset();
      view.x = 6;
      view.z = 14;
      view.bg = null;
      paused = false;
      speed = 1;
      elapsed = 0;
      playUI();
      refresh();
      dlg.close();
    },
  );
};
$('#gen').onclick = () => insights(1);
$('#settings').onclick = $('#climate').onclick = settings;
$('#add').onclick = addLife;
$('#stats').onclick = () => insights();
$('#play').onclick = () => {
  paused = !paused;
  playUI();
};
$('#reset').onclick = () => {
  panel(
    'Restart simulation?',
    'reset',
    '<p>Choose the area for the new world. Restarting clears the current simulation.</p><div id="mapSizes"></div><p id="mapCost"></p><label>World seed<input id="worldSeed" type="number" min="0" max="4294967295" placeholder="0 – 4294967295"></label><p>Leave blank for a random map.</p><button class="primary widebtn" id="confirm">Restart simulation</button><button class="widebtn" id="cancel">Cancel</button>',
    true,
  );
  const grid = dlg.querySelector('#mapSizes');
  const choose = (size) => {
    grid.dataset.selection = size;
    for (const button of grid.children)
      button.setAttribute('aria-pressed', button.dataset.size === size);
    const [width, depth] = mapSizes[size];
    const area = width * depth;
    const founders = startingPopulation(area);
    dlg.querySelector('#mapCost').textContent =
      area.toLocaleString('pt-BR') +
      ' ' +
      translate('tiles') +
      ' · ' +
      founders +
      ' ' +
      translate('founders') +
      ' · ' +
      translate('Larger maps require more CPU and memory, especially at high speed.');
  };
  for (const [size, dimensions] of Object.entries(mapSizes)) {
    const button = document.createElement('button');
    button.dataset.size = size;
    button.innerHTML = markup(
      '<strong>' +
        size[0].toUpperCase() +
        size.slice(1) +
        '</strong><small>' +
        dimensions.join(' × ') +
        '</small>',
    );
    button.onclick = () => choose(size);
    grid.append(button);
  }
  choose(world.landscape.size);
};
dlg.onclick = (e) => {
  if (e.target.id === 'confirm') {
    const input = dlg.querySelector('#worldSeed');
    if (!input.reportValidity()) return;
    const seed = input.value === '' ? Math.floor(Math.random() * 4294967296) : input.valueAsNumber;
    selected = null;
    follow = false;
    aside.hidden = true;
    world = new World(seed, { mapSize: dlg.querySelector('#mapSizes').dataset.selection });
    lastForm = null;
    view.reset();
    paused = false;
    speed = 1;
    elapsed = 0;
    playUI();
    refresh();
    dlg.close();
  } else if (e.target.id === 'cancel') dlg.close();
};
dlg.onclose = () => {
  if (aside.hidden) mode = '';
};
if (innerWidth < 660 || innerHeight < 560) $('#population').classList.add('compact');
$('#collapse').onclick = () => $('#population').classList.toggle('compact');
all('#speeds button').forEach(
  (b) =>
    (b.onclick = () => {
      speed = parseInt(b.textContent);
      paused = false;
      playUI();
    }),
);
$('#full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast('Fullscreen unavailable in this browser');
  }
};
document.onfullscreenchange = () =>
  ($('#full').innerHTML = markup(icon(document.fullscreenElement ? 'minimize' : 'maximize')));
function zoom(n) {
  view.zoom = clamp(n, 0.39, 3.5);
  view.bg = null;
}
$('#zoomIn').onclick = () => zoom(view.zoom * 1.23);
$('#zoomOut').onclick = () => zoom(view.zoom / 1.23);
$('#orbit').onclick = () => {
  view.angle = (view.angle + Math.PI / 4) % (2 * Math.PI);
  view.bg = null;
};
$('#home').onclick = () => view.reset();
scene.onwheel = (e) => {
  e.preventDefault();
  zoom(view.zoom * Math.exp(-e.deltaY * 0.001));
};
let pointers = new Map(),
  moved = false;
const span = () => {
  let [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
scene.onpointerdown = (e) => {
  scene.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  moved = pointers.size > 1;
  scene.style.cursor = 'grabbing';
};
scene.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) {
    scene.style.cursor = view.hit(e.x, e.y) ? 'pointer' : 'grab';
    return;
  }
  if (pointers.size === 2) {
    let old = span();
    pointers.set(e.pointerId, e);
    if (old) zoom((view.zoom * span()) / old);
  } else {
    let prev = pointers.get(e.pointerId),
      dx = e.x - prev.x,
      dy = e.y - prev.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    view.pan(dx, dy);
    pointers.set(e.pointerId, e);
    if (follow) {
      follow = false;
      $('#follow').textContent = translate('Follow');
    }
  }
};
scene.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  scene.style.cursor = 'grab';
  if (!moved) select(view.hit(e.x, e.y));
};
scene.onpointercancel = (e) => pointers.delete(e.pointerId);
document.onkeydown = (e) => {
  if (dlg.open) return;
  if (e.code === 'Space') {
    e.preventDefault();
    $('#play').click();
  }
  if (e.key === 'Escape') closePanel();
};
window.onresize = () => view.resize();
view.resize();
playUI();
refresh();
function frame(t) {
  const delta = Math.min(0.25, (t - last) / 1000);
  last = t;
  if (!paused && !dlg.open) {
    elapsed += delta * speed * 1.8;
    clock += delta;
    while (elapsed >= 1) {
      const prev = world.season,
        priorKills = world.stats.hunted;
      intervene(world);
      world.step();
      view.combat.capture(world, clock, speed);
      elapsed--;
      if (
        world.stats.hunted > priorKills &&
        ($('#population').classList.contains('compact') || speed <= 2)
      )
        toast(world.kills[0].message);
      if (prev !== world.season) {
        toast(seasons[world.season] + ' has arrived');
        if (mode === 'settings')
          all('#seasons button').forEach((b, i) => b.classList.toggle('active', i === world.season));
      }
    }
  }
  if (follow && selected && Math.hypot(view.x - selected.x, view.z - selected.z) > 1.2) {
    view.x = selected.x;
    view.z = selected.z;
    view.bg = null;
  }
  if (t >= nextUI && !dlg.open) {
    refresh();
    nextUI = t + 250;
  }
  view.draw(world, clock, selected, elapsed, speed, steadyLight, delta);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
