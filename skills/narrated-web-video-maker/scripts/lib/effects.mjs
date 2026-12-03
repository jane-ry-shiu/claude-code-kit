// Highlighter and spotlight drawn in the page (class `__fx`), installed on `h` by the setup step. The helpers run in
// the harness (Node, Playwright) and send small functions into the page; everything shipped as a string is
// self-contained, so nothing here may reference module scope from inside those texts.

export const EFFECTS = {
  z: 2147483000,
  highlight: { fill: 'rgba(110,231,120,0.3)', blend: 'multiply', radius: 4, padX: 5, padY: 2, swipeMs: 500, staggerMs: 250, unswipeMs: 400 },
  spotlight: { pad: 8, dim: 'rgba(0,0,0,0.55)', radius: 10, outline: '3px solid rgba(255,255,255,0.95)', fadeMs: 450 },
  fadeOutMs: 300, // the spotlight fades to nothing over this long when cleared or replaced (the highlighter wipes away over highlight.unswipeMs); a real scroll removes both at once
  viewportInset: 6,
  scrollThreshold: 2,
  waitMs: 5000,
};

// ---- Functions that run inside the page. Each must stand alone: Playwright ships only its own text.

/** Marks for each element: the text (or element) rects per visual line, clipped to clipping ancestors. */
function pageMeasure(els, o) {
  const out = [];
  const clip = (from, b) => {
    let l = b.left, r = b.right, t = b.top, bt = b.bottom;
    for (let p = from; p; p = p.parentElement) {
      if (p === document.documentElement || p === document.body) continue; // the viewport bounds them; a page that scrolls through them has a one-viewport-tall rect
      const cs = getComputedStyle(p), clips = /(auto|scroll|hidden|clip)/;
      const cx = clips.test(cs.overflowX), cy = clips.test(cs.overflowY);
      if (!cx && !cy) continue;
      const q = p.getBoundingClientRect();
      if (cx) { l = Math.max(l, q.left); r = Math.min(r, q.right); }
      if (cy) { t = Math.max(t, q.top); bt = Math.min(bt, q.bottom); }
    }
    return { l, r, t, b: bt };
  };
  const textRange = (e, text) => {
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const nodes = []; let full = '';
    while (w.nextNode()) { nodes.push([w.currentNode, full.length]); full += w.currentNode.data; }
    let s, en;
    if (typeof text === 'string') { s = full.indexOf(text); en = s + text.length; } else { s = full.search(/\S/); en = full.replace(/\s+$/, '').length; }
    if (s < 0 || en <= s) return null;
    const at = (i) => { for (let k = nodes.length - 1; k >= 0; k -= 1) if (nodes[k][1] <= i && nodes[k][0].data.length) return [nodes[k][0], i - nodes[k][1]]; return null; };
    const a = at(s), b = at(en - 1);
    if (!a || !b) return null;
    const g = document.createRange(); g.setStart(a[0], a[1]); g.setEnd(b[0], b[1] + 1);
    return g;
  };
  const lines = (rects) => {
    const rs = rects.filter((q) => q.width > 0 && q.height > 0).sort((a, b) => a.top - b.top || a.left - b.left);
    const groups = [];
    for (const q of rs) {
      const g = groups.find((x) => Math.min(x.bottom, q.bottom) - Math.max(x.top, q.top) > 0.5 * Math.min(x.bottom - x.top, q.height));
      if (g) { g.left = Math.min(g.left, q.left); g.right = Math.max(g.right, q.right); g.top = Math.min(g.top, q.top); g.bottom = Math.max(g.bottom, q.bottom); }
      else groups.push({ left: q.left, right: q.right, top: q.top, bottom: q.bottom });
    }
    return groups;
  };
  for (const e of els) {
    let boxes, from = e;
    if (o.text === undefined || o.text === false) boxes = [e.getBoundingClientRect()];
    else {
      const g = textRange(e, o.text);
      if (!g) continue;
      boxes = lines([...g.getClientRects()]);
      const ca = g.commonAncestorContainer;
      from = ca.nodeType === 1 ? ca : ca.parentElement;
    }
    for (const b of boxes) {
      const text = clip(from, { left: b.left, right: b.right, top: b.top, bottom: b.bottom });
      const padded = clip(from, { left: b.left - o.padX, right: b.right + o.padX, top: b.top - o.padY, bottom: b.bottom + o.padY });
      const lo = o.inset, hi = innerWidth - o.inset;
      const ml = Math.max(padded.l, lo), mr = Math.min(padded.r, hi);
      if (text.r - text.l <= 0 || text.b - text.t <= 0 || mr - ml <= 0 || padded.b - padded.t <= 0) continue;
      out.push({ x: text.l, y: text.t, w: text.r - text.l, h: text.b - text.t, mark: { x: ml, y: padded.t, w: mr - ml, h: padded.b - padded.t } });
    }
  }
  return out;
}

