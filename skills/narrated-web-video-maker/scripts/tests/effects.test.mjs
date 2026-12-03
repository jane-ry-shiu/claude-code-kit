import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { effectsInstallSource, EFFECTS } from '../lib/effects.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skip = !process.env.PLAYWRIGHT_CORE && 'set PLAYWRIGHT_CORE to run the browser effects tests';
const html = readFileSync(join(here, 'fixtures/effects.html'), 'utf8');

let browser, page, h;
before(async () => {
  if (skip) return;
  const { chromium } = createRequire(process.env.PLAYWRIGHT_CORE + '/package.json')('playwright-core');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => { if (browser) await browser.close(); });
beforeEach(async () => {
  if (skip) return;
  if (page) await page.close();
  page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(html);
  h = { page };
  (0, eval)(effectsInstallSource())(h);
});

const count = () => page.locator('.__fx').count();

test('install source is self-contained and defines the helpers', () => {
  const o = {};
  (0, eval)(effectsInstallSource())(o);
  assert.deepEqual(Object.keys(o).sort(), ['clearEffects', 'highlight', 'spotlight']);
  assert.equal(EFFECTS.highlight.fill, 'rgba(110,231,120,0.3)');
});

test('text:true marks the text without its leading spaces', { skip }, async () => {
  await h.highlight('#l1', { text: true });
  const first = await page.evaluate(() => { const g = document.createRange(); const t = document.querySelector('#l1').firstChild; g.setStart(t, 4); g.setEnd(t, 5); return g.getBoundingClientRect().x; });
  const box = await page.locator('.__fx').boundingBox();
  assert.ok(Math.abs(box.x - (first - 5)) < 1.5, `${box.x} vs ${first - 5}`);
  assert.equal(await page.locator('.__fx').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(110, 231, 120, 0.3)');
});

test('a substring is marked alone', { skip }, async () => {
  const [r] = await h.highlight('#l1', { text: 'backend' });
  const box = await page.locator('.__fx').boundingBox();
  const ch = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('#l2')); return g.getBoundingClientRect().width / '    - reseller-portal'.length; });
  assert.ok(Math.abs(box.width - (7 * ch + 10)) < 2, `${box.width}`);
  assert.ok(Math.abs(r.w - 7 * ch) < 2);
});

test('marks are clipped to a scrolling ancestor', { skip }, async () => {
  await h.highlight('#wide', { text: true });
  const box = await page.locator('.__fx').boundingBox();
  const c = await page.locator('#box').boundingBox();
  assert.ok(box.x + box.width <= c.x + c.width + 0.5, `${box.x + box.width} > ${c.x + c.width}`);
  assert.ok(box.width > 50);
});

test('marks are clipped when the target itself scrolls', { skip }, async () => {
  await page.evaluate(() => { const p = document.createElement('pre'); p.id = 'selfscroll'; p.style.cssText = 'width:200px;overflow:auto;margin:16px 0'; p.textContent = 'a very long line of preformatted text that overflows its own box'; document.body.insertBefore(p, document.querySelector('#spacer')); });
  await h.highlight('#selfscroll', { text: true });
  const box = await page.locator('.__fx').boundingBox();
  const c = await page.locator('#selfscroll').boundingBox();
  assert.ok(box.x + box.width <= c.x + c.width + 0.5, `${box.x + box.width} > ${c.x + c.width}`);
  assert.ok(box.width > 50);
});

test('wrapped text gets one mark per line', { skip }, async () => {
  const rs = await h.highlight('#wrap', { text: true });
  assert.equal(await count(), 2);
  assert.equal(rs.length, 2);
  assert.ok(rs[1].y > rs[0].y);
});

test('a new effect replaces the old one; clearEffects removes all', { skip }, async () => {
  await h.highlight(['#l1', '#l2']);
  assert.equal(await count(), 2);
  await h.highlight('#l1');
  assert.equal(await count(), 1);
  await h.spotlight('#l2');
  assert.equal(await count(), 1);
  await h.clearEffects();
  assert.equal(await count(), 0);
});

test('a real scroll clears the effect', { skip }, async () => {
  await h.highlight('#l1');
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(200);
  assert.equal(await count(), 0);
});

test('a scroll event that moves nothing keeps the effect', { skip }, async () => {
  await h.highlight('#l1');
  await page.evaluate(() => { window.dispatchEvent(new Event('scroll')); document.dispatchEvent(new Event('scroll')); });
  await page.waitForTimeout(200);
  assert.equal(await count(), 1);
});

