// Operations that change the dress-up state.
// The UI (app/) calls them inside store.update(s => ...). They don't use the DOM, so they can be tested directly (actions.test.ts).
import { EFFECTS } from './effects';
import { ALL_EXPRS } from './expressions';
import { layout, toCanvas } from './figure';
import { itemShows } from './gopher';
import { CATS, ITEMS, type Cat } from './items';
import { NO_OFFSET, POSES, poseFits, poseOf, type State } from './state';

type View = State['gopher']['view'];

/** When a layer (acc:<name> / fx:<name> / text:<n> / img:<n>) is removed, also drop its color and offset */
export function forgetLayer(s: State, id: string) {
  delete s.colors[id];
  delete s.offsets[id];
}

/** Change the view. If the current pose can't be drawn in that view, fall back to "stand" */
export function setView(s: State, view: View) {
  s.gopher.view = view;
  if (!poseFits(s.gopher.pose, view)) s.gopher.pose = 'stand';
}

/** Change the pose. If the pose can't be drawn in the current view, switch to a view it supports; with matchExpr, also match the expression to the pose */
export function applyPose(s: State, pose: string, matchExpr: boolean) {
  const p = poseOf(pose);
  s.gopher.pose = pose;
  if (!poseFits(pose, s.gopher.view)) s.gopher.view = p.views[0];
  if (matchExpr && p.expr) s.gopher.expr = p.expr;
}

/** Put on / take off an item (single-item categories swap the existing one) */
export function toggleItem(s: State, name: string) {
  const def = ITEMS[name];
  if (!def) return;
  if (s.acc.includes(name)) {
    s.acc = s.acc.filter(a => a !== name);
    forgetLayer(s, `acc:${name}`);
    return;
  }
  const cat = CATS.find(c => c.id === def.cat)!;
  if (cat.single) {
    const replaced = s.acc.filter(a => ITEMS[a]?.cat === cat.id);
    replaced.forEach(a => forgetLayer(s, `acc:${a}`));
    s.acc = s.acc.filter(a => !replaced.includes(a));
  }
  s.acc.push(name);
}

/** Take off all worn items (held items stay) */
export function removeWornItems(s: State) {
  const isHand = (a: string) => ITEMS[a]?.cat === 'hand';
  s.acc.filter(a => !isHand(a)).forEach(a => forgetLayer(s, `acc:${a}`));
  s.acc = s.acc.filter(isHand);
}

/** Add / remove an effect */
export function toggleEffect(s: State, name: string) {
  if (s.effects.includes(name)) {
    s.effects = s.effects.filter(e => e !== name);
    forgetLayer(s, `fx:${name}`);
  } else {
    s.effects = [...s.effects, name];
    keepEffectOnCanvas(s, name);
  }
}

/** Share of the canvas's short side kept as a margin when a new effect is pulled inside */
const FX_MARGIN = 0.15;

/**
 * Effects are drawn around the gopher (gopher coordinates). When the gopher has been moved or zoomed, a new effect
 * can land outside the canvas, where it can't be seen or grabbed. Shift it so its center lies inside the canvas
 */
function keepEffectOnCanvas(s: State, name: string) {
  const def = EFFECTS[name];
  if (!def) return;
  const L = layout(s);
  const [ax, ay] = def.mirror && s.gopher.flip ? [400 - def.anchor[0], def.anchor[1]] : def.anchor;
  const [cx, cy] = toCanvas(L, ax, ay);
  // Effects are designed to sit near the edges (sparkles in a corner, lines under the feet): leave them alone while their
  // center is on the canvas, and only when it has gone off it, pull it back to a margin inside the edge
  if (cx >= 0 && cx <= L.w && cy >= 0 && cy <= L.h) return;
  const m = Math.min(L.w, L.h) * FX_MARGIN;
  const clamp = (v: number, hi: number) => (v < 0 || v > hi ? Math.min(Math.max(v, m), hi - m) : v);
  const dx = clamp(cx, L.w) - cx, dy = clamp(cy, L.h) - cy;
  // Effect offsets are in gopher coordinates (inside the figure's scale)
  s.offsets[`fx:${name}`] = { ...NO_OFFSET, x: Math.round(dx / L.k), y: Math.round(dy / L.k) };
}

export function removeAllEffects(s: State) {
  s.effects.forEach(e => forgetLayer(s, `fx:${e}`));
  s.effects = [];
}

export function removeText(s: State, id: number) {
  s.scene.texts = s.scene.texts.filter(t => t.id !== id);
  delete s.offsets[`text:${id}`];
}

export function removeImage(s: State, id: number) {
  s.scene.images = s.scene.images.filter(m => m.id !== id);
  delete s.offsets[`img:${id}`];
}

/** Whether a layer can be removed from the picture (items, effects, text, images; not the Gopher's own parts) */
export const removable = (id: string) => /^(acc|fx|text|img):/.test(id);

/** Remove the layer with this ID from the picture (an item's back piece acc:<name>:back removes the whole item) */
export function removeLayer(s: State, id: string) {
  const [kind, name] = id.split(':');
  if (kind === 'acc') {
    if (!s.acc.includes(name)) return;
    s.acc = s.acc.filter(a => a !== name);
    forgetLayer(s, `acc:${name}`);
  } else if (kind === 'fx') {
    if (s.effects.includes(name)) toggleEffect(s, name);
  } else if (kind === 'text') removeText(s, Number(name));
  else if (kind === 'img') removeImage(s, Number(name));
}

/** Surprise me: randomly pick view, pose, expression, items and effects (text, images, background and body color are kept) */
export function randomize(s: State, rand: () => number = Math.random) {
  const pick = <T>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const r = rand();
  const view: View = r < 0.6 ? 'front' : r < 0.85 ? 'three-quarter' : r < 0.97 ? 'side' : 'back';
  s.gopher.view = view;
  s.gopher.flip = rand() < 0.25;
  s.gopher.pose = pick(POSES.filter(p => p.views.includes(view))).value;
  s.gopher.expr = pick(ALL_EXPRS);
  s.acc = [];
  // Per-category probability of wearing an item
  const chance: Record<Cat, number> = { hat: 0.5, head: 0.15, face: 0.3, clothes: 0.5, neck: 0.25, hand: 0.3 };
  CATS.forEach(c => {
    if (rand() >= chance[c.id]) return;
    const names = Object.keys(ITEMS).filter(k => ITEMS[k].cat === c.id && itemShows(k, view));
    if (names.length) s.acc.push(pick(names));
  });
  s.effects = rand() < 0.3 ? [pick(Object.keys(EFFECTS))] : [];
  s.colors = {};
  s.offsets = {};
  s.order = null;
  s.effects.forEach(e => keepEffectOnCanvas(s, e));
}
