/**
 * Marked readings: `{一|yi 1}` in spoken text says 一 with the reading yi1. Only an Azure voice can follow a reading;
 * every other voice is given the characters alone. Readings are pinyin syllables, each followed by its tone number
 * (5 = neutral tone; write ü as v), one syllable per character: `{重複|chong 2 fu 4}`.
 */
const MARK = /\{([^{}|]+)\|([^{}|]+)\}/g;
const PINYIN = /^[a-z]+ [1-5]( [a-z]+ [1-5])*$/;

/** The text with every marked reading reduced to its characters. */
export const plainReading = (text) => text.replace(MARK, (_, chars) => chars);

/** The text as SSML: marked readings become Azure phonemes, everything else goes through `escape`. */
export function readingSsml(text, escape) {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    out += escape(text.slice(last, m.index)) + `<phoneme alphabet='sapi' ph='${m[2]}'>${escape(m[1])}</phoneme>`;
    last = m.index + m[0].length;
  }
  return out + escape(text.slice(last));
}

/** What is wrong with the marked readings in `text`, one line each; empty when nothing is. */
export function readingProblems(text) {
  return [...text.matchAll(MARK)].flatMap(([mark, chars, reading]) => {
    if (!PINYIN.test(reading)) return [`${mark}: the reading must be pinyin syllables each followed by a tone number 1-5, e.g. {一|yi 1}`];
    const syllables = reading.split(' ').length / 2;
    const count = [...chars].length;
    return count === syllables ? [] : [`${mark}: ${count} characters but ${syllables} syllable${syllables === 1 ? '' : 's'}`];
  });
}