/** Scroll the element into view (smooth) if it is not fully visible and resolve once it stopped moving. */
async function pageScrollIn(e) {
  const r = e.getBoundingClientRect();
  if (r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth) return false;
  e.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  const t0 = performance.now();
  let last = '', still = 0;
  while (still < 6 && performance.now() - t0 < 3000) {
    await new Promise((res) => requestAnimationFrame(res));
    const q = e.getBoundingClientRect();
    const now = [q.top, q.left, scrollX, scrollY].join();
    still = now === last ? still + 1 : 0;
    last = now;
  }
  return true;
}

/** Draw the new effect (the old one is already fading out)  and (once per document) arm the scroll auto-clear. */
function pageDraw(a) {
  const Z = String(a.z);
  const base = { x: scrollX, y: scrollY, els: new WeakMap() };
  for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth) base.els.set(e, [e.scrollTop, e.scrollLeft]);
  window.__fxBase = base;
  if (!window.__fxScrollArmed) {
    window.__fxScrollArmed = true;
    window.addEventListener('scroll', (ev) => {
      const b = window.__fxBase, t = ev.target;
      if (!b) return;
      let moved;
      if (t === document || t === window) moved = Math.abs(scrollX - b.x) > a.threshold || Math.abs(scrollY - b.y) > a.threshold;
      else { const [top, left] = b.els.get(t) || [0, 0]; moved = Math.abs(t.scrollTop - top) > a.threshold || Math.abs(t.scrollLeft - left) > a.threshold; }
      if (moved) document.querySelectorAll('.__fx').forEach((n) => n.remove());
    }, true);
  }
  const add = (style) => {
    const d = document.createElement('div');
    d.className = '__fx';
    d.dataset.fx = a.kind;
    Object.assign(d.style, { position: 'fixed', pointerEvents: 'none', zIndex: Z, ...style });
    document.body.appendChild(d);
    return d;
  };
  const later = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));
  if (a.kind === 'hl') {
    const k = a.hl;
    a.rects.forEach((r, i) => {
      const d = add({ left: r.mark.x + 'px', top: r.mark.y + 'px', width: '0px', height: r.mark.h + 'px', background: k.fill, mixBlendMode: k.blend,
        borderRadius: k.radius + 'px', transition: 'width ' + k.swipeMs + 'ms ease-out ' + (i * k.staggerMs) + 'ms' });
      later(() => { d.style.width = r.mark.w + 'px'; });
    });
  } else {
    const k = a.sp;
    const x1 = Math.min(...a.rects.map((r) => r.x)) - a.pad.left, x2 = Math.max(...a.rects.map((r) => r.x + r.w)) + a.pad.right;
    const y1 = Math.min(...a.rects.map((r) => r.y)) - a.pad.top, y2 = Math.max(...a.rects.map((r) => r.y + r.h)) + a.pad.bottom;
    const d = add({ left: x1 + 'px', top: y1 + 'px', width: (x2 - x1) + 'px', height: (y2 - y1) + 'px', borderRadius: k.radius + 'px',
      boxShadow: '0 0 0 4000px ' + k.dim, outline: k.outline, opacity: '0', transition: 'opacity ' + k.fadeMs + 'ms ease-out' });
    later(() => { d.style.opacity = '1'; });
  }
}

/** Start the exit of every mark not already leaving (class __fx-out) and remove each when it is over: a highlighter
 *  mark shrinks to nothing toward its left edge over `unswipeMs`, a spotlight fades over `fadeMs`. The transition is
 *  replaced, so an entrance still running does not swallow the exit; a mark mid-swipe leaves from its current width.
 *  Returns the kinds still on the page ('hl', 'spot'), leaving ones included. */
