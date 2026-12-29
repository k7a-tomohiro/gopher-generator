// Contents (data URLs) of images added by the user.
//   The dress-up state (copied dozens of times into the undo history) only holds the image's asset ID; the contents live here.
//   They are stored in the browser under a key separate from the state. Settings files and settings embedded in SVGs also include the contents of the images in use.
//   SVG images are drawn as <image> too, so scripts or external loads inside them do not run (the browser treats them safely as images).
import { t } from './i18n';
import { STORAGE_KEYS } from './storage-keys';

const KEY = STORAGE_KEYS.assets;
/** Max length (characters) of one image's data URL, to fit the browser's storage quota (about 5MB in total) */
export const MAX_ASSET_CHARS = 1_600_000;
/** Max size of an image file that can be loaded */
export const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024;
/** Photos etc. are downscaled to this length (px) before use */
const MAX_SIDE = 1600;

const DATA_URL = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;
export const isAssetId = (v: unknown): v is string => typeof v === 'string' && /^a[0-9a-f]{12}$/.test(v);
const isImageData = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_ASSET_CHARS && DATA_URL.test(v);

const assets = new Map<string, string>();
try {
  const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
  putAssets(raw);
} catch { /* empty if unreadable */ }

export const assetUrl = (id: string) => assets.get(id);

/** Content-derived ID (adding the same image twice takes up space only once) */
function idOf(data: string) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < data.length; i++) {
    const c = data.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return 'a' + (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 12);
}

/** Add images read from a settings file etc. (after validating them). Returns the number added */
export function putAssets(raw: unknown): number {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
  let n = 0;
  for (const [id, data] of Object.entries(raw as Record<string, unknown>).slice(0, 50)) {
    if (isAssetId(id) && isImageData(data)) { assets.set(id, data); n++; }
  }
  return n;
}

/** Pick only the images in use (to put into a settings file) */
export function pickAssets(ids: string[]): Record<string, string> {
  return Object.fromEntries(ids.flatMap(id => (assets.has(id) ? [[id, assets.get(id)!]] : [])));
}

let savedKey = '';
/** Save only the images in use to the browser (unused ones are dropped). false if storage is full */
export function saveAssets(ids: string[]): boolean {
  const used = [...new Set(ids)].filter(id => assets.has(id)).sort();
  const key = used.join(',');
  if (key === savedKey) return true;
  try {
    if (used.length) localStorage.setItem(KEY, JSON.stringify(pickAssets(used)));
    else localStorage.removeItem(KEY);
    savedKey = key;
    return true;
  } catch {
    return false;
  }
}

export class ImageError extends Error {}

export interface LoadedImage { asset: string; name: string; w: number; h: number }

const readDataUrl = (blob: Blob) => new Promise<string>((ok, ng) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => ng(r.error);
  r.readAsDataURL(blob);
});
const decode = (src: string) => new Promise<HTMLImageElement>((ok, ng) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => ng(new ImageError(t('Couldn\'t read this as an image')));
  img.src = src;
});

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
/** File type (also detected by extension, since type can be empty on some OSes) */
export function imageType(file: File): string | null {
  if (Object.values(TYPES).includes(file.type)) return file.type;
  return TYPES[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

/** Read an image file, downscale photos that are too large, and put it in the asset store */
export async function loadImageFile(file: File): Promise<LoadedImage> {
  const type = imageType(file);
  if (!type) throw new ImageError(t('Please choose a PNG, JPG, WebP, GIF or SVG image'));
  if (file.size > MAX_IMAGE_FILE_BYTES) throw new ImageError(t('Image is too large (max {0}MB)', MAX_IMAGE_FILE_BYTES / 1024 / 1024));
  // Re-tag with the detected type rather than the contents' (normalizes the data URL form)
  let data = (await readDataUrl(new Blob([file], { type }))).replace(/^data:[^;,]*/, `data:${type}`);
  const img = await decode(data);
  let w = img.naturalWidth, h = img.naturalHeight;
  if (type === 'image/svg+xml') {
    if (!w || !h) { w = 300; h = 300; } // SVG without an explicit size
    if (data.length > MAX_ASSET_CHARS) throw new ImageError(t('SVG is too large (max about 1MB)'));
  } else {
    if (!w || !h) throw new ImageError(t('Couldn\'t read this as an image'));
    // Downscale large photos (WebP so transparency is kept; PNG if unsupported)
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    if (k < 1 || data.length > MAX_ASSET_CHARS) {
      for (const [scale, q] of [[k, 0.9], [k * 0.7, 0.85], [k * 0.5, 0.8]] as [number, number][]) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL('image/webp', q);
        if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
        data = out;
        if (data.length <= MAX_ASSET_CHARS) break;
      }
      if (data.length > MAX_ASSET_CHARS) throw new ImageError(t('Image is too large to use'));
    }
  }
  const asset = idOf(data);
  assets.set(asset, data);
  return { asset, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'image', w, h };
}

/** Put an SVG made by this site (e.g. the current Gopher) into the asset store */
export function addSvgAsset(svg: string, name: string, w: number, h: number): LoadedImage {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const data = 'data:image/svg+xml;base64,' + btoa(bin);
  if (data.length > MAX_ASSET_CHARS) throw new ImageError(t('SVG is too large (max about 1MB)'));
  const asset = idOf(data);
  assets.set(asset, data);
  return { asset, name, w, h };
}
