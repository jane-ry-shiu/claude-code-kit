import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadScenes, buildCues, voiceProblems } from '../lib/scenes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
process.env.DEMO_URL = 'http://127.0.0.1:9';

test('the demo scene file loads with defaults filled in', async () => {
  const sf = await loadScenes(join(here, 'fixtures/demo.scenes.mjs'));
  assert.equal(sf.name, 'demo-video');
  assert.equal(sf.start, '/');
  assert.equal(sf.scenes[0].sentences.length, 2);
});

test('every problem in a scene file is reported at once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'bad.scenes.mjs');
  writeFileSync(file, `export default { name: 'bad', site: { baseUrl: 'http://x' }, scenes: [{ title: 't', sentences: [
    { say: '' }, { say: 'ok', do: 'x' }, { say: 'ok', async do(page) {} } ] }] };`);
  await assert.rejects(loadScenes(file), (e) => {
    assert.match(e.message, /scene 0 sentence 0: say is empty/);
    assert.match(e.message, /scene 0 sentence 1: do must be a function/);
    assert.match(e.message, /scene 0 sentence 2: do must be an arrow function/);
    return true;
  });
});

test('a scene file without name, baseUrl or scenes is rejected', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'empty.scenes.mjs');
  writeFileSync(file, 'export default { site: {}, scenes: [] };');
  await assert.rejects(loadScenes(file), (e) => /name/.test(e.message) && /baseUrl/.test(e.message) && /no scenes/.test(e.message));
});

test('buildCues attaches a sentence action to its first cue only', () => {
  const act = async () => {};
  const cues = buildCues({ scenes: [{ title: 't', sentences: [
    { say: '點進 Shipping Backend API 之後，About 卡片會告訴你它屬於哪個系統，由哪個團隊負責，往下捲還可以看到誰提供這支 API，又有誰在使用它。', do: act },
    { say: '下一句。' },
  ] }] });
  const first = cues.filter((c) => c.sentence === 0);
  assert.ok(first.length >= 2);
  assert.equal(first[0].action, act.toString());
  assert.ok(first.slice(1).every((c) => c.action === undefined));
  assert.deepEqual(cues.at(-1), { scene: 0, sentence: 1, text: '下一句', spoken: '下一句。', pause: 'scene' });
});

test('buildCues pauses briefly inside a sentence, longer after it, longest at a scene end', () => {
  const long = '點進 Shipping Backend API 之後，About 卡片會告訴你它屬於哪個系統，由哪個團隊負責，往下捲還可以看到誰提供這支 API，又有誰在使用它。';
  const cues = buildCues({ scenes: [
    { title: 'a', sentences: [{ say: long }, { say: '第二句。' }] },
    { title: 'b', sentences: [{ say: '最後一句。' }] },
  ] });
  const first = cues.filter((c) => c.scene === 0 && c.sentence === 0);
  assert.ok(first.slice(0, -1).every((c) => c.pause === 'clause'));
  assert.equal(first.at(-1).pause, 'sentence');
  assert.deepEqual(cues.filter((c) => c.pause === 'scene').map((c) => c.text), ['第二句', '最後一句']);
});

test('an action that writes its own subtitle is rejected before recording', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'mark.scenes.mjs');
  writeFileSync(file, `export default { name: 'mark', site: { baseUrl: 'http://x' }, scenes: [{ title: 't', sentences: [
    { say: 'ok', do: async (page, h) => { h.mark('extra'); } } ] }] };`);
  await assert.rejects(loadScenes(file), /scene 0 sentence 0: do must not call h\.mark/);
});

const writeScene = (voiceSource) => {
  const file = join(mkdtempSync(join(tmpdir(), 'tv-scenes-')), 'v.scenes.mjs');
  writeFileSync(file, `export default { name: 'v', site: { baseUrl: 'http://x' }, voice: ${voiceSource}, scenes: [{ title: 't', sentences: [{ say: 'ok' }] }] };`);
  return file;
};

test('an azure voice with a voice name is accepted', async () => {
  const sf = await loadScenes(writeScene(`{ engine: 'azure', name: 'zh-TW-HsiaoChenNeural', rate: '+10%' }`));
  assert.deepEqual(sf.voice, { engine: 'azure', name: 'zh-TW-HsiaoChenNeural', rate: '+10%' });
});

