// The dress-up state (plain JSON throughout; used as-is for saving, undo and sharing)
import { isAssetId } from './assets';
import type { CheekMode, View } from './gopher';

/** How far an item etc. has been moved. x / y = shift (gopher coordinates), s = scale factor, r = rotation (degrees),
 *  f = mirrored left-right (around the same center as scaling and rotation) */
export interface Offset {
  x: number;
  y: number;
  s: number;
  r: number;
  f: boolean;
}
export const NO_OFFSET: Offset = { x: 0, y: 0, s: 1, r: 0, f: false };
export const OFFSET_LIMITS = { x: 1200, y: 1200, s: [0.2, 6], r: 180 } as const;

export interface State {
  gopher: {
    view: View;
    flip: boolean; // facing left
    pose: string;
    expr: string;
    cheek: CheekMode;
    cheekColor: string;
    body: string; // body color
    skin: string; // muzzle / hands / feet color
    line: string; // line / pupil / nose color
  };
  /** Worn and held items (keys of items.ts) */
  acc: string[];
  effects: string[];
  /** Per-item colors (key = layer ID: acc:<name> / fx:<name>). Missing = the original color */
  colors: Record<string, string>;
  /** Per-layer offsets (key = layer ID; see layers.ts) */
  offsets: Record<string, Offset>;
  /** Stacking order of every layer (Gopher parts, items, effects, text, images) as rearranged by the user (back → front).
   *  null = default order. See layers.ts */
  order: string[] | null;
  scene: {
    size: string; // canvas shape (key of SHAPES in figure.ts)
    bg: 'none' | 'color' | 'dots' | 'rays';
    bgColor: string;
    shadow: boolean;
    zoom: number; // 1 = actual size (ZOOM_RANGE)
    x: number; // horizontal position (% of canvas width)
    y: number; // vertical position (% of canvas height; positive = down)
    texts: TextItem[];
    /** Sticker outline width (0 = none; px per 400 of the canvas's short side) and color. Not applied to the background or shadow */
    outline: number;
    outlineColor: string;
    /** Images added by the user (contents live in assets.ts; only IDs are kept here) */
    images: ImageItem[];
  };
}
export type TextAlign = 'left' | 'center' | 'right';
export interface TextItem {
  /** Number in 0..TEXT_SLOTS-1. Used for the layer ID (text:<n>) and the initial placement */
  id: number;
  text: string;
  color: string;
  size: number; // px
  align: TextAlign;
  /** outline = white outline / plain = no outline / bubble = speech bubble / label = white text on a colored band */
  style: TextStyle;
  font: TextFont;
}
export type TextStyle = 'outline' | 'plain' | 'bubble' | 'label';
export type TextFont = 'round' | 'mono' | 'serif';
export const TEXT_SLOTS = 10;

export interface ImageItem {
  /** Number in 0..IMAGE_SLOTS-1. Used for the layer ID (img:<n>) and the initial placement */
  id: number;
  /** Asset ID of the image contents (assets.ts) */
  asset: string;
  name: string;
  /** Original width/height (used for the aspect ratio) */
  w: number;
  h: number;
}
export const IMAGE_SLOTS = 10;
export function freeImageId(images: ImageItem[]): number | null {
  for (let i = 0; i < IMAGE_SLOTS; i++) if (!images.some(m => m.id === i)) return i;
  return null;
}
export const TEXT_SIZE_RANGE = [16, 80] as const;
export const BLANK_TEXT: Omit<TextItem, 'id'> = { text: '', color: '#1a1a1a', size: 40, align: 'center', style: 'outline', font: 'round' };
export function freeTextId(texts: TextItem[]): number | null {
  for (let i = 0; i < TEXT_SLOTS; i++) if (!texts.some(t => t.id === i)) return i;
  return null;
}

/** Body color variations (docs/gopher-design.md) */
export const BODY_COLORS = [
  { value: '#6ad7e5', label: 'Go Blue' },
  { value: '#c9a98a', label: 'Classic Brown' },
  { value: '#3a55b4', label: 'Navy' },
  { value: '#9aa3a0', label: 'Gray' },
  { value: '#f7a8c4', label: 'Pink' },
];

export const VIEWS: { value: View; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'three-quarter', label: 'Three-quarter' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
];

/**
 * Poses (POSE_DEFS in gopher.ts). views = views the pose can be drawn in (the first is the default view).
 * expr = expression used by "also change the expression to match the pose". Neither expressions nor poses carry effects (symbols are added as effects)
 */
