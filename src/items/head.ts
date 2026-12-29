// Head accessories (any number can be stacked).
// Every placement is derived from the head outline (headArc) and the ear positions (L.ears), so they fit the head in the front, three-quarter, side and back views.
//   spot(L, u) ... point on the outline from ear to ear (u = 0 left ear / 0.5 top of the head / 1 right ear) and the outward angle at that point
import type { ItemDef } from '../items';
import type { ViewLayout } from '../gopher';
import { edges, one, unflip } from './kit';
import { f1, uid } from '../shapes';

export type Pt = [number, number];

/* ---------- Helpers for tracing the head outline ---------- */
const arcCache = new Map<string, Pt[]>();
/** Return the head outline as points spaced about 2 apart, in order: left at height y0 -> top -> right at height y0 */
export function headArc(L: ViewLayout, y0 = 170): Pt[] {
  const key = `${L.view}:${y0}`;
  const hit = arcCache.get(key);
  if (hit) return hit;
  const top = L.head.top;
  const left: Pt[] = [], right: Pt[] = [];
  for (let y = y0; y > top + 0.3; y -= Math.max(0.3, Math.min(4, (y - top) / 4))) {
    const e = edges(L.body, y);
    if (e) { left.push([e[0], y]); right.push([e[1], y]); }
  }
  const a = left[left.length - 1], b = right[right.length - 1];
  const raw: Pt[] = [...left, [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.3], ...right.reverse()];
  const pts = resample(raw, 2);
  arcCache.set(key, pts);
  return pts;
}

function resample(p: Pt[], step: number): Pt[] {
  const out: Pt[] = [p[0]];
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (!seg) continue;
    let d = step - carry;
    while (d <= seg) { const t = d / seg; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); d += step; }
    carry = seg - (d - step);
  }
  return out;
}

/** Outward normal (using 4 points before and after, for smoothness) */
function normalAt(p: Pt[], i: number): Pt {
  const a = p[Math.max(0, i - 4)], b = p[Math.min(p.length - 1, i + 4)];
  const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
  return [ty / l, -tx / l];
}
/** Offset the outline outward by d (inward if negative) */
export const offset = (p: Pt[], d: number): Pt[] =>
  p.map((q, i) => { const n = normalAt(p, i); return [q[0] + n[0] * d, q[1] + n[1] * d]; });
export const poly = (p: Pt[]) => 'M' + p.map(q => `${f1(q[0])},${f1(q[1])}`).join(' L');
/** Band along the outline (inner d0 to outer d1) */
export const strip = (p: Pt[], d0: number, d1: number) =>
  `${poly(offset(p, d1))} L${offset(p, d0).reverse().map(q => `${f1(q[0])},${f1(q[1])}`).join(' L')} Z`;
const idx = (p: Pt[], t: number) => Math.max(0, Math.min(p.length - 1, Math.round(t * (p.length - 1))));
/** Part t (0 to 1) of the outline */
export const sub = (p: Pt[], ta: number, tb: number) => p.slice(idx(p, Math.min(ta, tb)), idx(p, Math.max(ta, tb)) + 1);
/** Point t on the outline: position offset outward by d and the outward angle (0 = straight up, + = clockwise) */
export function at(p: Pt[], t: number, d = 0) {
  const i = idx(p, t), n = normalAt(p, i);
  return { x: p[i][0] + n[0] * d, y: p[i][1] + n[1] * d, a: (Math.atan2(n[0], -n[1]) * 180) / Math.PI };
}
export function nearestT(p: Pt[], x: number, y: number) {
  let best = 0, bd = Infinity;
  p.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = i; } });
  return best / (p.length - 1);
}
/** Position t of the left and right ears on the outline */
export function earT(L: ViewLayout): [number, number] {
  const A = headArc(L), e = L.ears;
  return [nearestT(A, e[0][0], e[0][1]), nearestT(A, e[e.length - 1][0], e[e.length - 1][1])];
}
/** Point on the outline from ear to ear. In the back view left and right are swapped (mirror = decorations that have a left/right) */
export function spot(L: ViewLayout, u: number, d = 0, mirror = false) {
  const [t0, t1] = earT(L);
  if (mirror && L.view === 'back') u = 1 - u;
  return at(headArc(L), t0 + (t1 - t0) * u, d);
}
/** Draw only outside the head (parts that wrap behind the head) */
export function behindHead(L: ViewLayout, svg: string) {
  const id = uid('bh');
  return `<clipPath id="${id}"><path clip-rule="evenodd" d="M-400,-400 H800 V900 H-400 Z ${L.body}"/></clipPath>`
    + `<g clip-path="url(#${id})">${svg}</g>`;
}
/** Draw only inside the head (pad = thickness extending outside the outline) */
export function onHeadOnly(L: ViewLayout, svg: string, pad = 0) {
  const id = uid('oh');
  const d = pad ? `${poly(offset(headArc(L, 330), pad))} Z` : L.body;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${svg}</g>`;
}
const place = (x: number, y: number, rot: number, sx: number, sy: number, svg: string) =>
  `<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1(rot)}) scale(${f1(sx)},${f1(sy)})">${svg}</g>`;
/** Far-side decorations look narrower due to depth */
const depth = (L: ViewLayout, far: boolean) => (!far ? 1 : L.side ? 0.72 : L.q34 ? 0.84 : 1);
const HI = (op = 0.6) => `fill="none" stroke="#fff" stroke-linecap="round" opacity="${op}"`;

/* ---------- Parts ---------- */
/** Headphone ear cup (seen edge-on with thickness). Faces right (dir=1); +x is outward */
const CUP_SIDE = (sh: string, shade: string, light: string) =>
  '<rect class="line" fill="#2E3036" x="-16" y="-34" width="20" height="68" rx="10"/>'
  + '<path fill="none" stroke="#4A4D55" stroke-width="3" stroke-linecap="round" d="M-9,-24 L-9,24"/>'
  + `<rect class="line" fill="${sh}" x="-2" y="-38" width="26" height="76" rx="13"/>`
  + `<path fill="${shade}" d="M14,-36 C20,-32 22,-26 22,-14 L22,14 C22,26 20,32 14,36 Z"/>`
  + `<rect class="line" fill="none" x="-2" y="-38" width="26" height="76" rx="13"/>`
  + `<path ${HI()} stroke-width="4" d="M6,-26 L6,4"/>`
  + `<rect class="line" stroke-width="3" fill="${light}" x="22" y="-14" width="7" height="28" rx="3.5"/>`;
/** Headphone ear cup (outer face visible) */
const CUP_FACE = (sh: string, shade: string, light: string) =>
  '<ellipse class="line" fill="#2E3036" cx="9" cy="2" rx="27" ry="37"/>'
  + `<ellipse class="line" fill="${sh}" cx="0" cy="0" rx="26" ry="35"/>`
  + `<path fill="${shade}" d="M18,-24 C26,-12 26,14 16,26 C8,34 -6,36 -14,30 C4,28 18,10 18,-24 Z"/>`
  + `<ellipse class="line" fill="none" cx="0" cy="0" rx="26" ry="35"/>`
  + `<ellipse class="line" stroke-width="3" fill="${light}" cx="1" cy="1" rx="13" ry="19"/>`
  + `<path ${HI()} stroke-width="4" d="M-16,-14 Q-14,-26 -4,-30"/>`;
