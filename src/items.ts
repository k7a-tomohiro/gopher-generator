// Worn items and held items
//
// draw returns a list of [slot, SVG]. Slots:
//   back    = behind the body (cape, backpack). In the back view it is drawn on top of the body
//   clothes = on the body (clothing fabric; automatically clipped to the curved body outline; the neck line is y=232)
//   chest   = on the body, not clipped (decorations such as buttons, ribbons and neckties that may extend past the outline)
//   face    = on the face (glasses, mustache)
//   hat     = on the head (hats)
//   hand    = held item. No arm is added; gopher.ts moves it to the pose's right-hand position so the gopher holds it
// tint = recolorable colors (tint[0] is the base color; the others change along with it as colors of the same family)
import type { ViewLayout } from './gopher';
import { CLOTHES } from './items/clothes';
import { FACE } from './items/face';
import { HAND } from './items/hand';
import { HATS } from './items/hats';
import { HEAD } from './items/head';
import { NECK } from './items/neck';

export type Slot = 'back' | 'clothes' | 'chest' | 'face' | 'hat' | 'hand';
export type Cat = 'hat' | 'head' | 'face' | 'clothes' | 'neck' | 'hand';
export type View = 'front' | 'three-quarter' | 'side' | 'back';

export interface ItemDef {
  label: string;
  cat: Cat;
  tint?: string[];
  /** Views this item can be shown in (omitted = all) */
  views?: View[];
  draw: (L: ViewLayout) => [Slot, string][];
  /** Held item: right-arm root and angle [x, y, rotation] assumed when this held item was drawn (used to align the hand position with the pose's right hand) */
  hand?: (L: ViewLayout) => [number, number, number];
  /** Held item: tucked under the arm (book, laptop). The arm is drawn in front of the held item (normally the held item is in front of the hand) */
  tucked?: boolean;
  /** Held item: hands held out in front of the body (e.g. PC work) are drawn in front of the held item (an open laptop with the hands on the keyboard) */
  handsOver?: boolean;
}

export const CATS: { id: Cat; label: string; single: boolean }[] = [
  { id: 'hat', label: 'Hats', single: true },
  { id: 'head', label: 'Head accessories', single: false },
  { id: 'face', label: 'Face', single: false },
  { id: 'clothes', label: 'Clothes', single: true },
  { id: 'neck', label: 'Neck & outerwear', single: false },
  { id: 'hand', label: 'Held items', single: true },
];

/** Center of scaling and rotation (gopher coordinates) */
export const CAT_ANCHOR: Record<Cat, [number, number]> = {
  hat: [200, 20], head: [200, 60], face: [200, 140], clothes: [200, 320], neck: [200, 240], hand: [362, 250],
};

export const ITEMS: Record<string, ItemDef> = { ...HATS, ...HEAD, ...FACE, ...CLOTHES, ...NECK, ...HAND };

/** Stacking order (among items in the same slot): clothes -> neck -> face -> hat -> head accessories -> held item */
const CAT_ORDER: Cat[] = ['clothes', 'neck', 'face', 'hat', 'head', 'hand'];
export const sortItems = (names: string[]) =>
  names.filter(n => ITEMS[n]).sort((a, b) => CAT_ORDER.indexOf(ITEMS[a].cat) - CAT_ORDER.indexOf(ITEMS[b].cat));