test('scrolling a box that holds the target clears the effect', { skip }, async () => {
  await h.highlight('#wide');
  await page.evaluate(() => { document.querySelector('#box').scrollLeft = 80; });
  await page.waitForTimeout(200);
  assert.equal(await count(), 0);
});

test('a target below the fold is scrolled into view first and the effect survives its own scroll', { skip }, async () => {
  await page.evaluate(() => { const p = document.createElement('p'); p.id = 'far'; p.textContent = 'far away'; p.style.marginTop = '1500px'; document.body.insertBefore(p, document.querySelector('#spacer')); });
  await h.highlight('#far', { text: true });
  assert.ok(await page.evaluate(() => scrollY) > 500);
  await page.waitForTimeout(300);
  assert.equal(await count(), 1);
  const b = await page.locator('.__fx').boundingBox();
  assert.ok(b.y > 0 && b.y < 900);
});

test('spotlight boxes the union plus pad and dims the rest', { skip }, async () => {
  await h.spotlight(['#l1', '#l2']);
  const [a, b] = [await page.locator('#l1').boundingBox(), await page.locator('#l2').boundingBox()];
  const box = await page.locator('.__fx').boundingBox();
  assert.ok(Math.abs(box.x - (Math.min(a.x, b.x) - 8)) < 1.5);
  assert.ok(Math.abs(box.y - (a.y - 8)) < 1.5);
  assert.ok(Math.abs(box.y + box.height - (b.y + b.height + 8)) < 1.5);
  const st = await page.locator('.__fx').evaluate((e) => { const s = getComputedStyle(e); return { shadow: s.boxShadow, outline: s.outlineColor + ' ' + s.outlineWidth }; });
  assert.ok(st.shadow.includes('rgba(0, 0, 0, 0.55)'), st.shadow);
  assert.equal(st.outline, 'rgba(255, 255, 255, 0.95) 3px');
});

test('spotlight accepts per-side padding', { skip }, async () => {
  await h.spotlight('#l1', { pad: { top: 2, right: 4, bottom: 6, left: 10 } });
  const a = await page.locator('#l1').boundingBox();
  const box = await page.locator('.__fx').boundingBox();
  assert.ok(Math.abs(box.x - (a.x - 10)) < 1.5);
  assert.ok(Math.abs(box.y - (a.y - 2)) < 1.5);
  assert.ok(Math.abs(box.height - (a.height + 8)) < 1.5);
});

test('naming one pad side keeps the default on the others', { skip }, async () => {
  await h.spotlight('#l1', { pad: { left: 40 } });
  const a = await page.locator('#l1').boundingBox();
  const box = await page.locator('.__fx').boundingBox();
  assert.ok(Math.abs(box.x - (a.x - 40)) < 1.5, `left ${box.x} vs ${a.x - 40}`);
  assert.ok(Math.abs(box.y - (a.y - 8)) < 1.5, 'top');
  assert.ok(Math.abs(box.x + box.width - (a.x + a.width + 8)) < 1.5, 'right');
  assert.ok(Math.abs(box.y + box.height - (a.y + a.height + 8)) < 1.5, 'bottom');
});

test('a mark is clipped to a vertically scrolling box and one scrolled out is not drawn', { skip }, async () => {
  await page.evaluate(() => {
    const b = document.createElement('div');
    b.id = 'vbox'; b.style.cssText = 'height:100px;width:300px;overflow-y:auto;border:1px solid #999;margin-top:16px';
    b.innerHTML = [1, 2, 3, 4, 5].map((i) => `<div id="in${i}" style="height:60px">item ${i}</div>`).join('');
    document.body.insertBefore(b, document.querySelector('#spacer'));
  });
  await h.highlight(['#in1', '#in2', '#in5']);
  const c = await page.locator('#vbox').boundingBox();
  const boxes = await page.locator('.__fx').evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
  assert.equal(boxes.length, 2, 'the target scrolled out of the box gets no mark');
  for (const b of boxes) {
    assert.ok(b.top >= c.y - 0.5 && b.bottom <= c.y + c.height + 0.5, `${b.top}-${b.bottom} outside ${c.y}-${c.y + c.height}`);
  }
  assert.ok(boxes[1].height < 60, 'the half visible one is cut at the edge');
});