const YOKE = '<path class="line" fill="#9AA1AB" d="M-5,-48 L5,-48 L5,-30 L-5,-30 Z"/>';

/** Ear shape (cat, rabbit). Root at y=0, pointing up. lean = direction the tip leans outward (+1 right) */
function catEar(lean: number, base: string, shade: string, back: boolean) {
  const s = lean;
  const out = `M${-27 * s},6 C${-26 * s},-18 ${-16 * s},-42 ${-2 * s},-56 Q${4 * s},-61 ${7 * s},-55 C${18 * s},-36 ${26 * s},-16 ${27 * s},6 Z`;
  const inner = `M${-15 * s},2 C${-14 * s},-14 ${-8 * s},-30 ${0 * s},-41 Q${3 * s},-44 ${5 * s},-40 C${11 * s},-28 ${15 * s},-14 ${15 * s},2 Z`;
  const id = uid('ce');
  return `<clipPath id="${id}"><path d="${out}"/></clipPath>`
    + `<path class="line" fill="${base}" d="${out}"/>`
    + `<g clip-path="url(#${id})"><path fill="${shade}" d="M${8 * s},-60 C${16 * s},-30 ${22 * s},-8 ${30 * s},10 L${40 * s},10 L${40 * s},-60 Z"/></g>`
    + (back ? '' : `<path fill="#F2A7BF" d="${inner}"/><path fill="#E287A6" d="M${5 * s},-40 C${11 * s},-28 ${15 * s},-14 ${15 * s},2 L${8 * s},2 C${8 * s},-12 ${6 * s},-26 ${5 * s},-40 Z"/>`
      + `<path class="thin" stroke-width="2.5" d="M${-6 * s},-6 L${-3 * s},-20 M${2 * s},-6 L${3 * s},-22"/>`)
    + `<path class="line" fill="none" d="${out}"/>`
    + `<path ${HI()} stroke-width="3.5" d="M${-19 * s},-8 C${-17 * s},-22 ${-12 * s},-34 ${-6 * s},-42"/>`;
}
function bunnyEar(lean: number, base: string, shade: string, back: boolean, fold: boolean) {
  const s = lean;
  const out = fold
    ? `M${-14 * s},6 C${-20 * s},-24 ${-22 * s},-58 ${-14 * s},-80 C${-8 * s},-96 ${10 * s},-104 ${26 * s},-98 C${38 * s},-92 ${40 * s},-80 ${30 * s},-76 C${20 * s},-74 ${12 * s},-70 ${14 * s},-56 C${16 * s},-36 ${16 * s},-14 ${14 * s},6 Z`
    : `M${-14 * s},6 C${-22 * s},-26 ${-24 * s},-80 ${-8 * s},-106 Q${2 * s},-118 ${12 * s},-104 C${24 * s},-80 ${20 * s},-28 ${14 * s},6 Z`;
  const inner = fold
    ? `M${-6 * s},0 C${-10 * s},-24 ${-12 * s},-52 ${-6 * s},-70 C${-2 * s},-80 ${4 * s},-82 ${8 * s},-74 C${6 * s},-56 ${6 * s},-30 ${6 * s},0 Z`
    : `M${-6 * s},0 C${-12 * s},-26 ${-13 * s},-72 ${-3 * s},-92 Q${2 * s},-98 ${6 * s},-90 C${12 * s},-70 ${10 * s},-26 ${6 * s},0 Z`;
  const id = uid('be');
  return `<clipPath id="${id}"><path d="${out}"/></clipPath>`
    + `<path class="line" fill="${base}" d="${out}"/>`
    + `<g clip-path="url(#${id})"><path fill="${shade}" d="${fold
      ? `M${8 * s},10 C${10 * s},-30 ${8 * s},-60 ${16 * s},-74 C${26 * s},-80 ${36 * s},-82 ${42 * s},-84 L${44 * s},10 Z`
      : `M${8 * s},10 C${14 * s},-30 ${16 * s},-80 ${6 * s},-112 L${30 * s},-112 L${30 * s},10 Z`}"/></g>`
    + (back ? '' : `<path fill="#F2A7BF" d="${inner}"/>`)
    + `<path class="line" fill="none" d="${out}"/>`
    + (fold ? `<path class="thin" d="M${14 * s},-56 C${16 * s},-66 ${22 * s},-72 ${30 * s},-76"/>` : '')
    + `<path ${HI()} stroke-width="3.5" d="M${-15 * s},-20 C${-17 * s},-40 ${-16 * s},-62 ${-10 * s},-78"/>`;
}
/** Horn (root at y=0, pointing up, tip curving outward) */
function horn(lean: number) {
  const s = lean;
  const out = `M${-16 * s},6 C${-16 * s},-14 ${-8 * s},-34 ${8 * s},-48 Q${14 * s},-52 ${14 * s},-45 C${10 * s},-30 ${14 * s},-12 ${17 * s},6 Z`;
  const id = uid('hn');
  return `<clipPath id="${id}"><path d="${out}"/></clipPath>`
    + `<path class="line" fill="#F1E2B8" d="${out}"/>`
    + `<g clip-path="url(#${id})"><path fill="#D8C48E" d="M${4 * s},-50 C${2 * s},-30 ${6 * s},-12 ${8 * s},10 L${30 * s},10 L${30 * s},-50 Z"/>`
    + `<path class="thin" stroke-width="2.5" d="M${-15 * s},-4 Q${0},${-1} ${17 * s},-6 M${-12 * s},-17 Q${2 * s},-14 ${14 * s},-19 M${-6 * s},-29 Q${4 * s},-27 ${12 * s},-31"/></g>`
    + `<path class="line" fill="none" d="${out}"/>`
    + `<path ${HI()} stroke-width="3" d="M${-9 * s},-10 C${-8 * s},-20 ${-4 * s},-28 ${2 * s},-35"/>`;
}
/** Small flower (center 0,0, radius r). Five petals in a single outline */
function blossom(r: number, petal: string, shade: string, center = '#F5C542', rot = 0) {
  const ps = [0, 1, 2, 3, 4].map(i => {
    const a = ((i * 72 + rot - 90) * Math.PI) / 180;
    return [Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58];
  });
  const pr = r * 0.5;
  const circles = (attr: string) => ps.map(([x, y]) => `<circle ${attr} cx="${f1(x)}" cy="${f1(y)}" r="${f1(pr)}"/>`).join('');
  const id = uid('bl');
  return `<clipPath id="${id}">${circles('')}</clipPath>`
    + circles('fill="#1A1A1A" stroke="#1A1A1A" stroke-width="7"')
    + circles(`fill="${petal}"`)
    + `<g clip-path="url(#${id})"><circle fill="${shade}" cx="${f1(r * 0.5)}" cy="${f1(r * 0.5)}" r="${f1(r * 0.75)}"/></g>`
    + ps.map(([x, y]) => `<path stroke="${shade}" stroke-width="2" stroke-linecap="round" d="M${f1(x * 0.35)},${f1(y * 0.35)} L${f1(x * 1.15)},${f1(y * 1.15)}"/>`).join('')
    + `<circle class="line" stroke-width="3" fill="${center}" cx="0" cy="0" r="${f1(r * 0.3)}"/>`
    + `<circle fill="#fff" opacity=".7" cx="${f1(-r * 0.1)}" cy="${f1(-r * 0.1)}" r="${f1(r * 0.09)}"/>`
    + `<path ${HI()} stroke-width="2.5" d="M${f1(ps[4][0] - pr * 0.4)},${f1(ps[4][1] - pr * 0.2)} q${f1(pr * 0.2)},${f1(-pr * 0.5)} ${f1(pr * 0.7)},${f1(-pr * 0.6)}"/>`;
}
/** Leaf (root at 0,0, length len toward +x) */
const leaf = (len: number, w: number) =>
  `<path class="line" stroke-width="3" fill="#7DBE6A" d="M0,0 C${f1(len * 0.3)},${f1(-w)} ${f1(len * 0.75)},${f1(-w)} ${f1(len)},0 C${f1(len * 0.75)},${f1(w)} ${f1(len * 0.3)},${f1(w)} 0,0 Z"/>`
  + `<path fill="#5E9E4E" d="M${f1(len * 0.15)},${f1(w * 0.15)} L${f1(len * 0.9)},${f1(w * 0.1)} C${f1(len * 0.7)},${f1(w * 0.8)} ${f1(len * 0.3)},${f1(w * 0.8)} ${f1(len * 0.15)},${f1(w * 0.15)} Z"/>`
  + `<path stroke="#4C8A3E" stroke-width="2" stroke-linecap="round" d="M${f1(len * 0.12)},0 L${f1(len * 0.8)},0"/>`;

