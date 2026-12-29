// UI language. The English text written in the source is the translation key itself (the gettext approach).
// Each language's translations live in locales/<lang>.json ({ "English text": "translation" }).
// English needs no file. Text with no translation is shown in English.
// {0} {1} … in a text are replaced with the values passed to t().
//
// Note: modules that call t() at import time (SHAPES in figure.ts, expressions.ts, everything in app/)
// must be imported after initI18n() has finished. That is why boot.ts imports app/main.ts lazily.
import { STORAGE_KEYS } from './storage-keys';

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'ko', name: '한국어' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'pt-BR', name: 'Português (Brasil)' },
  { code: 'ru', name: 'Русский' },
] as const;
export type Lang = (typeof LANGS)[number]['code'];
export const DEFAULT_LANG: Lang = 'en';

const isLang = (v: unknown): v is Lang => LANGS.some(l => l.code === v);

/** ?lang=xx → the language chosen last time → English */
function pick(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (isLang(q)) return q;
  try {
    const v = localStorage.getItem(STORAGE_KEYS.lang);
    if (isLang(v)) return v;
  } catch { /* storage unavailable: use the default */ }
  return DEFAULT_LANG;
}

export let lang: Lang = DEFAULT_LANG;
let ready = false;
let dict: Record<string, string> = {};

/** The source language. Its text is written directly in the code, so it has no locale file */
export const SOURCE_LANG: Lang = 'en';

const files = import.meta.glob<Record<string, string>>('./locales/*.json', { import: 'default' });
const load = async (l: Lang) => (l === SOURCE_LANG ? {} : (await files[`./locales/${l}.json`]?.()) ?? {});

/** Call once before building the UI */
export async function initI18n() {
  lang = pick();
  dict = await load(lang);
  ready = true;
  document.documentElement.lang = lang;
  if (import.meta.env.DEV) (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing;
}

const missing = new Set<string>();

/** English text → text in the current language */
export function t(key: string, ...args: (string | number | undefined)[]): string {
  let s = dict[key];
  if (s === undefined) {
    if (ready && lang !== SOURCE_LANG && import.meta.env.DEV && !missing.has(key)) { missing.add(key); console.warn('[i18n] missing:', key); }
    s = key;
  }
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (args[+i] !== undefined ? String(args[+i]) : m)) : s;
}

/** Switch language. Reloads the page instead of rebuilding the UI (the dress-up state is saved, so nothing is lost) */
export function setLang(l: Lang) {
  try { localStorage.setItem(STORAGE_KEYS.lang, l); } catch { /* cannot save: still switch via the reload */ }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  if (u.href !== location.href) location.replace(u.href);
  else if (l !== lang) location.reload();
}

/** Replace catalog names (label, written in English in the source) with the current language */
export function localizeLabels(...lists: ({ label: string }[] | Record<string, { label: string }>)[]) {
  for (const list of lists) for (const e of Object.values(list)) e.label = t(e.label);
}
