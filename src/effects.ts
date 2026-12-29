// Effects: comic symbols added around the gopher (any number can be selected; drag them in the picture to move them).
// Coordinates are gopher coordinates (head center ≈ (200, 130), top of head y=36, body 66..334 × 36..462).
// Expressions and poses do not draw symbols themselves, so tears, sweat, marks, motion lines, etc. all live here.
// Effects are drawn outside the flipped gopher (they are not flipped), so text stays readable.
// Only directional motion lines (mirror: true) flip along with the gopher when it is flipped.
// tint = recolorable colors (same mechanism as items.ts; tint[0] is the base, the others are shadow/highlight shades)
import { f1, uid } from './shapes';

export interface EffectDef {
  label: string;
  tint?: string[];
  /** Center for scaling and rotation */
  anchor: [number, number];
  /** Flips along with the gopher when it is flipped (directional motion lines) */
  mirror?: boolean;
  draw: () => string;
}

/* ---------- Helpers ---------- */

/** Places a path drawn at unit size (absolute M/L/C/Q/Z, points written as "x,y") at (x, y), scaled by s and rotated by r degrees */
function tp(d: string, x: number, y: number, s = 1, r = 0): string {
  const c = Math.cos((r * Math.PI) / 180), sn = Math.sin((r * Math.PI) / 180);
  return d.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/g, (_, a: string, b: string) => {
    const px = Number(a) * s, py = Number(b) * s;
    return `${f1(x + px * c - py * sn)},${f1(y + px * sn + py * c)}`;
  });
}

/** Fill + lower-right shadow + outline. The shadow is made by filling with the dark color, then overlaying the base color shifted up-left, clipped to the shape */
function shaded(d: string, base: string, dark: string, dx: number, dy: number, sw = 3): string {
  const id = uid('fx');
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>`
    + `<path d="${d}" fill="${dark}"/>`
    + `<g clip-path="url(#${id})"><path d="${d}" fill="${base}" transform="translate(${f1(dx)},${f1(dy)})"/></g>`
    + `<path class="line" stroke-width="${sw}" fill="none" d="${d}"/>`;
}

/** White highlight line */
const hl = (d: string, w = 3, op = 0.85) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
const dot = (x: number, y: number, r: number, op = 0.9) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#fff" opacity="${op}"/>`;

/** Thick line with a border (thick in the line color, then thin in the color). Combining several lines into d makes their borders join */
const os = (d: string, color: string, w: number, edge = 3) =>
  `<path class="line" stroke-width="${f1(w + edge * 2)}" fill="none" d="${d}"/>`
  + `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Line in the line color (no fill) */
const ln = (d: string, w = 4, op = 1) => `<path class="line" stroke-width="${w}" fill="none"${op < 1 ? ` opacity="${op}"` : ''} d="${d}"/>`;
/** Line in the color (no border) */
const cl = (d: string, color: string, w = 4, op = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;

/* Unit shapes (size 1 ≈ radius) */
const SPARK = 'M0,-1 Q0.16,-0.16 1,0 Q0.16,0.16 0,1 Q-0.16,0.16 -1,0 Q-0.16,-0.16 0,-1 Z';
const DROP = 'M0,-1 C0.3,-0.55 0.72,-0.1 0.72,0.3 C0.72,0.64 0.4,0.86 0,0.86 C-0.4,0.86 -0.72,0.64 -0.72,0.3 C-0.72,-0.1 -0.3,-0.55 0,-1 Z';
const HEART = 'M0,0.92 C-0.38,0.62 -1,0.16 -1,-0.3 C-1,-0.76 -0.42,-0.98 0,-0.48 C0.42,-0.98 1,-0.76 1,-0.3 C1,0.16 0.38,0.62 0,0.92 Z';
const PETAL = 'M0,1 C-0.62,0.62 -0.7,-0.3 -0.32,-0.9 L0,-0.64 L0.32,-0.9 C0.7,-0.3 0.62,0.62 0,1 Z';
const LEAF = 'M0,-1 C0.62,-0.62 0.66,0.42 0,1 C-0.66,0.42 -0.62,-0.62 0,-1 Z';
/** Flame (bottom center is 0,0, height 1) */
const FLAME = 'M0,0 C-0.42,0 -0.58,-0.32 -0.42,-0.62 C-0.36,-0.5 -0.27,-0.44 -0.2,-0.46 C-0.3,-0.72 -0.12,-0.9 0.04,-1 '
  + 'C0.02,-0.82 0.2,-0.74 0.26,-0.56 C0.32,-0.62 0.36,-0.7 0.38,-0.78 C0.6,-0.5 0.56,0 0,0 Z';
function starPath(r: number, inner = 0.47): string {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 === 0 ? r : r * inner;
    p.push(`${(rr * Math.cos(a)).toFixed(3)},${(rr * Math.sin(a)).toFixed(3)}`);
  }
  return `M${p[0]} L${p.slice(1).join(' L')} Z`;
}
const STAR = starPath(1);

/* Parts */
const GOLD = '#F5C542', GOLD_D = '#E09A1E';
function spark(x: number, y: number, s: number, c = GOLD, dk = GOLD_D, r = 0) {
  return shaded(tp(SPARK, x, y, s, r), c, dk, -s * 0.14, -s * 0.14, s < 12 ? 2.5 : 3)
    + dot(x - s * 0.1, y - s * 0.1, Math.max(1.6, s * 0.09));
}
/** Small round glint */
const twinkle = (x: number, y: number, r: number, c = GOLD) =>
  `<circle class="line" stroke-width="2.5" fill="${c}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>`;

const WATER = '#8FD3F4', WATER_D = '#55B2E0';
function drop(x: number, y: number, s: number, r = 0, c = WATER, dk = WATER_D) {
  return shaded(tp(DROP, x, y, s, r), c, dk, -s * 0.2, -s * 0.16, s < 12 ? 2.5 : 3)
    + hl(tp('M-0.42,0.36 C-0.46,0.1 -0.32,-0.18 -0.18,-0.4', x, y, s, r), Math.max(2, s * 0.13))
    + dot(...pt(-0.38, 0.56, x, y, s, r), Math.max(1.4, s * 0.07));
}
/** Repositions points given in unit coordinates */
function pt(px: number, py: number, x: number, y: number, s: number, r: number): [number, number] {
  const c = Math.cos((r * Math.PI) / 180), sn = Math.sin((r * Math.PI) / 180);
  return [x + (px * c - py * sn) * s, y + (px * sn + py * c) * s];
}

const PINK = '#F48FB1', PINK_D = '#DE5F8C';
function heart(x: number, y: number, s: number, r = 0, c = PINK, dk = PINK_D) {
  return shaded(tp(HEART, x, y, s, r), c, dk, -s * 0.2, -s * 0.2, s < 12 ? 2.5 : 3)
    + hl(tp('M-0.72,-0.2 C-0.74,-0.52 -0.5,-0.66 -0.3,-0.6', x, y, s, r), Math.max(2, s * 0.15));
}

function star(x: number, y: number, s: number, r = 0, c = GOLD, dk = GOLD_D) {
  return shaded(tp(STAR, x, y, s, r), c, dk, -s * 0.16, -s * 0.16, 3)
    + hl(tp('M-0.12,-0.62 L-0.04,-0.86', x, y, s, r), Math.max(2, s * 0.12));
}

/** Comic text (Japanese), with a border */
const JP = "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif";
const word = (x: number, y: number, t: string, size: number, rot: number, fill: string, edge = 6) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="${JP}" font-weight="900" font-size="${size}" fill="${fill}" `
  + `stroke="#1A1A1A" stroke-width="${edge}" stroke-linejoin="round" paint-order="stroke" transform="rotate(${rot} ${x} ${y})">${t}</text>`;

/* ---------- Symbols ---------- */

/** Musical note (eighth note) */
function note(x: number, y: number, s: number, r: number, c: string, dk: string) {
  const g = (d: string) => tp(d, x, y, s, r);
  const stem = g('M11,-3 L11,-42 Q26,-36 28,-18');
  return `<path class="line" stroke-width="${f1(5 * s + 6)}" fill="none" d="${stem}"/>`
    + shaded(tp('M-14,0 C-14,-8 -4,-12 4,-11 C12,-10 15,-5 15,0 C15,8 5,12 -3,11 C-11,10 -14,5 -14,0 Z', x, y, s, r - 20), c, dk, -2.5 * s, -2.5 * s)
    + cl(stem, c, 5 * s) + dot(...pt(-4, -3, x, y, s, r - 20), 2.2 * s);
}
/** Musical notes (beamed sixteenth notes) */
function notes2(x: number, y: number, s: number, r: number, c: string, dk: string) {
  const g = (d: string) => tp(d, x, y, s, r);
  const head = (hx: number) => tp('M-13,0 C-13,-8 -4,-11 4,-10 C11,-9 14,-5 14,0 C14,7 5,11 -3,10 C-10,9 -13,5 -13,0 Z', ...pt(hx, hx === 0 ? 0 : -6, x, y, s, r), s, r - 20);
  const stems = g('M10,-3 L10,-42 M40,-9 L40,-48');
  const beam = g('M10,-40 L40,-46');
  return `<path class="line" stroke-width="${f1(5 * s + 6)}" fill="none" d="${stems}"/>`
    + `<path class="line" stroke-width="${f1(10 * s + 6)}" fill="none" stroke-linecap="butt" d="${beam}"/>`
    + shaded(head(0), c, dk, -2.5 * s, -2.5 * s) + shaded(head(30), c, dk, -2.5 * s, -2.5 * s)
    + cl(stems, c, 5 * s) + `<path d="${beam}" stroke="${c}" stroke-width="${f1(10 * s)}" fill="none"/>`;
}

/** Question mark (unit: height ≈ 70) */
function question(x: number, y: number, s: number, r: number, c: string, lt: string) {
  const curve = tp('M-15,-24 C-15,-44 17,-46 17,-24 C17,-10 0,-8 0,8', x, y, s, r);
  const [dx, dy] = pt(0, 26, x, y, s, r);
  return os(curve, c, 11 * s, 3.5)
    + `<circle class="line" stroke-width="3.5" fill="${c}" cx="${f1(dx)}" cy="${f1(dy)}" r="${f1(7.5 * s)}"/>`
    + cl(tp('M-10,-28 C-9,-36 -2,-39 5,-38', x, y, s, r), lt, 3.5 * s);
}
/** Exclamation mark (unit: height ≈ 80) */
function bang(x: number, y: number, s: number, r: number, c: string, dk: string) {
  const bar = tp('M-11,-46 C-11,-52 11,-52 11,-46 L4,6 C3,10 -3,10 -4,6 Z', x, y, s, r);
  const [dx, dy] = pt(0, 24, x, y, s, r);
  return shaded(bar, c, dk, -3 * s, -2 * s, 3.5)
    + `<circle class="line" stroke-width="3.5" fill="${c}" cx="${f1(dx)}" cy="${f1(dy)}" r="${f1(8 * s)}"/>`
    + hl(tp('M-5,-42 L-3,-20', x, y, s, r), 3.5 * s);
}
/** Z */
const zee = (x: number, y: number, s: number, r: number, c: string) => os(tp('M-12,-13 L12,-13 L-12,13 L12,13', x, y, s, r), c, 7 * s, 3);

/** Speech-bubble cloud (center cx, cy, width rx, height ry, number of bumps n) */
function cloud(cx: number, cy: number, rx: number, ry: number, n: number): string {
  const p: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  let d = `M${f1(p[0][0])},${f1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % n];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    // Bulge outward from the midpoint of the chord
    const ox = mx - cx, oy = my - cy, len = Math.hypot(ox, oy);
    const bulge = Math.hypot(x1 - x0, y1 - y0) * 0.55;
    d += ` Q${f1(mx + (ox / len) * bulge)},${f1(my + (oy / len) * bulge)} ${f1(x1)},${f1(y1)}`;
  }
  return d + ' Z';
}

/** Jagged explosion (from the center) */
function burst(cx: number, cy: number, r1: number, r2: number, n: number, wob = 0): string {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? r1 * (1 - wob * ((i * 7) % 3) / 3) : r2;
    p.push(`${f1(cx + r * Math.cos(a))},${f1(cy + r * Math.sin(a))}`);
  }
  return `M${p[0]} L${p.slice(1).join(' L')} Z`;
}

