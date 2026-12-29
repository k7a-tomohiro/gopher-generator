// Layers: the units of stacking order in the picture. Everything is stacked by one mechanism (s.order).
//   ID forms: part:<name> (a part of the Gopher's body: ears, arms, body, face ...) / acc:<name> (worn and held items)
//             acc:<name>:back (the part of an item behind the body, e.g. a cape) / fx:<name> / text:0-9 / img:0-9 (added images)
//   Any layer can be put in front of or behind any other. Odd stackings are allowed; "Reset stacking order" restores the default.
import { t } from './i18n';
import { EFFECTS } from './effects';
import { pieceIds, type Part } from './gopher';
import { ITEMS } from './items';
import type { State } from './state';

export type LayerId = string;

/** A part of the Gopher's own body (selecting one selects the whole Gopher for moving) */
export const isFigure = (id: LayerId) => id.startsWith('part:');
export const isItem = (id: LayerId) => id.startsWith('acc:');

const BACK = ':back';
/** The layer that owns offsets and colors: acc:<name>:back → acc:<name> */
export const baseLayer = (id: LayerId) => (id.endsWith(BACK) ? id.slice(0, -BACK.length) : id);

const PART_LABEL: Record<Part, () => string> = {
  ears: () => t('Ears'),
  arms: () => t('Arms'),
  feet: () => t('Feet'),
  tail: () => t('Tail'),
  body: () => t('Body'),
  outline: () => t('Body outline'),
  'near-arm': () => t('Near arm'),
  'front-hands': () => t('Hands in front'),
  face: () => t('Face'),
  'chin-arm': () => t('Arm on the chin'),
};

export function layerLabel(id: LayerId, s: State): string {
  const [kind, name] = id.split(':');
  if (kind === 'part') return t('Gopher: {0}', (PART_LABEL as Record<string, () => string>)[name]?.() ?? name);
  if (kind === 'acc' && id.endsWith(BACK)) return t('{0} (back part)', ITEMS[name]?.label ?? name);
  if (kind === 'text') {
    const k = s.scene.texts.findIndex(t => t.id === Number(name));
    return t('Text {0} "{1}"', k + 1, (s.scene.texts[k]?.text ?? '').split('\n')[0].slice(0, 10));
  }
  if (kind === 'img') {
    const k = s.scene.images.findIndex(m => m.id === Number(name));
    return t('Image {0} "{1}"', k + 1, (s.scene.images[k]?.name ?? '').slice(0, 14));
  }
  if (kind === 'acc') return ITEMS[name]?.label ?? name;
  if (kind === 'fx') return t('Effect: {0}', EFFECTS[name]?.label ?? name);
  return id;
}

/** The Gopher's pieces (body parts and items) in default order (back → front) */
export const gopherLayers = (s: State): LayerId[] => pieceIds(s.gopher.view, s.gopher.pose, s.acc);

/** The layers currently in the picture, in default order (back → front) */
export function defaultOrder(s: State): LayerId[] {
  const fx = s.effects.filter(e => EFFECTS[e]).map(e => `fx:${e}`);
  const text = s.scene.texts.flatMap(t => (t.text.trim() ? [`text:${t.id}`] : []));
  const img = s.scene.images.map(m => `img:${m.id}`);
  return [...gopherLayers(s), ...img, ...fx, ...text];
}

/**
 * The actual drawing order (back → front).
 * Uses the user's order (s.order) if any; layers added later are inserted right after
 * the layer that precedes them in the default order (or at the very back if none)
 */
export function layerOrder(s: State): LayerId[] {
  return mergeOrder(defaultOrder(s), s.order);
}

/**
 * Reconcile the saved order (saved) with what currently exists (def). Removed entries are dropped;
 * entries added later are inserted right after the one preceding them in the default order (or at the very back if none)
 */
export function mergeOrder(def: string[], saved: string[] | null): string[] {
  if (!saved) return def;
  const present = new Set(def);
  const out = saved.filter(id => present.has(id));
  const seen = new Set(out);
  def.forEach((id, i) => {
    if (seen.has(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.indexOf(def[j]);
      if (k >= 0) { at = k + 1; break; }
    }
    out.splice(at, 0, id);
    seen.add(id);
  });
  return out;
}

/** Move a layer one step forward (+1) / back (-1). Use 'front' / 'back' to move it all the way */
export function moveLayer(order: LayerId[], id: LayerId, how: 1 | -1 | 'front' | 'back'): LayerId[] {
  const out = order.filter(x => x !== id);
  const i = order.indexOf(id);
  if (i < 0) return order;
  const at = how === 'front' ? out.length : how === 'back' ? 0 : Math.max(0, Math.min(out.length, i + how));
  out.splice(at, 0, id);
  return out;
}
