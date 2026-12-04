import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as kit from '../diagram-kit.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const BUILDERS = ['swimlane', 'vmodel', 'context', 'domainModel', 'stateMachine', 'sequence', 'blockDiagram'];

test('every builder exists in the kit and has a heading in builders.md', () => {
  const ref = read('references/builders.md');
  for (const b of BUILDERS) {
    assert.equal(typeof kit[b], 'function', b);
    assert.match(ref, new RegExp(`^##+ \`?${b}\\b`, 'm'), b);
  }
});

test('SKILL.md is named document-diagrams and its description starts with "Use when"', () => {
  const md = read('SKILL.md');
  assert.match(md, /^---\nname: document-diagrams\n/);
  assert.match(md, /^description: "?Use when /m);
});

test('the command in SKILL.md names render.mjs and PLAYWRIGHT_CORE', () => {
  assert.match(read('SKILL.md'), /PLAYWRIGHT_CORE=\S+ node scripts\/render\.mjs/);
});

test('builders.md lists where \\n breaks a line instead of claiming every label does', () => {
  const ref = read('references/builders.md');
  assert.doesNotMatch(ref, /in any label breaks the line/);
  assert.match(ref, /^## Line breaks$/m);
});

test('SKILL.md says how to find PLAYWRIGHT_CORE without a deep search of ~', () => {
  const md = read('SKILL.md');
  assert.match(md, /ls -d ~\/\*\/node_modules\/playwright-core/);
  assert.doesNotMatch(md, /find ~/);
});