export const POSES: { value: string; label: string; views: View[]; expr?: string }[] = [
  { value: 'stand', label: 'Stand', views: ['front', 'three-quarter', 'side', 'back'] },
  { value: 'wave', label: 'Wave', views: ['front', 'three-quarter', 'side', 'back'], expr: 'happy' },
  { value: 'banzai', label: 'Hooray', views: ['front', 'three-quarter', 'back'], expr: 'happy' },
  { value: 'jump', label: 'Jump', views: ['front', 'three-quarter'], expr: 'happy' },
  { value: 'run', label: 'Run', views: ['three-quarter'], expr: 'surprised' },
  { value: 'sit', label: 'Sit', views: ['front'], expr: 'sleepy' },
  { value: 'tilt', label: 'Head tilt', views: ['front', 'three-quarter'], expr: 'normal' },
  { value: 'chin', label: 'Hand on chin', views: ['front'], expr: 'lookup' },
  { value: 'gaze', label: 'Look up', views: ['three-quarter', 'front'], expr: 'gazeup' },
  { value: 'point', label: 'Point', views: ['front', 'three-quarter'], expr: 'wink' },
  { value: 'cheer', label: 'Fist pump', views: ['front', 'three-quarter'], expr: 'happy' },
  { value: 'dance', label: 'Dance', views: ['front'], expr: 'happy' },
  { value: 'shrug', label: 'Shrug', views: ['front'], expr: 'jito' },
  { value: 'shy', label: 'Fidgeting', views: ['front', 'three-quarter'], expr: 'lookaway' },
  { value: 'bow', label: 'Bow', views: ['side', 'three-quarter'], expr: 'happy' },
  { value: 'walk', label: 'Walk', views: ['three-quarter', 'side'] },
  { value: 'clap', label: 'Clap', views: ['front', 'three-quarter'], expr: 'happy' },
  { value: 'pray', label: 'Please', views: ['front', 'three-quarter'], expr: 'teary' },
  { value: 'raise', label: 'Raise hand', views: ['front', 'three-quarter', 'back'], expr: 'excited' },
  { value: 'present', label: 'Explaining', views: ['front', 'three-quarter'], expr: 'happy' },
  { value: 'typing', label: 'Working on PC', views: ['front', 'three-quarter'], expr: 'determined' },
];
export const poseOf = (v: string) => POSES.find(p => p.value === v) ?? POSES[0];
export const poseFits = (pose: string, view: View) => poseOf(pose).views.includes(view);

export const DEFAULT_STATE: State = {
  gopher: {
    view: 'front', flip: false, pose: 'stand', expr: 'normal',
    cheek: 'auto', cheekColor: '#ff7fa3',
    body: '#6ad7e5', skin: '#f6d2a2', line: '#1a1a1a',
  },
  acc: [],
  effects: [],
  colors: {},
  offsets: {},
  order: null,
  scene: {
    size: '1:1',
    bg: 'none',
    bgColor: '#e3f7fa',
    shadow: true,
    zoom: 1,
    x: 0,
    y: 0,
    texts: [{ id: 0, ...BLANK_TEXT }],
    images: [],
    outline: 0,
    outlineColor: '#ffffff',
  },
};

/** Range of the Gopher's position (%). It may stick out of the canvas a little */
export const POS_LIMIT = 160;
/** Range of the Gopher's size (up to a close-up of the face) */
export const ZOOM_RANGE = [0.4, 3.2] as const;
export const OUTLINE_MAX = 16;

/** Bring saved data into the current shape.
 *  Loaded files, share links and browser-saved data are untrusted, so every type and range is checked one by one.
 *  Invalid or missing values fall back to defaults */
export function normalize(raw: unknown): State {
  const b = structuredClone(DEFAULT_STATE);
  const r = obj(raw);
  const g = obj(r.gopher), scene = obj(r.scene);
  const view = oneOf(g.view, ['front', 'three-quarter', 'side', 'back'] as const, b.gopher.view);
  let pose = oneOf(g.pose, POSES.map(p => p.value), b.gopher.pose);
  if (!poseFits(pose, view)) pose = 'stand';
  return {
    gopher: {
      view,
      flip: bool(g.flip, b.gopher.flip),
      pose,
      expr: str(g.expr, b.gopher.expr, 20),
      cheek: oneOf(g.cheek, ['auto', 'on', 'off'] as const, b.gopher.cheek),
      cheekColor: color(g.cheekColor, b.gopher.cheekColor),
      body: color(g.body, b.gopher.body),
      skin: color(g.skin, b.gopher.skin),
      line: color(g.line, b.gopher.line),
    },
    acc: list(r.acc, 40),
    effects: list(r.effects, 40),
    colors: itemColors(r.colors),
    offsets: offsets(r.offsets),
    order: Array.isArray(r.order) ? list(r.order, 300, 60) : null,
    scene: {
      size: str(scene.size, b.scene.size, 20),
      bg: oneOf(scene.bg, ['none', 'color', 'dots', 'rays'] as const, b.scene.bg),
      bgColor: color(scene.bgColor, b.scene.bgColor),
      shadow: bool(scene.shadow, b.scene.shadow),
      zoom: num(scene.zoom, b.scene.zoom, ...ZOOM_RANGE),
      x: num(scene.x, b.scene.x, -POS_LIMIT, POS_LIMIT),
      y: num(scene.y, b.scene.y, -POS_LIMIT, POS_LIMIT),
      texts: texts(scene),
      images: images(scene),
      outline: num(scene.outline, b.scene.outline, 0, OUTLINE_MAX),
      outlineColor: color(scene.outlineColor, b.scene.outlineColor),
    },
  };
}

