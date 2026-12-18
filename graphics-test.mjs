import assert from 'node:assert/strict';
import { World } from './dist/sim.mjs';
import { mechanics, motionAt, joint, advance } from './dist/motion.mjs';
import { illumination, lightTarget } from './dist/daylight.mjs';
import { raster, morphology } from './dist/creature.mjs';
import { CombatView } from './dist/combat.mjs';
import { readFileSync } from 'node:fs';
const w = new World(127),
  effects = new CombatView();
const [a, b] = w.animals;
const paint = (time, speed = 1) => effects.capture(w, time, speed);
const type = (a, time) => effects.effect(a, time)?.type;
a.intent = { prey: b };
b.action = 'Evading';
paint(0);
assert.equal(type(a, 0), 'hunt');
assert.equal(type(b, 0), 'flee');
a.action = 'Striking';
b.hits.set(a.id, { a, t: w.time - 1 });
paint(0.2);
assert.equal(type(a, 0.2), 'strike');
assert.equal(type(b, 0.2), 'wound');
assert.equal(type(b, 1), undefined);
a.intent = null;
b.hits.clear();
a.action = b.action = 'Exploring';
w.disputes.unshift({ ids: [a.id, b.id] });
paint(1, 30);
assert.equal(type(a, 1), 'duel');
assert.equal(type(b, 1), 'duel');
paint(1.3, 30);
assert.equal(type(a, 1.3), undefined);
w.kills.unshift({ predator: b.id, prey: a.id });
paint(1.5);
assert.equal(type(a, 1.5), 'wound');
assert.equal(type(b, 1.5), 'strike');
const live = new World(127);
paint(2);
effects.capture(live, 2);
assert.equal(effects.active.size, 0);
const checkpoints = JSON.parse(readFileSync('reference.json')).filter(
  (t) => t.version === 17 && t.seed === 127,
);
const events = new Set();
let count = 0;
for (let i = 1; i <= 480 * 12; i++) {
  live.step();
  const now = i / 54;
  effects.capture(live, now, 30);
  for (const a of live.animals) {
    const effect = effects.effect(a, now);
    if (effect) events.add(effect.type);
  }
  if (i % 1440) continue;
  const record = checkpoints.find((e) => e.elapsedDays === i / 12);
  assert.deepEqual(
    [live.animals.length, live.stats.hunted, live.stats.starved, live.stats.born, live.counts()[1]],
    [record.population, record.predation, record.starvation, record.births, record.forms],
  );
  for (const { body } of live.animals) {
    const before = JSON.stringify(body);
    const copy = structuredClone(body);
    for (let step = 0; step < 4; step++) {
      const pose = motionAt(mechanics(morphology(body), step % 2), step / 4);
      const frame = raster(body, 0, pose);
      assert.deepEqual(frame, raster(copy, 0, pose));
      assert(
        frame.left > 0 &&
          frame.right < frame.width - 1 &&
          frame.top > 0 &&
          frame.bottom < frame.height - 1,
      );
      assert(frame.right - frame.left > 9 && frame.bottom - frame.top > 5);
      count++;
    }
    assert.equal(JSON.stringify(body), before);
  }
}
for (const event of ['duel', 'strike', 'wound', 'hunt', 'flee']) assert(events.has(event));
console.log(count, 'deterministic frames, unchanged demographics, combat events', ...events);

for (const speed of [5, 10, 30]) {
  for (let hour = 0; hour < 24; hour++) assert.equal(lightTarget(hour, 1, speed), 0);
}
assert.equal(lightTarget(0, 2, 1, true), 0);
assert(lightTarget(0, 2, 1) > lightTarget(0, 2, 2));
assert.equal(lightTarget(12, 2, 1), 0);
assert(illumination(0, 0, 2, 1, false, 0.016) < 0.02);
const shape = morphology(a.body);
const rig = mechanics({ ...shape, leg: 8 });
const foot = (t) => joint(motionAt(rig, t), 0, true, 0, 5, 5, 10);
assert.equal(foot(0).endY, foot(0.4).endY);
assert(foot(0).endX > foot(0.4).endX);
assert(foot((1 + rig.duty) / 2).endY < foot(0).endY);
const track = { travel: 0, clock: 0, phase: 0.1 };
assert.equal(advance(track, 0, 1, 1, rig, 24, 1), 0.1);
assert.notEqual(advance(track, 0.01, 2, 1, rig, 24, 1), 0.1);
const { immersion } = await import('./dist/motion.mjs');
assert.equal(immersion(0.3, true, 0), 0.3);
assert(immersion(0, true, 0.05) < 0.25);
assert.equal(immersion(1, false, 0.5), 0);
const land = mechanics({ ...shape, leg: 0 }),
  water = mechanics({ ...shape, leg: 0, swim: 1 }, 1);
assert.equal(land.crawl, 1);
assert.notEqual(motionAt(land, 0).stretch, motionAt(land, 0.5).stretch);
assert.notEqual(motionAt(water, 0).pitch, motionAt(water, 0.5).pitch);
const { translate, markup } = await import('./dist/language.mjs');
const { default: strings } = await import('./dist/pt-BR.json', { with: { type: 'json' } });
for (const key of [
  'Life',
  'Habitats',
  'Groups',
  'Events',
  'A barrier separates the two sides throughout.',
  'Steady lighting',
]) {
  assert.equal(markup('<b>' + key + '</b>'), '<b>' + strings[key] + '</b>');
}
assert.equal(translate('0.72× mobility'), '0,72× ' + strings.mobility);
assert.equal(translate('1.1 days'), '1,1 ' + strings.days);
assert.equal(translate('21 days'), '21 ' + strings.days);
assert.equal(markup('<path d="M3.2 4.1"/>'), '<path d="M3.2 4.1"/>');
