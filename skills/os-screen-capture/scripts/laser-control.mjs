// The laser pointer's behaviour for background recordings: what it does to the log, the clock and the page's mouse.
// Pure of the browser: record-bg.mjs hands in the pieces.
//   note(ev)   log an event at the current time        sleep(ms)   wait
//   dot        { glide(x, y), at(), place(x, y) }       the drawn yellow dot; place logs one move and sets the cursor
//   mouse      { move(x, y), click(x, y, opts) }        the page's Playwright mouse
// While the laser is on the real pointer is parked off-screen, so a hover state never fights the drawn laser.
import { LASER, circlePath, linePath, underPath, underlinePath } from './laser-model.mjs';

// Box of an element (scrolled into view) or a box passed in directly. A bare point has no extent to underline or circle.
export const boxOf = async (target, p) => {
  const isLocator = target && typeof target === 'object' && 'boundingBox' in target;
  if (target && typeof target === 'object' && !isLocator) {
    if ('width' in target && 'height' in target) return target;
    throw new Error('h.laser.underline/circle need an element or a box { x, y, width, height }');
  }
  const loc = typeof target === 'string' ? p.locator(target).first() : target;
  await loc.waitFor({ state: 'visible', timeout: 5000 });
  await loc.scrollIntoViewIfNeeded();
  return loc.boundingBox();
};

// Where the laser rests for a piece of text: REST px right of its last line, so it marks the line without covering it.
// rects are the text's line boxes; null when there are none (an image, an empty element).
const REST = 25;
export const restBeside = (rects, viewportWidth) => {
  const lines = rects.filter((r) => r.width > 0 && r.height > 0);
  if (!lines.length) return null;
  const low = lines.reduce((a, r) => (r.y + r.height > a.y + a.height ? r : a));
  const right = Math.max(...lines.filter((r) => r.y + r.height > low.y + low.height / 2).map((r) => r.x + r.width));
  return { x: Math.min(right + REST, viewportWidth - 12), y: low.y + low.height / 2 };
};

export const PARK = { x: -200, y: -200 };

export function createLaser({ note, sleep, dot, mouse }) {
  let on = false;
  let pos = null;
  const park = () => mouse.move(PARK.x, PARK.y);
  const needOn = (what) => { if (!on) throw new Error(`h.laser.${what}: the laser is not on; call h.laser.on first`); };

  // A path takes (points - 1) steps; sleeping that long keeps the sentence timing the script was written for.
  const path = async (pts, { trail = true } = {}) => {
    needOn('path');
    if (!pts.length) return;
    note({ type: 'laser-path', pts, trail });
    await sleep((pts.length - 1) * LASER.step * 1000);
    pos = pts.at(-1);
  };

  const move = async (pt, { speed = LASER.speed, trail = false } = {}) => {
    needOn('move');
    await path(linePath(pos, pt, speed), { trail });
  };

  return {
    isOn: () => on,
    // Forgets the state without logging: the recording it belonged to is over, the next one starts with the dot.
    reset() { on = false; pos = null; },

    async on(pt) {
      if (on) return move(pt);
      await dot.glide(pt.x, pt.y);
      await sleep(LASER.onPause * 1000);
      note({ type: 'laser-on', x: pt.x, y: pt.y });
      await park();
      pos = { x: pt.x, y: pt.y };
      on = true;
    },

    move,
    path,

    async click(pt, opts = {}) {
      await move(pt);
      await mouse.move(pt.x, pt.y);
      // Logged before the press, so the ripple lands with the click.
      note({ type: 'laser-click', x: pt.x, y: pt.y });
      await mouse.click(pt.x, pt.y, opts);
      await park();
    },

    async off() {
      if (!on) return;
      note({ type: 'laser-off' });
      const last = pos;
      // The dot is hidden while the laser fades, so placing it now is invisible; placed after the sleep, the frames
      // right at the end of the fade would still draw it at its old spot.
      dot.place(last.x, last.y);
      await sleep(LASER.offFade * 1000);
      on = false;
      pos = null;
      await mouse.move(last.x, last.y);
    },

    // Gestures: the head goes to the gesture's first point, then draws it. Only the drawing leaves a trail.
    // Resting beside the line it underlines, the laser goes there and back below the text instead of across it.
    async underline(box, { passes = 4 } = {}, rnd = Math.random) {
      needOn('underline');
      const rest = pos;
      const beside = rest.x > box.x + box.width && rest.y > box.y && rest.y < box.y + box.height;
      const pts = underlinePath(box, { passes, fromRight: beside }, rnd);
      await (beside ? path(underPath(rest, pts[0]), { trail: false }) : move(pts[0]));
      await path(pts);
      if (beside) await path(underPath(rest, pos).reverse(), { trail: false });
    },
    async circle(box, { loops = 3 } = {}, rnd = Math.random) {
      needOn('circle');
      const pts = circlePath(box, { loops }, rnd);
      await move(pts[0]);
      await path(pts);
    },
  };
}