/** Flame */
function flame(x: number, y: number, h: number, r = 0) {
  return shaded(tp(FLAME, x, y, h, r), '#F26B3A', '#D24A2A', -h * 0.05, -h * 0.04, 3)
    + `<path fill="#F7B538" d="${tp('M0,-0.12 C-0.22,-0.12 -0.3,-0.3 -0.2,-0.48 C-0.14,-0.4 -0.08,-0.38 -0.04,-0.4 C-0.1,-0.56 0,-0.66 0.08,-0.72 C0.08,-0.58 0.22,-0.5 0.22,-0.34 C0.22,-0.2 0.14,-0.12 0,-0.12 Z', x, y, h, r)}"/>`
    + `<path fill="#FFE7A0" d="${tp('M0.02,-0.18 C-0.08,-0.18 -0.1,-0.28 -0.04,-0.34 C0,-0.3 0.06,-0.36 0.06,-0.42 C0.12,-0.36 0.12,-0.18 0.02,-0.18 Z', x, y, h, r)}"/>`;
}

function petal(x: number, y: number, s: number, r: number) {
  return shaded(tp(PETAL, x, y, s, r), '#F9B8CC', '#EE8DAE', -s * 0.2, -s * 0.16, 2.5)
    + cl(tp('M0,0.6 L0,0', x, y, s, r), '#EE8DAE', Math.max(1.6, s * 0.12));
}
function leaf(x: number, y: number, s: number, r: number, c: string, dk: string) {
  return cl(tp('M0,0.9 L0,1.3', x, y, s, r), '#1A1A1A', 3)
    + shaded(tp(LEAF, x, y, s, r), c, dk, -s * 0.22, -s * 0.1, 2.5)
    + cl(tp('M0,-0.7 L0,0.9 M0,-0.05 L0.3,-0.35 M0,0.35 L-0.3,0.05', x, y, s, r), dk, 2);
}
function snow(x: number, y: number, s: number, r: number) {
  let arms = '';
  for (let i = 0; i < 6; i++) arms += tp('M0,0 L0,-1 M0,-0.55 L0.28,-0.8 M0,-0.55 L-0.28,-0.8', x, y, s, r + i * 60) + ' ';
  return os(arms, '#E4F4FC', Math.max(2.5, s * 0.16), 2) + `<circle fill="#9CCBE6" cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 0.14)}"/>`;
}
const snowball = (x: number, y: number, r: number) =>
  `<circle class="line" stroke-width="2.5" fill="#E4F4FC" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>` + dot(x - r * 0.3, y - r * 0.3, r * 0.3);

/** Radiating light (n lines from r0..r1 out from the center, angles a0..a1) */
function rays(cx: number, cy: number, r0: number, r1: number, n: number, a0 = 0, a1 = 360): string {
  let d = '';
  const full = a1 - a0 >= 360;
  for (let i = 0; i < n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / (full ? n : n - 1)) * Math.PI) / 180;
    d += `M${f1(cx + r0 * Math.cos(a))},${f1(cy + r0 * Math.sin(a))} L${f1(cx + r1 * Math.cos(a))},${f1(cy + r1 * Math.sin(a))} `;
  }
  return d;
}

/** Wedge-shaped line with a thin tip (focus lines, speed lines) */
function wedge(x0: number, y0: number, x1: number, y1: number, w: number): string {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = (-dy / len) * w / 2, ny = (dx / len) * w / 2;
  return `M${f1(x0)},${f1(y0)} L${f1(x1 + nx)},${f1(y1 + ny)} Q${f1(x1 + dx / len * w * 0.6)},${f1(y1 + dy / len * w * 0.6)} ${f1(x1 - nx)},${f1(y1 - ny)} Z`;
}

/** Fixed-pattern jitter (so the picture is the same every time) */
const jit = (i: number, k = 1) => (((i * 7919 + k * 104729) % 1000) / 1000) * 2 - 1;

/* ---------- Helpers for Go-themed symbols ---------- */

/** Go brand colors */
const GB = '#00ADD8', GB_D = '#0083A8', GLB = '#5DC9E2';
const AQUA = '#00A29C', AQUA_D = '#00807B';
const FUCH = '#CE3262', FUCH_D = '#A3234C';
const GREEN = '#3FB27F', GREEN_D = '#2B8A5E';

/** Font for alphanumeric text (a generic setting that does not rely on Japanese fonts) */
const SANS = "'Arial Black', 'Arial Rounded MT Bold', 'Helvetica Neue', Arial, sans-serif";
const MONO = "Menlo, Consolas, 'DejaVu Sans Mono', 'Courier New', monospace";
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Alphanumeric text with a border and a lower-right shadow (the base color shifted up-left over dark text). len evens out the width */
function word2(x: number, y: number, t: string, size: number, rot: number, c: string, dk: string,
  font = SANS, edge = 6, len?: number): string {
  const o = size * 0.045;
  const at = `text-anchor="middle" font-family="${font}" font-weight="900" font-size="${size}"`
    + (len ? ` textLength="${len}" lengthAdjust="spacingAndGlyphs"` : '');
  return `<g transform="rotate(${rot} ${x} ${y})">`
    + `<text x="${x}" y="${y}" ${at} fill="${dk}" stroke="#1A1A1A" stroke-width="${edge}" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`
    + `<text x="${f1(x - o)}" y="${f1(y - o)}" ${at} fill="${c}">${esc(t)}</text></g>`;
}

/** Rounded rectangle */
function rrect(x: number, y: number, w: number, h: number, r: number): string {
  const a = (v: number) => f1(v);
  return `M${a(x + r)},${a(y)} L${a(x + w - r)},${a(y)} Q${a(x + w)},${a(y)} ${a(x + w)},${a(y + r)} L${a(x + w)},${a(y + h - r)} `
    + `Q${a(x + w)},${a(y + h)} ${a(x + w - r)},${a(y + h)} L${a(x + r)},${a(y + h)} Q${a(x)},${a(y + h)} ${a(x)},${a(y + h - r)} `
    + `L${a(x)},${a(y + r)} Q${a(x)},${a(y)} ${a(x + r)},${a(y)} Z`;
}
/** Circle path */
const circ = (x: number, y: number, r: number) =>
  `M${f1(x - r)},${f1(y)} A${f1(r)},${f1(r)} 0 1 0 ${f1(x + r)},${f1(y)} A${f1(r)},${f1(r)} 0 1 0 ${f1(x - r)},${f1(y)} Z`;
/** Elliptical arc (angles in degrees; increasing = clockwise) */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): string {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 6)), p: string[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    p.push(`${f1(cx + rx * Math.cos(a))},${f1(cy + ry * Math.sin(a))}`);
  }
  return `M${p[0]} L${p.slice(1).join(' L')}`;
}
/** Jagged ellipse (explosion speech bubble) */
function burstE(cx: number, cy: number, rx1: number, ry1: number, rx2: number, ry2: number, n: number, wob = 0): string {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 === 0 ? 1 - wob * Math.abs(jit(i, 3)) : 1;
    const rx = (i % 2 === 0 ? rx1 : rx2) * k, ry = (i % 2 === 0 ? ry1 : ry2) * k;
    p.push(`${f1(cx + rx * Math.cos(a))},${f1(cy + ry * Math.sin(a))}`);
  }
  return `M${p[0]} L${p.slice(1).join(' L')} Z`;
}

/** Test result badge (round tag + icon + text) */
function badge(cx: number, cy: number, rot: number, c: string, dk: string, text: string, ok: boolean): string {
  const w = 190, h = 62, d = rrect(cx - w / 2, cy - h / 2, w, h, 31), ix = cx - w / 2 + 33;
  const icon = ok
    ? cl(`M${ix - 9},${cy + 1} L${ix - 2},${cy + 8} L${ix + 10},${cy - 8}`, c, 6) // check mark
    : cl(`M${ix - 8},${cy - 8} L${ix + 8},${cy + 8} M${ix + 8},${cy - 8} L${ix - 8},${cy + 8}`, dk, 6); // cross
  return `<g transform="rotate(${rot} ${cx} ${cy})">`
    + shaded(d, c, dk, -5, -6, 5)
    + hl(`M${cx - w / 2 + 64},${cy - h / 2 + 9} L${cx + 56},${cy - h / 2 + 9}`, 4, 0.55)
    + `<circle class="line" stroke-width="3.5" fill="#FFFFFF" cx="${ix}" cy="${cy}" r="20"/>` + icon
    + word2(cx + 22, cy + 14, text, 38, 0, '#FFFFFF', '#E3E8EE', SANS, 6, 108)
    + `</g>`;
}

/** Small gopher (goroutine), facing right */
function miniGo(x: number, y: number, r: number, c = GB, dk = GB_D): string {
  return `<circle class="line" stroke-width="2.5" fill="${c}" cx="${f1(x - r * 0.62)}" cy="${f1(y - r * 0.8)}" r="${f1(r * 0.3)}"/>`
    + `<circle class="line" stroke-width="2.5" fill="${c}" cx="${f1(x + r * 0.5)}" cy="${f1(y - r * 0.88)}" r="${f1(r * 0.26)}"/>`
    + shaded(circ(x, y, r), c, dk, -r * 0.18, -r * 0.18, 3)
    + `<circle class="line" stroke-width="2" fill="#FFFFFF" cx="${f1(x + r * 0.08)}" cy="${f1(y - r * 0.22)}" r="${f1(r * 0.34)}"/>`
    + `<circle class="line" stroke-width="2" fill="#FFFFFF" cx="${f1(x + r * 0.66)}" cy="${f1(y - r * 0.2)}" r="${f1(r * 0.3)}"/>`
    + `<circle class="ink" cx="${f1(x + r * 0.22)}" cy="${f1(y - r * 0.2)}" r="${f1(r * 0.13)}"/>`
    + `<circle class="ink" cx="${f1(x + r * 0.78)}" cy="${f1(y - r * 0.18)}" r="${f1(r * 0.12)}"/>`
    + `<ellipse class="line" stroke-width="2" fill="#F6D2A2" cx="${f1(x + r * 0.5)}" cy="${f1(y + r * 0.34)}" rx="${f1(r * 0.3)}" ry="${f1(r * 0.2)}"/>`
    + dot(x - r * 0.5, y + r * 0.1, Math.max(1.4, r * 0.12), 0.7);
}

/** Firework burst */
function firework(cx: number, cy: number, r: number, c: string, dk: string): string {
  let rays1 = '', tips = '';
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.13, rr = r * (0.88 + 0.12 * Math.abs(jit(i, 9)));
    rays1 += `M${f1(cx + Math.cos(a) * r * 0.36)},${f1(cy + Math.sin(a) * r * 0.36)} L${f1(cx + Math.cos(a) * rr * 0.78)},${f1(cy + Math.sin(a) * rr * 0.78)} `;
    tips += `<circle class="line" stroke-width="2.5" fill="${i % 2 ? c : '#FFF1B8'}" cx="${f1(cx + Math.cos(a) * rr)}" cy="${f1(cy + Math.sin(a) * rr)}" r="${f1(Math.max(3, r * 0.07))}"/>`;
    const b = a + Math.PI / n;
    tips += `<circle fill="${dk}" cx="${f1(cx + Math.cos(b) * r * 0.56)}" cy="${f1(cy + Math.sin(b) * r * 0.56)}" r="${f1(Math.max(2, r * 0.04))}"/>`;
  }
  return os(rays1, c, Math.max(4, r * 0.1), 2.5) + tips
    + shaded(circ(cx, cy, r * 0.14), '#FFF1B8', c, -r * 0.03, -r * 0.03, 2.5);
}

/* ---------- Helpers for reaction stamps, celebrations, and development symbols ---------- */

