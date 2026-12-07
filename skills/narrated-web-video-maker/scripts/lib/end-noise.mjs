import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * HD voices now and then add a short sound after a sentence has ended, cut off at the end of the take; in the video it
 * is heard as a pop between sentences. A take has end noise when the loudest 10 ms of its last 0.1 s comes within
 * 27 dB of its speech. Measured on 72 Xiaochen HD Flash takes: bursts sat 8–25 dB under the speech, clean endings
 * 29 dB or more under it.
 */
export const END_WINDOW_S = 0.1;
export const END_NOISE_MARGIN_DB = -27;
const FRAME_S = 0.01;
/** The speech level is the 95th percentile of the 10 ms frame levels: loud speech, not one stray peak. */
const SPEECH_PERCENTILE = 0.95;
const DECODE_RATE = 44100;

const frameLevel = (samples, from, to) => {
  let sum = 0;
  for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
  return 10 * Math.log10(sum / (to - from));
};

/** How loud the end of a take is against its speech, in dB (0 = as loud as the speech); -Infinity for a silent take. */
export function endNoiseLevel(samples, sampleRate) {
  const frame = Math.round(FRAME_S * sampleRate);
  const count = Math.floor(samples.length / frame);
  if (count === 0) return -Infinity;
  // Frames are counted back from the end, so the last frame ends exactly where the take does.
  const levels = Array.from({ length: count }, (_, k) => frameLevel(samples, samples.length - (k + 1) * frame, samples.length - k * frame));
  const speech = [...levels].sort((a, b) => a - b)[Math.min(count - 1, Math.floor(SPEECH_PERCENTILE * count))];
  if (!Number.isFinite(speech)) return -Infinity;
  const endFrames = Math.max(1, Math.round(END_WINDOW_S / FRAME_S));
  return Math.max(...levels.slice(0, endFrames)) - speech;
}

export const hasEndNoise = (level) => level > END_NOISE_MARGIN_DB;

/** endNoiseLevel of an audio file. */
export async function measureEndNoise(file) {
  const { stdout } = await run('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(DECODE_RATE), '-'],
    { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 });
  const bytes = Math.floor(stdout.length / 4) * 4;
  // Copied out, because a Float32Array view needs a 4-byte aligned offset and the Buffer may sit at any offset.
  const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + bytes));
  return endNoiseLevel(samples, DECODE_RATE);
}
