import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, overlayAt, POINTER, RIPPLE, LABEL } from '../overlay.mjs';
import { LASER } from '../laser-model.mjs';

class FakeCtx {
  constructor() { this.calls = []; this.font = ''; }
  measureText(t) { const px = parseFloat(this.font.match(/(\d+(\.\d+)?)px/)[1]); return { width: [...t].length * px }; }
  roundRect(...a) { this.calls.push(['roundRect', ...a]); }
  fillText(t, x, y) { this.calls.push(['fillText', t, x, y, this.textAlign]); }
  fill() { this.calls.push(['fill', this.fillStyle]); }
  beginPath() {} save() {} restore() {} moveTo() {} lineTo() {} setTransform() {} clearRect() {}
  arc(...a) { this.calls.push(['arc', ...a]); }
  stroke() { this.calls.push(['stroke', this.strokeStyle, this.lineWidth]); }
  drawImage(...a) { this.calls.push(['drawImage', ...a]); }
  createRadialGradient(...a) { const stops = []; this.calls.push(['gradient', a, stops]); return { addColorStop(o, c) { stops.push([o, c]); } }; }
}
let ctx;
let made = 0;
globalThis.OffscreenCanvas = class {
  constructor(w, h) { this.width = w; this.height = h; this.c = new FakeCtx(); if (made === 0) ctx = this.c; made += 1; }
  getContext() { return this.c; }
  async convertToBlob() { return { arrayBuffer: async () => new ArrayBuffer(1) }; }
};

const W = 1920, H = 1080, cssW = 1600, sc = W / cssW;
const run = async (labels) => {
  made = 0;
  await draw({ jpg: null, w: W, h: H, cssW, spec: { x: 10, y: 10, press: 0, ripples: [], labels }, P: POINTER, RP: RIPPLE, L: LABEL });
  return { boxes: ctx.calls.filter((c) => c[0] === 'roundRect'), texts: ctx.calls.filter((c) => c[0] === 'fillText') };
};

test('a single-line caption draws its text centred in the same box as before', async () => {
  const text = '單行字幕';
  const { boxes, texts } = await run([{ kind: 'mark', text }]);
  const tw = [...text].length * LABEL.size * sc, padX = LABEL.padX * sc, hgt = LABEL.height * sc;
  const top = H - hgt - LABEL.bottom * sc, left = (W - tw) / 2 - padX;
  assert.deepEqual(boxes, [['roundRect', left, top, tw + 2 * padX, hgt, 8 * sc]]);
  assert.deepEqual(texts, [['fillText', text, W / 2, top + hgt / 2, 'center']]);
});

test('a caption with a line break draws one box with one line per segment', async () => {
  const { boxes, texts } = await run([{ kind: 'mark', text: 'A行\nB行很長一點' }]);
  assert.equal(boxes.length, 1);
  assert.deepEqual(texts.map((t) => t[1]), ['A行', 'B行很長一點']);
  assert.ok(texts[1][3] > texts[0][3]);
  const [, , top, , hgt] = boxes[0];
  assert.ok(Math.abs(top + hgt - (H - LABEL.bottom * sc)) < 1e-6, 'box bottom stays where a one-line box ends');
  assert.ok(Math.abs(boxes[0][3] - ([...'B行很長一點'].length * LABEL.size * sc + 2 * LABEL.padX * sc)) < 1e-6, 'width follows the widest line');
});

test('every line of a multi-line caption is centred on the box', async () => {
  const { boxes, texts } = await run([{ kind: 'mark', text: '短\n這一行比較長很多' }]);
  const [, left, , width] = boxes[0];
  for (const t of texts) {
    assert.equal(t[4], 'center', t[1]);
    assert.ok(Math.abs(t[2] - (left + width / 2)) < 1e-6, t[1]);
  }
});

test('a key label sits above a multi-line caption', async () => {
  const { boxes } = await run([{ kind: 'mark', text: '第一行\n第二行' }, { kind: 'key', text: '按鍵：Escape' }]);
  const cap = boxes[0], key = boxes[1];
  assert.ok(cap[4] > LABEL.height * sc, 'caption box is taller than one line');
  assert.ok(key[2] + key[4] <= cap[2] - LABEL.gap * sc + 1e-6);
});

