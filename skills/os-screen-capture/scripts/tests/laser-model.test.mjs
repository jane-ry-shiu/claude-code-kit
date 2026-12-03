import test from 'node:test';
import assert from 'node:assert/strict';
import { RIPPLE } from '../overlay.mjs';
import { LASER, linePath, underlinePath, circlePath, laserAt } from '../laser-model.mjs';

const opts = { rippleDur: RIPPLE.dur };

test('LASER holds the approved look', () => {
  assert.equal(LASER.r, 9);
  assert.equal(LASER.speed, 1300);
  assert.equal(LASER.step, 0.016);
  assert.equal(LASER.stops.length, 5);
  assert.deepEqual(LASER.trail.rgb, [235, 0, 0]);
});
test('linePath spaces points by speed × step and ends on the target', () => {
  const p = linePath({ x: 0, y: 0 }, { x: 208, y: 0 }, 1300);
  assert.deepEqual(p[0], { x: 0, y: 0 });
  assert.deepEqual(p.at(-1), { x: 208, y: 0 });
  assert.ok(Math.abs(p[1].x - 1300 * 0.016) < 1e-6);
});
test('linePath to the same point is a single point', () => {
  assert.deepEqual(linePath({ x: 3, y: 4 }, { x: 3, y: 4 }), [{ x: 3, y: 4 }]);
});
test('underlinePath runs about 3 px under the box and alternates ends', () => {
  const box = { x: 100, y: 50, width: 200, height: 16 };
  const p = underlinePath(box, { passes: 3 }, Math.random);
  for (const q of p) assert.ok(Math.abs(q.y - (50 + 16 + 3)) < 7);
  assert.ok(p[0].x < 110 && p.at(-1).x > 290);
});
test('two calls give different paths', () => {
  const box = { x: 0, y: 0, width: 100, height: 20 };
  assert.notDeepEqual(circlePath(box), circlePath(box));
  assert.notDeepEqual(underlinePath(box), underlinePath(box));
});
test('circlePath starts and ends on the right side of the box', () => {
  const box = { x: 100, y: 100, width: 100, height: 20 };
  const p = circlePath(box, { loops: 3 }, () => 0.5);
  assert.ok(p[0].x > 200 && p.at(-1).x > 200);
  const ms = (p.length - 1) * 16; assert.ok(ms >= 380 * 3 - 16 && ms <= 480 * 3 + 16);
});
test('circlePath is continuous: no step larger than the fastest stroke allows', () => {
  const box = { x: 100, y: 100, width: 100, height: 20 };
  const p = circlePath(box, { loops: 3 }, () => 0.5);
  const max = Math.max(...p.slice(1).map((q, i) => Math.hypot(q.x - p[i].x, q.y - p[i].y)));
  assert.ok(max < 25, `largest step ${max}`);
});
test('laserAt is null with no laser events and before on', () => {
  assert.equal(laserAt([{ type: 'move', t: 0, x: 1, y: 1 }], 1, opts), null);
  assert.equal(laserAt([{ type: 'laser-on', t: 2, x: 5, y: 5 }], 1, opts), null);
});
test('laserAt rests on the on point with no trail before any path', () => {
  const s = laserAt([{ type: 'laser-on', t: 0, x: 5, y: 6 }], 1, opts);
  assert.deepEqual(s, { x: 5, y: 6, alpha: 1, trail: [], ripples: [] });
});
test('laserAt follows a path and keeps only the last 0.15 s of trail', () => {
  const pts = linePath({ x: 0, y: 0 }, { x: 1300, y: 0 });
  const ev = [{ type: 'laser-on', t: 0, x: 0, y: 0 }, { type: 'laser-path', t: 1, pts, trail: true }];
  const s = laserAt(ev, 2, opts);
  assert.equal(s.x, 1300); assert.equal(s.alpha, 1);
  assert.ok(s.trail.every((q) => q.a > 0 && q.a <= 1) && s.trail[0].x >= 1300 - 1300 * LASER.trail.fade - 21);
  assert.equal(s.trail.at(-1).a, 1);
  assert.deepEqual(laserAt([...ev.slice(0, 1), { ...ev[1], trail: false }], 1.5, opts).trail, []);
});
test('the trail window is 0.15 s, so its length follows speed', () => {
  assert.equal(LASER.trail.fade, 0.15);
  const span = (speed) => {
    const pts = linePath({ x: 0, y: 0 }, { x: 1300, y: 0 }, speed);
    const ev = [{ type: 'laser-on', t: 0, x: 0, y: 0 }, { type: 'laser-path', t: 1, pts, trail: true }];
    const s = laserAt(ev, 1 + 0.5 * (pts.length - 1) * LASER.step, opts);
    return s.trail.at(-1).x - s.trail[0].x;
  };
  assert.ok(span(1300) <= 1300 * 0.15 + 1e-6 && span(1300) > 150, `fast ${span(1300)}`);
  assert.ok(span(200) <= 200 * 0.15 + 1e-6, `slow ${span(200)}`);
});
test('laserAt interpolates the head between path points', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  const ev = [{ type: 'laser-on', t: 0, x: 0, y: 0 }, { type: 'laser-path', t: 1, pts, trail: false }];
  assert.ok(Math.abs(laserAt(ev, 1.008, opts).x - 5) < 1e-6);
});
test('laserAt fades over 0.5 s after off, then is null until the next on', () => {
  const ev = [{ type: 'laser-on', t: 0, x: 0, y: 0 }, { type: 'laser-off', t: 1 }];
  assert.ok(Math.abs(laserAt(ev, 1.25, opts).alpha - 0.5) < 1e-6);
  assert.equal(laserAt(ev, 1.5, opts), null);
  const again = [...ev, { type: 'laser-on', t: 3, x: 7, y: 7 }];
  assert.equal(laserAt(again, 2, opts), null);
  assert.equal(laserAt(again, 3, opts).x, 7);
});
test('laserAt passes laser clicks on as ripples for rippleDur', () => {
  const ev = [{ type: 'laser-on', t: 0, x: 0, y: 0 }, { type: 'laser-click', t: 1, x: 9, y: 9 }];
  assert.deepEqual(laserAt(ev, 1.25, opts).ripples, [{ x: 9, y: 9, k: 0.5 }]);
  assert.deepEqual(laserAt(ev, 1.6, opts).ripples, []);
});
