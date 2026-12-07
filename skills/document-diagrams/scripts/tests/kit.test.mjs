import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import diagrams from '../../examples/spec-doc-series.diagrams.mjs';
import { textLines, vmodel, blockDiagram, context, domainModel } from '../diagram-kit.mjs';

const GOLDEN = join(dirname(fileURLToPath(import.meta.url)), 'golden');
const ORDER = ['brd-as-is', 'brd-to-be', 'v-model', 'srs-context', 'sa-domain', 'sa-state', 'sa-sequence', 'sd-components', 'sd-runtime'];

test('the examples file lists the nine diagrams in the original order', () => {
  assert.deepEqual(diagrams.map((d) => d.name), ORDER);
  assert.equal(readdirSync(GOLDEN).length, ORDER.length);
});

test('each example diagram equals its golden SVG', () => {
  for (const d of diagrams) {
    assert.equal(d.svg, readFileSync(join(GOLDEN, `${d.name}.svg`), 'utf8'), d.name);
  }
});

test('label text with & and < is escaped', () => {
  assert.match(textLines(0, 0, 'R&D <50 字'), /R&amp;D &lt;50 字/);
});

test('vmodel accepts a custom pair label', () => {
  const out = vmodel({ pairLabel: 'X驗' });
  assert.match(out, /X驗/);
  assert.doesNotMatch(out, /作為驗收依據/);
});

test('legends and captions accept custom text', () => {
  const block = blockDiagram({ W: 400, H: 200, groups: [], nodes: [], edges: [], legend: { own: 'OWN' } });
  assert.match(block, /OWN/);
  assert.doesNotMatch(block, /本系統的元件/);
  const ctx = context({ title: 'T', left: [{ name: 'a', label: 'b' }], right: [], legend: { left: 'PEOPLE', right: 'SYS' } });
  assert.match(ctx, /PEOPLE/);
  assert.doesNotMatch(ctx, /人員（圓角）/);
  const dm = domainModel({ W: 400, H: 200, entities: [], links: [], legend: { note: 'NOTE', own: 'MINE', external: 'THEIRS' } });
  assert.match(dm, /NOTE[\s\S]*MINE[\s\S]*THEIRS/);
  assert.doesNotMatch(dm, /來自 ERP/);
});
