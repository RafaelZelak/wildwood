import { markup, translate } from './language.mjs';
import { transplant, assay, trial, modes, networks, tasks, equalChoice, frontier } from './assay.mjs';
import { diversity, isolation, sensitivity } from './experiment.mjs';
import { habitats, colors } from './habitat.mjs';
import { foods } from './nutrition.mjs';
import { portrait } from './creature.mjs';
const $ = (el, q) => el.querySelector(q);
const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : '—');
const pct = (n) => (Number.isFinite(n) ? (100 * n).toFixed(1) + '%' : '—');
const avg = (list, key) => (list.length ? list.reduce((s, t) => s + t[key], 0) / list.length : NaN);
const sum = (list, key) => list.reduce((s, t) => s + t[key], 0);
const row = (k, v) => '<div class="detail"><span>' + k + '</span><b>' + v + '</b></div>';
const cards = (...pairs) =>
  '<div class="metrics">' +
  pairs.map(([label, val]) => '<div>' + val + '<small>' + label + '</small></div>').join('') +
  '</div>';
function download(filename, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function overlap(pop, prop) {
  const parts = [0, 1].map((i) => {
    const subset = pop.filter((a) => a.origin === i);
    if (!subset.length) return;
    const totals = subset[0][prop].map((_, k) => subset.reduce((s, a) => s + a[prop][k], 0));
    const n = totals.reduce((s, v) => s + v, 0);
    return n ? totals.map((x) => x / n) : null;
  });
  return parts.every(Boolean) ? parts[0].reduce((s, x, i) => s + Math.min(x, parts[1][i]), 0) : NaN;
}
function population(w, el, focus) {
  const pop = w.animals;
  const grouped = new Map();
  for (const a of pop) {
    const food = a.intake.indexOf(Math.max(...a.intake));
    const home = a.visits.indexOf(Math.max(...a.visits));
    const label = habitats[home] + ' · ' + (a.intake[food] ? foods[food] : 'Unfed');
    if (!grouped.has(label)) grouped.set(label, { label, home, members: [] });
    grouped.get(label).members.push(a);
  }
  const groups = [...grouped.values()].sort((a, b) => b.members.length - a.members.length);
  el.innerHTML = markup(
    cards(
      ['Living forms', w.counts()[1]],
      ['Breeding networks', networks(w)],
      ['Neutral diversity', pct(diversity(pop))],
    ) +
      '<h3>Observed niches</h3><small>Most visited habitat and largest source of lifetime energy. Select a row to inspect a resident.</small><div class="nicheList"></div>' +
      '<h3>Development & survival</h3>' +
      row('Multicellular bodies', pop.filter((a) => a.body.length > 1).length + ' / ' + pop.length) +
      row('Failed development', w.stats.failed) +
      row('Growth limit reached', w.stats.limited) +
      row('Pairings at capacity', w.stats.blocked) +
      '<small>Breeding networks link parents and offspring born in the last 30 days. Neutral diversity estimates how often two copies differ at a marker.</small><button id="dataset" class="widebtn">Export run data (JSON)</button>',
  );
  for (const { label, home, members } of groups) {
    const b = document.createElement('button');
    b.innerHTML = markup(
      '<span>' +
        label +
        '</span><i><i style="width:' +
        (100 * members.length) / groups[0].members.length +
        '%;background:' +
        colors[home] +
        '"></i></i><b>' +
        members.length +
        '</b>',
    );
    b.onclick = () => focus(members[0]);
    $(el, '.nicheList').append(b);
  }
  $(el, '#dataset').onclick = () =>
    download('wildwood-' + w.seed + '-' + w.day + '.json', {
      model: 17,
      mapSize: w.landscape.size,
      seed: w.seed,
      day: w.day,
      time: w.time,
      treatment: w.treatment,
      scenario: w.scenario,
      barrier: w.barrier,
      climate: w.climate,
      mutation: w.mutation,
      limits: [w.cellLimit, w.limit],
      elevated: w.elevated,
      stats: w.stats,
      cohorts: w.experiment.bins,
      history: w.history,
      tree: [...w.tree.values()],
      living: pop.map((a) => ({
        id: a.id,
        genome: a.genome,
        environment: a.env,
        performance: a.p,
        visits: a.visits,
        intake: a.intake,
        action: a.action,
        mate: a.partner,
        position: [a.x, a.z],
      })),
    });
}
function geneFlow(w, el) {
  const bins = w.experiment.bins,
    pop = w.animals,
    probe = equalChoice(pop);
  const d = overlap(pop, 'intake'),
    h = overlap(pop, 'visits');
  el.innerHTML = markup(
    '<label>Birth cohort<select id="period">' +
      bins
        .map(
          (t, i) =>
            '<option value="' + i + '">Days ' + t.day + '–' + Math.min(w.day, t.day + 29) + '</option>',
        )
        .reverse()
        .join('') +
      '</select></label><section id="flow"></section>' +
      '<h3>Living population · west and east origins</h3>' +
      row('Shared diet / habitat', pct(d) + ' / ' + pct(h)) +
      row('Equal-distance mixed choices', pct(probe.mixed / probe.total)) +
      row('Mean east ancestry', pct(avg(pop, 'ancestry'))) +
      '<small>Origins follow the majority of inherited founder segments. A 50–50 tie takes one parent’s origin. The choice test presents one adult of each origin at equal range to a copy of each adult, reversing the order to balance ties.</small>',
  );
  const period = $(el, 'select');
  period.onchange = () => {
    const t = bins[+period.value],
      i = isolation(t),
      range = sensitivity(t);
    let status =
      t.mixed === 0
        ? 'No mixed encounters'
        : i === null
          ? 'Insufficient contact'
          : 'Mixed contact observed';
    if (!w.barrier && w.scenario === 'rejoin' && t.day + 29 >= w.reconnect && t.next)
      status = 'Gene flow resumed';
    else if (
      i !== null &&
      i > 0.35 &&
      bins
        .slice(0, +period.value)
        .slice(-2)
        .filter((b) => isolation(b) > 0.35).length === 2
    )
      status = 'Persistent isolation signal';
    const uncertain = w.day < t.day + 29 || i === null;
    $(el, '#flow').innerHTML = markup(
      '<h3>' +
        status +
        '</h3>' +
        cards(
          ['Mixed pairs', t.mixedAccepted],
          ['Local expected', f(t.localPairs)],
          ['Isolation index', f(i)],
        ) +
        (range ? row('Index range · omit one day', range.map(f).join(' to ')) : '') +
        row('Available adult observations', t.available) +
        row('Mixed / all encounters', t.mixed + ' / ' + t.encounters) +
        row('Mixed / all initial choices', t.chosen + ' / ' + t.choices) +
        row('Mixed / all mutual pairings', t.mixedAccepted + ' / ' + t.accepted) +
        row('Expected without geography', f(t.remotePairs)) +
        row('Failed development', t.failed) +
        row(
          'Variable neutral markers',
          t.born ? t.markers.filter((k) => k > 0 && k < 2 * t.born).length + ' / 16' : '—',
        ) +
        '<h3>Outcomes · mixed / within origin</h3>' +
        row('Viable births', t.mixedBorn + ' / ' + (t.born - t.mixedBorn)) +
        row('Reached maturity', t.mixedAdult + ' / ' + (t.adult - t.mixedAdult)) +
        row('Reproduced', t.mixedFertile + ' / ' + (t.fertile - t.mixedFertile)) +
        row('Parent contributions from mixed offspring', t.next) +
        '<p>' +
        (uncertain ? 'Provisional. ' : '') +
        'The index measures the deficit in mixed pairings against a local estimate weighted by proximity and close kinship. It needs 40 pairings and 10 expected mixed pairs. Negative values indicate excess mixing.</p><small>The range shows sensitivity to removing one day at a time. Observations can repeat. Young cohorts have had less time to reproduce. No species status is assigned.</small>',
    );
  };
  period.onchange();
}
function performance(w, el, focus) {
  const samples = w.animals.map((a) => assay(a)),
    edge = frontier(samples),
    set = new Set(edge);
  if (!samples.length) {
    el.innerHTML = markup('<p>No living organisms to test.</p>');
    return;
  }
  el.innerHTML = markup(
    '<div class="axes">' +
      [0, 1]
        .map(
          (axis) =>
            '<label>' +
            (axis ? 'Y' : 'X') +
            '<select>' +
            tasks
              .map(
                (title, i) =>
                  '<option value="' +
                  i +
                  '" ' +
                  (axis === i ? 'selected' : '') +
                  '>' +
                  title +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('') +
      '</div><div id="plotLab"></div><small><span class="gain">● ' +
      edge.length +
      ' on the frontier</span> · ' +
      samples.length +
      ' tested in four tasks. Select any point.</small><div id="probe"></div><h3>Common garden</h3><p>Copies grow at 18°C with equal light, nutrition and investment. Each is tested on land, in water, with a hard seed and at 0°C. Cold endurance uses 48 units of energy at rest.</p><small>A point is on the frontier if no other sample equals or exceeds it in all four tasks while doing better in at least one. This comparison never changes survival.</small>',
  );
  el.insertAdjacentHTML(
    'beforeend',
    markup(
      '<h3>Reciprocal transplant</h3><p>Compare land and water residents released together at two sites. Copies develop locally with equal initial energy. Movement stays free. Mutations stay off.</p><button class="widebtn" id="transfer">Run 30 days on copies</button><div id="fitness"></div>',
    ),
  );
  const transfer = $(el, '#transfer'),
    output = $(el, '#fitness');
  transfer.onclick = () => {
    const test = transplant(w);
    if (!test) {
      output.innerHTML = markup(
        '<p>Needs two adults per group with at least one day of history. Water residents spend over half their time in water, land residents under a quarter.</p>',
      );
      return;
    }
    transfer.disabled = true;
    let day = 0;
    function advance() {
      if (!transfer.isConnected) return;
      for (const run of test.runs) for (let tick = 0; tick < 12; tick++) run.step();
      transfer.textContent = translate('Testing · day ' + ++day + ' / 30');
      if (day < 30) return requestAnimationFrame(advance);
      transfer.textContent = translate('Assay complete');
      output.innerHTML = markup(
        '<p>' +
          test.n +
          ' adults per origin at each site. Columns show land / water origins.</p>' +
          test
            .outcomes()
            .map(
              ([a, b], i) =>
                '<h3>' +
                (i ? 'Lake' : 'Inland') +
                ' release</h3>' +
                row('Surviving parents', a.alive + ' / ' + b.alive) +
                row('Offspring per parent', f(a.offspring / test.n) + ' / ' + f(b.offspring / test.n)) +
                row('Mature offspring per parent', f(a.adults / test.n) + ' / ' + f(b.adults / test.n)),
            )
            .join('') +
          '<small>One paired test. Both parents receive credit. Repeat across seeds before inferring local adaptation.</small>',
      );
    }
    requestAnimationFrame(advance);
  };
  const [xs, ys] = el.querySelectorAll('select');
  function show(t) {
    const box = $(el, '#probe');
    box.innerHTML = markup(
      '<button class="labSample"><span>#' +
        t.id +
        ' · ' +
        (set.has(t) ? 'Frontier' : 'Dominated') +
        '<small>Inspect living organism</small></span></button>' +
        tasks.map((k, j) => row(k, f(t.values[j]))).join(''),
    );
    const btn = $(box, 'button');
    btn.prepend(portrait(t.body));
    btn.onclick = () => focus(w.animals.find((a) => a.id === t.id));
  }
  function render() {
    const get = (i, flip) => {
      const vals = samples.map((t) => t.values[i]),
        min = Math.min(...vals),
        max = Math.max(...vals),
        pad = Math.max(0.025, (max - min) * 0.05),
        lo = min - pad,
        hi = max + pad;
      return {
        lo,
        hi,
        pos: (t) => {
          const n = hi === lo ? 0.5 : (t.values[i] - lo) / (hi - lo);
          return flip ? 146 - 129 * n : 51 + n * 391;
        },
      };
    };
    const x = get(+xs.value),
      y = get(+ys.value, true);
    const svg =
      '<svg viewBox="0 0 465 176" role="group" aria-label="Performance comparison">' +
      [17, 60, 103, 146].map((v) => '<path d="M45 ' + v + 'H453" stroke="#ffffff21"/>').join('') +
      '<g fill="#c2d5cb" font-size="11"><text x="6" y="21">' +
      f(y.hi) +
      '</text><text x="6" y="149">' +
      f(y.lo) +
      '</text><text x="45" y="166">' +
      f(x.lo) +
      '</text><text x="449" y="166" text-anchor="end">' +
      f(x.hi) +
      '</text></g>' +
      samples
        .slice()
        .sort((a, b) => Number(set.has(a)) - Number(set.has(b)))
        .map(
          (t) =>
            '<circle data-id="' +
            t.id +
            '" cx="' +
            x.pos(t) +
            '" cy="' +
            y.pos(t) +
            '" r="' +
            (set.has(t) ? 5 : 3.8) +
            '" fill="' +
            (set.has(t) ? '#aff894' : '#749995') +
            '"><title>#' +
            t.id +
            '</title></circle>',
        )
        .join('') +
      '</svg>';
    $(el, '#plotLab').innerHTML = markup(svg);
    for (const node of el.querySelectorAll('circle'))
      node.onclick = () => show(samples.find((t) => t.id === +node.dataset.id));
  }
  xs.onchange = ys.onchange = render;
  render();
  show(edge[0]);
}
async function experiments(w, el, restart) {
  el.innerHTML = markup(
    '<h3>Live controls</h3><div class="options"><button id="lift"></button><button id="disable"></button></div><h3>Paired trials</h3><label>Scenario<select id="scenario">' +
      modes.map((t, i) => '<option value="' + i + '">' + t + '</option>').join('') +
      '</select></label><label>Seed<input id="trialSeed" type="number" min="0" max="4294967295" value="971"></label><div id="case"></div><button id="launch" class="primary widebtn">Start trial</button><small>Replaces the current world after confirmation. Starts with 36 founders by the lake. The simulation continues after day 60.</small><div id="results"></div>',
  );
  const lift = $(el, '#lift'),
    disable = $(el, '#disable'),
    scenario = $(el, '#scenario'),
    launch = $(el, '#launch'),
    seed = $(el, '#trialSeed');
  const sync = () => {
    lift.textContent = translate(w.elevated ? 'Lower fruit' : 'Raise fruit');
    lift.disabled = !w.fruits.length;
    disable.textContent = translate(w.mutation ? 'Stop mutations' : 'Resume mutations');
  };
  lift.onclick = () => {
    w.elevate(!w.elevated);
    sync();
  };
  disable.onclick = () => {
    if (w.mutation) {
      w.oldRate = w.mutation;
      w.mutation = 0;
    } else w.mutation = w.oldRate || 68;
    sync();
  };
  sync();
  let data,
    armed = false;
  scenario.value = w.treatment ?? 0;
  function update() {
    armed = false;
    launch.textContent = translate('Start trial');
    const i = +scenario.value;
    const message =
      i < 6
        ? (i >= 3 ? 'Uniform food. ' : 'Food varies across habitats. ') +
          [
            'Both shores remain connected.',
            'A barrier separates the two sides throughout.',
            'The barrier opens on day 31.',
          ][i % 3]
        : i < 8
          ? 'Small soft seeds and large hard seeds. ' +
            (i === 6
              ? 'Both populations remain separated.'
              : 'The second population gains access on day 31.')
          : i < 12
            ? (i < 10
                ? 'Clones begin with mutations off. '
                : 'Variation accumulates for 30 days, then mutations stop. ') +
              (i % 2 ? 'Fruit rises by 0.73 on day 31.' : 'Fruit stays at its original height.')
            : i === 12
              ? 'Disables calls and courtship displays.'
              : 'Doubles both technical limits.';
    $(el, '#case').innerHTML = markup('<p>' + message + '</p>');
    if (!data) return;
    const r = data.filter((t) => t.mode === i),
      alive = r.map((t) => t.n);
    const ref = [1, 0, 1, 4, 3, 4, 7, 6, 9, 8, 11, 10, 0, 0][i];
    const other = data.filter((t) => t.mode === ref);
    const differences = r.map((t) => t.n - other.find((b) => b.seed === t.seed).n).sort((a, b) => a - b);
    $(el, '#results').innerHTML = markup(
      '<h3>Reference runs · 30 seeds, 60 days</h3>' +
        cards(
          ['Mean survivors', avg(r, 'n').toFixed(1)],
          ['Extinctions', alive.filter((x) => !x).length],
          ['Mean max gen', f(avg(r, 'generation'))],
        ) +
        row('Population range', Math.min(...alive) + '–' + Math.max(...alive)) +
        row('Mixed births / all births', sum(r, 'paired') + ' / ' + sum(r, 'pairs')) +
        row('Fruit meals', sum(r, 'fruit')) +
        row('New mutated births', sum(r, 'newChanges')) +
        row('Mean force / area', f(avg(r, 'force')) + ' / ' + f(avg(r, 'area'))) +
        row('Mean handling time', f(avg(r, 'processing'))) +
        '<h3>Survivors vs. ' +
        modes[ref] +
        '</h3>' +
        row('Median paired difference', (differences[14] + differences[15]) / 2) +
        row('Middle half of differences', differences[7] + ' to ' + differences[22]) +
        '<small>Seeds 971–1000. Births and meals cover the final 30 days. Force and area use common-garden copies. Short trials measure early responses only.</small><a class="widebtn trialLink" download="wildwood-trials.json" href="trials.json">Download all 420 trials</a>',
    );
  }
  scenario.onchange = seed.oninput = update;
  update();
  launch.onclick = () => {
    if (!seed.value || !seed.reportValidity()) return;
    if (!armed) {
      armed = true;
      launch.textContent = translate('Confirm · replace current world');
      return;
    }
    restart(trial(+seed.value, +scenario.value));
  };
  try {
    data = await (await fetch('./trials.json')).json();
    if (el.isConnected && $(el, '#results') && scenario.isConnected) update();
  } catch {
    if ($(el, '#results')) $(el, '#results').textContent = translate('Reference data unavailable');
  }
}
export function laboratory(root, w, focus, restart) {
  root.innerHTML = markup(
    '<small>Day ' +
      w.day +
      ' · Seed ' +
      w.seed +
      ' · ' +
      (modes[w.treatment] || 'Free simulation') +
      '</small><div class="labtabs">' +
      ['Niches', 'Gene flow', 'Performance', 'Trials']
        .map((k) => '<button>' + k + '</button>')
        .join('') +
      '</div><div id="readout"></div>',
  );
  const buttons = [...root.querySelectorAll('.labtabs button')],
    el = $(root, '#readout');
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((t) => t.classList.toggle('current', b === t));
        [population, geneFlow, performance, experiments][i](w, el, i === 3 ? restart : focus);
      }),
  );
  buttons[0].click();
}
