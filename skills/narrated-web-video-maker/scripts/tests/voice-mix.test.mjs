import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { voiceCue, DEFAULT_VOICE, VOICE_TIMEOUT_MS, MAX_RETAKES } from '../lib/voice.mjs';
import { mixArgs, markTimes } from '../lib/mix.mjs';
import { measureLoudness } from '../lib/loudness.mjs';
import { measureEndNoise, hasEndNoise } from '../lib/end-noise.mjs';

/** Test takes end in 0.2 s of silence, as speech does: a tone running to the last sample would count as end noise. */
const ENDING = 'apad=pad_dur=0.2';
const SINE = { command: ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=d=1.5,${ENDING}`, '{out}.aiff'] };

test('voiceCue produces a 44.1 kHz mono wav and returns its length', async () => {
  const wav = join(mkdtempSync(join(tmpdir(), 'tv-voice-')), 'c1.wav');
  const dur = await voiceCue('測試', wav, SINE);
  assert.ok(Math.abs(dur - 1.7) < 0.05, String(dur));
  const info = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate,channels', '-of', 'csv=p=0', wav]).toString().trim();
  assert.equal(info, '44100,1');
});

test('voiceCue fails loudly when the engine fails', async () => {
  const wav = join(mkdtempSync(join(tmpdir(), 'tv-voice-')), 'c1.wav');
  await assert.rejects(voiceCue('x', wav, { command: ['false', '{out}.aiff'] }), /voice engine failed/);
});

test('voiceCue gives a hung voice engine one retry, then fails naming the time limit and the sentence', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const tries = join(dir, 'tries');
  const hang = { command: ['sh', '-c', 'echo x >> "$2"; exec sleep 5', 'sh', '{out}.aiff', tries] };
  const t0 = Date.now();
  await assert.rejects(voiceCue('卡住的句子', join(dir, 'c1.wav'), hang, { timeoutMs: 300 }),
    /voice engine gave no result within 0\.3 s, twice, for "卡住的句子"/);
  assert.equal(readFileSync(tries, 'utf8').trim().split('\n').length, 2);
  assert.ok(Date.now() - t0 < 3000, `took ${Date.now() - t0} ms`);
});

test('voiceCue uses the second take when the first one hangs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const flaky = { command: ['sh', '-c', 'if [ -e "$1.tried" ]; then exec ffmpeg -loglevel error -y -f lavfi -i sine=d=1,apad=pad_dur=0.2 "$1"; else touch "$1.tried"; exec sleep 5; fi', 'sh', '{out}.aiff'] };
  const dur = await voiceCue('第二次就好', join(dir, 'c1.wav'), flaky, { timeoutMs: 1500 });
  assert.ok(Math.abs(dur - 1.2) < 0.05, String(dur));
});

test('one sentence gets 30 s to be voiced by default', () => {
  assert.equal(VOICE_TIMEOUT_MS, 30000);
});

test('the default voice is Meijia', () => {
  assert.deepEqual(DEFAULT_VOICE.command.slice(0, 5), ['say', '-v', 'Meijia', '-r', '200']);
});

test('mixArgs places each clip at its mark time plus 0.15 s and keeps the video stream', () => {
  const args = mixArgs('v.mp4', [{ wav: 'a.wav', t: 2 }, { wav: 'b.wav', t: 9.5 }], 'o.mp4', 12.5);
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.match(graph, /adelay=2150\|2150/);
  assert.match(graph, /adelay=9650\|9650/);
  assert.match(graph, /amix=inputs=3:normalize=0/);
  assert.deepEqual(args.slice(-1), ['o.mp4']);
  assert.equal(args[args.indexOf('-c:v') + 1], 'copy');
});

test('mixArgs lays the voices over a silent track exactly as long as the video instead of padding and -shortest', () => {
  const args = mixArgs('v.mp4', [{ wav: 'a.wav', t: 2 }], 'o.mp4', 12.5);
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.match(graph, /^anullsrc=r=44100:cl=mono,atrim=end=12\.5\[base\];/);
  assert.match(graph, /\[base\]\[a0\]amix=inputs=2:normalize=0:duration=first\[aout\]$/);
  assert.doesNotMatch(graph, /apad/);
  assert.ok(!args.includes('-shortest'));
  assert.throws(() => mixArgs('v.mp4', [{ wav: 'a.wav', t: 2 }], 'o.mp4'), /video duration/);
});

test('mixing with ffmpeg succeeds every time and the voice track matches the video length', { timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-mix-'));
  const video = join(dir, 'v.mp4');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=d=4.7:s=320x240:r=30', '-c:v', 'mpeg4', video]);
  const clips = [0, 1].map((i) => {
    const wav = join(dir, `c${i}.wav`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=1.2', '-ar', '44100', '-ac', '1', wav]);
    return { wav, t: 0.3 + i * 1.8 };
  });
  const probe = (file, stream) => Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', stream, '-show_entries', 'stream=duration', '-of', 'default=nw=1:nk=1', file]).toString().trim());
  const dur = probe(video, 'v:0');
  for (let i = 0; i < 10; i += 1) {
    const out = join(dir, `o${i}.mp4`);
    execFileSync('ffmpeg', mixArgs(video, clips, out, dur));
    assert.ok(Math.abs(probe(out, 'a:0') - dur) < 0.05, `run ${i}: audio ${probe(out, 'a:0')} vs video ${dur}`);
  }
});

test('markTimes reads the recorder mark times in order', () => {
  assert.deepEqual(markTimes({ events: [{ type: 'mark', t: 0.3 }, { type: 'click', t: 1 }, { type: 'mark', t: 8.4 }] }), [0.3, 8.4]);
});

test('a command voice is given the plain text, without marked readings', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-reading-'));
  const said = join(dir, 'said.txt');
  const echo = { command: ['sh', '-c', `printf %s "$1" > '${said}'; exec ffmpeg -loglevel error -y -f lavfi -i sine=d=1,${ENDING} "$2"`, 'sh', '{text}', '{out}.aiff'] };
  await voiceCue('九八五{一|yi 1}', join(dir, 'c.wav'), echo);
  assert.equal(readFileSync(said, 'utf8'), '九八五一');
});

const toneAt = (gain) => ({ command: ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=d=2,volume=${gain},${ENDING}`, '{out}.aiff'] });

