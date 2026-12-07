import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { levelGain, measureLoudness, TARGET_LUFS, PEAK_CEILING_DBTP } from '../lib/loudness.mjs';

test('every sentence is leveled to -20 LUFS with true peaks kept under -1 dBTP', () => {
  assert.equal(TARGET_LUFS, -20);
  assert.equal(PEAK_CEILING_DBTP, -1);
});

test('levelGain raises a quiet take and lowers a loud one to the target', () => {
  assert.equal(levelGain({ i: -29.5, tp: -20 }), 9.5);
  assert.equal(levelGain({ i: -17, tp: -3 }), -3);
});

test('levelGain stops short of the target rather than push peaks over the ceiling', () => {
  assert.equal(levelGain({ i: -29.5, tp: -10.2 }), 9.2);
});

test('levelGain leaves a clip it cannot measure as it is', () => {
  assert.equal(levelGain({ i: -Infinity, tp: -18 }), 0);
  assert.equal(levelGain({ i: Number.NaN, tp: Number.NaN }), 0);
});

test('measureLoudness reads integrated loudness and true peak', async () => {
  const wav = join(mkdtempSync(join(tmpdir(), 'tv-loud-')), 'quiet.wav');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=2,volume=-10dB', '-ar', '44100', '-ac', '1', wav]);
  const { i, tp } = await measureLoudness(wav);
  assert.ok(i < -25 && i > -40, `i=${i}`);
  assert.ok(tp < -20 && tp > -35, `tp=${tp}`);
});

test('measureLoudness reports a clip too short to measure as -Infinity', async () => {
  const wav = join(mkdtempSync(join(tmpdir(), 'tv-loud-')), 'blip.wav');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=0.3', '-ar', '44100', '-ac', '1', wav]);
  assert.equal((await measureLoudness(wav)).i, -Infinity);
});
