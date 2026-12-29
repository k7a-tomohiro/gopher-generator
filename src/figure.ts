// Placement on and drawing to the canvas: background -> shadow -> layers (gopher, effects, text)
import { assetUrl } from './assets';
import { t } from './i18n';
import { EFFECTS } from './effects';
import { gopherPieces, itemGroup, type Piece } from './gopher';
import { ITEMS } from './items';
import { gopherLayers, isFigure, layerOrder, mergeOrder } from './layers';
import { paint, retint, normHex, uid } from './shapes';
import { NO_OFFSET, POS_LIMIT, TEXT_SLOTS, ZOOM_RANGE, type ImageItem, type State, type TextItem } from './state';
import { el, shade, type Pt, moveTransform, type Move } from './svg';

/* ---------- Canvas shape ----------
   rw:rh = aspect ratio. w x h = size of the drawing coordinates (the short side is normalized to 400; scaled to any px on export) */
export interface Shape { rw: number; rh: number; label: string; w: number; h: number }
const shape = (rw: number, rh: number, label: string, short = 400): Shape => {
  const k = short / Math.min(rw, rh);
  return { rw, rh, label, w: rw * k, h: rh * k };
};
export const SHAPES: Record<string, Shape> = {
  '1:1': shape(1, 1, t('Square 1:1')),
  '4:3': shape(4, 3, t('Landscape 4:3')),
  '3:4': shape(3, 4, t('Portrait 3:4')),
  '3:2': shape(3, 2, t('Landscape 3:2')),
  '2:3': shape(2, 3, t('Portrait 2:3')),
  '16:9': shape(16, 9, t('Wide 16:9')),
  '9:16': shape(9, 16, t('Tall 9:16')),
  '1.91:1': shape(1.91, 1, t('Social share 1.91:1')),
};
export const shapeOf = (key: string) => SHAPES[key] ?? SHAPES['1:1'];

/** Height in gopher coordinates treated as the feet. This point (x = 200) is placed toward the bottom of the canvas */
export const GROUND = 470;

export interface Layout {
  w: number;
  h: number;
  ox: number; // x of the feet (screen coordinates)
  oy: number; // y of the feet (screen coordinates)
  k: number; // scale (gopher coordinates -> screen)
}

/** Decides where and how large the gopher is placed on screen */
export function layout(s: State): Layout {
  const size = shapeOf(s.scene.size);
  // Fit the height including hats (≈ 530). On tall canvases, also limit by width so it does not overflow sideways
  const k = Math.min((size.h * 0.74) / 480, (size.w * 0.8) / 340) * s.scene.zoom;
  return {
    w: size.w,
    h: size.h,
    ox: size.w / 2 + (s.scene.x / 100) * size.w,
    oy: size.h * 0.93 + (s.scene.y / 100) * size.h,
    k,
  };
}
/** Gopher coordinates -> screen coordinates */
export const toCanvas = (L: Layout, x: number, y: number): Pt => [L.ox + (x - 200) * L.k, L.oy + (y - GROUND) * L.k];
const figTransform = (L: Layout) => `translate(${L.ox},${L.oy}) scale(${L.k}) translate(-200,${-GROUND})`;

/* ---------- Color ---------- */
/** Original colors of an item/effect (undefined if it cannot be recolored) */
function tintOf(id: string): string[] | undefined {
  const [kind, name] = id.split(':');
  if (kind === 'acc') return ITEMS[name]?.tint;
  if (kind === 'fx') return EFFECTS[name]?.tint;
  return undefined;
}
export const usesColor = (id: string) => !!tintOf(id)?.length;
/** Current colors (the original colors if none have been chosen) */
export function colorOf(s: State, id: string): string {
  return s.colors[id] ?? normHex(tintOf(id)?.[0] ?? '#888888');
}

/* ---------- Drawing ---------- */
export interface RenderOpts {
  /** Draws only the gopher (no background, shadow, text, or effects). For thumbnails */
  gopherOnly?: boolean;
}

/** Text typeface */
const FONTS: Record<string, string> = {
  mono: "'SF Mono', Menlo, Consolas, 'Roboto Mono', 'Noto Sans Mono', monospace",
  serif: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif', Georgia, serif",
};
const TEXT_FONT = "'Hiragino Maru Gothic ProN', 'Hiragino Sans', 'Yu Gothic', 'Meiryo', system-ui, sans-serif";
let measureCtx: CanvasRenderingContext2D | null = null;
function lineWidth(line: string, fs: number, font = TEXT_FONT): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return line.length * fs;
  measureCtx.font = `900 ${fs}px ${font}`;
  return measureCtx.measureText(line).width;
}