/** Shades a skin-colored (class="skin") surface (overlays a translucent brown shadow, then puts the skin color back inside the shape shifted up-left) */
function skinShaded(d: string, dx: number, dy: number, sw = 4.5): string {
  const id = uid('fxs');
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>`
    + `<path class="skin" d="${d}"/>`
    + `<g clip-path="url(#${id})"><path d="${d}" fill="#7A4A1E" opacity=".22"/><path class="skin" d="${d}" transform="translate(${f1(dx)},${f1(dy)})"/></g>`
    + `<path class="line" stroke-width="${sw}" fill="none" d="${d}"/>`;
}

/** Diagonal stripes (under construction, rockets, etc.). Drawn only inside the rect */
function stripes(x: number, y: number, w: number, h: number, step: number, c: string): string {
  const id = uid('fxw');
  let d = '';
  for (let s = x - h; s < x + w + h; s += step * 2) d += `M${f1(s)},${f1(y + h)} L${f1(s + h)},${f1(y)} L${f1(s + h + step)},${f1(y)} L${f1(s + step)},${f1(y + h)} Z `;
  return `<clipPath id="${id}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"/></clipPath>`
    + `<g clip-path="url(#${id})"><path fill="${c}" d="${d}"/></g>`;
}

/** Arrowhead at the end of a line ((x, y) is the tip, coming from the direction of (px, py)) */
function arrowHead(x: number, y: number, px: number, py: number, len: number, wid: number): string {
  const dx = x - px, dy = y - py, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const bx = x - ux * len, by = y - uy * len;
  return `M${f1(x + ux * 4)},${f1(y + uy * 4)} L${f1(bx - uy * wid)},${f1(by + ux * wid)} L${f1(bx + uy * wid)},${f1(by - ux * wid)} Z`;
}

/** Party popper ((x, y) = center of the mouth, r = tilt). Paper streamers burst out of the mouth */
function popper(x: number, y: number, s: number, r: number): string {
  const g = (d: string) => tp(d, x, y, s, r);
  const cone = g('M-24,0 L24,0 L5,62 Q0,68 -5,62 Z'), id = uid('fxp');
  const tapes: [string, string][] = [
    ['M-6,-4 C-24,-30 6,-44 -12,-72 C-22,-88 -8,-100 -16,-114', GB],
    ['M4,-6 C18,-34 -6,-50 12,-80 C22,-96 34,-98 40,-112', FUCH],
    ['M12,-2 C34,-18 30,-42 52,-56 C66,-64 78,-58 88,-70', GREEN],
    ['M-12,-2 C-34,-14 -36,-38 -56,-48', GOLD],
  ];
  const bits: [number, number, number, string][] = [[-40, -86, 20, FUCH], [28, -128, -30, GOLD], [64, -96, 50, GB], [-30, -128, 10, GREEN],
    [92, -38, -20, GOLD], [-62, -70, 40, GB], [4, -142, 70, FUCH]];
  return ln(g('M-30,-14 L-40,-22 M-8,-22 L-10,-34 M16,-20 L22,-32 M32,-10 L44,-16'), 3.5)
    + tapes.map(([d, c]) => os(g(d), c, 6, 2.5)).join('')
    + bits.map(([bx, by, br, c], i) => `<path class="line" stroke-width="2.5" fill="${c}" d="${tp(i % 2 ? 'M-5,-5 L5,-5 L5,5 L-5,5 Z' : 'M-7,-4 L7,-4 L7,4 L-7,4 Z', ...pt(bx, by, x, y, s, r), s, r + br)}"/>`).join('')
    + `<clipPath id="${id}"><path d="${cone}"/></clipPath>`
    + `<path d="${cone}" fill="${GOLD_D}"/>`
    + `<g clip-path="url(#${id})"><path d="${cone}" fill="${GOLD}" transform="translate(${f1(-5 * s)},${f1(-3 * s)})"/>`
    + `<path fill="${FUCH}" d="${g('M-40,14 L40,-2 L40,10 L-40,26 Z M-40,40 L40,24 L40,36 L-40,52 Z')}"/></g>`
    + `<path class="line" stroke-width="4.5" fill="none" d="${cone}"/>`
    + hl(g('M-14,8 L-4,48'), 3.5, 0.6)
    + `<path class="line" stroke-width="4" fill="#5A3A1E" d="${g('M-24,0 C-24,-7 24,-7 24,0 C24,7 -24,7 -24,0 Z')}"/>`
    + ln(g('M0,66 Q-8,80 4,90'), 3);
}

/** Padlock (center (x, y) is the lock body) */
function padlock(x: number, y: number, c: string, dk: string): string {
  const shackle = `M${x - 20},${y - 14} L${x - 20},${y - 34} C${x - 20},${y - 62} ${x + 20},${y - 62} ${x + 20},${y - 34} L${x + 20},${y - 14}`;
  const bodyD = rrect(x - 36, y - 22, 72, 58, 13);
  return os(shackle, '#C3CCD6', 10, 3) + cl(`M${x - 16},${y - 34} C${x - 15},${y - 50} ${x - 4},${y - 56} ${x + 4},${y - 55}`, '#FFFFFF', 3, 0.8)
    + shaded(bodyD, c, dk, -6, -6, 5)
    + hl(`M${x - 26},${y - 12} L${x - 26},${y + 20}`, 4, 0.6)
    + ln(`M${x - 36},${y - 6} L${x + 36},${y - 6}`, 3, 0.35)
    + `<path class="ink" d="M${x - 8},${y + 5} A8,8 0 1 1 ${x + 8},${y + 5} L${x + 5},${y + 22} L${x - 5},${y + 22} Z"/>`;
}

/** Upright white rocket (local coordinates: tip at (0,-64), nozzle at (0,30)) */
function rocket(x: number, y: number, s: number, r: number, c: string, dk: string): string {
  const g = (d: string) => tp(d, x, y, s, r);
  const bodyD = g('M0,-64 C22,-46 24,-10 18,24 L-18,24 C-24,-10 -22,-46 0,-64 Z');
  const id = uid('fxr');
  const [wx, wy] = pt(0, -14, x, y, s, r), [nx, ny] = pt(0, 34, x, y, s, r);
  return flame(nx, ny, 46 * s, r + 180) + flame(nx, ny, 26 * s, r + 180)
    + shaded(g('M-16,-2 L-36,26 L-36,40 L-14,26 Z'), c, dk, -2, -2, 4)
    + shaded(g('M16,-2 L36,26 L36,40 L14,26 Z'), c, dk, -2, -2, 4)
    + shaded(g('M-11,22 L11,22 L13,34 L-13,34 Z'), '#9AA5B1', '#6E7B88', -2, -2, 3.5)
    + `<clipPath id="${id}"><path d="${bodyD}"/></clipPath>`
    + `<path d="${bodyD}" fill="#C9D2DC"/>`
    + `<g clip-path="url(#${id})"><path d="${bodyD}" fill="#F5F7FA" transform="translate(${f1(-6 * s)},${f1(-4 * s)})"/>`
    + `<path fill="${c}" d="${g('M-30,-70 L30,-70 L30,-38 L-30,-38 Z')}"/><path fill="${dk}" d="${g('M8,-70 L30,-70 L30,-38 L12,-38 Z')}"/>`
    + `<path fill="${c}" d="${g('M-30,14 L30,14 L30,30 L-30,30 Z')}"/></g>`
    + `<path class="line" stroke-width="4.5" fill="none" d="${bodyD}"/>`
    + ln(g('M-20,-38 Q0,-32 20,-38 M-19,14 Q0,18 19,14'), 3)
    + `<circle class="line" stroke-width="4" fill="${GLB}" cx="${f1(wx)}" cy="${f1(wy)}" r="${f1(11 * s)}"/>`
    + dot(wx - 3.5 * s, wy - 3.5 * s, 3.2 * s, 0.9)
    + hl(g('M-12,-34 C-15,-20 -15,-6 -13,6'), 3.5, 0.7);
}

/** Small beetle (bug). Unit: body radius ≈ 1, head toward (0,-1). r = heading (0 = up) */
function bug(x: number, y: number, s: number, r: number, c: string, dk: string): string {
  const g = (d: string) => tp(d, x, y, s, r);
  const legs = g('M-0.5,-0.3 L-0.95,-0.5 L-1.15,-0.85 M-0.6,0.1 L-1.1,0.1 L-1.35,0.25 M-0.5,0.5 L-0.9,0.78 L-1.05,1.15 '
    + 'M0.5,-0.3 L0.95,-0.5 L1.15,-0.85 M0.6,0.1 L1.1,0.1 L1.35,0.25 M0.5,0.5 L0.9,0.78 L1.05,1.15');
  const ant = g('M-0.14,-1.05 C-0.24,-1.4 -0.44,-1.55 -0.62,-1.55 M0.14,-1.05 C0.24,-1.4 0.44,-1.55 0.62,-1.55');
  const shell = g('M0,-0.62 C0.5,-0.62 0.74,-0.24 0.74,0.22 C0.74,0.72 0.4,1.02 0,1.02 C-0.4,1.02 -0.74,0.72 -0.74,0.22 C-0.74,-0.24 -0.5,-0.62 0,-0.62 Z');
  const [hx, hy] = pt(0, -0.78, x, y, s, r);
  const [a1x, a1y] = pt(-0.62, -1.55, x, y, s, r), [a2x, a2y] = pt(0.62, -1.55, x, y, s, r);
  return ln(legs, 3.5) + ln(ant, 3)
    + `<circle class="ink" cx="${f1(a1x)}" cy="${f1(a1y)}" r="${f1(Math.max(2.4, s * 0.12))}"/><circle class="ink" cx="${f1(a2x)}" cy="${f1(a2y)}" r="${f1(Math.max(2.4, s * 0.12))}"/>`
    + `<circle class="ink" cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(s * 0.36)}"/>`
    + shaded(shell, c, dk, -s * 0.16, -s * 0.14, 3.5)
    + ln(g('M0,-0.56 L0,0.98 M-0.7,-0.08 Q0,-0.3 0.7,-0.08'), 2.5)
    + `<circle fill="${dk}" cx="${f1(pt(-0.34, 0.42, x, y, s, r)[0])}" cy="${f1(pt(-0.34, 0.42, x, y, s, r)[1])}" r="${f1(s * 0.12)}"/>`
    + `<circle fill="${dk}" cx="${f1(pt(0.36, 0.5, x, y, s, r)[0])}" cy="${f1(pt(0.36, 0.5, x, y, s, r)[1])}" r="${f1(s * 0.1)}"/>`
    + hl(g('M-0.44,0.1 C-0.46,-0.16 -0.34,-0.36 -0.16,-0.44'), Math.max(2, s * 0.14), 0.8);
}

/** Bat (unit: wing tips at x = ±1) */
const BAT = 'M0,-0.16 L-0.12,-0.42 L-0.2,-0.14 C-0.44,-0.34 -0.72,-0.42 -1,-0.32 C-0.88,-0.18 -0.86,-0.02 -0.88,0.14 C-0.76,0.04 -0.62,0.04 -0.56,0.16 '
  + 'C-0.46,0.06 -0.32,0.08 -0.26,0.22 C-0.16,0.18 -0.06,0.24 0,0.36 C0.06,0.24 0.16,0.18 0.26,0.22 C0.32,0.08 0.46,0.06 0.56,0.16 '
  + 'C0.62,0.04 0.76,0.04 0.88,0.14 C0.86,-0.02 0.88,-0.18 1,-0.32 C0.72,-0.42 0.44,-0.34 0.2,-0.14 L0.12,-0.42 Z';
function bat(x: number, y: number, s: number, r: number, c: string, dk: string): string {
  const [e1x, e1y] = pt(-0.07, -0.08, x, y, s, r), [e2x, e2y] = pt(0.07, -0.08, x, y, s, r), er = Math.max(2.2, s * 0.045);
  return shaded(tp(BAT, x, y, s, r), c, dk, -s * 0.05, -s * 0.05, s < 30 ? 3 : 3.5)
    + `<circle fill="#FFE27A" cx="${f1(e1x)}" cy="${f1(e1y)}" r="${f1(er)}"/><circle fill="#FFE27A" cx="${f1(e2x)}" cy="${f1(e2y)}" r="${f1(er)}"/>`
    + hl(tp('M-0.72,-0.3 C-0.56,-0.33 -0.4,-0.28 -0.28,-0.18', x, y, s, r), Math.max(2, s * 0.05), 0.45);
}

/** Triangular flag garland (a string stretched over x0..x1, sagging by sag in the middle) */
function garland(x0: number, x1: number, y: number, sag: number, letters: string, cs: [string, string][], fw: number, fh: number): string {
  const n = letters.length, at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t)];
  let flags = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, [cx, cy] = at(t);
    const slope = (sag * 4 * (1 - 2 * t)) / (x1 - x0), rot = (Math.atan(slope) * 180) / Math.PI;
    const [c, dk] = cs[i % cs.length], d = `M${f1(cx - fw / 2)},${f1(cy)} L${f1(cx + fw / 2)},${f1(cy)} L${f1(cx)},${f1(cy + fh)} Z`;
    flags += `<g transform="rotate(${f1(rot)} ${f1(cx)} ${f1(cy)})">`
      + shaded(d, c, dk, -fw * 0.1, -fh * 0.06, 3.5)
      + hl(`M${f1(cx - fw / 2 + 6)},${f1(cy + 5)} L${f1(cx - fw / 2 + 14)},${f1(cy + 5)}`, 3, 0.6)
      + `<text x="${f1(cx)}" y="${f1(cy + fh * 0.5)}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="${f1(fw * 0.56)}" `
      + `fill="#FFFFFF" stroke="#1A1A1A" stroke-width="4.5" stroke-linejoin="round" paint-order="stroke">${letters[i]}</text></g>`;
  }
  let str = `M${f1(x0 - 8)},${f1(y - 6)}`;
  for (let i = 0; i <= 20; i++) { const [px, py] = at(i / 20); str += ` L${f1(px)},${f1(py)}`; }
  str += ` L${f1(x1 + 8)},${f1(y - 6)}`;
  return ln(str, 3.5) + flags;
}

