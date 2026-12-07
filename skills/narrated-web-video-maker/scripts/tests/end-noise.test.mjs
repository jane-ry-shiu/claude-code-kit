import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { endNoiseLevel, hasEndNoise, measureEndNoise, END_WINDOW_S, END_NOISE_MARGIN_DB } from '../lib/end-noise.mjs';

const RATE = 44100;

/** A take: `parts` is a list of [seconds, amplitude] played in order as a 440 Hz tone (amplitude 0 is silence). */
function take(parts) {
  const total = parts.reduce((n, [s]) => n + Math.round(s * RATE), 0);
  const out = new Float32Array(total);
  let at = 0;
  for (const [s, amp] of parts) {
    const n = Math.round(s * RATE);
    for (let i = 0; i < n; i += 1) out[at + i] = amp * Math.sin((2 * Math.PI * 440 * (at + i)) / RATE);
    at += n;
  }
  return out;
}

test('the end of a take is its last 0.1 s, and a sound there within 27 dB of the speech counts as noise', () => {
  assert.equal(END_WINDOW_S, 0.1);
  assert.equal(END_NOISE_MARGIN_DB, -27);
});

test('a take whose speech ends in silence has no end noise', () => {
  const level = endNoiseLevel(take([[1, 0.5], [0.2, 0]]), RATE);
  assert.ok(!hasEndNoise(level), `level=${level}`);
});

test('a short burst after the speech has ended is end noise', () => {
  const level = endNoiseLevel(take([[1, 0.5], [0.08, 0], [0.04, 0.2], [0.03, 0]]), RATE);
  assert.ok(hasEndNoise(level), `level=${level}`);
});

test('speech that runs up to the very end of the take is end noise', () => {
  const level = endNoiseLevel(take([[1, 0.5]]), RATE);
  assert.ok(hasEndNoise(level), `level=${level}`);
});

test('a faint sound at the end, far below the speech, is not end noise', () => {
  const level = endNoiseLevel(take([[1, 0.5], [0.1, 0], [0.05, 0.005], [0.03, 0]]), RATE);
  assert.ok(!hasEndNoise(level), `level=${level}`);
});

test('the margin follows the take: the same burst is noise after quiet speech and not after loud speech', () => {
  const burst = [[0.08, 0], [0.04, 0.02], [0.03, 0]];
  assert.ok(hasEndNoise(endNoiseLevel(take([[1, 0.05], ...burst]), RATE)));
  assert.ok(!hasEndNoise(endNoiseLevel(take([[1, 0.9], ...burst]), RATE)));
});

test('a silent take has no end noise', () => {
  assert.equal(endNoiseLevel(take([[1, 0]]), RATE), -Infinity);
  assert.ok(!hasEndNoise(-Infinity));
});

test('measureEndNoise reads a wav file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-end-'));
  const clean = join(dir, 'clean.wav');
  const noisy = join(dir, 'noisy.wav');
  const tone = (expr, file) => execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expr}':d=1.2:s=48000`, '-ac', '1', file]);
  tone('if(lt(t,1),0.5*sin(2*PI*440*t),0)', clean);
  tone('if(lt(t,1),0.5*sin(2*PI*440*t),if(between(t,1.12,1.16),0.3*sin(2*PI*600*t),0))', noisy);
  assert.ok(!hasEndNoise(await measureEndNoise(clean)));
  assert.ok(hasEndNoise(await measureEndNoise(noisy)));
});