/** Position of a text block (screen coordinates). Initial placement: 1st = bottom, 2nd = top, 3rd and later = in between */
function textBlock(L: { w: number; h: number }, t: TextItem, i: number) {
  const lines = t.text.split('\n');
  const fs = t.size, lh = fs * 1.15, blockH = lh * lines.length;
  const pad = fs * 0.3;
  const top = i === 0 ? L.h - pad - blockH : i === 1 ? pad : L.h * (0.2 + ((i - 2) * 0.6) / Math.max(1, TEXT_SLOTS - 3)) - blockH / 2;
  const y0 = top + lh / 2;
  const cx = L.w / 2;
  const font = FONTS[t.font] ?? TEXT_FONT;
  const wmax = Math.max(...lines.map(ln => lineWidth(ln, fs, font)));
  const half = t.align === 'center' ? 0 : wmax / 2;
  const x = t.align === 'left' ? cx - half : t.align === 'right' ? cx + half : cx;
  const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
  return { lines, fs, lh, y0, x, anchor, font, wmax, blockH, top, center: [cx, top + blockH / 2] as Pt };
}

const moveT = (o: Move | undefined, anchor: Pt) => (o ? moveTransform(o, anchor) : '');

/** The Gopher's pieces (body parts and items), painted, keyed by layer ID */
function gopherParts(s: State, withOffsets: boolean): { defs: string; byId: Map<string, Piece> } {
  const g = s.gopher;
  const { defs, pieces } = gopherPieces({
    expr: g.expr, view: g.view, pose: g.pose, items: s.acc, flip: g.flip,
    cheek: g.cheek, cheekColor: g.cheekColor,
    wrapItem: (name, svg) => itemGroup(name, retint(svg, ITEMS[name].tint, s.colors[`acc:${name}`]), withOffsets ? s.offsets[`acc:${name}`] : undefined),
  });
  const colors = { body: g.body, skin: g.skin, line: g.line };
  return { defs, byId: new Map(pieces.map(p => [p.id, { id: p.id, svg: paint(p.svg, colors) }])) };
}

/** SVG string of the gopher itself (including worn items), its pieces stacked in the user's order */
export function gopherMarkup(s: State, withOffsets = true): string {
  const { defs, byId } = gopherParts(s, withOffsets);
  const order = mergeOrder(gopherLayers(s), layerOrder(s).filter(id => byId.has(id)));
  return defs + order.map(id => byId.get(id)?.svg ?? '').join('');
}

export function render(svg: SVGSVGElement, s: State, opts: RenderOpts = {}): Layout {
  const L = layout(s);
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
  svg.setAttribute('width', String(L.w));
  svg.setAttribute('height', String(L.h));
  if (!opts.gopherOnly) drawBackground(svg, L, s);

  // Shadow (under the feet)
  if (s.scene.shadow && !opts.gopherOnly) {
    const pose = s.gopher.pose;
    const shrink = pose === 'jump' ? 0.8 : 1;
    const [cx, cy] = toCanvas(L, 200, pose === 'sit' ? 482 : 472);
    el('ellipse', { cx, cy, rx: 108 * L.k * shrink, ry: 12 * L.k * shrink, fill: '#000', opacity: 0.12 }, svg);
  }

  const gopher = gopherParts(s, !opts.gopherOnly);
  const order = layerOrder(s).filter(id => !opts.gopherOnly || gopher.byId.has(id));
  const figT = figTransform(L);
  // Sticker outline: group everything except the background and shadow, and add an outline around the outside
  const content = s.scene.outline > 0 && !opts.gopherOnly ? outlined(svg, L, s) : svg;
  el('defs', {}, content).innerHTML = gopher.defs;
  for (const id of order) {
    const piece = gopher.byId.get(id);
    if (piece) {
      // Parts of the body carry their layer ID; item pieces are marked inside (itemGroup) with the item's ID, and data-piece names the piece
      const g = el('g', isFigure(id) ? { 'data-layer': id, transform: figT } : { 'data-piece': id, transform: figT }, content);
      g.innerHTML = piece.svg;
      continue;
    }
    const [kind, name] = id.split(':');
    if (kind === 'fx') {
      const def = EFFECTS[name];
      if (!def) continue;
      const flip = def.mirror && s.gopher.flip;
      const anchor: Pt = flip ? [400 - def.anchor[0], def.anchor[1]] : def.anchor;
      const g = el('g', { 'data-layer': id, transform: figT + moveT(s.offsets[id], anchor) }, content);
      const fx = paint(retint(def.draw(), def.tint, s.colors[id]), { body: s.gopher.body, skin: s.gopher.skin, line: s.gopher.line });
      g.innerHTML = flip ? `<g transform="translate(400,0) scale(-1,1)">${fx}</g>` : fx;
      continue;
    }
    if (kind === 'img') {
      const m = s.scene.images.find(x => x.id === Number(name));
      const href = m && assetUrl(m.asset);
      if (!m || !href) continue;
      const b = imageBox(L, m);
      const g = el('g', { 'data-layer': id, transform: moveT(s.offsets[id] ?? NO_OFFSET, [b.x + b.w / 2, b.y + b.h / 2]).trim() || undefined }, content);
      el('image', { href, x: b.x, y: b.y, width: b.w, height: b.h, preserveAspectRatio: 'xMidYMid meet' }, g);
      continue;
    }
    if (kind === 'text') {
      const t = s.scene.texts.find(x => x.id === Number(name));
      if (!t || !t.text.trim()) continue;
      const tb = textBlock(L, t, t.id);
      const g = el('g', { 'data-layer': id, transform: moveT(s.offsets[id] ?? NO_OFFSET, tb.center).trim() || undefined }, content);
      drawText(g, L, t, t.id);
    }
  }
  return L;
}