function pageFade([fadeMs, unswipeMs]) {
  for (const n of document.querySelectorAll('.__fx:not(.__fx-out)')) {
    n.classList.add('__fx-out');
    if (n.dataset.fx === 'hl') {
      n.style.width = getComputedStyle(n).width; // settle the current width so the shrink starts from it
      n.style.transition = 'none';
      void n.offsetWidth;
      n.style.transition = 'width ' + unswipeMs + 'ms ease-in';
      n.style.width = '0px';
      setTimeout(() => n.remove(), unswipeMs + 20);
    } else {
      void getComputedStyle(n).opacity; // settle the current style so the opacity change is transitioned
      n.style.transition = 'opacity ' + fadeMs + 'ms ease-out';
      n.style.opacity = '0';
      setTimeout(() => n.remove(), fadeMs + 20);
    }
  }
  return [...new Set([...document.querySelectorAll('.__fx')].map((n) => n.dataset.fx))];
}

/** Remove leaving marks still there (a scroll or the end of the exit may already have done it); a mark drawn since stays. */
function pageRemove() { document.querySelectorAll('.__fx-out').forEach((n) => n.remove()); }

/** Source of `(h) => { h.highlight = …; h.spotlight = …; h.clearEffects = …; }`, self-contained. */
export function effectsInstallSource() {
  return `(h) => {
  const E = ${JSON.stringify(EFFECTS)};
  const pageMeasure = ${pageMeasure.toString()};
  const pageScrollIn = ${pageScrollIn.toString()};
  const pageDraw = ${pageDraw.toString()};
  const pageFade = ${pageFade.toString()};
  const pageRemove = ${pageRemove.toString()};
  const describe = (t) => (typeof t === 'string' ? t : String(t));
  const locators = (targets, p) => [].concat(targets).map((t) => (typeof t === 'string' ? p.locator(t) : t));
  // Wait for the targets, bring the first into view, measure every matched element.
  const prepare = async (name, targets, p, text, padX) => {
    const ls = locators(targets, p);
    for (const [i, l] of ls.entries()) {
      try { await l.first().waitFor({ state: 'visible', timeout: E.waitMs }); }
      catch (e) { throw new Error(name + ': target ' + describe([].concat(targets)[i]) + ' is not visible after ' + E.waitMs / 1000 + ' s (' + e.message.split('\\n')[0] + ')'); }
    }
    await ls[0].first().evaluate(pageScrollIn);
    const rects = [];
    for (const l of ls) rects.push(...await l.evaluateAll(pageMeasure, { text, padX, padY: E.highlight.padY, inset: E.viewportInset }));
    if (!rects.length) throw new Error(name + ': nothing to mark in ' + [].concat(targets).map(describe).join(', ') + (typeof text === 'string' ? ' (no text "' + text + '")' : ''));
    return rects;
  };
  h.highlight = async (targets, { text, p = h.page } = {}) => {
    const rects = await prepare('h.highlight', targets, p, text, E.highlight.padX);
    await p.evaluate(pageFade, [E.fadeOutMs, E.highlight.unswipeMs]);
    await p.evaluate(pageDraw, { kind: 'hl', rects, hl: E.highlight, z: E.z, threshold: E.scrollThreshold });
    await p.waitForTimeout(E.highlight.swipeMs + (rects.length - 1) * E.highlight.staggerMs + 50);
    return rects.map(({ x, y, w, h: hh }) => ({ x, y, w, h: hh }));
  };
  h.spotlight = async (targets, { text, pad = E.spotlight.pad, p = h.page } = {}) => {
    const rects = await prepare('h.spotlight', targets, p, text, 0);
    const sides = typeof pad === 'number' ? { top: pad, right: pad, bottom: pad, left: pad } : { top: E.spotlight.pad, right: E.spotlight.pad, bottom: E.spotlight.pad, left: E.spotlight.pad, ...pad };
    await p.evaluate(pageFade, [E.fadeOutMs, E.highlight.unswipeMs]);
    await p.evaluate(pageDraw, { kind: 'spot', rects, sp: E.spotlight, pad: sides, z: E.z, threshold: E.scrollThreshold });
    await p.waitForTimeout(E.spotlight.fadeMs + 50);
  };
  h.clearEffects = async (p = h.page) => {
    const kinds = await p.evaluate(pageFade, [E.fadeOutMs, E.highlight.unswipeMs]);
    if (!kinds.length) return;
    await p.waitForTimeout(Math.max(...kinds.map((k) => (k === 'hl' ? E.highlight.unswipeMs : E.fadeOutMs))) + 40);
    await p.evaluate(pageRemove);
  };
}`;
}
