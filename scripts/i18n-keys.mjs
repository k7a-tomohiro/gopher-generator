// Collect the translation keys (English text in the source) and check src/locales/*.json for
// missing translations, unused translations and {0}-placeholder mismatches.
//   node scripts/i18n-keys.mjs          … report problems (exit code 1 if a translation is missing or wrong)
//   node scripts/i18n-keys.mjs --list   … print all keys as JSON
// Keys = the text of every t('…') call + the label of every catalog entry (items, categories, effects, poses, views).
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const keys = new Set();

// 1) t('…') in the source (gallery.ts is a dev-only page and is not translated; tests are skipped too)
const files = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.ts') && !f.endsWith('gallery.ts') && !f.endsWith('.test.ts'));
for (const f of files) {
  const s = readFileSync(join(src, f), 'utf8');
  // Only files that import t from i18n.ts (a local function named t does not count). Files in app/ import from '../i18n'
  if (!/import \{[^}]*\bt\b[^}]*\} from '(?:\.\.?\/)+i18n'/.test(s) && !f.endsWith('i18n.ts')) continue;
  for (const m of s.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\(.)/g, '$1'));
}

// 2) catalog labels (load the modules for real and read the labels)
const entry = `
  import { ITEMS, CATS } from './items';
  import { EFFECTS } from './effects';
  import { POSES, VIEWS } from './state';
  const out = [];
  for (const list of [ITEMS, CATS, EFFECTS, POSES, VIEWS]) for (const e of Object.values(list)) out.push(e.label);
  export default out;`;
const res = await build({
  stdin: { contents: entry, resolveDir: src, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env.DEV': 'false' }, logLevel: 'silent',
  // i18n.ts uses a Vite feature (import.meta.glob), so replace it with a t() that does nothing
  plugins: [{ name: 'stub-i18n', setup(b) {
    b.onResolve({ filter: /\/i18n$/ }, () => ({ path: 'i18n', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const t = s => s; export const lang = "en";', loader: 'js' }));
  } }],
});
const tmp = mkdtempSync(join(tmpdir(), 'i18n-'));
writeFileSync(join(tmp, 'labels.mjs'), res.outputFiles[0].text);
const mod = await import(join(tmp, 'labels.mjs')).finally(() => rmSync(tmp, { recursive: true, force: true }));
for (const l of mod.default) keys.add(l);

const all = [...keys].sort();
if (process.argv.includes('--list')) { console.log(JSON.stringify(all, null, 1)); process.exit(0); }

// 3) check every locale (English is the source language and has no file)
let bad = false;
const dir = join(src, 'locales');
const placeholders = s => (s.match(/\{\d+\}/g) ?? []).sort().join();
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const d = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const miss = all.filter(k => !(k in d)), extra = Object.keys(d).filter(k => !keys.has(k));
  const ph = all.filter(k => k in d && placeholders(k) !== placeholders(d[k]));
  console.log(`${f}: ${all.length - miss.length}/${all.length}` + (extra.length ? `, unused ${extra.length}` : '') + (ph.length ? `, placeholder mismatch ${ph.length}` : ''));
  miss.slice(0, 5).forEach(k => console.log('  missing:', k));
  extra.slice(0, 5).forEach(k => console.log('  unused:', k));
  ph.slice(0, 5).forEach(k => console.log('  placeholder:', k));
  if (miss.length || ph.length) bad = true;
}
process.exit(bad ? 1 : 0);