test('voiceCue levels a quiet take and a loud take to the same loudness', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  await voiceCue('小聲', join(dir, 'quiet.wav'), toneAt('-12dB'));
  await voiceCue('大聲', join(dir, 'loud.wav'), toneAt('6dB'));
  for (const name of ['quiet.wav', 'loud.wav']) {
    const { i } = await measureLoudness(join(dir, name));
    assert.ok(Math.abs(i - -20) < 1, `${name}: ${i} LUFS`);
  }
});

test('a sentence taken from the cache is leveled too', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const cacheDir = join(dir, 'cache');
  const runs = join(dir, 'runs');
  const counted = { command: ['sh', '-c', 'echo x >> "$1"; exec ffmpeg -loglevel error -y -f lavfi -i sine=d=2,volume=-12dB,apad=pad_dur=0.2 "$2"', 'sh', runs, '{out}.aiff'] };
  await voiceCue('小聲', join(dir, 'first.wav'), counted, { cacheDir });
  await voiceCue('小聲', join(dir, 'second.wav'), counted, { cacheDir });
  assert.equal(readFileSync(runs, 'utf8').trim().split('\n').length, 1);
  const { i } = await measureLoudness(join(dir, 'second.wav'));
  assert.ok(Math.abs(i - -20) < 1, `${i} LUFS`);
});

/**
 * An engine that records each run in `runs` and gives a take with a burst after the speech for its first `noisyRuns`
 * runs, then clean takes. The burst gets quieter with each run, so the takes can be told apart.
 */
