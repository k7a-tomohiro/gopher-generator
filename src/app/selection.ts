// Operations that move the selected layer or change its layer order, plus the controls for them.
// Used by both the Layers tab and the selection bar under the preview (selection-bar.ts).
import { t } from '../i18n';
import { baseLayer, isFigure, isItem, layerOrder, moveLayer } from '../layers';
import { NO_OFFSET, OFFSET_LIMITS, POS_LIMIT, type Offset, type State } from '../state';
import { S, set, ui } from './context';
import { button, h, slider, type Control } from './ui';

/* ---------- Selectable things ---------- */

/** Everything selectable in the picture right now (the stacking order list) */
export const selectable = () => layerOrder(S());

/** If the selection is no longer in the picture, deselect it */
export function dropStaleSelection() {
  if (ui.selected && !selectable().includes(ui.selected)) ui.selected = null;
}

/* ---------- Position ---------- */

/** Clamp the Gopher's position (%) to its range */
export const clampPos = (v: number) => Math.max(-POS_LIMIT, Math.min(POS_LIMIT, Math.round(v * 10) / 10));
/** Clamp an offset to its range */
export const clampOff = (v: number, lim: number) => Math.max(-lim, Math.min(lim, Math.round(v * 10) / 10));
/** When mirrored, invert the horizontal movement of items inside the Gopher (so they move in the on-screen direction) */
export const xSign = (id: string) => (isItem(id) && S().gopher.flip ? -1 : 1);

/** Offsets belong to the whole item, so the back part of an item (acc:<name>:back) moves with it */
export const offsetOf = (id: string) => S().offsets[baseLayer(id)] ?? NO_OFFSET;

export function setOffset(id: string, patch: Partial<Offset>, merge = false) {
  const key = baseLayer(id);
  set(s => { s.offsets[key] = { ...(s.offsets[key] ?? NO_OFFSET), ...patch }; }, merge);
}

/** Move with the arrow keys. dx / dy = amount (gopher coordinates for items etc.; half that in % for the Gopher itself) */
export function nudge(lid: string, dx: number, dy: number) {
  const id = baseLayer(lid);
  if (isFigure(id)) {
    set(s => { s.scene.x = clampPos(s.scene.x + dx * 0.5); s.scene.y = clampPos(s.scene.y + dy * 0.5); }, true);
    return;
  }
  set(s => {
    const o = s.offsets[id] ?? NO_OFFSET;
    s.offsets[id] = { ...o, x: clampOff(o.x + xSign(id) * dx, OFFSET_LIMITS.x), y: clampOff(o.y + dy, OFFSET_LIMITS.y) };
  }, true);
}

/** Reset position, size or rotation. For the Gopher itself, position only */
export function resetPart(lid: string, what: 'pos' | 's' | 'r') {
  const id = baseLayer(lid);
  if (isFigure(id)) {
    if (what === 'pos') set(s => { s.scene.x = 0; s.scene.y = 0; });
    return;
  }
  set(s => {
    const o = { ...(s.offsets[id] ?? NO_OFFSET) };
    if (what === 'pos') { o.x = 0; o.y = 0; }
    if (what === 's') o.s = 1;
    if (what === 'r') o.r = 0;
    if (JSON.stringify(o) === JSON.stringify(NO_OFFSET)) delete s.offsets[id];
    else s.offsets[id] = o;
  });
}

/* ---------- Layer order ---------- */

/** 1 = one step forward, -1 = one step back, front / back = all the way */
export type How = 1 | -1 | 'front' | 'back';

/** The stacking order after the move (null if it can't move that way). Every layer moves the same way, Gopher parts included */
export function reordered(s: State, id: string, how: How): string[] | null {
  const order = layerOrder(s), i = order.indexOf(id);
  const end = how === 'front' || how === 1 ? order.length - 1 : 0;
  return i < 0 || i === end ? null : moveLayer(order, id, how);
}

export function reorder(id: string, how: How) {
  if (!reordered(S(), id, how)) return;
  set(s => { s.order = reordered(s, id, how) ?? s.order; });
}

/* ---------- Controls ---------- */

/** Button that resets the selection's position, size or rotation */
export const resetBtn = (what: 'pos' | 's' | 'r', label: string) =>
  button(label, () => { if (ui.selected) resetPart(ui.selected, what); });

/** Sliders for the selection. withXY = also show horizontal / vertical position (order: x, y, size, rotation) */
export function offsetControls(withXY: boolean): Control[] {
  const sel = () => ui.selected ?? '';
  const ctrls: Control[] = [];
  if (withXY) {
    ctrls.push(slider(t('Move sideways'), -300, 300, 1, () => offsetOf(sel()).x, v => setOffset(sel(), { x: v }, true), ''));
    ctrls.push(slider(t('Move up/down'), -300, 300, 1, () => offsetOf(sel()).y, v => setOffset(sel(), { y: v }, true), ''));
  }
  ctrls.push(slider(t('Size'), OFFSET_LIMITS.s[0], OFFSET_LIMITS.s[1], 0.05, () => offsetOf(sel()).s, v => setOffset(sel(), { s: v }, true), '×'));
  ctrls.push(slider(t('Rotation'), -180, 180, 1, () => offsetOf(sel()).r, v => setOffset(sel(), { r: v }, true)));
  return ctrls;
}

/** Mirror a layer left-right. For the Gopher itself this flips the whole Gopher (same as the toolbar button) */
export function toggleFlip(lid: string) {
  const id = baseLayer(lid);
  if (isFigure(id)) {
    set(s => { s.gopher.flip = !s.gopher.flip; });
    return;
  }
  set(s => {
    const o = { ...(s.offsets[id] ?? NO_OFFSET) };
    o.f = !o.f;
    if (JSON.stringify(o) === JSON.stringify(NO_OFFSET)) delete s.offsets[id];
    else s.offsets[id] = o;
  });
}

/** Is the layer mirrored? (for the Gopher: is the Gopher flipped) */
const isFlipped = (id: string) => (isFigure(id) ? S().gopher.flip : offsetOf(id).f);

/** Button that mirrors the selected layer; shown pressed while it is mirrored */
export function flipBtn(): Control {
  const b = button(h('span', { 'aria-hidden': 'true' }, '⇆'), () => { if (ui.selected) toggleFlip(ui.selected); },
    { title: t('Flip horizontally'), 'aria-label': t('Flip horizontally') }) as HTMLButtonElement;
  b.append(h('span', { class: 'lbl' }, t('Flip horizontally')));
  return {
    el: b,
    sync: () => {
      const on = !!ui.selected && isFlipped(ui.selected);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    },
  };
}

/** Buttons that change the selection's layer order (buttons for directions it can't move in are disabled) */
export function orderBtns(): Control {
  const defs: [How, string, string][] = [['back', t('Send to back'), t('⇊ To back')], [-1, t('Send backward'), t('↓ Backward')], [1, t('Bring forward'), t('↑ Forward')], ['front', t('Bring to front'), t('⇈ To front')]];
  const btns = defs.map(([how, title, label]) =>
    button(label, () => { if (ui.selected) reorder(ui.selected, how); }, { title }) as HTMLButtonElement);
  return {
    el: h('div', { class: 'row order-btns' }, ...btns),
    sync: () => btns.forEach((b, i) => { b.disabled = !ui.selected || !reordered(S(), ui.selected, defs[i][0]); }),
  };
}
