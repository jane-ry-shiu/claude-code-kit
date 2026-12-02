// The record step writes `progress …` lines to the harness log; the runner echoes the new ones so a long run shows
// where it is.

const PROGRESS = /^\S+ progress (.*)$/;

/** Progress lines of `logText` after the first `printed` ones, timestamps dropped, plus how many there are in all. */
export function progressSince(logText, printed) {
  const all = (logText || '').split('\n').map((l) => (l.match(PROGRESS) || [])[1]).filter(Boolean);
  return { lines: all.slice(printed), count: all.length };
}
