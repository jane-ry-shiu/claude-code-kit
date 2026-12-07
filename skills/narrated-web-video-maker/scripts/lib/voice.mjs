import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { azureSynthesize } from './azure-voice.mjs';
import { hasEndNoise, measureEndNoise } from './end-noise.mjs';
import { writeLeveled } from './loudness.mjs';
import { plainReading } from './readings.mjs';

const run = promisify(execFile);

/** A voice engine is a command; `{text}` is the cue as spoken, `{out}` the output path without extension. */
/**
 * The public default voice, Meijia. Its `pronounce` fixes its own quirk: after a comma it runs into "AI" with a long
 * pause before it (a half-width comma sounds the same); a full stop reads naturally.
 */
export const DEFAULT_VOICE = Object.freeze({
  command: ['say', '-v', 'Meijia', '-r', '200', '-o', '{out}.aiff', '{text}'],
  pronounce: Object.freeze({ '，AI': '。AI', ',AI': '。AI' }),
});

export const isAzureVoice = (voice) => voice?.engine === 'azure';

/**
 * The voice a run uses. A draft never spends paid characters: it keeps the scene's voice only when that is a local
 * command voice, otherwise it uses Meijia. A final uses the scene's voice, then the personal final voice (`loadFinal`,
 * called only here, so a broken personal file never blocks a draft), then Meijia.
 */
export function chooseVoice({ final, sceneVoice, loadFinal }) {
  if (!final) return sceneVoice && !isAzureVoice(sceneVoice) ? sceneVoice : DEFAULT_VOICE;
  return sceneVoice || loadFinal() || DEFAULT_VOICE;
}

/** One line naming the engine and voice, for logs and report.json. */
export function describeVoice(voice = DEFAULT_VOICE) {
  if (isAzureVoice(voice)) return `azure ${voice.name}`;
  const [cmd, ...args] = voice.command;
  const v = args.indexOf('-v');
  return cmd === 'say' && v >= 0 ? `say ${args[v + 1]}` : `command ${cmd}`;
}

export async function durationOf(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(stdout.trim());
}

/** How long one sentence may take to voice. `say` needs a second or two; once in a while it hangs for good. */
export const VOICE_TIMEOUT_MS = 30000;

const timedOut = (e) => e.killed && e.signal === 'SIGKILL';

async function produceWithCommand(text, out, voice, timeoutMs) {
  const plain = plainReading(text);
  const args = voice.command.map((a) => a.replaceAll('{out}', out).replaceAll('{text}', plain));
  const produced = args.find((a) => a.startsWith(out));
  if (!produced) throw new Error('voice command must write to {out}');
  for (let attempt = 1; ; attempt += 1) {
    try {
      await run(args[0], args.slice(1), { timeout: timeoutMs, killSignal: 'SIGKILL' });
      return produced;
    } catch (e) {
      if (!timedOut(e)) throw new Error(`voice engine failed for "${text}": ${e.stderr || e.message}`);
      if (attempt === 2) throw new Error(`voice engine gave no result within ${timeoutMs / 1000} s, twice, for "${text}"`);
      console.error(`voice engine gave no result within ${timeoutMs / 1000} s; trying "${text.slice(0, 20)}" once more`);
    }
  }
}

async function produceWithAzure(text, out, voice, creds) {
  if (!creds) throw new Error('an azure voice needs Azure credentials (azureCredentials())');
  const produced = `${out}.wav`;
  writeFileSync(produced, await azureSynthesize(text, voice, creds));
  return produced;
}

/** Keyed by how the voice sounds and the text it is sent; its `pronounce` map is already applied to that text. */
const cacheKey = (text, { pronounce, ...sound }) => createHash('sha256').update(JSON.stringify({ voice: sound, text })).digest('hex');

/** How many more times a sentence is voiced when its take has noise at the end (see end-noise.mjs). */
export const MAX_RETAKES = 2;

/** One take from the engine, as a 44.1 kHz mono wav at `${out}.take.wav`. */
async function freshTake(text, out, voice, { azure, timeoutMs }) {
  const produced = isAzureVoice(voice) ? await produceWithAzure(text, out, voice, azure) : await produceWithCommand(text, out, voice, timeoutMs);
  const take = `${out}.take.wav`;
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', produced, '-ar', '44100', '-ac', '1', take]);
  rmSync(produced, { force: true });
  return take;
}

/**
 * The take to use: the cached one, else a fresh one; while it has noise at the end, the sentence is voiced again,
 * MAX_RETAKES times at most, and the take ending quietest is kept.
 */
async function cleanestTake(text, out, voice, cached, options) {
  const fromCache = Boolean(cached && existsSync(cached));
  let best = fromCache ? { file: cached, level: await measureEndNoise(cached) } : null;
  const fresh = [];
  const allowed = fromCache ? MAX_RETAKES : 1 + MAX_RETAKES;
  while (fresh.length < allowed && (!best || hasEndNoise(best.level))) {
    if (best) console.error(`noise at the end of "${text}"; voicing it again`);
    const file = await freshTake(text, `${out}.${fresh.length + 1}`, voice, options);
    fresh.push(file);
    const level = await measureEndNoise(file);
    if (!best || level < best.level) best = { file, level };
  }
  if (hasEndNoise(best.level)) {
    console.error(`still noise at the end of "${text}" after ${1 + MAX_RETAKES} takes; using the quietest: listen to this sentence before publishing`);
  }
  return { best, fresh };
}

/**
 * Voices one cue into a 44.1 kHz mono wav at `wavPath`, leveled to the same loudness as every other cue; resolves to its length in seconds.
 * `azure` carries the credentials an azure voice needs; with `cacheDir`, the same voice and text are voiced once.
 * The cache keeps the take as the engine gave it, so leveling also applies to takes cached before it existed.
 * A take with noise at its end is voiced again (see cleanestTake), cached takes included.
 * A voice command that gives nothing within `timeoutMs` is killed and run once more, then the cue fails.
 */
export async function voiceCue(text, wavPath, voice = DEFAULT_VOICE, { azure, cacheDir, timeoutMs = VOICE_TIMEOUT_MS } = {}) {
  const cached = cacheDir && join(cacheDir, `${cacheKey(text, voice)}.wav`);
  const out = wavPath.replace(/\.wav$/, '') + '.src';
  const { best, fresh } = await cleanestTake(text, out, voice, cached, { azure, timeoutMs });
  if (cached && best.file !== cached) {
    mkdirSync(cacheDir, { recursive: true });
    copyFileSync(best.file, `${cached}.part`);
    renameSync(`${cached}.part`, cached);
  }
  await writeLeveled(best.file, wavPath);
  fresh.forEach((file) => rmSync(file, { force: true }));
  return durationOf(wavPath);
}
