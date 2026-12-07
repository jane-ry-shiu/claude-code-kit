import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Loudness every sentence is brought to, so one take that came back quiet does not drop out of the video. */
export const TARGET_LUFS = -20;
/** Leveling never pushes a take's true peak above this, even if the take then stays under the target. */
export const PEAK_CEILING_DBTP = -1;

const round1 = (n) => Math.round(n * 10) / 10;
/** ffmpeg prints an unmeasurable level as "-inf". */
const decibels = (v) => (String(v).trim() === '-inf' ? -Infinity : Number(v));

/** Integrated loudness `i` (LUFS) and true peak `tp` (dBTP) of an audio file; `i` is -Infinity for a clip too short or silent to measure. */
export async function measureLoudness(file) {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const json = stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1);
  let stats;
  try { stats = JSON.parse(json); } catch { throw new Error(`could not measure the loudness of ${file}`); }
  return { i: decibels(stats.input_i), tp: decibels(stats.input_tp) };
}

/** Decibels to add to a take measured at `{ i, tp }`: up or down to the target, short of the peak ceiling; 0 if it could not be measured. */
export function levelGain({ i, tp }) {
  if (!Number.isFinite(i)) return 0;
  const toTarget = TARGET_LUFS - i;
  return round1(Number.isFinite(tp) ? Math.min(toTarget, PEAK_CEILING_DBTP - tp) : toTarget);
}

/** Writes `src` leveled (see levelGain) to `dst` as a 44.1 kHz mono wav. */
export async function writeLeveled(src, dst) {
  const gain = levelGain(await measureLoudness(src));
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-af', `volume=${gain}dB`, '-ar', '44100', '-ac', '1', dst]);
}
