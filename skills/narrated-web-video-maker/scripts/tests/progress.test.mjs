import test from 'node:test';
import assert from 'node:assert/strict';
import { progressSince } from '../lib/progress.mjs';

const LOG = [
  '2026-12-02T03:00:00.000Z harness up on 1234',
  '2026-12-02T03:00:01.000Z progress record 1/3 scene 0',
  '2026-12-02T03:00:07.000Z BLOCKED POST /x',
  '2026-12-02T03:00:08.000Z progress record 2/3 scene 0',
].join('\n');

test('progressSince returns the progress lines not yet printed, without timestamps', () => {
  assert.deepEqual(progressSince(LOG, 0), { lines: ['record 1/3 scene 0', 'record 2/3 scene 0'], count: 2 });
  assert.deepEqual(progressSince(LOG, 1), { lines: ['record 2/3 scene 0'], count: 2 });
  assert.deepEqual(progressSince(LOG, 2), { lines: [], count: 2 });
});

test('progressSince reads an empty or missing log as no progress', () => {
  assert.deepEqual(progressSince('', 0), { lines: [], count: 0 });
  assert.deepEqual(progressSince(undefined, 0), { lines: [], count: 0 });
});