test('rejects quickly for a missing target', { skip }, async () => {
  const t0 = Date.now();
  await assert.rejects(h.highlight('#nope'), /#nope/);
  assert.ok(Date.now() - t0 < 6000);
});

const SCROLL_PAGES = {
  'html and body 100% tall, body scrolls': 'html,body{height:100%;margin:0} body{overflow:auto}',
  'html scrolls, body 100% tall': 'html{height:100%;overflow-y:auto} body{height:100%;margin:0}',
};
for (const [name, css] of Object.entries(SCROLL_PAGES)) {
  test(`marks survive on a page where ${name}`, { skip }, async () => {
    await page.setContent(`<!doctype html><style>${css}</style><div style="height:2000px"></div><p id="deep">deep target</p><div style="height:2000px"></div>`);
    const rs = await h.highlight('#deep', { text: true });
    assert.equal(rs.length, 1);
    assert.equal(await count(), 1);
    await h.clearEffects();
    await page.setContent(`<!doctype html><style>${css}</style><div style="height:2000px"></div><p id="deep">deep target</p><div style="height:2000px"></div>`);
    await h.spotlight('#deep');
    assert.equal(await count(), 1);
  });
}

const opacities = () => page.locator('.__fx').evaluateAll((ns) => ns.map((n) => +getComputedStyle(n).opacity));

const widths = () => page.locator('.__fx').evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().width));

test('clearEffects wipes the highlighter away to its left edge, then removes it', { skip }, async () => {
  assert.equal(EFFECTS.highlight.unswipeMs, 400);
  await h.highlight(['#l1', '#l2']);
  const start = await widths();
  const t0 = Date.now();
  const cleared = h.clearEffects();
  await page.waitForTimeout(150);
  const mid = await widths();
  assert.equal(mid.length, 2, 'still there shortly after the clear starts');
  mid.forEach((w, i) => assert.ok(w > 0 && w < start[i] - 1, `narrowing: ${w} vs ${start[i]}`));
  assert.ok((await opacities()).every((o) => o === 1), 'no opacity fade for the highlighter');
  await cleared;
  assert.ok(Date.now() - t0 >= EFFECTS.highlight.unswipeMs - 20, 'resolves after the wipe');
  assert.equal(await count(), 0);
});

test('a spotlight fades out too', { skip }, async () => {
  await h.spotlight('#l1');
  const cleared = h.clearEffects();
  await page.waitForTimeout(100);
  const mid = await opacities();
  assert.ok(mid.length === 1 && mid[0] > 0 && mid[0] < 1, `fading: ${mid}`);
  await cleared;
  assert.equal(await count(), 0);
});

test('clearEffects with nothing drawn resolves at once', { skip }, async () => {
  const t0 = Date.now();
  await h.clearEffects();
  assert.ok(Date.now() - t0 < 150);
});

test('a new effect fades the old one out while it draws', { skip }, async () => {
  await h.highlight('#l1');
  const drawn = h.spotlight('#l2');
  await page.waitForTimeout(100);
  const mid = await opacities();
  assert.equal(mid.length, 2, 'old one still fading, new one drawing');
  await drawn;
  assert.equal(await count(), 1);
});

test('a mark that is already leaving is not taken again by a later clear', { skip }, async () => {
  await h.highlight('#l1');
  const t0 = Date.now();
  const first = h.clearEffects();
  await page.waitForTimeout(100);
  const w1 = (await widths())[0];
  await page.evaluate(() => { window.__leaving = document.querySelector('.__fx').getAnimations()[0]; });
  const second = h.clearEffects();
  await page.waitForTimeout(100);
  const w2 = (await widths())[0];
  assert.ok(w2 < w1, `keeps narrowing: ${w2} < ${w1}`);
  assert.ok(await page.evaluate(() => document.querySelector('.__fx').getAnimations()[0] === window.__leaving), 'same exit animation, not restarted');
  await first;
  assert.ok(Date.now() - t0 < EFFECTS.highlight.unswipeMs + 200);
  assert.equal(await count(), 0, 'gone by the original deadline');
  await second;
});

test('a new highlight drawn while the old one is leaving stays intact', { skip }, async () => {
  await h.highlight('#l1');
  const cleared = h.clearEffects();
  await page.waitForTimeout(100);
  await h.highlight('#l2');
  await cleared;
  assert.equal(await count(), 1);
  const [w] = await widths();
  assert.ok(w > 20, `new mark kept its width: ${w}`);
  assert.deepEqual(await opacities(), [1]);
});

test('a real scroll removes fading marks at once', { skip }, async () => {
  await h.highlight('#l1');
  const cleared = h.clearEffects();
  await page.waitForTimeout(80);
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(60);
  assert.equal(await count(), 0, 'gone long before the wipe ends');
  await cleared;
});
