import test from 'node:test';
import assert from 'node:assert/strict';
import { plainReading, readingSsml, readingProblems } from '../lib/readings.mjs';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

test('plainReading keeps the characters and drops the marked readings', () => {
  assert.equal(plainReading('PR 九八五{一|yi 1}，{行|xing 2}為'), 'PR 九八五一，行為');
  assert.equal(plainReading('no marks & <here>'), 'no marks & <here>');
});

test('readingSsml turns a marked reading into an Azure phoneme and escapes the rest', () => {
  assert.equal(readingSsml('A & 九八五{一|yi 1}', escape), "A &amp; 九八五<phoneme alphabet='sapi' ph='yi 1'>一</phoneme>");
  assert.equal(readingSsml('{重複|chong 2 fu 4}<', escape), "<phoneme alphabet='sapi' ph='chong 2 fu 4'>重複</phoneme>&lt;");
});

test('readingProblems names a reading that is not pinyin syllables with tone numbers', () => {
  assert.deepEqual(readingProblems('九八五{一|yi 1}'), []);
  assert.deepEqual(readingProblems('{一|yi}'), ["{一|yi}: the reading must be pinyin syllables each followed by a tone number 1-5, e.g. {一|yi 1}"]);
  assert.deepEqual(readingProblems('{一|yī 1}'), ["{一|yī 1}: the reading must be pinyin syllables each followed by a tone number 1-5, e.g. {一|yi 1}"]);
  assert.deepEqual(readingProblems('{重複|chong 2}'), ['{重複|chong 2}: 2 characters but 1 syllable']);
});