/** Headband (hachimaki): per-view center line y(x) and the position of the knot (back of the head) */
function hachiLine(L: ViewLayout): { y: (x: number) => number; knot?: [number, number, number]; peek?: [number, number] } {
  if (L.side) return { y: x => 56 + (304 - x) * 0.14, knot: [90, 86, 0] };
  if (L.q34) return { y: x => 55 + 0.0006 * (x - 270) ** 2, knot: [68, 78, 0] };
  if (L.view === 'back') return { y: x => 64 + 0.0009 * (x - 200) ** 2, knot: [200, 64, 0] };
  return { y: x => 52 + 0.0011 * (x - 200) ** 2, peek: [318, 74] };
}
/** Knot and two fluttering ends (knot at 0,0, ends flowing toward +x) */
const KNOT_TAILS =
  '<path class="line" fill="#FFFFFF" d="M2,-2 C22,-12 46,-14 66,-6 L62,4 L70,12 C48,8 24,8 4,6 Z"/>'
  + '<path fill="#DCE3EA" d="M8,4 C28,2 48,4 68,10 L70,12 C48,8 24,8 4,6 Z"/>'
  + '<path class="line" fill="none" d="M2,-2 C22,-12 46,-14 66,-6 L62,4 L70,12 C48,8 24,8 4,6 Z"/>'
  + '<path class="line" fill="#FFFFFF" d="M2,4 C18,14 36,26 50,40 L52,28 L62,30 C48,16 26,6 6,-2 Z"/>'
  + '<path fill="#DCE3EA" d="M4,4 C20,12 36,24 50,36 L50,40 C36,26 18,14 2,4 Z"/>'
  + '<path class="line" fill="none" d="M2,4 C18,14 36,26 50,40 L52,28 L62,30 C48,16 26,6 6,-2 Z"/>';
const KNOT =
  '<path class="line" fill="#FFFFFF" d="M0,0 C-10,-16 -26,-14 -24,-2 C-22,10 -8,8 0,0 Z"/>'
  + '<path class="line" fill="#FFFFFF" d="M0,0 C10,-16 26,-14 24,-2 C22,10 8,8 0,0 Z"/>'
  + '<path fill="#DCE3EA" d="M-22,2 C-16,8 -6,6 0,0 C-8,4 -16,5 -22,2 Z M22,2 C16,8 6,6 0,0 C8,4 16,5 22,2 Z"/>'
  + '<rect class="line" fill="#FFFFFF" x="-7" y="-8" width="14" height="15" rx="5"/>';