function burstyEngine(runs, noisyRuns) {
  const speech = '0.5*sin(2*PI*440*t)';
  const script = `n=$(cat "$2" 2>/dev/null | wc -l | tr -d ' '); echo x >> "$2";
if [ "$n" -lt "$3" ]; then amp=$(echo "0.3 / ($n + 1)" | bc -l); else amp=0; fi
exec ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='if(lt(t,1),${speech},if(between(t,1.12,1.16),$amp*sin(2*PI*600*t),0))':d=1.2:s=44100" "$1"`;
  return { command: ['sh', '-c', script, 'sh', '{out}.aiff', runs, String(noisyRuns)] };
}
const runCount = (runs) => readFileSync(runs, 'utf8').trim().split('\n').length;

test('a sentence is voiced at most twice more when its take has noise at the end', () => {
  assert.equal(MAX_RETAKES, 2);
});

test('a take with noise at its end is voiced again, and the clean take is used', async (t) => {
  t.mock.method(console, 'error', () => {});
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const runs = join(dir, 'runs');
  await voiceCue('有雜音的句子', join(dir, 'c.wav'), burstyEngine(runs, 1));
  assert.equal(runCount(runs), 2);
  assert.ok(!hasEndNoise(await measureEndNoise(join(dir, 'c.wav'))));
});

test('when every take has noise at its end, the one ending quietest is used and the sentence is named', async (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const runs = join(dir, 'runs');
  await voiceCue('一直有雜音', join(dir, 'c.wav'), burstyEngine(runs, 99));
  assert.equal(runCount(runs), 1 + MAX_RETAKES);
  const level = await measureEndNoise(join(dir, 'c.wav'));
  assert.ok(level < -12, `the third take's burst (0.1 against 0.5) is about -14 dB; got ${level}`);
  const said = errors.mock.calls.map((c) => c.arguments.join(' ')).join('\n');
  assert.match(said, /一直有雜音/);
  assert.match(said, /still/);
});

test('a cached take with noise at its end is voiced again and replaced in the cache', async (t) => {
  t.mock.method(console, 'error', () => {});
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const cacheDir = join(dir, 'cache');
  const runs = join(dir, 'runs');
  const engine = burstyEngine(runs, 1 + MAX_RETAKES);
  await voiceCue('舊的', join(dir, 'first.wav'), engine, { cacheDir });
  assert.equal(runCount(runs), 1 + MAX_RETAKES);
  await voiceCue('舊的', join(dir, 'second.wav'), engine, { cacheDir });
  assert.equal(runCount(runs), 2 + MAX_RETAKES);
  assert.ok(!hasEndNoise(await measureEndNoise(join(dir, 'second.wav'))));
  await voiceCue('舊的', join(dir, 'third.wav'), engine, { cacheDir });
  assert.equal(runCount(runs), 2 + MAX_RETAKES, 'the clean take came from the cache');
});

test('Meijia carries its own fix for AI after a comma', () => {
  assert.deepEqual(DEFAULT_VOICE.pronounce, { '，AI': '。AI', ',AI': '。AI' });
});

test('changing a voice pronounce map does not voice cached sentences again', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-voice-'));
  const cacheDir = join(dir, 'cache');
  const runs = join(dir, 'runs');
  const command = ['sh', '-c', `echo x >> "$1"; exec ffmpeg -loglevel error -y -f lavfi -i sine=d=1,${ENDING} "$2"`, 'sh', runs, '{out}.aiff'];
  await voiceCue('好的', join(dir, 'first.wav'), { command, pronounce: { AI: 'A I' } }, { cacheDir });
  await voiceCue('好的', join(dir, 'second.wav'), { command, pronounce: { AI: 'A I', 9851: '九八五一' } }, { cacheDir });
  assert.equal(runCount(runs), 1);
});
