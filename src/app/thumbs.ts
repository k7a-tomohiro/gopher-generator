// Thumbnails for options.
//   thumb()      … thumbnail with the Gopher drawn (view, pose, expression)
//   itemThumb()  … only the worn / held item (no Gopher)
//   fxThumb()    … only the effect
// Thumbnails that look the same are not redrawn (cached).
import { EFFECTS } from '../effects';
import { render, toCanvas } from '../figure';
import { viewLayout } from '../gopher';
import { ITEMS } from '../items';
import { paint, retint, uid } from '../shapes';
import { DEFAULT_STATE, type State } from '../state';
import { el } from '../svg';
import { S } from './context';

type Box = { x: number; y: number; width: number; height: number };

/* ---------- Measuring shapes ---------- */
// getBBox only works on elements in the document, so keep one hidden SVG around
let measurer: SVGSVGElement | null = null;

/** Bounds drawn by an SVG markup string (gopher coordinates). prepare can remove elements before measuring */
export function measureMarkup(markup: string, prepare?: (root: SVGSVGElement) => void): Box {
  if (!measurer) {
    measurer = el('svg', { width: 0, height: 0, style: 'position:absolute;left:-9999px;top:0;visibility:hidden', 'aria-hidden': 'true' });
    document.body.append(measurer);
  }
  measurer.innerHTML = markup;
  prepare?.(measurer);
  const b = measurer.getBBox();
  measurer.replaceChildren();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

/* ---------- Cache ---------- */
const cache = new Map<string, SVGSVGElement>();
const MAX_CACHE = 800;

function cached(key: string, draw: (svg: SVGSVGElement) => void): SVGSVGElement {
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > MAX_CACHE) cache.clear();
  const svg = el('svg', { class: 'thumb', 'aria-hidden': 'true' });
  cache.set(key, svg);
  draw(svg);
  return svg;
}

/* ---------- Gopher thumbnails ---------- */

/** State for thumbnails. Settings from other tabs (items, pose, etc.) are not carried over; only the body colors match the current ones */
export function thumbState(mut: (s: State) => void): State {
  const s = structuredClone(DEFAULT_STATE);
  const g = S().gopher;
  s.gopher = { ...s.gopher, body: g.body, skin: g.skin, line: g.line, cheekColor: g.cheekColor };
  s.scene = { ...s.scene, bg: 'none', texts: [], shadow: false, size: '1:1', zoom: 1, x: 0, y: 0 };
  mut(s);
  return s;
}

/** Area shown in the thumbnail (center x, y and side length in gopher coordinates) */
export type Focus = 'face' | 'body';
const FOCUS: Record<Focus, [number, number, number]> = {
  face: [200, 140, 310],
  body: [200, 220, 600],
};

/** ns = per-list namespace (different lists use separate elements even for identical thumbnails, since an element can only be in one place) */
export function thumb(s: State, focus: Focus, ns = ''): SVGSVGElement {
  return cached(ns + focus + JSON.stringify(s), svg => {
    const L = render(svg, s, { gopherOnly: true });
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    const [cx, cy, side] = FOCUS[focus];
    const [x, y] = toCanvas(L, cx - side / 2, cy - side / 2);
    svg.setAttribute('viewBox', `${x} ${y} ${side * L.k} ${side * L.k}`);
  });
}

/* ---------- Item-only and effect-only thumbnails ---------- */

const palette = () => ({ body: S().gopher.body, skin: S().gopher.skin, line: S().gopher.line });

/** Set a square viewBox that fits the contents. clipTo = anything outside this area is clipped away (clothes) */
function fitThumb(svg: SVGSVGElement, markup: string, clipTo?: Box) {
  let b = measureMarkup(markup);
  if (clipTo) {
    const x0 = Math.max(b.x, clipTo.x), y0 = Math.max(b.y, clipTo.y);
    const x1 = Math.min(b.x + b.width, clipTo.x + clipTo.width), y1 = Math.min(b.y + b.height, clipTo.y + clipTo.height);
    if (x1 > x0 && y1 > y0) b = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }
  const side = Math.max(b.width, b.height, 40) * 1.12;
  svg.setAttribute('viewBox', `${b.x + b.width / 2 - side / 2} ${b.y + b.height / 2 - side / 2} ${side} ${side}`);
  svg.innerHTML = markup;
}

/** Stacking order of drawing slots (Slot in items.ts) */
const SLOT_ORDER = ['back', 'clothes', 'chest', 'face', 'hat', 'hand'];

/** Thumbnail of just a worn / held item (selected items in their current color, others in the original color) */
export function itemThumb(name: string): SVGSVGElement {
  const def = ITEMS[name];
  const color = S().acc.includes(name) ? S().colors[`acc:${name}`] : undefined;
  const view = def.views && !def.views.includes('front') ? def.views[0] : 'front';
  return cached(`item:${name}:${color ?? ''}:${JSON.stringify(palette())}`, svg => {
    const L = viewLayout(view);
    const pieces = def.draw(L);
    // Clip clothing fabric to the body shape (the body itself is not drawn)
    const clip = uid('tclip');
    const body = pieces.filter(([sl]) => sl !== 'hand').sort((a, b) => SLOT_ORDER.indexOf(a[0]) - SLOT_ORDER.indexOf(b[0]))
      .map(([sl, svgs]) => (sl === 'clothes' ? `<g clip-path="url(#${clip})">${svgs}</g>` : svgs)).join('');
    const hand = pieces.filter(([sl]) => sl === 'hand').map(([, svgs]) => svgs).join('');
    const markup = paint(retint(`<defs><clipPath id="${clip}"><path d="${L.body}"/></clipPath></defs>${body}${hand}`, def.tint, color), palette());
    // Measure clothes within the body outline
    const clipTo = pieces.some(([sl]) => sl === 'clothes') ? measureMarkup(`<path d="${L.body}"/>`) : undefined;
    fitThumb(svg, markup, clipTo);
  });
}

/** Thumbnail of just an effect */
export function fxThumb(name: string): SVGSVGElement {
  const def = EFFECTS[name];
  const color = S().effects.includes(name) ? S().colors[`fx:${name}`] : undefined;
  return cached(`fx:${name}:${color ?? ''}:${S().gopher.line}`, svg => {
    fitThumb(svg, paint(retint(def.draw(), def.tint, color), palette()));
  });
}