export const HEAD: Record<string, ItemDef> = {
/* ---------- Head accessories ---------- */
  headphones: {
    label: 'Headphones', cat: 'head', tint: ['#E5484D', '#B83236', '#F28A8D'],
    draw: L => {
      const A = headArc(L);
      const [sh, shade, light] = ['#E5484D', '#B83236', '#F28A8D'];
      const e0 = L.ears[0], e1 = L.ears[L.ears.length - 1];
      // Cup center, rotation, size and appearance
      type Cup = { x: number; y: number; r: number; s: number; face: boolean; dir: number; far: boolean };
      let cups: Cup[];
      if (L.side) cups = [
        { x: e0[0] + 4, y: e0[1] + 14, r: -8, s: 1, face: true, dir: 1, far: false },
        { x: e1[0] + 4, y: e1[1] + 8, r: 10, s: 0.7, face: false, dir: -1, far: true },
      ];
      else if (L.q34) cups = [
        { x: e0[0] - 2, y: e0[1] + 14, r: -14, s: 0.95, face: true, dir: 1, far: false },
        { x: e1[0] + 8, y: e1[1] + 12, r: 30, s: 0.8, face: false, dir: 1, far: true },
      ];
      else cups = [
        { x: e0[0] - 6, y: e0[1] + 16, r: 14, s: 1, face: false, dir: -1, far: false },
        { x: e1[0] + 6, y: e1[1] + 16, r: -14, s: 1, face: false, dir: 1, far: false },
      ];
      // The band runs from the fittings on top of the cups, slightly outside the head outline, to the opposite cup
      const top = (c: Cup) => {
        const r = (c.r * Math.PI) / 180, k = 46 * c.s;
        return [c.x + Math.sin(r) * k, c.y - Math.cos(r) * k] as Pt;
      };
      const [ta, tb] = cups.map(c => nearestT(A, ...top(c)));
      const seg = sub(A, ta, tb);
      const mid = sub(A, ta + (tb - ta) * 0.3, ta + (tb - ta) * 0.7);
      const drawCup = (c: Cup) => place(c.x, c.y, c.r, c.s * c.dir, c.s,
        YOKE + (c.face ? CUP_FACE(sh, shade, light) : CUP_SIDE(sh, shade, light)));
      let s = '';
      for (const c of cups) if (c.far) s += behindHead(L, drawCup(c));
      s += `<path class="line" fill="#3A3D44" d="${strip(seg, 8, 19)}"/>`
        + `<path fill="none" stroke="#5A5E68" stroke-width="3" stroke-linecap="round" d="${poly(offset(seg, 15))}"/>`
        + `<path class="line" fill="#2A2C31" d="${strip(mid, 2, 10)}"/>`
        + `<path fill="none" stroke="#4E525B" stroke-width="2" stroke-dasharray="4 5" d="${poly(offset(mid, 6))}"/>`
        + `<path ${HI(0.35)} stroke-width="3" d="${poly(offset(sub(A, ta + (tb - ta) * 0.12, ta + (tb - ta) * 0.3), 14))}"/>`;
      for (const c of cups) if (!c.far) s += drawCup(c);
      return one('hat', s);
    },
  },
  catears: {
    label: 'Cat ears', cat: 'head', tint: ['#3A3A3A', '#262626'],
    draw: L => {
      const A = headArc(L), [t0, t1] = earT(L);
      const seg = sub(A, t0 + (t1 - t0) * 0.04, t1 - (t1 - t0) * 0.04);
      const back = L.view === 'back';
      let s = '';
      for (const [u, lean] of [[0.25, -1], [0.75, 1]] as const) {
        const p = spot(L, u, 3);
        const k = depth(L, u > 0.5);
        s += place(p.x, p.y, p.a * 0.72, k, 1, catEar(lean, '#3A3A3A', '#262626', back));
      }
      s += `<path class="line" fill="#3A3A3A" d="${strip(seg, -3, 8)}"/>`
        + `<path ${HI(0.35)} stroke-width="2.5" d="${poly(offset(sub(A, t0 + (t1 - t0) * 0.15, t0 + (t1 - t0) * 0.42), 4.5))}"/>`;
      return one('hat', s);
    },
  },
  usamimi: {
    label: 'Bunny ears', cat: 'head', tint: ['#F4F1EC', '#D8D1C6'],
    draw: L => {
      const A = headArc(L), [t0, t1] = earT(L);
      const seg = sub(A, t0 + (t1 - t0) * 0.04, t1 - (t1 - t0) * 0.04);
      const back = L.view === 'back';
      let s = '';
      for (const [u, lean, tilt, fold] of [[0.36, -1, -10, false], [0.64, 1, 12, true]] as const) {
        const p = spot(L, u, 2);
        const k = depth(L, u > 0.5);
        const f = back ? !fold : fold;
        s += place(p.x, p.y, p.a * 0.45 + tilt, k, 1, bunnyEar(f ? 1 : lean, '#F4F1EC', '#D8D1C6', back, f));
      }
      s += `<path class="line" fill="#F28CB1" d="${strip(seg, -3, 8)}"/>`
        + `<path fill="none" stroke="#D9668F" stroke-width="3" stroke-linecap="round" d="${poly(offset(seg, -0.5))}"/>`
        + `<path class="line" fill="none" d="${strip(seg, -3, 8)}"/>`;
      return one('hat', s);
    },
  },
  ribbon: {
    label: 'Ribbon', cat: 'head', tint: ['#F28CB1', '#D9668F', '#FBC4D8'],
    draw: L => {
      const p = spot(L, 0.8, 0, true);
      const k = depth(L, L.view !== 'back') * 1.2;
      const loop = (s: number) => {
        const d = `M${-4 * s},-2 C${-20 * s},-28 ${-50 * s},-30 ${-50 * s},-8 C${-50 * s},12 ${-24 * s},16 ${-4 * s},6 Z`;
        const id = uid('rb');
        return `<clipPath id="${id}"><path d="${d}"/></clipPath><path class="line" fill="#F28CB1" d="${d}"/>`
          + `<g clip-path="url(#${id})"><path fill="#D9668F" d="M${-60 * s},2 C${-40 * s},10 ${-20 * s},8 0,0 L0,20 L${-60 * s},20 Z"/></g>`
          + `<path class="line" fill="none" d="${d}"/>`
          + `<path class="thin" d="M${-8 * s},-1 C${-20 * s},-10 ${-32 * s},-14 ${-40 * s},-12 M${-8 * s},3 C${-18 * s},4 ${-28 * s},2 ${-36 * s},4"/>`
          + `<path ${HI()} stroke-width="3.5" d="M${-38 * s},-20 Q${-28 * s},-26 ${-18 * s},-20"/>`;
      };
      const tail = (s: number) =>
        `<path class="line" fill="#F28CB1" d="M${-2 * s},4 C${-8 * s},16 ${-16 * s},28 ${-24 * s},38 L${-14 * s},38 L${-10 * s},46 C${-4 * s},32 ${2 * s},18 ${4 * s},6 Z"/>`
        + `<path fill="#D9668F" d="M${-1 * s},8 C${-4 * s},20 ${-8 * s},32 ${-10 * s},44 L${-12 * s},40 C${-8 * s},28 ${-4 * s},18 ${-1 * s},8 Z"/>`;
      const bow = tail(1) + tail(-1) + loop(1) + loop(-1)
        + '<rect class="line" fill="#F28CB1" x="-10" y="-11" width="20" height="21" rx="7"/>'
        + '<path fill="#D9668F" d="M-8,3 L8,3 L8,6 Q8,8 6,8 L-6,8 Q-8,8 -8,6 Z"/>'
        + '<rect class="line" fill="none" x="-10" y="-11" width="20" height="21" rx="7"/>'
        + `<path ${HI()} stroke-width="3" d="M-5,-6 L1,-6"/>`;
      return one('hat', place(p.x, p.y, p.a * 0.55, k, 1.2, bow));
    },
  },
  flower: {
    label: 'Flower', cat: 'head', tint: ['#F7A8C4', '#E88AAE'],
    draw: L => {
      const p = spot(L, 0.94, 0, true);
      const k = depth(L, L.view !== 'back');
      const s = place(-14, 14, 130, 1, 1, leaf(30, 9)) + place(14, 14, 50, 1, 1, leaf(26, 8))
        + blossom(34, '#F7A8C4', '#E88AAE', '#F5C542', 10);
      return one('hat', place(p.x, p.y, p.a * 0.4, k, 1, s));
    },
  },
  hachimaki: {
    label: 'Headband', cat: 'head', tint: ['#FFFFFF', '#DCE3EA'],
    draw: L => {
      const H = hachiLine(L), w = 10;
      const xs: number[] = [];
      for (let x = -20; x <= 420; x += 8) xs.push(x);
      const edge = (dy: number) => xs.map(x => [x, H.y(x) + dy] as Pt);
      const top = edge(-w), bot = edge(w);
      const band = `${poly(top)} L${bot.reverse().map(q => `${f1(q[0])},${f1(q[1])}`).join(' L')} Z`;
      // Outline bulged slightly outside the head (fabric thickness)
      const pad = 3, rim = offset(headArc(L, 330), pad);
      const sideLine = rim.filter(([x, y]) => y >= H.y(x) - w - 1 && y <= H.y(x) + w + 1);
      // Split into left and right pieces
      const runs: Pt[][] = [];
      sideLine.forEach((q, i) => {
        if (!i || Math.hypot(q[0] - sideLine[i - 1][0], q[1] - sideLine[i - 1][1]) > 6) runs.push([]);
        runs[runs.length - 1].push(q);
      });
      const shade = edge(3), shade2 = edge(w);
      const disc = L.view === 'front' ? '<circle class="line" stroke-width="3" fill="#E5484D" cx="200" cy="52" r="10"/>'
        : L.q34 ? `<ellipse class="line" stroke-width="3" fill="#E5484D" cx="272" cy="${f1(H.y(272))}" rx="7" ry="9.5"/>` : '';
      let s = onHeadOnly(L,
        `<path fill="#FFFFFF" d="${band}"/>`
        + `<path fill="#DCE3EA" d="${poly(shade)} L${shade2.reverse().map(q => `${f1(q[0])},${f1(q[1])}`).join(' L')} Z"/>`
        + `<path fill="none" stroke="#C3CCD6" stroke-width="2" stroke-linecap="round" d="${poly(edge(-2).filter((_, i) => i % 9 < 4))}"/>`
        + `<path class="line" fill="none" d="${poly(edge(-w))}"/><path class="line" fill="none" d="${poly(edge(w))}"/>`
        + disc, pad);
      s += runs.map(r => `<path class="line" fill="none" d="${poly(r)}"/>`).join('');
      if (H.knot) {
        const [kx, ky, rot] = H.knot;
        s += L.view === 'back'
          ? place(kx, ky, 0, 1, 1, place(2, 2, 62, 1.1, 1.1, KNOT_TAILS)) + place(kx, ky, rot, 1, 1, KNOT)
          // Three-quarter and side: from the knot at the back of the head, the ends flutter backward (left)
          : place(kx, ky, 0, -1, 1, place(0, 0, -14, 1.05, 1.05, KNOT_TAILS)) + place(kx + 2, ky, 90, 0.75, 0.85, KNOT);
      }
      if (H.peek) s = behindHead(L, place(H.peek[0] - 26, H.peek[1] - 10, -8, 1, 1, KNOT_TAILS)) + s;
      return one('hat', s);
    },
  },
  halo: {
    label: 'Halo', cat: 'head', tint: ['#F5C542', '#D9A521', '#FFE58A'],
    draw: L => {
      const p = spot(L, 0.5, 30);
      const tilt = L.side ? -10 : L.q34 ? -6 : 0;
      const ring = (rx: number, ry: number) => `cx="0" cy="0" rx="${rx}" ry="${ry}"`;
      const s = `<ellipse fill="none" stroke="#FFF3B8" stroke-width="26" opacity=".35" ${ring(64, 16)}/>`
        + `<ellipse fill="none" stroke="#1A1A1A" stroke-width="17" ${ring(64, 16)}/>`
        + `<ellipse fill="none" stroke="#F5C542" stroke-width="8" ${ring(64, 16)}/>`
        + '<path fill="none" stroke="#D9A521" stroke-width="4" stroke-linecap="round" d="M60,6 C40,16 -20,18 -48,10"/>'
        + '<path fill="none" stroke="#FFE58A" stroke-width="3" stroke-linecap="round" d="M-58,-6 C-40,-16 -6,-18 18,-15"/>'
        + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8" d="M-40,-14 L-26,-16.5"/>'
        + '<path fill="#FFE58A" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round" d="M78,-26 l3,-9 3,9 9,3 -9,3 -3,9 -3,-9 -9,-3 Z"/>';
      return one('hat', place(p.x, p.y - 6, p.a * 0.3 + tilt, L.side ? 0.78 : L.q34 ? 0.94 : 1, 1, s));
    },
  },
  horns: {
    label: 'Horns', cat: 'head', tint: ['#F1E2B8', '#D8C48E'],
    draw: L => {
      let s = '';
      for (const [u, lean] of [[0.3, -1], [0.7, 1]] as const) {
        const p = spot(L, u, -6);
        s += place(p.x, p.y, p.a * 0.6, depth(L, u > 0.5), 1, horn(lean));
      }
      return one('hat', s);
    },
  },
  flowercrown: {
    label: 'Flower crown', cat: 'head', tint: ['#F7A8C4', '#E88AAE'],
    draw: L => {
      const A = headArc(L), [t0, t1] = earT(L);
      // Front and back: from ear to ear. Three-quarter and side: wraps around toward the front of the head
      const ta = L.side ? nearestT(A, 104, 84) : t0 + (t1 - t0) * 0.02;
      const tb = L.side ? nearestT(A, 300, 66) : L.q34 ? nearestT(A, 304, 66) : t1 - (t1 - t0) * 0.02;
      const seg = sub(A, ta, tb);
      let s = `<path fill="none" stroke="#1A1A1A" stroke-width="8" stroke-linecap="round" d="${poly(offset(seg, 2))}"/>`
        + `<path fill="none" stroke="#6AA85A" stroke-width="3" stroke-linecap="round" d="${poly(offset(seg, 2))}"/>`;
      const n = Math.max(5, Math.round((seg.length * 2) / 34));
      const cols: [string, string, string][] = [
        ['#F7A8C4', '#E88AAE', '#F5C542'], ['#FFFFFF', '#E3E6EA', '#F5C542'], ['#F5D36B', '#DDB244', '#F08A4B'],
      ];
      // Leaves -> then flowers
      for (let i = 0; i < n - 1; i++) {
        const p = at(A, ta + ((tb - ta) * (i + 0.5)) / (n - 1), 3);
        s += place(p.x, p.y, p.a - 90 + (i % 2 ? 20 : -20), 1, i % 2 ? -1 : 1, leaf(22, 7));
      }
      for (let i = 0; i < n; i++) {
        const p = at(A, ta + ((tb - ta) * i) / (n - 1), 3);
        const c = cols[i % 3];
        const r = i % 3 === 0 ? 24 : 20;
        s += place(p.x, p.y, p.a + i * 17, 1, 1, blossom(r, c[0], c[1], c[2]));
      }
      return one('hat', s);
    },
  },
  hairpin: {
    label: 'Hairpin', cat: 'head', tint: ['#F28CB1', '#D9668F'],
    draw: L => {
      const p = spot(L, 0.2, -10, true);
      const k = depth(L, false);
      const pin = (len: number) =>
        `<path fill="none" stroke="#1A1A1A" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" d="M0,0 L${len},0"/>`
        + `<path fill="none" stroke="#F28CB1" stroke-width="5" stroke-linecap="round" d="M0,0 L${len},0"/>`
        + `<path fill="none" stroke="#D9668F" stroke-width="2" stroke-linecap="round" d="M2,2 L${len - 2},2"/>`
        + `<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7" d="M4,-1.5 L${len * 0.45},-1.5"/>`;
      const starD = 'M0,-15 L4.4,-5.4 L14.3,-4.6 L6.8,2.2 L8.8,12.1 L0,7 L-8.8,12.1 L-6.8,2.2 L-14.3,-4.6 L-4.4,-5.4 Z';
      const s = place(-18, -6, 0, 1, 1, pin(40)) + place(-18, 8, 0, 1, 1, pin(36))
        + `<path class="line" stroke-width="4" fill="#F5C542" d="${starD}" transform="translate(24,-6) rotate(12)"/>`
        + '<path fill="#DDA92A" d="M0,7 L8.8,12.1 L6.8,2.2 L14.3,-4.6 L4.4,-5.4 Z" transform="translate(24,-6) rotate(12)"/>'
        + `<path class="line" stroke-width="4" fill="none" d="${starD}" transform="translate(24,-6) rotate(12)"/>`
        + `<circle fill="#fff" opacity=".8" cx="20" cy="-10" r="2.5"/>`;
      return one('hat', place(p.x, p.y, p.a - 90 + (L.view === 'back' ? 30 : -30) + 180 * (L.view === 'back' ? 1 : 0), k, 1, s));
    },
  },
  antenna: {
    label: 'Antenna', cat: 'head', tint: ['#E5484D', '#B83236', '#F28A8D'],
    draw: L => {
      const p = spot(L, L.side ? 0.62 : 0.5, -2);
      const stalk = 'M0,0 C-2,-16 8,-24 6,-38 C4,-50 -6,-54 -4,-66';
      const s = `<path fill="none" stroke="#1A1A1A" stroke-width="10" stroke-linecap="round" d="${stalk}"/>`
        + `<path fill="none" stroke="#9AA1AB" stroke-width="4" stroke-linecap="round" d="${stalk}"/>`
        + '<path class="line" fill="#5A5E68" d="M-15,4 C-15,-10 15,-10 15,4 Z"/>'
        + '<path fill="none" stroke="#7D838D" stroke-width="2.5" stroke-linecap="round" d="M-8,-3 Q-2,-6 4,-5"/>'
        + '<circle class="line" fill="#E5484D" cx="-4" cy="-78" r="14"/>'
        + '<path fill="#B83236" d="M8,-84 C12,-74 6,-64 -6,-64.5 C2,-68 8,-74 8,-84 Z"/>'
        + '<circle class="line" fill="none" cx="-4" cy="-78" r="14"/>'
        + '<circle fill="#F28A8D" cx="-8" cy="-82" r="5"/><circle fill="#fff" opacity=".85" cx="-9" cy="-83" r="2.5"/>';
      return one('hat', place(p.x, p.y, p.a * 0.5, 1, 1, s));
    },
  },
/* ---------- Go-themed head accessories ---------- */
  headset: {
    label: 'Headset with mic', cat: 'head', tint: ['#00ADD8', '#0089AD', '#5DC9E2'],
    draw: L => {
      const A = headArc(L);
      const [sh, shade, light] = ['#00ADD8', '#0089AD', '#5DC9E2'];
      const e0 = L.ears[0], e1 = L.ears[L.ears.length - 1];
      type Cup = { x: number; y: number; r: number; s: number; face: boolean; dir: number; far: boolean };
      let cups: Cup[], boom = '';
      if (L.side) {
        cups = [{ x: e0[0] + 4, y: e0[1] + 14, r: -8, s: 0.85, face: true, dir: 1, far: false },
          { x: e1[0] + 4, y: e1[1] + 8, r: 10, s: 0.6, face: false, dir: -1, far: true }];
        boom = 'M134,100 C136,168 198,210 268,208';
      } else if (L.q34) {
        cups = [{ x: e0[0] - 2, y: e0[1] + 14, r: -14, s: 0.82, face: true, dir: 1, far: false },
          { x: e1[0] + 8, y: e1[1] + 12, r: 30, s: 0.68, face: false, dir: 1, far: true }];
        boom = 'M102,98 C106,168 168,210 236,208';
      } else {
        cups = [{ x: e0[0] - 4, y: e0[1] + 14, r: 14, s: 0.85, face: false, dir: -1, far: false },
          { x: e1[0] + 4, y: e1[1] + 14, r: -14, s: 0.85, face: false, dir: 1, far: false }];
        if (L.view === 'front') boom = 'M80,124 C84,182 116,208 150,208';
      }
      const top = (c: Cup) => {
        const r = (c.r * Math.PI) / 180, k = 46 * c.s;
        return [c.x + Math.sin(r) * k, c.y - Math.cos(r) * k] as Pt;
      };
      const [ta, tb] = cups.map(c => nearestT(A, ...top(c)));
      const seg = sub(A, ta, tb);
      const drawCup = (c: Cup) => place(c.x, c.y, c.r, c.s * c.dir, c.s,
        YOKE + (c.face ? CUP_FACE(sh, shade, light) : CUP_SIDE(sh, shade, light)));
      let s = '';
      for (const c of cups) if (c.far) s += behindHead(L, drawCup(c));
      s += `<path class="line" fill="#2E3036" d="${strip(seg, 6, 15)}"/>`
        + `<path fill="none" stroke="#4A4D55" stroke-width="2.5" stroke-linecap="round" d="${poly(offset(seg, 12))}"/>`
        + `<path ${HI(0.35)} stroke-width="2.5" d="${poly(offset(sub(A, ta + (tb - ta) * 0.12, ta + (tb - ta) * 0.3), 11))}"/>`;
      // Microphone arm (from below the cup to the side of the muzzle) and the foam tip
      if (boom) {
        const end = boom.split(' ').slice(-1)[0].split(',').map(Number) as Pt;
        s += `<path fill="none" stroke="#1A1A1A" stroke-width="10" stroke-linecap="round" d="${boom}"/>`
          + `<path fill="none" stroke="#3A3D44" stroke-width="4.5" stroke-linecap="round" d="${boom}"/>`
          + `<path fill="none" stroke="#7D838D" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="14 40" d="${boom}"/>`
          + place(end[0] + 6, end[1] - 1, -4, 1, 1,
            '<rect class="line" fill="#2E3036" x="-12" y="-9" width="26" height="18" rx="9"/>'
            + '<path fill="#1F2024" d="M-8,4 L12,4 Q12,7 8,7 L-6,7 Q-8,7 -8,4 Z"/>'
            + '<path fill="none" stroke="#4A4D55" stroke-width="1.5" stroke-linecap="round" d="M-4,-5 L-4,5 M2,-5 L2,5 M8,-5 L8,5"/>'
            + '<rect class="line" fill="none" x="-12" y="-9" width="26" height="18" rx="9"/>'
            + `<circle fill="#E5484D" stroke="#1A1A1A" stroke-width="2" cx="-17" cy="0" r="3.2"/>`
            + `<path ${HI(0.6)} stroke-width="2.5" d="M-6,-4.5 L4,-4.5"/>`);
      }
      for (const c of cups) if (!c.far) s += drawCup(c);
      return one('hat', s);
    },
  },
  goroutine: {
    label: 'Goroutine antennas', cat: 'head', tint: ['#00ADD8', '#0089AD', '#5DC9E2'],
    draw: L => {
      const A = headArc(L), [t0, t1] = earT(L);
      const seg = sub(A, t0 + (t1 - t0) * 0.04, t1 - (t1 - t0) * 0.04);
      const back = L.view === 'back';
      // Spring (from root 0,0 upward) + a small Gopher head on top
      let coil = 'M0,0';
      for (let i = 0; i < 5; i++) { const y = -i * 10, k = i % 2 ? -1 : 1; coil += ` C${8 * k},${y - 2} ${8 * k},${y - 8} 0,${y - 10}`; }
      const id = uid('gr');
      const ball = '<circle cx="0" cy="-64" r="15"/>';
      const bobble = (lean: number) =>
        `<path fill="none" stroke="#1A1A1A" stroke-width="9" stroke-linecap="round" d="${coil}"/>`
        + `<path fill="none" stroke="#9AA1AB" stroke-width="3.5" stroke-linecap="round" d="${coil}"/>`
        + '<path class="line" fill="#3A3D44" d="M-11,4 C-11,-7 11,-7 11,4 Z"/>'
        + '<circle class="line" stroke-width="3" fill="#00ADD8" cx="-11" cy="-75" r="5"/><circle class="line" stroke-width="3" fill="#00ADD8" cx="11" cy="-75" r="5"/>'
        + `<clipPath id="${id}${lean > 0 ? 'r' : 'l'}">${ball}</clipPath>`
        + '<circle class="line" fill="#00ADD8" cx="0" cy="-64" r="15"/>'
        + `<g clip-path="url(#${id}${lean > 0 ? 'r' : 'l'})"><circle fill="#0089AD" cx="8" cy="-56" r="14"/></g>`
        + '<circle class="line" fill="none" cx="0" cy="-64" r="15"/>'
        + (back ? `<path ${HI(0.7)} stroke-width="3" d="M-9,-70 Q-6,-76 0,-77"/>`
          : '<circle fill="#fff" stroke="#1A1A1A" stroke-width="2.5" cx="-5.5" cy="-67" r="5"/><circle fill="#fff" stroke="#1A1A1A" stroke-width="2.5" cx="5.5" cy="-67" r="5"/>'
            + '<circle fill="#1A1A1A" cx="-4" cy="-66.5" r="2"/><circle fill="#1A1A1A" cx="7" cy="-66.5" r="2"/>'
            + '<ellipse fill="#F6D2A2" stroke="#1A1A1A" stroke-width="2" cx="0.5" cy="-58.5" rx="4.5" ry="3"/>'
            + `<path ${HI(0.75)} stroke-width="2.5" d="M-11,-62 Q-12,-70 -7,-75"/>`);
      let s = '';
      for (const [u, lean] of [[0.3, -1], [0.7, 1]] as const) {
        const p = spot(L, u, 3);
        s += place(p.x, p.y, p.a * 0.6 + lean * 6, depth(L, u > 0.5) * 1.15, 1.15, bobble(lean));
      }
      s += `<path class="line" fill="#3A3D44" d="${strip(seg, -3, 8)}"/>`
        + `<path ${HI(0.35)} stroke-width="2.5" d="${poly(offset(sub(A, t0 + (t1 - t0) * 0.15, t0 + (t1 - t0) * 0.42), 4.5))}"/>`;
      return one('hat', s);
    },
  },
  codeglyph: {
    label: 'Floating { := }', cat: 'head', tint: ['#00ADD8', '#0089AD', '#5DC9E2'],
    draw: L => {
      const p = spot(L, L.side ? 0.66 : 0.5, 48);
      const br = 'M10,-30 C0,-30 -2,-24 -2,-16 L-2,-8 C-2,-3 -6,0 -12,0 C-6,0 -2,3 -2,8 L-2,16 C-2,24 0,30 10,30';
      const brace = (tf: string) => `<g transform="${tf}">`
        + `<path fill="none" stroke="#1A1A1A" stroke-width="15" ${'stroke-linecap="round" stroke-linejoin="round"'} d="${br}"/>`
        + `<path fill="none" stroke="#00ADD8" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="${br}"/>`
        + `<path fill="none" stroke="#0089AD" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.8,1.8)" d="${br}"/>`
        + `<path fill="none" stroke="#5DC9E2" stroke-width="2.5" stroke-linecap="round" transform="translate(-1.6,-1.4)" d="M8,-30 C1,-30 -2,-26 -2,-18"/></g>`;
      const bar = (y: number) => `<rect class="line" stroke-width="4" fill="#FDDD00" x="-6" y="${y - 4.5}" width="32" height="9" rx="4.5"/>`
        + `<path fill="none" stroke="#D9B800" stroke-width="2.5" stroke-linecap="round" d="M-1,${y + 2} L22,${y + 2}"/>`;
      const dot = (y: number) => `<circle class="line" stroke-width="4" fill="#FDDD00" cx="-21" cy="${y}" r="5.5"/>`;
      const g = brace('translate(-54,0)') + brace('translate(54,0) scale(-1,1)')
        + dot(-9) + dot(9) + bar(-8) + bar(8)
        + '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8" d="M-2,-10 L6,-10 M-2,6 L6,6"/>'
        + '<path fill="#FFF3B8" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round" d="M76,-30 l2.5,-7.5 2.5,7.5 7.5,2.5 -7.5,2.5 -2.5,7.5 -2.5,-7.5 -7.5,-2.5 Z"/>'
        + '<circle fill="#5DC9E2" stroke="#1A1A1A" stroke-width="2" cx="-78" cy="24" r="3.5"/>';
      return one('hat', place(p.x, p.y, p.a * 0.25, L.side ? 0.86 : L.q34 ? 0.94 : 1, 1, unflip(0, g)));
    },
  },
  todonote: {
    label: 'TODO sticky note', cat: 'head', tint: ['#F8DE6A', '#E3C24A', '#FFF0A8'],
    draw: L => {
      const [x, y, r] = L.side ? [282, 70, 22] : L.q34 ? [256, 62, 14] : L.view === 'back' ? [164, 62, -12] : [236, 62, 12];
      const id = uid('td');
      const sheet = 'M-22,-20 L22,-20 L22,8 Q15,11 10,20 L-22,20 Z';
      const g = `<clipPath id="${id}"><path d="${sheet}"/></clipPath>`
        + `<path class="line" stroke-width="4" fill="#F8DE6A" d="${sheet}"/>`
        + `<g clip-path="url(#${id})"><rect fill="#EFD15A" x="-24" y="-22" width="48" height="10"/>`
        + '<path fill="#E3C24A" d="M-24,12 L24,4 L24,24 L-24,24 Z"/>'
        + '<path fill="#C9A73A" opacity=".55" d="M22,8 Q15,11 10,20 L4,20 Q12,10 22,4 Z"/></g>'
        + `<path class="line" stroke-width="4" fill="none" d="${sheet}"/>`
        // Curled-up corner
        + '<path stroke="#1A1A1A" stroke-width="3" stroke-linejoin="round" fill="#FFF0A8" d="M22,8 Q14,8 10,20 Q18,16 22,8 Z"/>'
        + unflip(0, `<text x="0" y="5" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="13" fill="#1A1A1A">TODO</text>`)
        + '<path fill="none" stroke="#CE3262" stroke-width="2.5" stroke-linecap="round" d="M-15,11 Q-4,9 6,11"/>'
        + `<path ${HI(0.75)} stroke-width="2.5" d="M-17,-15 L-6,-15"/>`;
      return one('hat', place(x, y, r, 1.35, 1.35, g));
    },
  },
  vrgoggles: {
    label: 'VR goggles on forehead', cat: 'head', tint: ['#E9EDF2', '#C3CBD5', '#FFFFFF'],
    draw: L => {
      // Strap: center line y(x) around the head
      const yAt: (x: number) => number = L.side ? x => 56 + (272 - x) * 0.24
        : L.q34 ? x => 52 + 0.0008 * (x - 250) ** 2 + (250 - x) * 0.06
          : L.view === 'back' ? x => 62 + 0.0009 * (x - 200) ** 2 : x => 52 + 0.0011 * (x - 200) ** 2;
      const w = 7;
      const xs: number[] = [];
      for (let x = -20; x <= 420; x += 8) xs.push(x);
      const edge = (dy: number) => xs.map(x => [x, yAt(x) + dy] as Pt);
      const band = `${poly(edge(-w))} L${edge(w).reverse().map(q => `${f1(q[0])},${f1(q[1])}`).join(' L')} Z`;
      const bid = uid('vb');
      let s = onHeadOnly(L, `<path fill="#3A3D44" d="${band}"/>`
        + `<path fill="#26282D" d="${poly(edge(2))} L${edge(w).reverse().map(q => `${f1(q[0])},${f1(q[1])}`).join(' L')} Z"/>`
        + `<path fill="none" stroke="#5A5E68" stroke-width="2" stroke-dasharray="5 5" d="${poly(edge(-3))}"/>`
        + `<path class="line" stroke-width="3.5" fill="none" d="${poly(edge(-w))}"/><path class="line" stroke-width="3.5" fill="none" d="${poly(edge(w))}"/>`)
        // Draw the head outline once more over the strap
        + `<clipPath id="${bid}"><path d="${band}"/></clipPath><path class="line" fill="none" clip-path="url(#${bid})" d="${L.body}"/>`;
      if (L.view === 'back') {
        s += '<rect class="line" fill="#3A3D44" x="182" y="52" width="36" height="20" rx="7"/>'
          + '<rect fill="none" stroke="#7D838D" stroke-width="2.5" x="190" y="58" width="20" height="8" rx="3"/>';
        return one('hat', s);
      }
      const id = uid('vr');
      const shell = (d: string, shadeD: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`
        + `<path class="line" fill="#E9EDF2" d="${d}"/>`
        + `<g clip-path="url(#${id})"><path fill="#C3CBD5" d="${shadeD}"/></g>`
        + `<path class="line" fill="none" d="${d}"/>`;
      let g: string, at: [number, number, number];
      if (L.side) {
        // Side: side face of the headset body. Black panel rim at the right (front), face cushion at the bottom
        g = '<rect class="line" fill="#2E3036" x="-30" y="16" width="52" height="12" rx="6"/>'
          + shell('M-32,-14 Q-32,-22 -24,-22 L22,-22 Q30,-22 30,-14 L30,14 Q30,22 22,22 L-24,22 Q-32,22 -32,14 Z', 'M-40,10 L40,4 L40,30 L-40,30 Z')
          + '<path class="line" fill="#1F2329" d="M28,-20 L36,-18 Q40,-17 40,-12 L40,12 Q40,17 36,18 L28,20 Z"/>'
          + '<circle fill="#3A3D44" stroke="#1A1A1A" stroke-width="2.5" cx="-4" cy="0" r="8"/><circle fill="#00ADD8" cx="-4" cy="0" r="3"/>'
          + `<path ${HI(0.8)} stroke-width="3" d="M-24,-15 L4,-15"/>`;
        at = [262, 46, 16];
      } else if (L.q34) {
        g = '<path class="line" fill="#2E3036" d="M-52,14 L58,14 Q64,14 64,20 Q64,26 58,26 L-50,26 Q-56,26 -56,20 Q-56,14 -52,14 Z"/>'
          + shell('M-62,-12 Q-62,-22 -52,-24 L-30,-24 L52,-24 Q66,-24 66,-10 L66,10 Q66,22 52,22 L-52,22 Q-62,22 -62,12 Z', 'M-30,-30 L-30,30 L-70,30 L-70,-30 Z M-30,10 L70,4 L70,30 L-30,30 Z')
          + '<path fill="none" stroke="#1A1A1A" stroke-width="3" stroke-linecap="round" d="M-30,-23 L-30,21"/>'
          + '<rect class="line" stroke-width="4" fill="#1F2329" x="-22" y="-16" width="80" height="30" rx="10"/>'
          + '<path fill="none" stroke="#00ADD8" stroke-width="3" stroke-linecap="round" d="M-12,6 L48,-4"/>'
          + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55" d="M-12,-8 L6,-10"/>'
          + `<path ${HI(0.8)} stroke-width="3" d="M-54,-15 L-40,-17"/>`;
        at = [246, 46, -4];
      } else {
        g = '<rect class="line" fill="#2E3036" x="-62" y="12" width="124" height="14" rx="7"/>'
          + shell('M-76,-10 Q-76,-24 -62,-24 L62,-24 Q76,-24 76,-10 L76,8 Q76,22 62,22 L-62,22 Q-76,22 -76,8 Z', 'M-80,10 L80,2 L80,30 L-80,30 Z M58,-30 Q72,-30 80,-20 L80,30 L66,30 Q70,0 58,-30 Z')
          + '<rect class="line" stroke-width="4" fill="#1F2329" x="-60" y="-16" width="120" height="30" rx="11"/>'
          + '<path fill="none" stroke="#00ADD8" stroke-width="3" stroke-linecap="round" d="M-46,7 L44,-5"/>'
          + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55" d="M-48,-8 L-26,-10"/>'
          + '<circle fill="#00ADD8" stroke="#1A1A1A" stroke-width="1.5" cx="50" cy="8" r="2.5"/>'
          + `<path ${HI(0.8)} stroke-width="3" d="M-66,-14 L-60,-19"/>`;
        at = [200, 44, 0];
      }
      const k = L.side ? 1.3 : 1;
      return one('hat', s + place(at[0], at[1], at[2], k, k, g));
    },
  },
};
