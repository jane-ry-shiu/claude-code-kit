import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'make-video.mjs');
const scenes = join(here, 'fixtures/demo.scenes.mjs');
const KEY = 'k'.repeat(32);
/** The owner's real personal voice file must never reach a test: a final run would voice with Azure. */
const NO_FINAL_VOICE = join(tmpdir(), 'no-such-final-voice.json');
const browserSkip = !process.env.PLAYWRIGHT_CORE && 'set PLAYWRIGHT_CORE to run the browser smoke tests';

/** Ends in 0.2 s of silence, as speech does: a tone to the last sample counts as end noise and is voiced again. */
const wavBytes = () => execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=1.2,apad=pad_dur=0.2', '-ar', '48000', '-ac', '1', '-f', 'wav', '-']);

/** Serves the demo page on GET and answers Azure TTS POSTs with `status`. */
const serve = (status) => new Promise((resolve) => {
  const html = readFileSync(join(here, 'fixtures/demo-site.html'));
  const ttsCalls = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/tts') {
      req.resume();
      ttsCalls.push(req.headers);
      req.on('end', () => { res.writeHead(status); res.end(status === 200 ? wavBytes() : 'no'); });
      return;
    }
    if (req.method === 'POST') { res.end('deleted'); return; }
    res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(html);
  });
  server.listen(0, '127.0.0.1', () => resolve({ server, ttsCalls, url: `http://127.0.0.1:${server.address().port}` }));
});

const runCli = (args, env) => new Promise((resolve) => {
  execFile('node', [cli, scenes, ...args], { env: { ...process.env, DEMO_MODE: 'ok', NARRATED_VIDEO_FINAL_VOICE: NO_FINAL_VOICE, ...env }, timeout: 180000 },
    (err, stdout, stderr) => resolve({ code: err ? err.code ?? 1 : 0, stdout, stderr }));
});

const azureEnv = (site) => ({
  DEMO_URL: site.url, DEMO_VOICE: 'azure',
  AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: 'eastasia', AZURE_SPEECH_ENDPOINT: `${site.url}/tts`,
});

test('a rejected Azure key stops the run before the browser starts', { timeout: 60000 }, async () => {
  const site = await serve(401);
  const out = mkdtempSync(join(tmpdir(), 'tv-azure-cli-'));
  try {
    const r = await runCli([out, '--final'], azureEnv(site));
    assert.equal(r.code, 1);
    assert.match(r.stderr, /key or region \(HTTP 401\)/);
    assert.match(r.stderr, /without --final/);
    assert.doesNotMatch(r.stderr, /harness port/);
    assert.ok(!r.stderr.includes(KEY));
    assert.equal(site.ttsCalls.length, 1);
  } finally { site.server.close(); }
});

test('a final of an Azure scene file makes the video with the Azure voice and caches it', { skip: browserSkip, timeout: 200000 }, async () => {
  const site = await serve(200);
  const out = mkdtempSync(join(tmpdir(), 'tv-azure-cli-'));
  try {
    const r = await runCli([out, '--final'], azureEnv(site));
    assert.equal(r.code, 0, r.stderr);
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.equal(report.voice, 'azure zh-TW-HsiaoChenNeural');
    assert.equal(report.mode, 'final');
    assert.ok(existsSync(join(out, 'demo-video.mp4')));
    assert.ok(Math.abs(report.duration - report.audioDuration) < 0.3);
    const calls = site.ttsCalls.length;
    assert.ok(calls >= 2);
    assert.equal(readdirSync(join(out, 'voice', 'cache')).filter((f) => f.endsWith('.wav')).length, calls);
  } finally { site.server.close(); }
});

test('a draft of an Azure scene file uses Meijia and never calls Azure', { skip: browserSkip, timeout: 200000 }, async () => {
  const site = await serve(500);
  const out = mkdtempSync(join(tmpdir(), 'tv-azure-cli-'));
  try {
    const r = await runCli([out], azureEnv(site));
    assert.equal(r.code, 0, r.stderr);
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.equal(report.voice, 'say Meijia');
    assert.equal(report.mode, 'draft');
    assert.equal(site.ttsCalls.length, 0);
    assert.ok(existsSync(join(out, 'demo-video-draft.mp4')));
    assert.ok(!existsSync(join(out, 'demo-video.mp4')));
  } finally { site.server.close(); }
});

test('the old --voice flag is refused with a pointer to the draft', async () => {
  const r = await runCli(['out', '--voice', 'mac'], {});
  assert.equal(r.code, 2);
  assert.match(r.stderr, /without --final/);
});

test('a final with a broken personal voice file stops before recording and names the file', async () => {
  const broken = join(mkdtempSync(join(tmpdir(), 'tv-final-voice-')), 'final-voice.json');
  writeFileSync(broken, JSON.stringify({ engine: 'azure', name: 'Xiaochen' }));
  const r = await runCli([mkdtempSync(join(tmpdir(), 'tv-azure-cli-')), '--final'], { DEMO_URL: 'http://127.0.0.1:9', DEMO_VOICE: 'none', NARRATED_VIDEO_FINAL_VOICE: broken });
  assert.equal(r.code, 1);
  assert.ok(r.stderr.includes(broken), r.stderr);
  assert.match(r.stderr, /voice\.name/);
  assert.doesNotMatch(r.stderr, /harness port/);
});

test('a final with no scene voice uses the personal final voice', { skip: browserSkip, timeout: 200000 }, async () => {
  const site = await serve(500);
  const personal = join(mkdtempSync(join(tmpdir(), 'tv-final-voice-')), 'final-voice.json');
  writeFileSync(personal, JSON.stringify({ command: ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=d=1.2,apad=pad_dur=0.2', '{out}.aiff'] }));
  const out = mkdtempSync(join(tmpdir(), 'tv-azure-cli-'));
  try {
    const r = await runCli([out, '--final'], { DEMO_URL: site.url, DEMO_VOICE: 'none', NARRATED_VIDEO_FINAL_VOICE: personal });
    assert.equal(r.code, 0, r.stderr);
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.equal(report.voice, 'command ffmpeg');
    assert.equal(report.mode, 'final');
    assert.equal(site.ttsCalls.length, 0);
  } finally { site.server.close(); }
});
