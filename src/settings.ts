// Exporting and importing settings files
//   Export: a JSON file (dress-up state + save preferences)
//   Import: that JSON, or an SVG saved from this site (with the settings embedded)
import { t } from './i18n';
import type { Format } from './export';
import { pickAssets, putAssets } from './assets';
import { normalize, type State } from './state';

export const APP_ID = 'gopher-generator';
export const FILE_VERSION = 1;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // generous, since added image contents are included too

export interface SavePrefs {
  format: Format;
  long: number;
}

export interface SettingsFile {
  app: typeof APP_ID;
  version: number;
  savedAt: string;
  state: State;
  save?: SavePrefs;
  /** Contents of added images (asset ID → data URL). Only those in use */
  assets?: Record<string, string>;
}

export function makeSettings(state: State, save?: SavePrefs): SettingsFile {
  const assets = pickAssets(state.scene.images.map(m => m.asset));
  return {
    app: APP_ID, version: FILE_VERSION, savedAt: new Date().toISOString(), state,
    ...(save ? { save } : {}), ...(Object.keys(assets).length ? { assets } : {}),
  };
}

export function settingsBlob(state: State, save: SavePrefs) {
  return new Blob([JSON.stringify(makeSettings(state, save), null, 2) + '\n'], { type: 'application/json' });
}

/** String to embed in an SVG (without save preferences) */
export function settingsForSvg(state: State) {
  return JSON.stringify(makeSettings(state));
}

export class SettingsError extends Error {}

/** Read settings from a file. The contents are validated with normalize() (types and ranges) before use */
export async function readSettingsFile(file: File): Promise<{ state: State; save?: Partial<SavePrefs> }> {
  if (file.size > MAX_FILE_BYTES) throw new SettingsError(t('File is too large (max 20MB)'));
  const text = await file.text();
  const isSvg = /\.svg$/i.test(file.name) || file.type === 'image/svg+xml' || /^\s*(<\?xml|<svg)/.test(text);
  const data = isSvg ? fromSvg(text) : parseJson(text);
  return fromData(data);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new SettingsError(t('Couldn\'t read it as JSON'));
  }
}

function fromSvg(text: string): unknown {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  if (doc.querySelector('parsererror')) throw new SettingsError(t('Couldn\'t read it as SVG'));
  const meta = doc.getElementById(APP_ID);
  if (!meta?.textContent) throw new SettingsError(t('This SVG has no settings in it (choose an SVG saved from this site)'));
  return parseJson(meta.textContent);
}

function fromData(data: unknown): { state: State; save?: Partial<SavePrefs> } {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new SettingsError(t('Not a valid settings file'));
  const d = data as Record<string, unknown>;
  if (d.app !== APP_ID) throw new SettingsError(t('Not a Gopher Generator settings file'));
  if (typeof d.version === 'number' && d.version > FILE_VERSION) throw new SettingsError(t('These settings were made with a newer version of the site. Please reload the page and try again'));
  putAssets(d.assets); // image contents are validated before going into the asset store
  return { state: normalize(d.state), save: parseSavePrefs(d.save) };
}

/** Validate and extract save preferences (format, long side). Used for both settings files and browser storage */
export function parseSavePrefs(v: unknown): Partial<SavePrefs> | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const s = v as Record<string, unknown>;
  const out: Partial<SavePrefs> = {};
  if (['png', 'webp', 'jpg', 'svg'].includes(s.format as string)) out.format = s.format as Format;
  if (typeof s.long === 'number' && Number.isFinite(s.long)) out.long = s.long;
  return out;
}
