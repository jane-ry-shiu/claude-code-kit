import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { voiceProblems } from './scenes.mjs';

/**
 * The personal final voice: one voice object, written like a scene file's `voice`, that `--final` uses when the scene
 * file names none. It lives on the owner's machine, outside the skill, because the public default stays Meijia.
 */
export function finalVoicePath(env = process.env) {
  return env.NARRATED_VIDEO_FINAL_VOICE || join(homedir(), '.config', 'narrated-web-video-maker', 'final-voice.json');
}

/** The voice in the personal file at `path`; undefined when there is no such file. A broken file throws, naming it. */
export function loadFinalVoice(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return undefined;
    throw new Error(`personal final voice ${path}: cannot be read (${e.code || e.message})`);
  }
  let voice;
  try {
    voice = JSON.parse(text);
  } catch (e) {
    throw new Error(`personal final voice ${path}: not valid JSON (${e.message})`);
  }
  const problems = voiceProblems(voice);
  if (problems.length) throw new Error(`personal final voice ${path}:\n- ${problems.join('\n- ')}`);
  return voice;
}
