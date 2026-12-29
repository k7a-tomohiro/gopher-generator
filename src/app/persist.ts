// Saving to the browser, and reading / writing share links.
//   Startup state: share link (#s=…) → browser storage → defaults, in that order.
//   Values read are validated (types and ranges) with normalize() in state.ts before use.
import type { Format } from '../export';
import { parseSavePrefs } from '../settings';
import { DEFAULT_STATE, normalize, type State } from '../state';
import { STORAGE_KEYS } from '../storage-keys';

/* ---------- Share links (the state goes into the URL's #s=) ---------- */

/** State → URL-safe string (UTF-8 JSON encoded as base64url) */
export function encodeState(s: State): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Inverse of encodeState. null if unreadable */
export function decodeState(str: string): State | null {
  try {
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    return normalize(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}

/** Share link URL */
export const shareUrl = (s: State) => `${location.origin}${location.pathname}#s=${encodeState(s)}`;

/* ---------- Dress-up state ---------- */

export function loadInitialState(): State {
  const m = location.hash.match(/^#s=(.+)$/);
  if (m) {
    const s = decodeState(m[1]);
    history.replaceState(null, '', location.pathname + location.search); // remove it from the address once read
    if (s) return s;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.state);
    if (raw) return normalize(JSON.parse(raw));
  } catch { /* defaults if unreadable */ }
  return structuredClone(DEFAULT_STATE);
}

export function saveState(s: State) {
  try { localStorage.setItem(STORAGE_KEYS.state, JSON.stringify(s)); } catch { /* ignore quota errors etc. */ }
}

/* ---------- Save preferences (format, size) ---------- */

export interface OutputPrefs {
  format: Format;
  /** Long side in px */
  long: number;
}
export const DEFAULT_OUTPUT: OutputPrefs = { format: 'png', long: 1080 };

export function loadOutputPrefs(): OutputPrefs {
  try {
    return { ...DEFAULT_OUTPUT, ...parseSavePrefs(JSON.parse(localStorage.getItem(STORAGE_KEYS.savePrefs) || '{}')) };
  } catch {
    return { ...DEFAULT_OUTPUT };
  }
}

export function saveOutputPrefs(p: OutputPrefs) {
  try { localStorage.setItem(STORAGE_KEYS.savePrefs, JSON.stringify(p)); } catch { /* ignore */ }
}

/* ---------- Open tab ---------- */

export function loadTab(fallback: string): string {
  try { return sessionStorage.getItem(STORAGE_KEYS.tab) ?? fallback; } catch { return fallback; }
}

export function saveTab(id: string) {
  try { sessionStorage.setItem(STORAGE_KEYS.tab, id); } catch { /* works even if it can't be saved */ }
}
