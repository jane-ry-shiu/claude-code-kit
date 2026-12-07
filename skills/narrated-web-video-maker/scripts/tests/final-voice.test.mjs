import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { finalVoicePath, loadFinalVoice } from '../lib/final-voice.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'final-voice-'));
const written = (name, content) => {
  const path = join(tmp, name);
  writeFileSync(path, content);
  return path;
};
const OWNER_VOICE = { engine: 'azure', name: 'zh-CN-Xiaochen:DragonHDFlashLatestNeural', rate: '+15%', temperature: 0.1 };

test('the personal file lives under the home config folder unless the environment names one', () => {
  assert.equal(finalVoicePath({}), join(homedir(), '.config', 'narrated-web-video-maker', 'final-voice.json'));
  assert.equal(finalVoicePath({ NARRATED_VIDEO_FINAL_VOICE: '/x/v.json' }), '/x/v.json');
});

test('a missing personal file means no personal voice', () => {
  assert.equal(loadFinalVoice(join(tmp, 'none.json')), undefined);
});

test('a valid personal file gives its voice', () => {
  const file = written('good.json', JSON.stringify(OWNER_VOICE));
  assert.deepEqual(loadFinalVoice(file), OWNER_VOICE);
});

test('a personal file that is not JSON names the file', () => {
  const bad = written('bad.json', '{ engine: azure');
  assert.throws(() => loadFinalVoice(bad), (e) => e.message.includes(bad) && /not valid JSON/.test(e.message));
});

test('a personal file with a wrong voice lists the problems and names the file', () => {
  const wrong = written('wrong.json', JSON.stringify({ engine: 'azure', name: 'Xiaochen', temperature: 3 }));
  assert.throws(() => loadFinalVoice(wrong), (e) => e.message.includes(wrong) && /voice\.name/.test(e.message) && /voice\.temperature/.test(e.message));
});
