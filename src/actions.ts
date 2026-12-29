// Operations that change the dress-up state.
// The UI (app/) calls them inside store.update(s => ...). They don't use the DOM, so they can be tested directly (actions.test.ts).
import { EFFECTS } from './effects';
import { ALL_EXPRS } from './expressions';
import { itemShows } from './gopher';
import { CATS, ITEMS, type Cat } from './items';
import { POSES, poseFits, poseOf, type State } from './state';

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
  }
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
}
