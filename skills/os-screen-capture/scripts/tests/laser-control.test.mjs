import test from 'node:test';
import assert from 'node:assert/strict';
import { createLaser, boxOf, PARK } from '../laser-control.mjs';
import { foregroundLaser } from '../record.mjs';
import { LASER } from '../laser-model.mjs';

const rig = () => {
  const log = [];
  let clock = 0;
  const laser = createLaser({
    note: (ev) => log.push({ t: clock, ...ev }),
    sleep: async (ms) => { log.push({ sleep: ms }); clock += ms / 1000; },
    dot: {
      glide: async (x, y) => { log.push({ dot: 'glide', x, y }); },
      at: () => [0, 0],
      place: (x, y) => { log.push({ dot: 'place', x, y }); },
    },
    mouse: {
      move: async (x, y) => { log.push({ mouse: 'move', x, y }); },
      click: async (x, y, opts) => { log.push({ mouse: 'click', x, y, opts }); },
    },
  });
  return { laser, log };
};

test('on glides the dot, pauses 300 ms, then swaps and parks the mouse', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 10, y: 20 });
  assert.deepEqual(log, [
    { dot: 'glide', x: 10, y: 20 },
    { sleep: 300 },
    { t: 0.3, type: 'laser-on', x: 10, y: 20 },
    { mouse: 'move', x: PARK.x, y: PARK.y },
  ]);
  assert.equal(laser.isOn(), true);
});

test('off fades 500 ms, then the dot reappears where the laser ended', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 10, y: 20 });
  await laser.move({ x: 90, y: 20 });
  log.length = 0;
  await laser.off();
  assert.deepEqual(log, [
    { t: log[0].t, type: 'laser-off' },
    { dot: 'place', x: 90, y: 20 },
    { sleep: 500 },
    { mouse: 'move', x: 90, y: 20 },
  ]);
  assert.equal(laser.isOn(), false);
});

test('a move sleeps for its path duration and starts where the laser is', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 0, y: 0 });
  log.length = 0;
  await laser.move({ x: 400, y: 0 });
  const ev = log.find((e) => e.type === 'laser-path');
  assert.deepEqual(ev.pts[0], { x: 0, y: 0 });
  assert.deepEqual(ev.pts.at(-1), { x: 400, y: 0 });
  assert.equal(ev.trail, true);
  const slept = log.find((e) => e.sleep !== undefined).sleep;
  assert.ok(Math.abs(slept - (ev.pts.length - 1) * LASER.step * 1000) < 1e-6);
});

test('click while on clicks the page at the point and logs a laser click', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 10, y: 10 });
  log.length = 0;
  await laser.click({ x: 40, y: 40 }, { clickCount: 2 });
  const path = log.find((e) => e.type === 'laser-path');
  assert.deepEqual(path.pts.at(-1), { x: 40, y: 40 });
  assert.ok(log.some((e) => e.type === 'laser-click' && e.x === 40 && e.y === 40));
  assert.ok(log.some((e) => e.mouse === 'click' && e.x === 40 && e.y === 40 && e.opts.clickCount === 2));
  assert.deepEqual(log.at(-1), { mouse: 'move', x: PARK.x, y: PARK.y });
});

test('move without trail logs trail:false', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 0, y: 0 });
  await laser.move({ x: 50, y: 0 }, { trail: false });
  assert.equal(log.find((e) => e.type === 'laser-path').trail, false);
});

test('on while on moves; off while off does nothing', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 0, y: 0 });
  await laser.on({ x: 100, y: 0 });
  assert.equal(log.filter((e) => e.type === 'laser-on').length, 1);
  assert.equal(log.filter((e) => e.dot === 'glide').length, 1);
  assert.equal(log.filter((e) => e.type === 'laser-path').length, 1);
  await laser.off();
  await laser.off();
  assert.equal(log.filter((e) => e.type === 'laser-off').length, 1);
});

test('reset leaves the dot visible for the next recording', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 0, y: 0 });
  laser.reset();
  assert.equal(laser.isOn(), false);
  assert.equal(log.filter((e) => e.type === 'laser-off').length, 0);
  await laser.on({ x: 5, y: 5 });
  assert.equal(log.filter((e) => e.dot === 'glide').length, 2);
});

test('move while off is an error', async () => {
  const { laser } = rig();
  await assert.rejects(() => laser.move({ x: 1, y: 1 }), /not on/);
});

test('underline and circle move to the gesture start, then draw it', async () => {
  const { laser, log } = rig();
  await laser.on({ x: 0, y: 0 });
  log.length = 0;
  await laser.underline({ x: 100, y: 100, width: 200, height: 20 }, { passes: 2 });
  const paths = log.filter((e) => e.type === 'laser-path');
  assert.equal(paths.length, 2);
  assert.deepEqual(paths[0].pts.at(-1), paths[1].pts[0]);
  await laser.circle({ x: 100, y: 100, width: 200, height: 20 }, { loops: 1 });
  assert.equal(log.filter((e) => e.type === 'laser-path').length, 4);
});

test('foreground h.laser throws the background-only error', async () => {
  const fl = foregroundLaser();
  for (const name of ['on', 'move', 'underline', 'circle', 'off']) {
    assert.throws(() => fl[name](), /h\.laser needs background recording \(BACKGROUND=1\): a real cursor cannot be hidden/);
  }
});

test('boxOf passes a box through, measures a selector or locator, and rejects a bare point clearly', async () => {
  const box = { x: 1, y: 2, width: 3, height: 4 };
  assert.equal(await boxOf(box, null), box);
  const calls = [];
  const loc = { boundingBox: async () => box, waitFor: async (o) => calls.push(['wait', o.state]), scrollIntoViewIfNeeded: async () => calls.push(['scroll']), first() { return this; } };
  assert.equal(await boxOf(loc, null), box);
  assert.equal(await boxOf('#a', { locator: (sel) => { calls.push(['locator', sel]); return loc; } }), box);
  assert.deepEqual(calls.filter((c) => c[0] === 'locator'), [['locator', '#a']]);
  await assert.rejects(() => boxOf({ x: 5, y: 6 }, null), /need an element or a box \{ x, y, width, height \}/);
});
