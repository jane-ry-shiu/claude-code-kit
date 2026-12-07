// The laser pointer of background recordings, as pure data: the look, the hand-drawn paths and the state at time t.
// Events are { type: 'laser-on', t, x, y } | { type: 'laser-path', t, pts, trail } | { type: 'laser-click', t, x, y }
// | { type: 'laser-off', t }, t in seconds and x, y in CSS px of the video frame. A path's point i is shown at
// t + i * LASER.step. Drawing lives in overlay.mjs; this file must not import it (overlay imports this one).
export const LASER = {
  r: 9, // head radius
  stops: [[0, [255, 255, 255, 0.92]], [0.2, [255, 238, 238, 0.92]], [0.36, [235, 35, 35, 0.85]], [0.62, [220, 20, 20, 0.4]], [1, [200, 0, 0, 0]]],
  // trail: seconds it lasts; opaque rgb on its own layer, line width w0 + w1 * a (0.5 + 3a) where a = 1 - age / fade
  // (a thin tail, not a translucent one: overlapping translucent segments made beads); laid on the frame at `alpha`
  // with a `glow` px blur of glowRgba
  trail: { fade: 0.15, rgb: [235, 0, 0], w0: 0.5, w1: 3, alpha: 0.5, glow: 5, glowRgba: [255, 0, 0, 0.6] },
  // the trail is a window of time, so its length follows speed. Only gestures draw one; a plain move leaves none.
  rippleRgb: [235, 35, 35],
  ripple: { r: 7.2 }, // starting radius of the click ring; it grows by RIPPLE.grow, so its largest is half the dot's
  onPause: 0.3, // seconds the dot rests at the point before it turns into the laser
  offFade: 0.5,
  step: 0.016, // seconds between path points
  speed: 800, // px/s of a plain move, averaged over its ease in and out
  minMove: 0.25, // seconds; a short move is never a jump
};

const pt = (x, y) => ({ x, y });

// Straight line that eases in and out, the way someone explaining moves a pointer; `speed` is the average.
export const linePath = (from, to, speed = LASER.speed) => {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  if (dist === 0) return [pt(from.x, from.y)];
  const n = Math.max(2, Math.round(Math.max(dist / speed, LASER.minMove) / LASER.step));
  return Array.from({ length: n + 1 }, (_, i) => {
    if (i === n) return pt(to.x, to.y);
    const e = (1 - Math.cos(Math.PI * i / n)) / 2;
    return pt(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
  });
};

// From a rest beside a line to a point under it: drop below the text within 20 px, then run along underneath.
export const underPath = (from, to, speed = LASER.speed) => linePath(from, to, speed)
  .map((p) => pt(p.x, from.y + (to.y - from.y) * Math.min(1, Math.abs(p.x - from.x) / 20)));

// A hand-held laser never runs the same line twice: a tremor under 1 px, sum of two sines per axis, random phases.
const hand = (rnd) => {
  const r = (a, b) => a + rnd() * (b - a);
  const ph = [r(0, 6.3), r(0, 6.3), r(0, 6.3), r(0, 6.3)];
  const shake = (p, t) => pt(
    p.x + 0.7 * Math.sin(t * 23 + ph[0]) + 0.5 * Math.sin(t * 41 + ph[1]),
    p.y + 0.7 * Math.sin(t * 19 + ph[2]) + 0.5 * Math.sin(t * 37 + ph[3]),
  );
  return { r, shake };
};

// Back-and-forth strokes 3 px under the box, alternating ends; each pass eases in and out over 220-320 ms. An even
// number of passes ends where it started.
export const underlinePath = (box, { passes = 4, fromRight = false } = {}, rnd = Math.random) => {
  const { r, shake } = hand(rnd);
  const base = box.y + box.height + 3;
  const out = [];
  let t = 0;
  let from = pt(fromRight ? box.x + box.width + r(-6, 10) : box.x + r(-8, 2), base + r(-1.5, 1.5));
  for (let k = 0; k < passes; k += 1) {
    const right = (k % 2 === 0) !== fromRight;
    const to = pt(right ? box.x + box.width + r(-6, 10) : box.x + r(-10, 6), base + r(-2.5, 2.5));
    const n = Math.max(2, Math.round(r(220, 320) / (LASER.step * 1000)));
    const bow = r(-3, 3);
    for (let i = k ? 1 : 0; i <= n; i += 1) {
      const e = (1 - Math.cos(Math.PI * (i / n))) / 2;
      t += LASER.step;
      out.push(shake(pt(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + bow * Math.sin(Math.PI * e)), t));
    }
    from = to;
  }
  return out;
};

// Ellipse around the box, starting on its right side so the head comes back beside the text, not on it. Each loop's
// size, centre and tilt blend smoothly into the next; the whole gesture eases in over 8 % and out over 8 %.
export const circlePath = (box, { loops = 3 } = {}, rnd = Math.random) => {
  const { r, shake } = hand(rnd);
  const keys = Array.from({ length: loops + 1 }, () => ({ cx: r(-4, 4), cy: r(-2, 2), rx: r(0.92, 1.1), ry: r(0.85, 1.12), tilt: r(-0.08, 0.08) }));
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const RX = box.width / 2 + 16;
  const RY = box.height / 2 + 10;
  const a0 = r(-0.35, 0.35);
  const n = Math.round(r(320, 410) * loops / (LASER.step * 1000));
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const u = i / n;
    // continuous piecewise ease from 0 to 0.92: u²/0.16, then u - 0.04, then 0.92 - (1-u)²/0.16
    const e = u < 0.08 ? u * u / 0.16 : u > 0.92 ? 0.92 - (1 - u) * (1 - u) / 0.16 : u - 0.04;
    const th = a0 + e / 0.92 * Math.PI * 2 * loops;
    const f = Math.min(loops - 1e-9, e / 0.92 * loops);
    const j = Math.floor(f);
    const s = f - j;
    const m = (key) => keys[j][key] + (keys[j + 1][key] - keys[j][key]) * s;
    const x = RX * m('rx') * Math.cos(th);
    const y = -RY * m('ry') * Math.sin(th);
    const c = Math.cos(m('tilt'));
    const sn = Math.sin(m('tilt'));
    out.push(shake(pt(cx + m('cx') + x * c - y * sn, cy + m('cy') + x * sn + y * c), i * LASER.step));
  }
  return out;
};

