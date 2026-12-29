// Saving operations: image download / copy, share links, batch ZIP, settings file export / import.
// The save format and size (output) are remembered in this browser (persist.ts).
import { applyPose } from '../actions';
import { EXPR_GROUPS } from '../expressions';
import { MAX_PX, MIN_PX, download, toBlob } from '../export';
import { shapeOf } from '../figure';
import { t } from '../i18n';
import { SettingsError, readSettingsFile, settingsBlob } from '../settings';
import { POSES } from '../state';
import { makeZip, safeName } from '../zip';
import { S, refresh, store, ui } from './context';
import { loadOutputPrefs, saveOutputPrefs, shareUrl } from './persist';
import { toast } from './ui';

/** Save format and long side (px). Call storeOutput() after changing them */
export const output = loadOutputPrefs();
export const storeOutput = () => saveOutputPrefs({ format: output.format, long: output.long });

/** File name (without extension). Changed via the input in the Save tab */
export const fileName = { value: 'gopher' };
const fileBase = () => (fileName.value.trim() || 'gopher').replace(/[\\/:*?"<>|]/g, '_');

export const clampPx = (v: number) => Math.max(MIN_PX, Math.min(MAX_PX, Math.round(v)));

/** Export size [width, height] (px). Long side = output.long; the short side is kept at least MIN_PX */
export function outputSize(): [number, number] {
  const { rw, rh } = shapeOf(S().scene.size);
  const long = clampPx(output.long);
  let w = rw >= rh ? long : Math.round((long * rw) / rh);
  let h = rw >= rh ? Math.round((long * rh) / rw) : long;
  const short = Math.min(w, h);
  if (short < MIN_PX) { w = Math.round((w * MIN_PX) / short); h = Math.round((h * MIN_PX) / short); }
  return [w, h];
}

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export async function doDownload() {
  try {
    const blob = await toBlob(S(), output.format, ...outputSize());
    download(blob, `${fileBase()}.${output.format}`);
    toast(t('Saved as {0}', output.format.toUpperCase()));
  } catch (e) {
    toast(errorText(e, t('Couldn\'t save')), 'err');
  }
}

export async function doCopy() {
  try {
    if (!('ClipboardItem' in window)) throw new Error(t('This browser doesn\'t support copying images'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(S(), 'png', ...outputSize()) })]);
    toast(t('Copied PNG image'));
  } catch (e) {
    toast(errorText(e, t('Couldn\'t copy')), 'err');
  }
}

export async function doShare() {
  // Image contents are too large for a link, so images are left out of the share
  const shared = S().scene.images.length ? { ...S(), scene: { ...S().scene, images: [] } } : S();
  const url = shareUrl(shared);
  if (shared !== S()) toast(t('Images aren\'t included in share links (to pass images along too, use the file from "Export settings")'));
  try {
    await navigator.clipboard.writeText(url);
    toast(t('Copied the link to this outfit'));
  } catch {
    prompt(t('Copy this link'), url);
  }
}

/** Render each expression / pose in turn and save them all as a ZIP (for making emoji sets) */
export async function doBatch(kind: 'expr' | 'pose') {
  const base = S(), [w, h] = outputSize(), format = output.format;
  const list: [string, string][] = kind === 'expr' ? EXPR_GROUPS.flatMap(g => g.items) : POSES.map(p => [p.value, p.label]);
  toast(t('Creating {0} images…', list.length));
  try {
    const files: { name: string; blob: Blob }[] = [];
    for (const [v] of list) {
      const s = structuredClone(base);
      if (kind === 'expr') s.gopher.expr = v;
      else applyPose(s, v, ui.matchExpr);
      files.push({ name: safeName(`${fileBase()}-${v}.${format}`), blob: await toBlob(s, format, w, h) });
    }
    download(await makeZip(files), `${fileBase()}-${kind === 'expr' ? 'expressions' : 'poses'}.zip`);
    toast(t('Saved {0} images as ZIP', files.length));
  } catch (e) {
    toast(errorText(e, t('Couldn\'t save')), 'err');
  }
}

/* ---------- Settings file ---------- */

export function doExportSettings() {
  download(settingsBlob(S(), { format: output.format, long: output.long }), `${fileBase()}-settings.json`);
  toast(t('Exported settings'));
}

/** Load a settings file (JSON) or an SVG saved from this site. Can be reverted with undo */
export async function importFile(file: File) {
  try {
    const { state, save } = await readSettingsFile(file);
    store.replace(state);
    if (save?.format) output.format = save.format;
    if (save?.long) output.long = clampPx(save.long);
    storeOutput();
    refresh();
    toast(t('Loaded "{0}" (use Undo to revert)', file.name));
  } catch (e) {
    toast(e instanceof SettingsError ? e.message : t('Couldn\'t load'), 'err');
  }
}

/** Hidden input for choosing a settings file (opened from "Load settings" in the header) */
export const settingsInput = (() => {
  const input = document.createElement('input');
  Object.assign(input, { type: 'file', accept: '.json,.svg,application/json,image/svg+xml', hidden: true });
  input.addEventListener('change', () => {
    const f = input.files?.[0];
    if (f) importFile(f);
    input.value = '';
  });
  return input;
})();