test('an azure voice takes a pitch and a spoken language', async () => {
  const sf = await loadScenes(writeScene(`{ engine: 'azure', name: 'en-US-JennyMultilingualNeural', lang: 'zh-TW', pitch: '+5%' }`));
  assert.deepEqual(sf.voice, { engine: 'azure', name: 'en-US-JennyMultilingualNeural', lang: 'zh-TW', pitch: '+5%' });
});

test('an azure HD voice takes a temperature from 0 to 1', async () => {
  const sf = await loadScenes(writeScene(`{ engine: 'azure', name: 'zh-CN-Xiaochen:DragonHDFlashLatestNeural', temperature: 0.1 }`));
  assert.equal(sf.voice.temperature, 0.1);
  for (const bad of ["'0.1'", '-0.1', '1.5', 'NaN']) {
    await assert.rejects(loadScenes(writeScene(`{ engine: 'azure', name: 'zh-CN-Xiaochen:DragonHDFlashLatestNeural', temperature: ${bad} }`)),
      /voice\.temperature must be a number from 0 to 1/);
  }
});

test('a voice that is neither azure nor a command is rejected', async () => {
  await assert.rejects(loadScenes(writeScene(`{ engine: 'polly', name: 'x' }`)), /voice must be \{ engine: 'azure', name \} or \{ command: \[\.\.\.\] \}/);
  await assert.rejects(loadScenes(writeScene(`{ engine: 'azure' }`)), /voice\.name must be an Azure voice short name/);
  await assert.rejects(loadScenes(writeScene(`{ engine: 'azure', name: 'zh-TW-HsiaoChenNeural', rate: 10 }`)), /voice\.rate must be a string/);
  await assert.rejects(loadScenes(writeScene(`{ engine: 'azure', name: 'zh-TW-HsiaoChenNeural', pitch: 5 }`)), /voice\.pitch must be a string/);
  await assert.rejects(loadScenes(writeScene(`{ engine: 'azure', name: 'en-US-JennyMultilingualNeural', lang: 'chinese' }`)), /voice\.lang must be a locale/);
  await assert.rejects(loadScenes(writeScene(`{ command: ['say', 'hi'] }`)), /voice\.command must be an array of strings that writes to \{out\}/);
});

test('alsoSignIn must be a list of site URLs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'signin.scenes.mjs');
  writeFileSync(file, `export default { name: 'signin', site: { baseUrl: 'http://x', alsoSignIn: ['github.com'] },
    scenes: [{ title: 't', sentences: [{ say: 'ok' }] }] };`);
  await assert.rejects(loadScenes(file), /site\.alsoSignIn must be a list of site URLs \(https:\/\/host\)/);
});

test('buildCues gives every cue of a sentence that sentence\'s caption position', () => {
  const long = '點進 Shipping Backend API 之後，About 卡片會告訴你它屬於哪個系統，由哪個團隊負責，往下捲還可以看到誰提供這支 API，又有誰在使用它。';
  const cues = buildCues({ scenes: [{ title: 't', sentences: [{ say: long, captionAt: 'top' }, { say: '下一句。' }] }] });
  assert.ok(cues.filter((c) => c.sentence === 0).every((c) => c.captionAt === 'top'));
  assert.equal(cues.at(-1).captionAt, undefined);
});

test('captionAt must be top or bottom', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'cap.scenes.mjs');
  writeFileSync(file, `export default { name: 'cap', site: { baseUrl: 'http://x' }, scenes: [{ title: 't', sentences: [{ say: 'ok', captionAt: 'middle' }] }] };`);
  await assert.rejects(loadScenes(file), /scene 0 sentence 0: captionAt must be 'top' or 'bottom'/);
});

test('buildCues voices a pronounce entry in place of its word while the subtitle keeps the word', () => {
  const cues = buildCues({ pronounce: { AI: '誒哎', 9851: '九八五一' }, scenes: [{ title: 't', sentences: [
    { say: '這是 PR 9851，AI 在下面留了一則報告。' },
  ] }] });
  assert.equal(cues[0].text, '這是 PR 9851，AI 在下面留了一則報告');
  assert.equal(cues[0].spoken, '這是 PR 九八五一，誒哎 在下面留了一則報告。');
});