/* ---------- Value validators ---------- */
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown, d: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const str = (v: unknown, d: string, maxLen: number) => (typeof v === 'string' ? v.slice(0, maxLen) : d);
const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const list = (v: unknown, max: number, maxLen = 30) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= maxLen))].slice(0, max) : [];
function itemColors(v: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(obj(v))
    .filter(([k, c]) => /^(acc|fx):/.test(k) && k.length <= 40 && color(c, '') !== '')
    .slice(0, 200)
    .map(([k, c]) => [k, color(c, '')]));
}
function images(scene: Obj): ImageItem[] {
  const raw = Array.isArray(scene.images) ? scene.images : [];
  const out: ImageItem[] = [];
  raw.slice(0, IMAGE_SLOTS).forEach(v => {
    const m = obj(v);
    const id = Number.isInteger(m.id) && (m.id as number) >= 0 && (m.id as number) < IMAGE_SLOTS && !out.some(o => o.id === m.id) ? (m.id as number) : freeImageId(out);
    if (id === null || !isAssetId(m.asset)) return;
    out.push({ id, asset: m.asset, name: str(m.name, 'image', 40), w: num(m.w, 300, 1, 100000), h: num(m.h, 300, 1, 100000) });
  });
  return out;
}
function texts(scene: Obj): TextItem[] {
  const raw = Array.isArray(scene.texts) ? scene.texts : [];
  const out: TextItem[] = [];
  raw.slice(0, TEXT_SLOTS).forEach((v, i) => {
    const t = obj(v);
    let id = Number.isInteger(t.id) && (t.id as number) >= 0 && (t.id as number) < TEXT_SLOTS ? (t.id as number) : i;
    if (out.some(o => o.id === id)) id = freeTextId(out) ?? -1;
    if (id < 0) return;
    out.push({
      id,
      text: str(t.text, BLANK_TEXT.text, 60),
      color: color(t.color, BLANK_TEXT.color),
      size: num(t.size, BLANK_TEXT.size, ...TEXT_SIZE_RANGE),
      align: oneOf(t.align, ['left', 'center', 'right'] as const, BLANK_TEXT.align),
      style: oneOf(t.style, ['outline', 'plain', 'bubble', 'label'] as const, BLANK_TEXT.style),
      font: oneOf(t.font, ['round', 'mono', 'serif'] as const, BLANK_TEXT.font),
    });
  });
  return out;
}
function offsets(v: unknown): Record<string, Offset> {
  const out: Record<string, Offset> = {};
  Object.entries(obj(v)).slice(0, 200).forEach(([k, raw]) => {
    if (k.length > 30) return;
    const o = obj(raw), L = OFFSET_LIMITS;
    out[k] = { x: num(o.x, 0, -L.x, L.x), y: num(o.y, 0, -L.y, L.y), s: num(o.s, 1, L.s[0], L.s[1]), r: num(o.r, 0, -L.r, L.r), f: bool(o.f, false) };
  });
  return out;
}

/** State store with undo/redo */
export class Store {
  state: State;
  private past: string[] = [];
  private future: string[] = [];
  private listeners: (() => void)[] = [];
  private lastCommit = 0;

  constructor(initial: State) {
    this.state = initial;
  }

  subscribe(fn: () => void) {
    this.listeners.push(fn);
  }

  /** Asset IDs referenced by the undo/redo history (kept out of cleanup so images are still there after an undo) */
  assetRefs(): string[] {
    const ids = new Set<string>();
    for (const j of [...this.past, ...this.future]) for (const m of j.matchAll(/"asset":"(a[0-9a-f]{12})"/g)) ids.add(m[1]);
    return [...ids];
  }

  /** Change the state. merge = true coalesces continuous operations (sliders, drags) into one undo step.
   *  merge = 'start' always starts a new undo step, then coalesces the following merge = true changes into it (for the start of a drag) */
  update(fn: (s: State) => void, merge: boolean | 'start' = false) {
    const now = Date.now();
    if (merge !== true || now - this.lastCommit > 600) {
      this.past.push(JSON.stringify(this.state));
      if (this.past.length > 100) this.past.shift();
      this.future = [];
    }
    this.lastCommit = merge ? now : 0;
    fn(this.state);
    this.emit();
  }

  replace(s: State) {
    this.update(st => Object.assign(st, structuredClone(s)));
  }

  undo() {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(JSON.stringify(this.state));
    this.state = JSON.parse(prev);
    this.lastCommit = 0;
    this.emit();
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(JSON.stringify(this.state));
    this.state = JSON.parse(next);
    this.lastCommit = 0;
    this.emit();
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  private emit() {
    this.listeners.forEach(f => f());
  }
}