/* ---------- Effect list ---------- */

const NOTE = '#3A55B4', NOTE_D = '#283E8C';
const Q_BLUE = '#3F7FE0', Q_LT = '#9CC2F5';
const RED = '#E5484D', RED_D = '#C0313A';
const Z_C = '#6C7BD9';
const STEAM = '#D3DAE2', STEAM_D = '#AAB5C2';

export const EFFECTS: Record<string, EffectDef> = {
  sparkles: {
    label: 'Sparkles', tint: [GOLD, GOLD_D], anchor: [200, 70],
    draw: () => spark(350, 26, 26) + spark(54, 48, 19) + spark(384, 112, 12) + spark(24, 132, 10)
      + twinkle(316, -8, 4) + twinkle(88, 10, 3.5) + twinkle(372, 66, 3),
  },
  hearts: {
    label: 'Hearts', tint: [PINK, PINK_D], anchor: [210, 40],
    draw: () => heart(340, 22, 24, 14) + heart(62, 22, 16, -16) + heart(380, 98, 11, 22) + heart(292, -26, 9, 6),
  },
  'sweat-drop': {
    label: 'Sweat drop', tint: [WATER, WATER_D], anchor: [346, 76],
    draw: () => drop(352, 54, 25, 18) + drop(380, 112, 13, 26),
  },
  flustered: {
    label: 'Flustered', tint: [WATER, WATER_D], anchor: [200, 70],
    draw: () => drop(340, 56, 16, 22) + drop(370, 108, 11, 34) + drop(62, 50, 14, -22) + drop(34, 100, 10, -34)
      + ln('M352,26 L362,12 M376,44 L390,36 M392,84 L406,82 M48,20 L38,6 M24,40 L10,32 M8,80 L-6,78', 3.5),
  },
  'anger-mark': {
    label: 'Anger mark', tint: [RED, RED_D], anchor: [330, 34],
    draw: () => {
      const v = (x: number, y: number, s: number, r: number) =>
        os(tp('M-17,-6 Q-6,-6 -6,-17 M6,-17 Q6,-6 17,-6 M17,6 Q6,6 6,17 M-6,17 Q-6,6 -17,6', x, y, s, r), RED, 8.5 * s, 3);
      return v(334, 32, 1.35, 8) + v(370, 76, 0.75, -10);
    },
  },
  'music-notes': {
    label: 'Music notes', tint: [NOTE, NOTE_D], anchor: [350, 10],
    draw: () => note(338, 46, 1.15, 10, NOTE, NOTE_D) + notes2(356, -24, 0.85, -8, NOTE, NOTE_D) + note(44, 20, 0.8, -12, NOTE, NOTE_D),
  },
  puzzled: {
    label: 'Puzzled', tint: [Q_BLUE, Q_LT], anchor: [330, 10],
    draw: () => question(334, 10, 1.2, 12, Q_BLUE, Q_LT) + question(380, 60, 0.62, 24, Q_BLUE, Q_LT),
  },
  exclamation: {
    label: 'Exclamation', tint: [RED, RED_D], anchor: [336, 10],
    draw: () => bang(330, 14, 1.15, 10, RED, RED_D) + bang(370, 44, 0.66, 22, RED, RED_D),
  },
  zzz: {
    label: 'Zzz', tint: [Z_C], anchor: [330, -10],
    draw: () => zee(322, 8, 0.9, -8, Z_C) + zee(354, -34, 1.2, -4, Z_C) + zee(394, -86, 1.55, 6, Z_C),
  },
  stars: {
    label: 'Stars', tint: [GOLD, GOLD_D], anchor: [200, 0],
    draw: () => star(92, -2, 22, -12) + star(206, -40, 18, 8) + star(314, 2, 25, 14)
      + twinkle(150, -26, 4) + twinkle(262, -30, 3.5) + twinkle(52, 40, 3.5) + twinkle(354, 52, 4),
  },
  'light-bulb': {
    label: 'Light bulb', tint: [GOLD, GOLD_D, '#FFF1B8'], anchor: [200, -40],
    draw: () => {
      const bulb = 'M200,-86 C174,-86 156,-66 156,-44 C156,-27 168,-18 175,-4 L225,-4 C232,-18 244,-27 244,-44 C244,-66 226,-86 200,-86 Z';
      return ln(rays(200, -46, 56, 72, 7, 180, 360), 5)
        + `<circle cx="200" cy="-46" r="52" fill="#FFF1B8" opacity=".55"/>`
        + shaded(bulb, GOLD, GOLD_D, -6, -5, 5)
        + ln('M188,-4 L188,-30 Q200,-42 212,-30 L212,-4', 3)
        + shaded('M178,-4 L222,-4 L222,16 Q222,22 216,22 L184,22 Q178,22 178,16 Z', '#C9CED6', '#9AA3AE', -3, -3, 4)
        + ln('M180,6 L220,10', 3) + `<path class="ink" d="M190,22 L210,22 Q206,30 200,30 Q194,30 190,22 Z"/>`
        + hl('M172,-50 C172,-64 182,-74 194,-76', 6, 0.9) + dot(170, -38, 3.5);
    },
  },
  'gloom-lines': {
    label: 'Gloom lines', tint: ['#4B3D8F'], anchor: [200, 50],
    draw: () => {
      const id = uid('fxg');
      let d = '';
      [124, 142, 160, 178, 196, 214, 232, 250, 268].forEach((x, i) => {
        const top = 38 + ((x - 196) / 80) ** 2 * 18 + Math.abs(jit(i)) * 3;
        d += `M${x},${f1(top)} L${x},${f1(Math.min(68, top + 22 + (1 - Math.abs(x - 196) / 90) * 14))} `;
      });
      return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="38" x2="0" y2="70">`
        + `<stop offset="0" stop-color="#4B3D8F"/><stop offset="1" stop-color="#4B3D8F" stop-opacity="0.15"/></linearGradient></defs>`
        + `<path d="${d}" fill="none" stroke="url(#${id})" stroke-width="5" stroke-linecap="round"/>`;
    },
  },
  trembling: {
    label: 'Trembling', anchor: [200, 150],
    draw: () => ln('M44,112 Q30,140 44,168 M24,100 Q4,140 24,180 M356,112 Q370,140 356,168 M376,100 Q396,140 376,180'
      + ' M44,370 Q34,390 44,410 M356,370 Q366,390 356,410', 4),
  },
  steam: {
    label: 'Steam (huffing)', tint: [STEAM, STEAM_D], anchor: [200, 0],
    draw: () => {
      const puff = (x: number, y: number, s: number, flip: number) =>
        shaded(cloud(x, y, 22 * s, 15 * s, 6), STEAM, STEAM_D, -4 * s, -4 * s, 3)
        + hl(`M${f1(x - 13 * s)},${f1(y - 4 * s)} Q${f1(x - 10 * s)},${f1(y - 12 * s)} ${f1(x - 2 * s)},${f1(y - 13 * s)}`, 3)
        + ln(`M${f1(x + flip * 26 * s)},${f1(y - 4 * s)} Q${f1(x + flip * 34 * s)},${f1(y - 16 * s)} ${f1(x + flip * 30 * s)},${f1(y - 26 * s)}`, 3.5);
      return puff(316, 8, 1.45, 1) + puff(356, -48, 1.05, 1) + puff(84, 8, 1.3, -1) + puff(46, -42, 0.9, -1);
    },
  },
  'speed-lines': {
    mirror: true,
    label: 'Speed lines', anchor: [10, 260],
    draw: () => {
      const ys = [170, 204, 236, 262, 292, 326, 362, 404];
      return ys.map((y, i) => {
        const x1 = 26 - Math.abs(jit(i)) * 16, len = 60 + Math.abs(jit(i, 2)) * 50;
        return `<path class="ink" d="${wedge(x1 - len, y, x1, y, i % 2 ? 4 : 6)}"/>`;
      }).join('');
    },
  },
  'thought-bubble': {
    label: 'Thought bubble', tint: ['#FFFFFF', '#E3E8EE'], anchor: [20, -40],
    draw: () => {
      const c = cloud(24, -46, 58, 36, 9);
      return `<circle class="line" stroke-width="3" fill="#FFFFFF" cx="96" cy="34" r="7"/>`
        + `<circle class="line" stroke-width="3" fill="#FFFFFF" cx="78" cy="10" r="11"/>`
        + shaded(c, '#FFFFFF', '#E3E8EE', -5, -5, 3.5)
        + `<circle class="ink" cx="2" cy="-44" r="5"/><circle class="ink" cx="24" cy="-44" r="5"/><circle class="ink" cx="46" cy="-44" r="5"/>`;
    },
  },

  /* ---- Motion lines (formerly attached to poses) ---- */
  'wave-lines': {
    mirror: true,
    label: 'Wave lines', anchor: [410, 170],
    draw: () => ln('M386,186 Q402,170 388,150 M404,198 Q430,170 408,134 M422,208 Q456,170 428,120', 4.5),
  },
  'running-lines': {
    mirror: true,
    label: 'Running lines (ground)', tint: ['#D8DDE4', '#B4BDC8'], anchor: [20, 470],
    draw: () => {
      const puff = (x: number, y: number, s: number) =>
        shaded(cloud(x, y, 16 * s, 11 * s, 6), '#D8DDE4', '#B4BDC8', -3 * s, -3 * s, 3)
        + hl(`M${f1(x - 9 * s)},${f1(y - 2 * s)} Q${f1(x - 7 * s)},${f1(y - 8 * s)} ${f1(x - 1 * s)},${f1(y - 9 * s)}`, 2.5);
      return ln('M-50,480 L10,480 M-26,496 L46,496 M-66,464 L-24,464 M70,496 L100,496', 4.5)
        + puff(36, 458, 1.35) + puff(-6, 440, 0.95) + puff(-20, 472, 0.7);
    },
  },
  'jump-lines': {
    label: 'Jump lines', anchor: [200, 420],
    draw: () => ln('M44,330 L44,400 M24,360 L24,440 M64,380 L64,430 M356,330 L356,400 M376,360 L376,440 M336,380 L336,430'
      + ' M160,486 L160,512 M200,492 L200,526 M240,486 L240,512', 4),
  },
  'glow-from-above': {
    mirror: true,
    label: 'Glow from above', tint: [GOLD, GOLD_D], anchor: [360, 20],
    draw: () => cl(rays(430, -60, 46, 76, 5, 110, 170), GOLD, 4.5, 0.9)
      + spark(352, 20, 18, GOLD, GOLD_D, 10) + spark(392, 70, 11) + spark(318, -22, 10)
      + twinkle(394, 14, 3.5) + twinkle(340, 58, 3),
  },
  'flying-sweat': {
    mirror: true,
    label: 'Flying sweat', tint: [WATER, WATER_D], anchor: [366, 40],
    draw: () => drop(374, 30, 19, 40) + ln('M350,62 L340,72 M366,70 L362,84 M340,46 L328,50', 3.5),
  },

  /* ---- Others ---- */
  'big-sweat-drop': {
    label: 'Big sweat drop', tint: [WATER, WATER_D], anchor: [322, 86],
    draw: () => drop(324, 78, 36, 4),
  },
  'throbbing-vein': {
    label: 'Throbbing vein', tint: ['#5A7FD6'], anchor: [200, 60],
    draw: () => {
      const id = uid('fxb');
      let d = '';
      for (let i = 0; i < 12; i++) {
        const x = 112 + i * 16, top = 42 + ((x - 200) / 90) ** 2 * 22;
        d += `M${f1(x)},${f1(top)} L${f1(x)},${f1(Math.min(70, top + 16 + (i % 3) * 6))} `;
      }
      return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="72">`
        + `<stop offset="0" stop-color="#5A7FD6"/><stop offset="1" stop-color="#5A7FD6" stop-opacity="0.2"/></linearGradient></defs>`
        + `<path d="${d}" fill="none" stroke="url(#${id})" stroke-width="3.5" stroke-linecap="round"/>`;
    },
  },
  heartbeat: {
    label: 'Heartbeat', tint: ['#E5484D', '#C0313A'], anchor: [356, 30],
    draw: () => ln('M322,16 Q314,30 322,44 M312,8 Q300,30 312,52 M390,16 Q398,30 390,44 M400,8 Q412,30 400,52', 3.5)
      + heart(356, 30, 24, 8, '#E5484D', '#C0313A'),
  },
  shine: {
    label: 'Shine', tint: ['#FFE27A', '#F5C542'], anchor: [334, 20],
    draw: () => `<circle cx="334" cy="20" r="34" fill="#FFE27A" opacity=".45"/>`
      + `<path class="ink" d="${wedge(334, -64, 334, 20, 7)} ${wedge(334, 104, 334, 20, 7)} ${wedge(250, 20, 334, 20, 7)} ${wedge(418, 20, 334, 20, 7)}"/>`
      + spark(334, 20, 30, '#FFE27A', '#F5C542') + ln(rays(334, 20, 42, 56, 4, 45, 405), 3.5)
      + spark(286, -22, 9, '#FFE27A', '#F5C542'),
  },
  gasp: {
    label: 'Gasp (realization)', anchor: [200, 0],
    draw: () => `<path class="ink" d="${wedge(200, 26, 200, -26, 9)} ${wedge(150, 34, 120, -8, 8)} ${wedge(250, 34, 280, -8, 8)} ${wedge(110, 54, 72, 30, 7)} ${wedge(290, 54, 328, 30, 7)}"/>`,
  },
  'gloomy-cloud': {
    label: 'Gloomy cloud', tint: ['#5E6380', '#C9CCD8'], anchor: [64, -14],
    draw: () => {
      const p: string[] = [];
      for (let i = 0; i <= 160; i++) {
        const t = (i / 160) * Math.PI * 6;
        p.push(`${f1(64 + 50 * Math.cos(t) + 20 * Math.cos(t * 4.3))},${f1(-14 + 28 * Math.sin(t) + 14 * Math.sin(t * 3.7))}`);
      }
      const d = `M${p[0]} L${p.slice(1).join(' L')}`;
      return `<ellipse cx="64" cy="-14" rx="82" ry="50" fill="#C9CCD8" opacity=".45"/>` + cl(d, '#5E6380', 4);
    },
  },
  'speech-bubble': {
    label: 'Speech bubble (talking)', tint: ['#FFFFFF', '#E3E8EE'], anchor: [20, -40],
    draw: () => {
      const b = 'M-46,-44 C-46,-74 -12,-92 30,-92 C72,-92 106,-74 106,-44 C106,-16 76,4 38,6 L74,34 L16,6 C-20,2 -46,-16 -46,-44 Z';
      return shaded(b, '#FFFFFF', '#E3E8EE', -6, -6, 4)
        + bang(14, -42, 0.5, 0, '#1A1A1A', '#1A1A1A') + question(46, -44, 0.55, 0, '#1A1A1A', '#1A1A1A');
    },
  },
  'sound-effect': {
    label: 'Sound effect (BOOM!)', tint: ['#F28B30', '#FFE27A'], anchor: [40, -30],
    draw: () => `<path class="line" stroke-width="4" fill="#FFE27A" d="${burst(40, -30, 98, 56, 12, 0.25)}"/>`
      + word(40, -10, 'BOOM!', 40, -10, '#F28B30', 7),
  },
  'ring-of-light': {
    label: 'Ring of light', tint: [GOLD, GOLD_D, '#FFF1B8'], anchor: [200, 0],
    draw: () => `<ellipse cx="200" cy="0" rx="84" ry="24" fill="none" stroke="#FFF1B8" stroke-width="22" opacity=".5"/>`
      + `<ellipse class="line" stroke-width="15" fill="none" cx="200" cy="0" rx="74" ry="18"/>`
      + `<ellipse cx="200" cy="0" rx="74" ry="18" fill="none" stroke="${GOLD}" stroke-width="9"/>`
      + `<path d="M126,0 C126,10 160,18 200,18 C240,18 274,10 274,0" fill="none" stroke="${GOLD_D}" stroke-width="5"/>`
      + hl('M150,-11 C164,-15 182,-17 200,-17', 3.5, 0.9),
  },
  confetti: {
    label: 'Confetti', tint: ['#E5484D', '#F5C542', '#4FB0E8', '#5DC28A', '#B07BE0', '#F48FB1'], anchor: [200, 20],
    draw: () => {
      const cs = ['#E5484D', '#F5C542', '#4FB0E8', '#5DC28A', '#B07BE0', '#F48FB1'];
      const pos: [number, number][] = [[30, 30], [70, -30], [120, 0], [150, -60], [250, -50], [290, 4], [336, -30], [376, 30],
        [16, 110], [384, 120], [40, 200], [366, 214], [210, -10], [100, 70], [310, 70]];
      return pos.map(([x, y], i) => {
        const c = cs[i % cs.length], r = jit(i, 5) * 60;
        if (i % 3 === 2) return os(tp('M-9,0 Q-4.5,-6 0,0 Q4.5,6 9,0', x, y, 1.6, r), c, 4, 1.5); // fluttering ribbon
        const d = tp(i % 3 === 0 ? 'M-7,-4.5 L7,-4.5 L7,4.5 L-7,4.5 Z' : 'M-4.5,-4.5 L4.5,-4.5 L4.5,4.5 L-4.5,4.5 Z', x, y, 1.6, r);
        return `<path class="line" stroke-width="2.5" fill="${c}" d="${d}"/>`;
      }).join('');
    },
  },
  petals: {
    label: 'Petals', tint: ['#F9B8CC', '#EE8DAE'], anchor: [200, 60],
    draw: () => petal(40, 24, 22, -30) + petal(354, 8, 24, 35) + petal(110, -46, 17, 60) + petal(296, -54, 16, -20)
      + petal(386, 124, 17, 80) + petal(16, 150, 16, -70) + petal(376, 262, 18, 20) + petal(24, 304, 16, 140),
  },
  snow: {
    label: 'Snow', tint: ['#E4F4FC', '#9CCBE6'], anchor: [200, 60],
    draw: () => snow(42, 18, 26, 10) + snow(350, -8, 30, 0) + snow(390, 132, 18, 20) + snow(170, -62, 17, 15)
      + snowball(108, -14, 8) + snowball(274, -52, 9) + snowball(18, 110, 7) + snowball(380, 62, 7) + snowball(26, 240, 8) + snowball(378, 300, 9),
  },
  rain: {
    label: 'Rain', tint: ['#7FB8E6', '#4F8CC9'], anchor: [200, 40],
    draw: () => {
      const st: [number, number][] = [[20, -60], [80, -90], [140, -40], [200, -96], [260, -50], [320, -86], [380, -40],
        [-6, 60], [400, 70], [10, 200], [396, 220], [-10, 340], [404, 360]];
      return st.map(([x, y], i) => cl(`M${x},${y} L${x - 12},${y + 36 + (i % 3) * 10}`, '#7FB8E6', 5, 0.9)).join('')
        + drop(58, 30, 13, 18, '#7FB8E6', '#4F8CC9') + drop(346, 8, 14, 18, '#7FB8E6', '#4F8CC9') + drop(388, 160, 11, 18, '#7FB8E6', '#4F8CC9')
        + drop(10, 270, 11, 18, '#7FB8E6', '#4F8CC9');
    },
  },
  flames: {
    label: 'Flames (fired up)', tint: ['#F26B3A', '#D24A2A', '#F7B538', '#FFE7A0'], anchor: [200, 400],
    draw: () => flame(24, 466, 124, -10) + flame(-6, 470, 76, -22) + flame(58, 472, 70, -4)
      + flame(376, 466, 124, 10) + flame(406, 470, 76, 22) + flame(342, 472, 70, 4),
  },
  'focus-lines': {
    label: 'Focus lines (small)', anchor: [200, 230],
    draw: () => {
      let s = '';
      const n = 36;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + jit(i) * 0.05;
        const r0 = 250 + Math.abs(jit(i, 2)) * 40, r1 = 320;
        const cx = 200, cy = 240;
        s += wedge(cx + Math.cos(a) * r0 * 0.78, cy + Math.sin(a) * r0 * 0.88, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.95, 6 + (i % 3) * 2) + ' ';
      }
      return `<path class="ink" d="${s}"/>`;
    },
  },
  leaves: {
    label: 'Leaves', tint: ['#E8923A', '#C96E22', '#8DBF5A', '#5E9A3A'], anchor: [200, 60],
    draw: () => leaf(44, 20, 26, -40, '#E8923A', '#C96E22') + leaf(350, -2, 29, 30, '#8DBF5A', '#5E9A3A')
      + leaf(110, -50, 19, 70, '#8DBF5A', '#5E9A3A') + leaf(388, 120, 20, 110, '#E8923A', '#C96E22')
      + leaf(22, 170, 19, -100, '#8DBF5A', '#5E9A3A') + leaf(290, -60, 17, -20, '#E8923A', '#C96E22'),
  },
  /* ---------- Tears, blushing, dizziness ---------- */
  'tears-sobbing': {
    label: 'Tears (sobbing)', tint: [WATER, WATER_D], anchor: [200, 200],
    draw: () => [[-1, 144], [1, 256]].map(([side, ex]) => {
      // A tear running down the cheek from below the outer side of the eye
      const x = ex + side * 22, y = 150;
      const d = `M${x - 9},${y} C${x - 21},${y + 40} ${x - 5},${y + 72} ${x - 17},${y + 112} C${x - 23},${y + 136} ${x + 19},${y + 140} ${x + 15},${y + 112} C${x + 9},${y + 76} ${x + 23},${y + 40} ${x + 9},${y} Z`;
      return shaded(d, WATER, WATER_D, -4, -3) + hl(`M${x - 4},${y + 22} q-6,20 0,42`, 3.5, 0.8) + drop(ex + side * 70, 104, 11, side * 20);
    }).join(''),
  },
  'tears-welling-up': {
    label: 'Tears (welling up)', tint: [WATER, WATER_D], anchor: [200, 176],
    draw: () => drop(110, 178, 11, -8) + drop(290, 178, 11, 8),
  },
  'blush-lines': {
    label: 'Blush lines', tint: ['#E5484D'], anchor: [200, 182],
    draw: () => [134, 266].map(x => cl(`M${x - 14},${190} l9,-16 M${x - 2},${190} l9,-16 M${x + 10},${190} l9,-16`, '#E5484D', 4)).join('')
      + ln('M326,30 q-9,-15 0,-30 M348,42 q-9,-15 0,-30', 4, 0.45),
  },
  'dizzy-birds': {
    label: 'Dizzy birds', tint: [GOLD, GOLD_D], anchor: [200, 14],
    draw: () => `<ellipse class="line" cx="200" cy="14" rx="100" ry="20" fill="none" stroke-width="3" stroke-dasharray="9 9"/>`
      + star(108, 18, 15, -12) + star(236, -6, 13, 10) + star(300, 26, 11, 24),
  },

  /* ---------- Go-language things ---------- */
  terminal: {
    label: 'Terminal (go run)', tint: [GB, GB_D], anchor: [340, -70],
    draw: () => {
      const x = 244, y = -126, w = 190, h = 108, body = rrect(x, y, w, h, 14), id = uid('fxt');
      return `<g transform="rotate(-4 340 -72)">`
        + `<clipPath id="${id}"><path d="${body}"/></clipPath>`
        + `<path d="${body}" fill="#1E2A33"/>`
        + `<g clip-path="url(#${id})">`
        + `<path fill="#151D24" d="M${x + w - 12},${y} L${x + w},${y} L${x + w},${y + h} L${x},${y + h} L${x},${y + h - 10} L${x + w - 12},${y + h - 10} Z"/>`
        + `<rect x="${x}" y="${y}" width="${w}" height="28" fill="${GB}"/><rect x="${x}" y="${y + 21}" width="${w}" height="7" fill="${GB_D}"/></g>`
        + `<path class="line" stroke-width="4.5" fill="none" d="${body}"/>` + ln(`M${x},${y + 28} L${x + w},${y + 28}`, 3.5)
        + [0, 1, 2].map(i => `<circle class="line" stroke-width="2" fill="${['#F26B5B', '#FDDD00', '#5DC28A'][i]}" cx="${x + 18 + i * 17}" cy="${y + 14}" r="5"/>`).join('')
        + hl(`M${x + 78},${y + 8} L${x + w - 22},${y + 8}`, 3, 0.55)
        + `<text x="${x + 14}" y="${y + 64}" font-family="${MONO}" font-weight="700" font-size="25" fill="#E8F6FA">`
        + `<tspan fill="${GLB}">$</tspan> go run .</text>`
        + `<text x="${x + 14}" y="${y + 94}" font-family="${MONO}" font-weight="700" font-size="22" fill="#7FD49B">ok</text>`
        + `<rect x="${x + 50}" y="${y + 76}" width="13" height="22" rx="2" fill="${GLB}"/>`
        + hl(`M${x + 8},${y + 40} L${x + 8},${y + 86}`, 3, 0.18)
        + `</g>`;
    },
  },
  'test-passed': {
    label: 'Test passed (PASS)', tint: [GREEN, GREEN_D], anchor: [328, -34],
    draw: () => badge(326, -36, -8, GREEN, GREEN_D, 'PASS', true)
      + spark(230, -86, 14, GOLD, GOLD_D, 8) + spark(420, -96, 10) + twinkle(250, -2, 3.5) + twinkle(428, 14, 3),
  },
  'test-failed': {
    label: 'Test failed (FAIL)', tint: [RED, RED_D], anchor: [328, -34],
    draw: () => badge(326, -36, 6, RED, RED_D, 'FAIL', false)
      + ln('M222,-70 L206,-80 M218,-44 L200,-44 M222,-18 L206,-8 M432,-80 L446,-92 M436,-52 L452,-52', 4),
  },
  panic: {
    label: 'panic!', tint: [RED, RED_D, '#FFE27A'], anchor: [80, -56],
    draw: () => shaded(burstE(84, -56, 122, 80, 94, 56, 13, 0.22), '#FFE27A', '#F5C542', -5, -5, 4)
      + shaded(burstE(84, -56, 100, 62, 82, 46, 13, 0.12), RED, RED_D, -5, -5, 4)
      + word2(84, -42, 'panic!', 40, -8, '#FFFFFF', '#E3E8EE', SANS, 7, 150)
      + hl('M22,-80 L40,-92', 4, 0.6),
  },
  'if-err-nil': {
    label: 'if err != nil', tint: ['#FFFFFF', '#E3E8EE'], anchor: [314, -84],
    draw: () => {
      const b = rrect(196, -124, 238, 72, 24);
      return shaded(b, '#FFFFFF', '#E3E8EE', -5, -6, 4.5)
        + `<path fill="#FFFFFF" d="M244,-56 L276,-56 L238,-8 Z"/>` + ln('M244,-54.5 L238,-8 L276,-54.5', 4.5)
        + `<text x="315" y="-78" text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="26" fill="#1A1A1A">`
        + `<tspan fill="${AQUA_D}">if</tspan> err <tspan fill="${FUCH}">!=</tspan> <tspan fill="${GB_D}">nil</tspan></text>`;
    },
  },
  'goroutines': {
    mirror: true,
    label: 'goroutines (running side by side)', tint: [GB, GB_D, GLB], anchor: [200, -40],
    draw: () => {
      const lanes: [number, number, number][] = [[172, 124, 302], [204, 150, 250], [236, 176, 318]];
      let back = '', front = '';
      lanes.forEach(([rx, ry, at], i) => {
        const cx = 200, cy = 72;
        back += ln(arc(cx, cy, rx, ry, at + 12, 346), 3.5, 0.45).replace('fill="none"', 'fill="none" stroke-dasharray="1 11"')
          + cl(arc(cx, cy, rx, ry, 196, at - 14), GLB, 7, 0.7) + cl(arc(cx, cy, rx, ry, at - 44, at - 14), GB, 7);
        const a = (at * Math.PI) / 180;
        front += miniGo(cx + rx * Math.cos(a), cy + ry * Math.sin(a), 21 - i * 2);
      });
      return back + front;
    },
  },
  channel: {
    label: 'channel (<-)', tint: [GB, GB_D, FUCH, FUCH_D], anchor: [200, -40],
    draw: () => {
      const tube = 'M96,-62 L334,-62 A12,24 0 0 1 334,-14 L96,-14 A12,24 0 0 1 96,-62 Z';
      const id = uid('fxc');
      const ball = (x: number) => shaded(circ(x, -38, 14), GB, GB_D, -2.5, -2.5, 3) + dot(x - 5, -43, 3, 0.85);
      return `<clipPath id="${id}"><path d="${tube}"/></clipPath>`
        + `<path d="${tube}" fill="#E4F6FB"/>`
        + `<g clip-path="url(#${id})"><rect x="80" y="-24" width="270" height="12" fill="#BFE7F2"/></g>`
        + cl('M196,-48 L188,-38 L196,-28 M276,-48 L268,-38 L276,-28', '#9CCFE0', 4)
        + ball(146) + ball(232) + ball(312)
        + hl('M106,-54 L320,-54', 4, 0.9)
        + `<path class="line" stroke-width="4.5" fill="none" d="${tube}"/>`
        + `<ellipse class="line" stroke-width="3.5" fill="#BFE7F2" cx="334" cy="-38" rx="12" ry="24"/>`
        + word2(48, -22, '<-', 50, 0, FUCH, FUCH_D, MONO, 7)
        + word2(214, -76, 'chan', 24, 0, GB, GB_D, MONO, 5);
    },
  },
  'code-symbols': {
    label: 'Code symbols ({ } :=)', tint: [GB, GB_D, AQUA, AQUA_D, FUCH, FUCH_D, GOLD, GOLD_D], anchor: [200, -20],
    draw: () => word2(46, 20, '{ }', 50, -10, GB, GB_D, MONO, 7)
      + word2(356, -2, ':=', 50, 10, FUCH, FUCH_D, MONO, 7)
      + word2(116, -74, 'func', 34, -6, AQUA, AQUA_D, MONO, 6)
      + word2(292, -84, 'go', 42, 8, GOLD, GOLD_D, MONO, 6)
      + word2(398, 112, '()', 34, 14, AQUA, AQUA_D, MONO, 6)
      + word2(8, 128, '[]', 32, -14, GOLD, GOLD_D, MONO, 6)
      + twinkle(200, -60, 4) + twinkle(36, -40, 3.5) + twinkle(400, 46, 3.5),
  },
  'rain-of-0s-and-1s': {
    label: 'Rain of 0s and 1s', tint: [GB, GLB], anchor: [200, 0],
    draw: () => {
      const cols: [number, number, number][] = [[-16, 64, 5], [30, -40, 4], [372, -50, 4], [418, 54, 5], [120, -110, 3], [200, -116, 2], [282, -104, 3]];
      return cols.map(([x, y0, n], c) => {
        let s = '';
        for (let i = 0; i < n; i++) {
          const head = i === n - 1, ch = jit(c * 7 + i, 4) > 0 ? '1' : '0';
          s += `<text x="${x}" y="${y0 + i * 34}" text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="32" `
            + `fill="${head ? GLB : GB}" stroke="#1A1A1A" stroke-width="5" stroke-linejoin="round" paint-order="stroke" `
            + `opacity="${f1(head ? 1 : 0.35 + (0.55 * (i + 1)) / n)}">${ch}</text>`;
        }
        return s;
      }).join('');
    },
  },
  'fast-build': {
    mirror: true,
    label: 'Blazing-fast build (light streaks)', tint: [GLB, GB, GOLD, GOLD_D], anchor: [10, 240],
    draw: () => {
      const ys = [118, 172, 226, 290, 352, 410];
      const beams = ys.map((y, i) => {
        const x1 = 50 - Math.abs(jit(i)) * 26 - (i === 0 || i === 5 ? 18 : 0), len = 110 + Math.abs(jit(i, 2)) * 70, x0 = x1 - len;
        const id = uid('fxl');
        return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f1(x0)}" y1="0" x2="${f1(x1)}" y2="0">`
          + `<stop offset="0" stop-color="${GLB}" stop-opacity="0"/><stop offset=".7" stop-color="${GLB}"/><stop offset="1" stop-color="${GB}"/></linearGradient></defs>`
          + `<path d="M${f1(x0)},${y} L${f1(x1)},${y}" stroke="url(#${id})" stroke-width="${i % 2 ? 14 : 19}" stroke-linecap="round" fill="none"/>`
          + `<path d="M${f1(x0 + len * 0.35)},${y} L${f1(x1 - 4)},${y}" stroke="#FFFFFF" stroke-width="${i % 2 ? 4 : 5}" stroke-linecap="round" fill="none" opacity=".9"/>`
          + spark(x1 + 6, y, i % 2 ? 13 : 17, '#FFFFFF', GLB);
      }).join('');
      const bolt = tp('M0.3,-1 L-0.5,0.12 L-0.04,0.12 L-0.3,1 L0.52,-0.18 L0.06,-0.18 L0.3,-1 Z', 30, 50, 40, 12);
      return beams + shaded(bolt, GOLD, GOLD_D, -4, -3, 4) + hl(tp('M0.14,-0.76 L-0.26,-0.18', 30, 50, 40, 12), 3, 0.8);
    },
  },
  defer: {
    label: 'defer (runs later)', tint: [AQUA, AQUA_D], anchor: [344, -50],
    draw: () => {
      const cx = 344, cy = -72, r = 34, a1 = 50;
      const ring = arc(cx, cy, r, r, 150, 360 + a1 - 18);
      const a = (a1 * Math.PI) / 180, ex = cx + r * Math.cos(a), ey = cy + r * Math.sin(a);
      const tx = -Math.sin(a), ty = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
      const head = `M${f1(ex + tx * 14)},${f1(ey + ty * 14)} L${f1(ex - tx * 8 + nx * 15)},${f1(ey - ty * 8 + ny * 15)} `
        + `L${f1(ex - tx * 8 - nx * 15)},${f1(ey - ty * 8 - ny * 15)} Z`;
      return os(ring, AQUA, 12, 3) + shaded(head, AQUA, AQUA_D, -2, -2, 3.5)
        + hl(arc(cx, cy, r, r, 190, 250), 3, 0.7)
        + `<circle class="ink" cx="${cx}" cy="${cy}" r="5"/>` + ln(`M${cx},${cy} L${cx},${cy - 18} M${cx},${cy} L${cx + 13},${cy + 6}`, 4)
        + word2(cx, -6, 'defer', 34, -4, AQUA, AQUA_D, MONO, 6);
    },
  },
  gc: {
    label: 'GC (garbage collection)', tint: ['#8FA3B5', '#6E8496'], anchor: [372, 30],
    draw: () => {
      const can = 'M342,4 L404,4 L397,80 Q396,86 390,86 L356,86 Q350,86 349,80 Z';
      const bits: [number, number, number, string, string][] = [
        [132, -92, -20, GB, GB_D], [206, -112, 10, FUCH, FUCH_D], [278, -100, 28, GOLD, GOLD_D], [334, -62, 50, AQUA, AQUA_D]];
      return ln('M104,-70 Q230,-150 360,-26', 3, 0.35).replace('fill="none"', 'fill="none" stroke-dasharray="2 10"')
        + bits.map(([x, y, r, c, dk], i) => shaded(tp('M-10,-8 L10,-8 L10,8 L-10,8 Z', x, y, 1.45 - i * 0.08, r), c, dk, -2.5, -2.5, 3.5)
          + ln(tp('M-24,-6 L-36,-6 M-22,6 L-30,8', x, y, 1, r), 3.5)).join('')
        + shaded(can, '#8FA3B5', '#6E8496', -6, -4, 4.5)
        + ln('M360,20 L362,72 M386,20 L384,72', 3, 0.55)
        + hl('M352,14 L356,70', 3.5, 0.6)
        + word2(373, 60, 'GC', 26, 0, '#FFFFFF', '#E3E8EE', SANS, 5)
        + `<g transform="rotate(-24 338 4)">` + shaded(rrect(334, -10, 78, 14, 6), '#8FA3B5', '#6E8496', -3, -3, 4)
        + shaded(rrect(362, -20, 22, 11, 4), '#8FA3B5', '#6E8496', -2, -2, 3.5) + `</g>`;
    },
  },
  'flying-gos': {
    label: 'Flying GOs', tint: [GB, GB_D], anchor: [210, 30],
    draw: () => word2(340, 18, 'GO', 54, -12, GB, GB_D, SANS, 7) + word2(64, 14, 'GO', 38, 14, GB, GB_D, SANS, 6)
      + word2(384, 100, 'GO', 28, 20, GB, GB_D, SANS, 5) + word2(292, -54, 'GO', 26, 6, GB, GB_D, SANS, 5)
      + word2(124, -48, 'GO', 22, -10, GB, GB_D, SANS, 5)
      + twinkle(388, -26, 4) + twinkle(30, 62, 3.5) + twinkle(214, -40, 3),
  },
  'level-up': {
    label: 'Level up', tint: [GOLD, GOLD_D], anchor: [200, -50],
    draw: () => {
      const id = uid('fxu'), bar = rrect(110, -34, 180, 22, 11);
      const up = (x: number, y: number, s: number) => shaded(tp('M0,-1 L0.82,-0.06 L0.34,-0.06 L0.34,0.9 L-0.34,0.9 L-0.34,-0.06 L-0.82,-0.06 Z', x, y, s), GOLD, GOLD_D, -s * 0.12, -s * 0.1, 3.5)
        + hl(tp('M-0.16,-0.6 L-0.5,-0.2', x, y, s), 3, 0.75);
      return word2(200, -52, 'LEVEL UP!', 42, 0, GOLD, GOLD_D, SANS, 7, 214)
        + `<clipPath id="${id}"><path d="${bar}"/></clipPath>`
        + `<path d="${bar}" fill="#2A3640"/>`
        + `<g clip-path="url(#${id})"><rect x="110" y="-34" width="152" height="22" fill="${GREEN}"/><rect x="110" y="-20" width="152" height="8" fill="${GREEN_D}"/></g>`
        + hl('M122,-27 L250,-27', 3.5, 0.6)
        + `<path class="line" stroke-width="4" fill="none" d="${bar}"/>`
        + up(44, -56, 34) + up(356, -56, 34) + up(18, 4, 20) + up(384, 6, 20);
    },
  },
  fireworks: {
    label: 'Fireworks', tint: [FUCH, FUCH_D, GOLD, GOLD_D, GB, GB_D], anchor: [200, -40],
    draw: () => firework(72, -54, 66, FUCH, FUCH_D) + firework(334, -82, 54, GOLD, GOLD_D) + firework(396, 40, 34, GB, GB_D)
      + firework(196, -112, 26, GB, GB_D)
      + twinkle(150, -24, 4) + twinkle(262, -26, 3.5) + twinkle(16, 30, 3.5) + twinkle(420, -20, 3),
  },

  /* ---------- Reaction stamps (Slack, Discord, reviews) ---------- */
  lgtm: {
    label: 'LGTM (review approved)', tint: [FUCH, FUCH_D, '#FFF5F8'], anchor: [334, -44],
    draw: () => {
      const cx = 334, cy = -44, w = 184, h = 88;
      const outer = rrect(cx - w / 2, cy - h / 2, w, h, 24), inner = rrect(cx - w / 2 + 12, cy - h / 2 + 12, w - 24, h - 24, 13);
      return `<g transform="rotate(-10 ${cx} ${cy})">`
        + shaded(outer, FUCH, FUCH_D, -5, -6, 5)
        + `<path class="line" stroke-width="3.5" fill="#FFF5F8" d="${inner}"/>`
        + `<path d="${rrect(cx - w / 2 + 19, cy - h / 2 + 19, w - 38, h - 38, 8)}" fill="none" stroke="${FUCH}" stroke-width="2.5" stroke-dasharray="8 6" opacity=".5"/>`
        + word2(cx, cy + 16, 'LGTM', 44, 0, FUCH, FUCH_D, SANS, 5, 126)
        + hl(`M${cx - w / 2 + 26},${cy - h / 2 + 6} L${cx + 46},${cy - h / 2 + 6}`, 3.5, 0.6)
        + dot(cx + w / 2 - 7, cy + 10, 2.2, 0.7) + dot(cx - w / 2 + 6, cy + 22, 1.8, 0.6)
        + `</g>` + twinkle(222, -96, 4) + twinkle(436, 6, 3.5);
    },
  },
  ok: {
    label: 'OK (got it)', tint: [GB, GB_D], anchor: [340, -46],
    draw: () => {
      const cx = 340, cy = -46, r = 52;
      return `<g transform="rotate(12 ${cx} ${cy})">`
        + shaded(circ(cx, cy, r), GB, GB_D, -5, -6, 5)
        + `<circle cx="${cx}" cy="${cy}" r="${r - 9}" fill="none" stroke="#FFFFFF" stroke-width="3.5" opacity=".9"/>`
        + `<circle cx="${cx}" cy="${cy}" r="${r - 15}" fill="none" stroke="${GB_D}" stroke-width="2" stroke-dasharray="5 6"/>`
        + word2(cx, cy + 15, 'OK', 44, 0, '#FFFFFF', '#E3E8EE', SANS, 6, 72)
        + hl(arc(cx, cy, r - 5, r - 5, 200, 250), 3.5, 0.6)
        + `</g>`
        + cl(`M${cx + 34},${cy - 62} L${cx + 44},${cy - 52} L${cx + 64},${cy - 76}`, '#1A1A1A', 12) + cl(`M${cx + 34},${cy - 62} L${cx + 44},${cy - 52} L${cx + 64},${cy - 76}`, GREEN, 6);
    },
  },
  'thank-you': {
    label: 'THANK YOU (thanks)', tint: [PINK, PINK_D, RED, RED_D], anchor: [200, -56],
    draw: () => {
      const tail = (k: number) => {
        const x0 = 200 + k * 116, x1 = 200 + k * 160, xm = 200 + k * 146;
        return shaded(`M${x0},-66 L${x1},-66 L${xm},-42 L${x1},-18 L${x0},-18 Z`, PINK_D, '#C9487A', 0, 0, 4.5)
          + `<path class="line" stroke-width="3" fill="#B03A68" d="M${200 + k * 104},-30 L${x0},-18 L${x0},-30 Z"/>`;
      };
      return `<g transform="rotate(-4 200 -56)">` + tail(-1) + tail(1)
        + shaded('M84,-82 Q200,-92 316,-82 L316,-30 Q200,-40 84,-30 Z', PINK, PINK_D, -5, -6, 5)
        + hl('M98,-74 Q200,-84 300,-74', 3.5, 0.6)
        + word2(200, -45, 'THANK YOU!', 31, 0, '#FFFFFF', '#E3E8EE', SANS, 6, 212)
        + `</g>`
        + heart(352, -104, 22, 14, RED, RED_D) + heart(54, -100, 16, -14, RED, RED_D) + heart(390, -50, 10, 24, RED, RED_D)
        + heart(18, -50, 9, -20, RED, RED_D)
        + twinkle(214, -116, 4) + twinkle(300, -118, 3);
    },
  },
  'checking': {
    mirror: true,
    label: 'Checking (looking into it)', tint: ['#2A3640'], anchor: [350, -16],
    draw: () => {
      const eye = (x: number, y: number) => shaded(`M${x},${y - 30} C${x + 22},${y - 30} ${x + 22},${y + 30} ${x},${y + 30} C${x - 22},${y + 30} ${x - 22},${y - 30} ${x},${y - 30} Z`,
        '#FFFFFF', '#DCE2E8', -4, -4, 4.5)
        + `<circle fill="#2A3640" cx="${x + 7}" cy="${y + 4}" r="10"/>`
        + `<circle class="ink" cx="${x + 8}" cy="${y + 5}" r="5"/>`
        + `<circle fill="#FFFFFF" cx="${x + 4}" cy="${y}" r="3.2"/>`;
      return eye(328, -18) + eye(374, -14)
        + ln('M300,-58 L292,-68 M318,-64 L316,-76 M404,-50 L414,-58', 3.5);
    },
  },
  like: {
    label: 'Like (thumbs up)', tint: [GB, GB_D], anchor: [352, -40],
    draw: () => {
      const x = 352, y = -36, s = 1.25, r = -8, g = (d: string) => tp(d, x, y, s, r);
      const thumb = g('M-30,-12 L-30,-50 C-30,-68 -4,-68 -4,-50 L-4,-10 Z');
      const fist = g('M-32,-10 C-32,-20 -24,-22 -14,-22 L18,-22 C30,-22 30,-8 22,-6 C32,-6 32,8 22,9 C32,10 32,24 21,24 C30,25 30,38 18,38 L-18,38 C-28,38 -32,30 -32,22 Z');
      const cuff = g('M-34,34 L20,34 L20,54 L-34,54 Z');
      return spark(282, -96, 14) + spark(420, -96, 11) + twinkle(296, -24, 3.5) + twinkle(418, 22, 3.5)
        + shaded(cuff, GB, GB_D, -4, -3, 4.5) + hl(g('M-28,40 L12,40'), 3, 0.6)
        + skinShaded(thumb, -4, -3) + skinShaded(fist, -6, -5)
        + `<path class="thin" d="${g('M-10,-50 C-10,-58 -24,-58 -24,-50')}" opacity=".55"/>`
        + `<path class="thin" d="${g('M2,-7 L20,-7 M3,9 L21,9 M4,24 L19,24')}"/>`
        + `<path class="thin" d="${g('M-4,-14 C-12,-8 -18,4 -20,16')}" opacity=".6"/>`
        + hl(g('M-25,-52 L-25,-26'), 3.5, 0.7);
    },
  },
  applause: {
    label: 'Applause (clap clap)', tint: [GOLD, GOLD_D], anchor: [200, 296],
    draw: () => os(rays(200, 296, 50, 84, 3, 194, 238) + rays(200, 296, 50, 84, 3, 302, 346) + 'M200,248 L200,234', GOLD, 5.5, 2.5)
      + spark(118, 250, 14) + spark(286, 244, 16) + spark(118, 344, 10) + spark(282, 348, 10)
      + twinkle(160, 238, 3.5) + twinkle(244, 236, 3),
  },

  /* ---------- Development and releases ---------- */
  release: {
    label: 'Release (rocket)', tint: [FUCH, FUCH_D, GB, GB_D], anchor: [330, -60],
    draw: () => {
      const puff = (x: number, y: number, s: number) =>
        shaded(cloud(x, y, 20 * s, 14 * s, 6), '#E9EDF2', '#B9C3CE', -4 * s, -4 * s, 3.5)
        + hl(`M${f1(x - 11 * s)},${f1(y - 3 * s)} Q${f1(x - 9 * s)},${f1(y - 10 * s)} ${f1(x - 2 * s)},${f1(y - 11 * s)}`, 2.5);
      const tag = rrect(150, -112, 96, 42, 10);
      return puff(214, -2, 1.25) + puff(254, -14, 1.05) + puff(288, -30, 0.85)
        + ln('M300,-8 L280,4 M318,-2 L304,10 M260,20 L240,28', 3.5, 0.6)
        + rocket(352, -82, 1, 50, FUCH, FUCH_D)
        + `<g transform="rotate(-10 198 -91)">`
        + shaded(tag, GB, GB_D, -4, -4, 4.5)
        + `<circle class="line" stroke-width="3" fill="#FFFFFF" cx="165" cy="-91" r="5"/>`
        + word2(208, -79, 'v1.0', 30, 0, '#FFFFFF', '#E3E8EE', SANS, 5, 60)
        + `</g>` + twinkle(410, -24, 3.5) + twinkle(270, -110, 3);
    },
  },
  '404': {
    label: '404 (page not found)', tint: [GB, GB_D], anchor: [200, -40],
    draw: () => {
      const plug = (x: number, k: number) => {
        // k = 1: left plug (facing right), k = -1: right outlet (facing left)
        const bx = k > 0 ? x - 30 : x, d = rrect(bx, -10, 30, 28, 6);
        return os(k > 0 ? `M24,8 C60,8 70,-6 ${bx},4` : `M376,8 C340,8 330,-6 ${bx + 30},4`, '#5A6672', 6, 2.5)
          + shaded(d, '#C3CCD6', '#8F9BA8', -3, -3, 4)
          + (k > 0 ? ln(`M${x},-2 L${x + 12},-2 M${x},10 L${x + 12},10`, 5) : `<circle class="ink" cx="${x + 10}" cy="-1" r="2.8"/><circle class="ink" cx="${x + 10}" cy="9" r="2.8"/>`);
      };
      return word2(200, -34, '404', 82, 0, GB, GB_D, SANS, 7, 196)
        + hl('M118,-84 L118,-50', 4, 0.5)
        + plug(160, 1) + plug(240, -1)
        + ln('M192,-6 L200,2 L194,8 M210,-4 L204,6 L212,12', 3)
        + question(352, -72, 0.78, 14, Q_BLUE, Q_LT) + question(48, -66, 0.6, -16, Q_BLUE, Q_LT);
    },
  },
  mutex: {
    label: 'Mutex (lock)', tint: [GOLD, GOLD_D], anchor: [346, -50],
    draw: () => padlock(346, -54, GOLD, GOLD_D)
      + ln('M296,-98 L284,-108 M286,-70 L270,-72 M396,-98 L408,-108 M406,-70 L422,-72', 3.5)
      + word2(346, 20, 'Lock()', 28, -4, AQUA, AQUA_D, MONO, 5),
  },
  benchmark: {
    label: 'Benchmark (faster)', tint: [GB, GB_D, GREEN, GREEN_D], anchor: [340, -50],
    draw: () => {
      const bars = [[284, 24], [314, 44], [344, 66], [374, 94]].map(([x, h], i) =>
        shaded(rrect(x - 11, 4 - h, 22, h + 4, 5), i === 3 ? GB : GLB, GB_D, -3, -3, 4) + hl(`M${x - 5},${f1(10 - h)} L${x - 5},${f1(-4)}`, 2.5, 0.6)).join('');
      const line = 'M272,-30 L302,-52 L328,-44 L384,-104';
      return ln('M266,-110 L266,8 L410,8', 4.5) + bars
        + os(line, GREEN, 7, 3) + shaded(arrowHead(396, -117, 384, -104, 22, 15), GREEN, GREEN_D, -2, -2, 4)
        + [[272, -30], [302, -52], [328, -44]].map(([x, y]) => `<circle class="line" stroke-width="3" fill="#FFFFFF" cx="${x}" cy="${y}" r="5.5"/>`).join('')
        + spark(236, -96, 12) + twinkle(420, -60, 3.5);
    },
  },
  'party-popper': {
    label: 'Party popper (celebration)', tint: [GOLD, GOLD_D, FUCH], anchor: [200, -20],
    draw: () => popper(40, 26, 1, 34) + popper(360, 26, 1, -34)
      + twinkle(200, -70, 4) + twinkle(150, -30, 3) + twinkle(256, -36, 3.5),
  },
  wip: {
    label: 'WIP (under construction)', tint: ['#F7CF2E', '#D9A91C'], anchor: [344, -50],
    draw: () => {
      const x = 282, y = -108, w = 124, h = 86, panel = rrect(x, y, w, h, 12), id = uid('fxk');
      return shaded(rrect(296, -26, 14, 46, 4), '#C3CCD6', '#8F9BA8', -2, -2, 4) + shaded(rrect(378, -26, 14, 46, 4), '#C3CCD6', '#8F9BA8', -2, -2, 4)
        + `<path class="line" stroke-width="4" fill="#5A6672" d="M288,20 L318,20 L318,28 L288,28 Z M370,20 L400,20 L400,28 L370,28 Z"/>`
        + `<clipPath id="${id}"><path d="${panel}"/></clipPath>`
        + `<path d="${panel}" fill="#D9A91C"/>`
        + `<g clip-path="url(#${id})"><path d="${panel}" fill="#F7CF2E" transform="translate(-5,-5)"/>`
        + stripes(x, y, w, 20, 11, '#1A1A1A') + stripes(x, y + h - 20, w, 20, 11, '#1A1A1A')
        + `<path fill="none" stroke="#1A1A1A" stroke-width="3" d="M${x},${y + 20} L${x + w},${y + 20} M${x},${y + h - 20} L${x + w},${y + h - 20}"/></g>`
        + `<path class="line" stroke-width="5" fill="none" d="${panel}"/>`
        + `<text x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="38" textLength="86" lengthAdjust="spacingAndGlyphs" fill="#1A1A1A">WIP</text>`
        + hl(`M${x + 8},${y + 30} L${x + 8},${y + 56}`, 3.5, 0.6);
    },
  },

  /* ---------- Developer feelings and seasons ---------- */
  'bugs': {
    mirror: true,
    label: 'Bug (bugs crawling)', tint: ['#7DB843', '#55892A'], anchor: [330, 120],
    draw: () => {
      const trail = (d: string) => ln(d, 3.5, 0.4).replace('fill="none"', 'fill="none" stroke-dasharray="1 10"');
      const C = '#7DB843', D = '#55892A';
      return trail('M380,340 C374,310 366,292 356,272') + trail('M240,-4 C262,2 284,14 300,30') + trail('M34,250 C26,290 30,330 44,360')
        + bug(352, 248, 24, -14, C, D) + bug(208, -10, 21, -100, C, D) + bug(46, 378, 20, 170, C, D);
    },
  },
  loading: {
    label: 'Loading (spinner)', tint: [GB, GB_D, GLB], anchor: [352, -52],
    draw: () => {
      const cx = 352, cy = -52, n = 8;
      // The leading dot (12 o'clock) is dark and large; the dots get lighter and smaller going counterclockwise
      const cs = [GB, GB, GLB, GLB, '#A9DFEE', '#A9DFEE', '#D6EFF6', '#D6EFF6'];
      // Short motion lines behind the leading dot
      let s = cl(arc(cx, cy, 66, 66, -78, -24), GB_D, 6, 0.6) + cl(arc(cx, cy, 66, 66, 102, 156), GB_D, 6, 0.6);
      for (let i = n - 1; i >= 0; i--) {
        const a = ((-90 - i * 45) * Math.PI) / 180, r = 15.5 - i * 1.2;
        const x = cx + Math.cos(a) * 40, y = cy + Math.sin(a) * 40;
        s += `<circle class="line" stroke-width="3.5" fill="${cs[i]}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>`
          + (i < 3 ? dot(x - r * 0.32, y - r * 0.32, r * 0.26, 0.85) : '');
      }
      return s;
    },
  },
  done: {
    label: 'DONE (finished)', tint: [GREEN, GREEN_D, '#F1FAF4'], anchor: [330, -50],
    draw: () => {
      const cx = 334, cy = -46, w = 172, h = 74;
      const outer = rrect(cx - w / 2, cy - h / 2, w, h, 10), inner = rrect(cx - w / 2 + 9, cy - h / 2 + 9, w - 18, h - 18, 5);
      const chk = 'M222,-76 L244,-50 L286,-110';
      return `<g transform="rotate(-8 ${cx} ${cy})">`
        + shaded(outer, GREEN, GREEN_D, -4, -5, 5)
        + `<path class="line" stroke-width="3" fill="#F1FAF4" d="${inner}"/>`
        + word2(cx + 20, cy + 15, 'DONE', 40, 0, GREEN, GREEN_D, SANS, 5, 108)
        + dot(cx + 52, cy - 20, 2.4, 0.9) + dot(cx - 10, cy + 24, 2, 0.9) + dot(cx + 66, cy + 18, 1.8, 0.9)
        + `</g>`
        + `<path class="line" stroke-width="26" fill="none" d="${chk}"/>`
        + `<path d="${chk}" fill="none" stroke="${GREEN}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>`
        + cl('M278,-104 L246,-56', GREEN_D, 4, 0.6) + hl('M226,-78 L240,-62', 4, 0.75)
        + twinkle(418, -96, 4) + spark(420, 0, 11);
    },
  },
  ng: {
    label: 'NG (no good)', tint: [RED, RED_D], anchor: [340, -50],
    draw: () => {
      const x = 'M310,-108 L398,-20 M398,-108 L310,-20';
      const cx = 240, cy = -84, r = 38;
      return `<path class="line" stroke-width="36" fill="none" d="${x}"/>`
        + `<path d="${x}" fill="none" stroke="${RED_D}" stroke-width="24" stroke-linecap="round"/>`
        + `<path d="M310,-108 L398,-20 M398,-108 L310,-20" fill="none" stroke="${RED}" stroke-width="24" stroke-linecap="round" transform="translate(-2.5,-3)"/>`
        + hl('M314,-100 L332,-82 M390,-100 L382,-92', 4.5, 0.7)
        + `<g transform="rotate(-14 ${cx} ${cy})">`
        + `<circle class="line" stroke-width="4.5" fill="#FFFFFF" cx="${cx}" cy="${cy}" r="${r}"/>`
        + `<circle fill="none" stroke="${RED}" stroke-width="5" cx="${cx}" cy="${cy}" r="${r - 6}"/>`
        + `<circle fill="none" stroke="${RED}" stroke-width="2" cx="${cx}" cy="${cy}" r="${r - 12}"/>`
        + `<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="32" textLength="46" lengthAdjust="spacingAndGlyphs" fill="${RED}">NG</text>`
        + dot(cx + 12, cy - 18, 2, 0.95) + dot(cx - 16, cy + 6, 1.8, 0.95)
        + `</g>`;
    },
  },
  'soul-leaving': {
    mirror: true,
    label: 'Soul leaving (burned out)', tint: ['#FFFFFF', '#D3E3F0'], anchor: [350, 130],
    draw: () => {
      const soul = 'M334,104 C332,76 350,58 372,58 C396,58 412,78 410,102 C408,132 386,154 356,172 '
        + 'C322,192 288,202 258,214 C236,222 218,230 206,228 C214,220 230,212 250,200 C276,184 302,170 318,152 C328,140 334,122 334,104 Z';
      const op = 0.92;
      return `<g opacity="${op}">` + shaded(soul, '#FFFFFF', '#D3E3F0', -5, -6, 4.5) + `</g>`
        + hl('M344,88 C346,76 356,68 368,67', 4, 0.9)
        + ln('M354,98 q5,4 10,0 M378,98 q5,4 10,0', 3.5)
        + `<ellipse class="ink" cx="371" cy="116" rx="5" ry="6.5"/>`
        + `<circle fill="#F7A8C0" opacity=".6" cx="348" cy="110" r="5"/><circle fill="#F7A8C0" opacity=".6" cx="394" cy="110" r="5"/>`
        + ln('M420,68 q8,-6 6,-16 M426,100 q10,0 14,-8 M318,62 q-8,-6 -6,-16', 3.5, 0.5);
    },
  },
  merge: {
    label: 'Merge (branches joining)', tint: [GB, GB_D, FUCH, FUCH_D], anchor: [330, -50],
    draw: () => {
      const main = 'M232,-20 L402,-20', br = 'M232,-80 L296,-80 C336,-80 338,-20 372,-20';
      const node = (x: number, y: number, c: string, big = false) =>
        `<circle class="line" stroke-width="4" fill="#FFFFFF" cx="${x}" cy="${y}" r="${big ? 14 : 11}"/>`
        + `<circle fill="${c}" cx="${x}" cy="${y}" r="${big ? 7 : 5}"/>`;
      return os(br, FUCH, 9, 3) + os(main, GB, 10, 3)
        + shaded(arrowHead(428, -20, 402, -20, 24, 16), GB, GB_D, -2, -2, 4)
        + node(232, -20, GB) + node(296, -20, GB) + node(232, -80, FUCH) + node(292, -80, FUCH) + node(372, -20, GB, true)
        + twinkle(404, -54, 4) + spark(380, -66, 11);
    },
  },
  birthday: {
    label: 'Birthday (HAPPY BIRTHDAY)', tint: [FUCH, FUCH_D, GOLD, GOLD_D, GB, GB_D, GREEN, GREEN_D], anchor: [200, -60],
    draw: () => {
      const cs: [string, string][] = [[FUCH, FUCH_D], [GOLD, GOLD_D], [GB, GB_D], [GREEN, GREEN_D]];
      return garland(84, 316, -124, 18, 'HAPPY', cs, 44, 46)
        + garland(14, 386, -66, 26, 'BIRTHDAY', [cs[2], cs[3], cs[0], cs[1]], 44, 46)
        + twinkle(40, -110, 4) + twinkle(360, -112, 4) + spark(30, -132, 10) + spark(372, -136, 11);
    },
  },
  halloween: {
    label: 'Halloween (bats and moon)', tint: ['#4A3A6B', '#2E2445', '#FBE38A', '#EFC75E'], anchor: [330, -60],
    draw: () => {
      const mx = 344, my = -66, r = 54;
      return shaded(circ(mx, my, r), '#FBE38A', '#EFC75E', -7, -7, 4.5)
        + `<circle fill="#EFC75E" cx="${mx - 22}" cy="${my - 18}" r="9"/><circle fill="#EFC75E" cx="${mx + 18}" cy="${my + 22}" r="12"/><circle fill="#EFC75E" cx="${mx + 26}" cy="${my - 24}" r="6"/>`
        + hl(arc(mx, my, r - 9, r - 9, 196, 250), 4, 0.7)
        + bat(350, -60, 70, -6, '#4A3A6B', '#2E2445') + bat(222, -104, 44, 12, '#4A3A6B', '#2E2445') + bat(54, -40, 50, -14, '#4A3A6B', '#2E2445')
        + twinkle(140, -96, 3.5, '#FBE38A') + twinkle(420, 10, 3.5, '#FBE38A') + twinkle(18, 30, 3, '#FBE38A');
    },
  },
  'coffee-break': {
    label: 'Coffee break', tint: [GB, GB_D], anchor: [360, -40],
    draw: () => {
      const mug = 'M326,-46 L394,-46 L390,18 Q389,28 379,28 L341,28 Q331,28 330,18 Z';
      const steam = 'M342,-62 C332,-76 352,-86 342,-102 M360,-66 C350,-84 372,-96 360,-118 M378,-62 C368,-76 388,-86 378,-102';
      return os(steam, '#FFFFFF', 6, 3)
        + os('M392,-30 C418,-32 422,8 389,8', GB, 9, 3)
        + `<ellipse class="line" stroke-width="3.5" fill="#E3E8EE" cx="360" cy="32" rx="52" ry="9"/>`
        + shaded(mug, GB, GB_D, -5, -4, 4.5)
        + `<path class="line" stroke-width="3" fill="#FFFFFF" d="M329,-20 L392,-20 L391,-4 L330,-4 Z"/>`
        + `<ellipse class="line" stroke-width="4" fill="#6B4226" cx="360" cy="-46" rx="34" ry="8"/>`
        + `<ellipse fill="#8B5A36" cx="354" cy="-47" rx="20" ry="4"/>`
        + hl('M337,-34 L338,-24 M339,2 L341,16', 4, 0.7)
        + heart(360, -12, 6, 0, FUCH, FUCH_D);
    },
  },
};