test('a pronounce entry for an English word does not touch longer words that contain it', () => {
  const cues = buildCues({ pronounce: { AI: '誒哎' }, scenes: [{ title: 't', sentences: [{ say: 'MAIL 和 AIR 不變，AI 才換。' }] }] });
  assert.equal(cues[0].spoken, 'MAIL 和 AIR 不變，誒哎 才換。');
});

test('pronounce must map words to what the voice says', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const file = join(dir, 'pron.scenes.mjs');
  writeFileSync(file, `export default { name: 'pron', site: { baseUrl: 'http://x' }, pronounce: { AI: '' , PR: 3 },
    scenes: [{ title: 't', sentences: [{ say: 'ok' }] }] };`);
  await assert.rejects(loadScenes(file), /pronounce must map each word to non-empty text/);
});

test('a pronounce entry may mark a reading, checked when the scene file loads', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-scenes-'));
  const ok = join(dir, 'ok.scenes.mjs');
  writeFileSync(ok, `export default { name: 'ok', site: { baseUrl: 'http://x' }, pronounce: { 9851: '九八五{一|yi 1}' },
    scenes: [{ title: 't', sentences: [{ say: 'PR 9851' }] }] };`);
  assert.deepEqual((await loadScenes(ok)).pronounce, { 9851: '九八五{一|yi 1}' });
  const bad = join(dir, 'bad.scenes.mjs');
  writeFileSync(bad, `export default { name: 'bad', site: { baseUrl: 'http://x' }, pronounce: { 9851: '九八五{一|yi}' },
    scenes: [{ title: 't', sentences: [{ say: 'PR 9851' }] }] };`);
  await assert.rejects(loadScenes(bad), /pronounce 9851: \{一\|yi\}: the reading must be pinyin syllables/);
});

test('a pronounce entry may start with punctuation, to fix a word only where it follows that mark', () => {
  const cues = buildCues({ pronounce: { '，AI': '，A I' }, scenes: [{ title: 't', sentences: [{ say: '請 AI 先看，AI 再改。' }] }] });
  assert.equal(cues[0].spoken, '請 AI 先看，A I 再改。');
  assert.equal(cues[0].text, '請 AI 先看，AI 再改');
});

test('buildCues applies the voice pronounce map under the scene map', () => {
  const sf = { pronounce: { 9851: '九八五一' }, scenes: [{ title: 't', sentences: [{ say: '打開 9851，AI 會回答。' }] }] };
  const [cue] = buildCues(sf, { command: ['say', '{out}.aiff'], pronounce: { '，AI': '。AI' } });
  assert.equal(cue.spoken, '打開 九八五一。AI 會回答。');
  assert.equal(cue.text, '打開 9851，AI 會回答');
});

test('on the same word the scene pronounce wins over the voice', () => {
  const sf = { pronounce: { '，AI': '，A I' }, scenes: [{ title: 't', sentences: [{ say: '好，AI 來。' }] }] };
  assert.equal(buildCues(sf, { pronounce: { '，AI': '。AI' } })[0].spoken, '好，A I 來。');
});

test('voice.pronounce is checked like the scene pronounce', () => {
  assert.match(voiceProblems({ engine: 'azure', name: 'zh-TW-HsiaoChenNeural', pronounce: { AI: '' } }).join(), /voice\.pronounce must map/);
  assert.match(voiceProblems({ command: ['say', '{out}.aiff'], pronounce: { 9851: '九八五{一|yi}' } }).join(), /voice\.pronounce 9851:/);
  assert.deepEqual(voiceProblems({ command: ['say', '{out}.aiff'], pronounce: { '，AI': '。AI' } }), []);
});

test('a voice fix never takes a word away from an overlapping scene fix', () => {
  const voice = { pronounce: { '，AI': '。AI' } };
  const ai = { pronounce: { AI: '誒哎' }, scenes: [{ title: 't', sentences: [{ say: '請 AI 看，AI 再改。' }] }] };
  assert.equal(buildCues(ai, voice)[0].spoken, '請 誒哎 看，誒哎 再改。');
  const phrase = { pronounce: { 'AI 會': 'A I 會' }, scenes: [{ title: 't', sentences: [{ say: '好，AI 會回答。' }] }] };
  assert.equal(buildCues(phrase, voice)[0].spoken, '好，A I 會回答。');
});