test('a caption marked top sits the same distance from the top edge', async () => {
  const { boxes } = await run([{ kind: 'mark', text: '第一行\n第二行', at: 'top' }]);
  assert.ok(Math.abs(boxes[0][2] - LABEL.bottom * sc) < 1e-6);
});

test('a key label stays at the bottom when the caption is at the top', async () => {
  const { boxes } = await run([{ kind: 'mark', text: '字幕', at: 'top' }, { kind: 'key', text: '按鍵：Escape' }]);
  const key = boxes[1];
  assert.ok(Math.abs(key[2] + key[4] - (H - LABEL.bottom * sc)) < 1e-6);
});

test('overlayAt passes on where a caption sits', async () => {
  const { overlayAt } = await import('../overlay.mjs');
  const spec = overlayAt([{ type: 'move', t: 0, x: 1, y: 1 }, { type: 'mark', t: 0, text: '上', at: 'top' }, { type: 'mark', t: 1, text: '下' }], 0.5);
  assert.deepEqual(spec.labels, [{ kind: 'mark', text: '上', at: 'top' }]);
  assert.deepEqual(overlayAt([{ type: 'move', t: 0, x: 1, y: 1 }, { type: 'mark', t: 0, text: '下' }], 0.5).labels, [{ kind: 'mark', text: '下', at: 'bottom' }]);
});

const runLaser = async (laser) => {
  made = 0;
  await draw({ jpg: null, w: W, h: H, cssW, spec: { x: 10, y: 10, press: 0, ripples: [{ x: 10, y: 10, k: 0.5 }], labels: [], hidden: true, laser }, P: POINTER, RP: RIPPLE, L: LABEL, LZ: LASER });
  return ctx.calls;
};

test('no laser events: overlayAt has exactly the old keys', () => {
  const spec = overlayAt([{ type: 'move', t: 0, x: 1, y: 1 }, { type: 'click', t: 0.5, x: 1, y: 1 }], 0.6);
  assert.deepEqual(Object.keys(spec).sort(), ['labels', 'press', 'ripples', 'x', 'y']);
});

test('while the laser is on the spec hides the dot and carries the laser', () => {
  const spec = overlayAt([{ type: 'move', t: 0, x: 1, y: 1 }, { type: 'laser-on', t: 1, x: 50, y: 60 }], 1.5);
  assert.equal(spec.hidden, true);
  assert.equal(spec.laser.x, 50);
});

test('a hidden dot is not drawn; the laser head uses the approved gradient', async () => {
  const calls = await runLaser({ x: 50, y: 60, alpha: 1, trail: [], ripples: [] });
  assert.equal(calls.filter((c) => c[0] === 'arc' && c[3] === POINTER.r * sc).length, 0);
  assert.equal(calls.filter((c) => c[0] === 'stroke').length, 0, 'the dot ripples are hidden too');
  const grads = calls.filter((c) => c[0] === 'gradient');
  assert.equal(grads.length, 1);
  assert.deepEqual(grads[0][1], [50 * sc, 60 * sc, 0, 50 * sc, 60 * sc, 9 * sc]);
  assert.deepEqual(grads[0][2], [[0, 'rgba(255,255,255,0.92)'], [0.2, 'rgba(255,238,238,0.92)'], [0.36, 'rgba(235,35,35,0.85)'], [0.62, 'rgba(220,20,20,0.4)'], [1, 'rgba(200,0,0,0)']]);
});

test('the head alpha scales every stop but the last', async () => {
  const calls = await runLaser({ x: 5, y: 5, alpha: 0.5, trail: [], ripples: [] });
  assert.deepEqual(calls.find((c) => c[0] === 'gradient')[2].map((s) => s[1]), ['rgba(255,255,255,0.46)', 'rgba(255,238,238,0.46)', 'rgba(235,35,35,0.425)', 'rgba(220,20,20,0.2)', 'rgba(200,0,0,0)']);
});

test('a laser click draws a red ripple, not a yellow one', async () => {
  const calls = await runLaser({ x: 5, y: 5, alpha: 1, trail: [], ripples: [{ x: 9, y: 9, k: 0.5 }] });
  const strokes = calls.filter((c) => c[0] === 'stroke');
  assert.equal(strokes.length, 1);
  assert.ok(strokes[0][1].startsWith('rgba(235,35,35,'));
});