// Where the head is at `now` on a path: interpolated between the two neighbouring points, held on the last one.
const headOn = (path, now) => {
  const f = Math.max(0, (now - path.t) / LASER.step);
  const i = Math.min(path.pts.length - 1, Math.floor(f));
  const p = path.pts[i];
  const q = path.pts[Math.min(path.pts.length - 1, i + 1)];
  const k = Math.min(1, f - i);
  return pt(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k);
};

// Laser state at time t, or null while it is not on screen (before an on, or once the off fade has finished).
// trail: points of `trail: true` paths from the last LASER.trail.fade s, oldest first, plus the head when the path
// it is on leaves a trail. ripples: laser clicks younger than rippleDur, k = 0..1 through the ripple.
export const laserAt = (events, now, { rippleDur }) => {
  const laser = events.filter((e) => e.type.startsWith('laser-') && e.t <= now).sort((a, b) => a.t - b.t);
  const on = laser.filter((e) => e.type === 'laser-on').at(-1);
  if (!on) return null;
  const since = laser.filter((e) => e.t >= on.t);
  const off = since.filter((e) => e.type === 'laser-off').at(-1);
  const alpha = off ? 1 - (now - off.t) / LASER.offFade : 1;
  if (alpha <= 0) return null;

  const paths = since.filter((e) => e.type === 'laser-path' && e.pts.length);
  const cur = paths.at(-1);
  const head = cur ? headOn(cur, now) : pt(on.x, on.y);
  const fade = LASER.trail.fade;
  const trail = [];
  for (const p of paths.filter((e) => e.trail)) {
    p.pts.forEach((q, i) => {
      const age = now - (p.t + i * LASER.step);
      if (age >= 0 && age < fade) trail.push({ x: q.x, y: q.y, a: 1 - age / fade });
    });
  }
  if (cur && cur.trail) trail.push({ x: head.x, y: head.y, a: 1 });

  const ripples = since
    .filter((e) => e.type === 'laser-click' && now - e.t >= 0 && now - e.t <= rippleDur)
    .map((e) => ({ x: e.x, y: e.y, k: (now - e.t) / rippleDur }));
  return { x: head.x, y: head.y, alpha, trail, ripples };
};
