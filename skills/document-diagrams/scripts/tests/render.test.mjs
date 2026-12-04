import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { validateDiagrams, selectDiagrams, loadChromium } from '../render.mjs';

const ok = [{ name: 'a', svg: '<svg/>' }, { name: 'b', svg: '<svg/>' }];

test('rejects a non-array export', () => {
  assert.throws(() => validateDiagrams({ name: 'a' }, 'x.diagrams.mjs'), /x\.diagrams\.mjs/);
});

test('rejects an entry without svg, naming the file and the entry', () => {
  assert.throws(() => validateDiagrams([ok[0], { name: 'b' }], 'x.diagrams.mjs'), (e) => /x\.diagrams\.mjs/.test(e.message) && /#1/.test(e.message));
});

test('rejects a duplicate name', () => {
  assert.throws(() => validateDiagrams([ok[0], { name: 'a', svg: '<svg/>' }], 'f'), /"a"/);
});

test('accepts a well-formed list unchanged', () => {
  assert.deepEqual(validateDiagrams(ok, 'f'), ok);
});

test('an unknown name lists the available ones', () => {
  assert.throws(() => selectDiagrams(ok, ['zz']), (e) => /zz/.test(e.message) && /a, b/.test(e.message));
});

test('an empty filter keeps all; a filter keeps only the named', () => {
  assert.deepEqual(selectDiagrams(ok, []), ok);
  assert.deepEqual(selectDiagrams(ok, ['b']), [ok[1]]);
});

test('a missing PLAYWRIGHT_CORE is named', () => {
  assert.throws(() => loadChromium({}), /PLAYWRIGHT_CORE/);
});

test('a PLAYWRIGHT_CORE without playwright-core is named', () => {
  assert.throws(() => loadChromium({ PLAYWRIGHT_CORE: tmpdir() }), /PLAYWRIGHT_CORE/);
});

import { spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args, env = {}) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });

test('the CLI runs when called through a symlinked path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dd-link-'));
  symlinkSync(SCRIPTS, join(dir, 'scripts'));
  const r = run(join(dir, 'scripts', 'render.mjs'), []);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /usage/);
});

test('an error thrown while building a diagram names the diagrams file and line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dd-err-'));
  const file = join(dir, 'broken.diagrams.mjs');
  writeFileSync(file, "const box = undefined;\nexport default [{ name: 'x', svg: String(box.cx) }];\n");
  const r = run(join(SCRIPTS, 'render.mjs'), [file, join(dir, 'out')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /broken\.diagrams\.mjs:2/);
});