/** Group that adds an outline (fills the outward-expanded shape and slightly rounds the corners) */
function outlined(svg: SVGSVGElement, L: Layout, s: State): SVGGElement {
  const id = uid('stk');
  const r = (s.scene.outline * Math.min(L.w, L.h)) / 400;
  const defs = el('defs', {}, svg);
  defs.innerHTML = `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">`
    + `<feMorphology in="SourceAlpha" operator="dilate" radius="${r.toFixed(2)}" result="d"/>`
    + `<feGaussianBlur in="d" stdDeviation="${(r * 0.3).toFixed(2)}" result="b"/>`
    + `<feComponentTransfer in="b" result="m"><feFuncA type="linear" slope="6" intercept="-2"/></feComponentTransfer>`
    + `<feFlood flood-color="${s.scene.outlineColor}"/><feComposite in2="m" operator="in" result="o"/>`
    + `<feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  return el('g', { filter: `url(#${id})` }, svg) as SVGGElement;
}

/** How many screen px one coordinate unit of the layer corresponds to */
export const layerUnit = (L: Layout, id: string) => (id.startsWith('text:') || id.startsWith('img:') ? 1 : L.k);

/** Initial placement of an added image (screen coordinates). Its long side is 40% of the canvas's short side, offset slightly per index */
export function imageBox(L: { w: number; h: number }, m: Pick<ImageItem, 'id' | 'w' | 'h'>) {
  const side = Math.min(L.w, L.h) * 0.4, k = side / Math.max(m.w, m.h);
  const w = m.w * k, h = m.h * k;
  const d = (m.id % 5) * Math.min(L.w, L.h) * 0.04;
  return { x: L.w / 2 - w / 2 + d, y: L.h / 2 - h / 2 + d, w, h };
}

function drawBackground(svg: SVGSVGElement, L: Layout, s: State) {
  if (s.scene.bg === 'color') el('rect', { width: L.w, height: L.h, fill: s.scene.bgColor }, svg);
  if (s.scene.bg === 'dots') {
    const defs = el('defs', {}, svg);
    const pat = el('pattern', { id: 'bgdots', width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { width: 24, height: 24, fill: s.scene.bgColor }, pat);
    el('circle', { cx: 6, cy: 6, r: 3, fill: shade(s.scene.bgColor, -0.1) }, pat);
    el('circle', { cx: 18, cy: 18, r: 3, fill: shade(s.scene.bgColor, -0.1) }, pat);
    el('rect', { width: L.w, height: L.h, fill: 'url(#bgdots)' }, svg);
  }
  if (s.scene.bg === 'rays') {
    el('rect', { width: L.w, height: L.h, fill: s.scene.bgColor }, svg);
    const cx = L.w / 2, cy = L.h / 2, R = Math.hypot(L.w, L.h);
    const g = el('g', { fill: shade(s.scene.bgColor, -0.08) }, svg);
    for (let i = 0; i < 16; i++) {
      const a1 = (i * 2 * Math.PI) / 16, a2 = ((i * 2 + 1) * Math.PI) / 16;
      el('path', { d: `M${cx},${cy} L${cx + Math.cos(a1) * R},${cy + Math.sin(a1) * R} L${cx + Math.cos(a2) * R},${cy + Math.sin(a2) * R}Z` }, g);
    }
  }
}

function drawText(g: SVGGElement, L: Layout, tx: TextItem, i: number) {
  const { lines, fs, lh, y0, x, anchor, font, wmax, blockH, top } = textBlock(L, tx, i);
  const style = tx.style ?? 'outline';
  // Speech bubble / banner: draw a box around the text
  if (style === 'bubble' || style === 'label') {
    const padX = fs * 0.5, padY = fs * 0.28;
    const x0 = (anchor === 'start' ? x : anchor === 'end' ? x - wmax : x - wmax / 2) - padX;
    const w = wmax + padX * 2, y1 = top - padY, h = blockH + padY * 2;
    if (style === 'bubble') {
      const cx = x0 + w / 2, by = y1 + h, tw = Math.min(fs * 0.7, w * 0.3);
      // Join the rounded box and the tail into one path (so no seam line shows)
      const r = Math.min(fs * 0.55, h / 2);
      const d = `M${x0 + r},${y1} H${x0 + w - r} Q${x0 + w},${y1} ${x0 + w},${y1 + r} V${by - r} Q${x0 + w},${by} ${x0 + w - r},${by}`
        + ` H${cx + tw * 0.2} L${cx - tw * 0.35},${by + fs * 0.6} L${cx - tw * 0.6},${by} H${x0 + r} Q${x0},${by} ${x0},${by - r} V${y1 + r} Q${x0},${y1} ${x0 + r},${y1} Z`;
      el('path', { d, fill: '#fff', stroke: '#1a1a1a', 'stroke-width': Math.max(2, fs * 0.09), 'stroke-linejoin': 'round' }, g);
    } else {
      el('rect', { x: x0, y: y1, width: w, height: h, rx: fs * 0.22, fill: tx.color }, g);
    }
  }
  const t = el('text', {
    x,
    'text-anchor': anchor,
    'dominant-baseline': 'central',
    'font-size': fs,
    'font-weight': 900,
    'font-family': font,
    fill: style === 'label' ? labelInk(tx.color) : tx.color,
    ...(style === 'outline' ? { stroke: '#fff', 'stroke-width': fs * 0.18, 'stroke-linejoin': 'round', 'paint-order': 'stroke' } : {}),
  }, g);
  lines.forEach((ln, k) => {
    const sp = el('tspan', { x, y: y0 + k * lh }, t);
    sp.textContent = ln;
  });
}

/** Text color readable on the banner color (black on light banners, white on dark ones) */
function labelInk(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#1a1a1a' : '#ffffff';
}

/** Framing: full body, bust, or face close-up. Decides the size and vertical position to fit the canvas shape */
export type Framing = 'full' | 'bust' | 'face';
const FRAMES: Record<Exclude<Framing, 'full'>, { top: number; bottom: number; width: number }> = {
  bust: { top: -30, bottom: 340, width: 330 },
  face: { top: -30, bottom: 240, width: 300 },
};
export function framing(s: State, kind: Framing): { zoom: number; x: number; y: number } {
  if (kind === 'full') return { zoom: 1, x: 0, y: 0 };
  const size = shapeOf(s.scene.size), f = FRAMES[kind];
  const k0 = Math.min((size.h * 0.74) / 480, (size.w * 0.8) / 340);
  const k = Math.min((0.94 * size.h) / (f.bottom - f.top), (0.94 * size.w) / f.width);
  const zoom = Math.min(ZOOM_RANGE[1], Math.max(ZOOM_RANGE[0], k / k0));
  const kk = k0 * zoom, cy = (f.top + f.bottom) / 2;
  const oy = size.h / 2 - (cy - GROUND) * kk;
  const y = ((oy - size.h * 0.93) / size.h) * 100;
  return { zoom: Math.round(zoom * 100) / 100, x: 0, y: Math.round(Math.max(-POS_LIMIT, Math.min(POS_LIMIT, y)) * 10) / 10 };
}