test('the laser click ripple grows to about half the size of the dot ripple', async () => {
  const maxR = async (laser, spec) => {
    made = 0;
    await draw({ jpg: null, w: W, h: H, cssW, spec, P: POINTER, RP: RIPPLE, L: LABEL, LZ: LASER });
    return Math.max(...ctx.calls.filter((c) => c[0] === 'arc').map((c) => c[3]));
  };
  const end = { x: 9, y: 9, k: 1 };
  const laserMax = await maxR(null, { x: 10, y: 10, press: 0, ripples: [], labels: [], hidden: true, laser: { x: 5, y: 5, alpha: 1, trail: [], ripples: [end] } });
  const dotMax = POINTER.r * RIPPLE.grow * sc;
  assert.ok(Math.abs(laserMax - LASER.ripple.r * RIPPLE.grow * sc) < 1e-9, `${laserMax}`);
  assert.ok(laserMax / dotMax > 0.45 && laserMax / dotMax < 0.55, `ratio ${laserMax / dotMax}`);
});

test('a trail is laid on the frame from its own layer', async () => {
  const calls = await runLaser({ x: 5, y: 5, alpha: 1, trail: [{ x: 1, y: 1, a: 0.5 }, { x: 2, y: 2, a: 1 }], ripples: [] });
  assert.equal(calls.filter((c) => c[0] === 'drawImage').length, 1);
});

test('overlayAt rounds laser numbers so equal states give equal specs', () => {
  const ev = [{ type: 'move', t: 0, x: 0, y: 0 }, { type: 'laser-on', t: 0, x: 1.234, y: 5.678 }, { type: 'laser-click', t: 0.5, x: 3.456, y: 4.321 }];
  const spec = overlayAt(ev, 0.6);
  assert.equal(spec.laser.x, 1.2);
  assert.equal(spec.laser.y, 5.7);
  assert.deepEqual(spec.laser.ripples, [{ x: 3.5, y: 4.3, k: 0.2 }]);
});

test('without a laser the dot and its ripple are drawn exactly as before', async () => {
  made = 0;
  await draw({ jpg: null, w: W, h: H, cssW, spec: { x: 10, y: 10, press: 0, ripples: [{ x: 20, y: 30, k: 0.5 }], labels: [] }, P: POINTER, RP: RIPPLE, L: LABEL });
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  const drawn = ctx.calls.filter((c) => ['arc', 'fill', 'stroke', 'gradient', 'drawImage'].includes(c[0]));
  assert.deepEqual(drawn.map((c) => c[0]), ['arc', 'fill', 'arc', 'stroke'], 'dot, then ripple ring; nothing else');
  assert.deepEqual(drawn[0].slice(1, 3), [12, 12]);
  near(drawn[0][3], 17.28); // 14.4 css px * 1.2
  assert.deepEqual(drawn[0].slice(4), [0, Math.PI * 2]);
  assert.equal(drawn[1][1], 'rgba(255,204,0,0.4)');
  assert.deepEqual(drawn[2].slice(1, 3), [24, 36]);
  near(drawn[2][3], 40.608); // 14.4 * (1 + 1.8 * 0.75) * 1.2
  assert.equal(drawn[3][1], 'rgba(255,204,0,0.4)');
  near(drawn[3][2], 3.6);
});

test('the dot is back at the laser end from the moment the fade ends', () => {
  const end = { x: 1200, y: 400 };
  const ev = [
    { type: 'move', t: 0, x: 800, y: 400 },
    { type: 'laser-on', t: 1, x: 800, y: 400 },
    { type: 'laser-path', t: 1.1, pts: [{ x: 800, y: 400 }, end], trail: true },
    { type: 'laser-off', t: 3 },
    { type: 'move', t: 3, x: end.x, y: end.y }, // placed right after the off note
  ];
  for (const t of [3.2, 3 + LASER.offFade, 3 + LASER.offFade + 0.002, 3.6]) {
    const spec = overlayAt(ev, t);
    if (t < 3 + LASER.offFade) { assert.equal(spec.hidden, true); continue; }
    assert.equal(spec.hidden, undefined, `t=${t}`);
    assert.deepEqual([spec.x, spec.y], [end.x, end.y], `t=${t}`);
  }
});
