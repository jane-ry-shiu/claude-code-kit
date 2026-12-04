// Renders a diagrams file to PNGs with headless Chrome.
// Usage: PLAYWRIGHT_CORE=<dir with node_modules/playwright-core> node render.mjs <diagrams file> <out dir> [name...]
import { mkdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCALE = 2;

/** Errors whose message is the whole story; anything else keeps its stack so the bad diagrams-file line shows. */
class UsageError extends Error {}

/** Checks a diagrams file's default export: an array of { name, svg } with unique names. */
export function validateDiagrams(list, file) {
  if (!Array.isArray(list)) throw new UsageError(`${file}: default export must be an array of { name, svg }`);
  const seen = new Set();
  list.forEach((d, i) => {
    if (typeof d?.name !== 'string' || !d.name) throw new UsageError(`${file}: entry #${i} has no string name`);
    if (typeof d.svg !== 'string') throw new UsageError(`${file}: entry #${i} ("${d.name}") has no string svg`);
    if (seen.has(d.name)) throw new UsageError(`${file}: diagram name "${d.name}" appears twice`);
    seen.add(d.name);
  });
  return list;
}

/** Keeps the named diagrams; no names keeps all. */
export function selectDiagrams(list, names) {
  if (!names.length) return list;
  const available = list.map((d) => d.name);
  const unknown = names.filter((n) => !available.includes(n));
  if (unknown.length) throw new UsageError(`unknown diagram ${unknown.join(', ')}; available: ${available.join(', ')}`);
  return list.filter((d) => names.includes(d.name));
}

/** Loads chromium from the playwright-core install PLAYWRIGHT_CORE points at. */
export function loadChromium(env) {
  const dir = env.PLAYWRIGHT_CORE;
  if (!dir) throw new UsageError('set PLAYWRIGHT_CORE to a directory whose node_modules contains playwright-core');
  try {
    return createRequire(join(resolve(dir), 'package.json'))('playwright-core').chromium;
  } catch {
    throw new UsageError(`PLAYWRIGHT_CORE=${dir} has no node_modules/playwright-core`);
  }
}

async function main([file, outDir, ...names]) {
  if (!file || !outDir) throw new UsageError('usage: PLAYWRIGHT_CORE=<dir> node render.mjs <diagrams file> <out dir> [name...]');
  const { default: list } = await import(pathToFileURL(resolve(file)).href);
  const chosen = selectDiagrams(validateDiagrams(list, file), names);
  const chromium = loadChromium(process.env);
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ deviceScaleFactor: SCALE });
    for (const { name, svg } of chosen) {
      const path = join(outDir, `${name}.png`);
      await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
      await page.locator('svg').screenshot({ path });
      console.log('wrote', path);
    }
  } finally {
    await browser.close();
  }
}

const isEntry = () => {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
};

if (isEntry()) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e instanceof UsageError ? e.message : e.stack);
    process.exit(1);
  });
}
