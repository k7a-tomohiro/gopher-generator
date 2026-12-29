import type { ItemDef, Slot, View } from '../items';
import type { ViewLayout } from '../gopher';
import { BODY_FRONT, edges } from '../body';
import { f1, heart, uid } from '../shapes';
import { unflip } from './kit';

/* ---------- Clothes ----------
   Coordinates are plain gopher coordinates (neck line y=232).
   - Fabric (clothes) is automatically clipped to the body silhouette, so draw it generously past the outline.
     Horizontal lines (neckline, hem, stripes) follow the roundness of the torso via ring() / band().
   - Chest decorations (collars, neckties, buttons, logos) are drawn in front-view coordinates; wp() / at() / dot()
     treat the torso as a cylinder and wrap them around to the front in three-quarter and side views (narrower toward the far side).
   - The back view is drawn into 'back' (overlaid on the body), clipped by the item itself to the body shape + the tail hole. */

type L_ = ViewLayout;
type Pt = [number, number];
type Out = [Slot, string][];

const PI = Math.PI;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const NY = 232; // neck line
const SAG = 8; // curvature of the neckline and hem lines (an ellipse, the torso seen slightly from above)
const BOT = 999; // no hem (down to the bottom of the body)

/** Body orientation (rotation angle with the torso treated as a cylinder). Three-quarter and side views face right */
const PHI: Partial<Record<View, number>> = { 'three-quarter': 0.4, side: 0.78 };
const phi = (L: L_) => PHI[L.view] ?? 0;

/** Center and half-width of the torso at height y */
function cyl(L: L_, y: number): [number, number] {
  const e = edges(L.body, clamp(y, 40, 456)) ?? [70, 330];
  return [(e[0] + e[1]) / 2, (e[1] - e[0]) / 2];
}
const frontR = (y: number) => {
  const e = edges(BODY_FRONT, clamp(y, 40, 456));
  return e ? (e[1] - e[0]) / 2 : 130;
};
/** Convert front-view x (at height y) to x in the current view, plus the horizontal compression */
function proj(L: L_, x: number, y: number): [number, number] {
  const p = phi(L);
  if (!p) return [x, 1];
  const Rf = frontR(y), t = Math.asin(clamp((x - 200) / Rf, -1, 1)), a = clamp(t + p, -PI / 2, PI / 2);
  const [c, R] = cyl(L, y);
  return [c + R * Math.sin(a), Math.max(0.15, (R * Math.cos(a)) / (Rf * Math.max(Math.cos(t), 0.35)))];
}
const X = (L: L_, x: number, y: number) => proj(L, x, y)[0];
/** Wrap a path written in front-view coordinates around to the front (write it using absolute "x,y" only) */
const wp = (L: L_, d: string) => (phi(L)
  ? d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, a: string, b: string) => `${f1(X(L, +a, +b))},${b}`)
  : d);
const P = (L: L_, d: string, attrs: string) => `<path ${attrs} d="${wp(L, d)}"/>`;
const dot = (L: L_, x: number, y: number, r: number, attrs: string, ry = r) => {
  const [px, k] = proj(L, x, y);
  return `<ellipse ${attrs} cx="${f1(px)}" cy="${f1(y)}" rx="${f1(r * k)}" ry="${f1(ry)}"/>`;
};
/** Place something drawn centered on (0,0) at front-view (x, y) (compressed horizontally by depth) */
const at = (L: L_, x: number, y: number, svg: string) => {
  const [px, k] = proj(L, x, y);
  return `<g transform="translate(${f1(px)},${f1(y)}) scale(${f1(k)},1)">${svg}</g>`;
};
const pl = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)},${f1(y)}`).join(' ');
/** Subdivide a polyline (so it follows the cylinder when wrapped around) */
function sub(pts: Pt[], step = 10): Pt[] {
  const r: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) r.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return r;
}
const mp = (L: L_, pts: Pt[]) => sub(pts).map(([x, y]) => [X(L, x, y), y] as Pt);
/** Polygon in front-view coordinates (edges curve along the torso) */
const poly = (L: L_, pts: Pt[], attrs: string, close = true) => `<path ${attrs} d="${pl(mp(L, close ? [...pts, pts[0]] : pts))}${close ? ' Z' : ''}"/>`;

/** Horizontal line around the torso (height y, dropping by sag at the center). Extends past the outline */
function ringPts(L: L_, y: number, sag = SAG, n = 20): Pt[] {
  const [c, R] = cyl(L, y);
  const pts: Pt[] = [[c - R - 60, y]];
  for (let i = 0; i <= n; i++) {
    const s = -Math.cos((PI * i) / n);
    pts.push([c + R * s, y + sag * (1 - s * s)]);
  }
  pts.push([c + R + 60, y]);
  return pts;
}
const ringY = (L: L_, sx: number, y: number, sag = SAG) => {
  const [c, R] = cyl(L, y);
  const s = clamp((sx - c) / R, -1, 1);
  return y + sag * (1 - s * s);
};
/** Height of the neck line (at front-view x) */
const nk = (L: L_, x: number) => ringY(L, X(L, x, NY), NY);
const ring = (L: L_, y: number, sag = SAG) => pl(ringPts(L, y, sag));
/** V-neck: cut the center of the neckline down to (200, vy) */
function topPts(L: L_, v?: [number, number]): Pt[] {
  const pts = ringPts(L, NY);
  if (!v) return pts;
  const [a, vy] = v;
  const xa = X(L, 200 - a, NY), xb = X(L, 200 + a, NY);
  return [...pts.filter(p => p[0] < xa), [xa, ringY(L, xa, NY)], ...mp(L, [[200 - a, nk(L, 200 - a)], [200, vy], [200 + a, nk(L, 200 + a)]]).slice(1, -1),
    [xb, ringY(L, xb, NY)], ...pts.filter(p => p[0] > xb)];
}
/** Band between two horizontal lines. If y1 >= 470, down to the bottom of the body */
function band(L: L_, y0: number, y1: number, s0 = SAG, s1 = s0, top?: Pt[]): string {
  const t = top ?? ringPts(L, y0, s0);
  const b: Pt[] = y1 >= 470 ? [[480, 530], [-80, 530]] : ringPts(L, y1, s1).reverse();
  return pl([...t, ...b]) + ' Z';
}
/** Points [x, compression] arranged by azimuth β around the torso (degrees, 0 = front center, + = screen right) */
function around(L: L_, y: number, step: number, off = 0): Pt[] {
  const p = phi(L), [c, R] = cyl(L, y), r: Pt[] = [];
  for (let b = -180 + off; b < 180 + off; b += step) {
    const a = (b * PI) / 180 + p, co = Math.cos(a);
    if (co > 0.12) r.push([c + R * Math.sin(a), co]);
  }
  return r;
}
/** Vertical line at azimuth β (degrees) (side seams, panels). '' if not visible */
function aline(L: L_, b: number, y0: number, y1: number): string {
  const a = (b * PI) / 180 + phi(L);
  if (Math.cos(a) < 0.1) return '';
  const pts: Pt[] = [];
  for (let y = y0; ; y = Math.min(y + 8, y1)) {
    const [c, R] = cyl(L, y);
    pts.push([c + R * Math.sin(a), y]);
    if (y >= y1) break;
  }
  return pl(pts);
}
/** Zigzag around the torso (defined by azimuth, so the pattern stays on the body when the view changes) */
function zig(L: L_, y: number, amp: number, step = 12): string {
  const p = phi(L), [c, R] = cyl(L, y), pts: Pt[] = [];
  for (let k = -24; k <= 24; k++) {
    const a = (k * step * PI) / 180 + p;
    if (Math.abs(a) > PI / 2 + (step * PI) / 180) continue;
    const ca = clamp(a, -PI / 2, PI / 2);
    pts.push([c + R * Math.sin(ca), y + (k % 2 ? amp : -amp) + SAG * Math.cos(ca) ** 2]);
  }
  return pl([[pts[0][0] - 40, pts[0][1]], ...pts, [pts[pts.length - 1][0] + 40, pts[pts.length - 1][1]]]);
}
/** Shading: darken the right side along the outline (light comes from the upper left) */
function shade(L: L_, y0: number, y1: number, w: number, fill: string, op = 1): string {
  const pts: Pt[] = [];
  for (let y = y0; ; y = Math.min(y + 6, y1)) {
    const e = edges(L.body, clamp(y, 40, 458));
    if (e) pts.push([e[1] - w * (y > 420 ? 1 + (y - 420) / 30 : 1), y]);
    if (y >= y1) break;
  }
  const o = op < 1 ? ` opacity="${op}"` : '';
  return `<path fill="${fill}"${o} d="${pl(pts)} L${f1(pts[pts.length - 1][0] + 160)},${f1(y1)} L${f1(pts[0][0] + 160)},${f1(y0)} Z"/>`;
}
/** Highlight: white round-capped line inside the left outline */
function hl(L: L_, y0: number, y1: number, dx = 17, op = 0.55, w = 6): string {
  const pts: Pt[] = [];
  for (let y = y0; y <= y1; y += 8) {
    const e = edges(L.body, y);
    if (e) pts.push([e[0] + dx, y]);
  }
  return `<path fill="none" stroke="#FFFFFF" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" d="${pl(pts)}"/>`;
}

interface Fab {
  c: string; s: string;
  /** Hem height (BOT = down to the bottom of the body) */
  hem?: number;
  /** V-neck [half-width, bottom y] */
  v?: [number, number];
  /** Shading opacity (when overlaid on top of a pattern) */
  op?: number;
}
/** Fabric: base color + shading + hem shading. Patterns go into pattern (placed under the shading) */
function fabric(L: L_, o: Fab, pattern = ''): string {
  const hem = o.hem ?? BOT;
  const top = topPts(L, o.v);
  const low = Math.min(hem, 462);
  let s = `<path fill="${o.c}" d="${band(L, NY, hem, SAG, 10, top)}"/>`;
  const sh = shade(L, NY + 3, low, 26, o.s, o.op ?? 1)
    + (hem >= 470 ? `<path fill="${o.s}"${o.op ? ` opacity="${o.op}"` : ''} d="${band(L, 446, BOT, 12)}"/>`
      : `<path fill="${o.s}"${o.op ? ` opacity="${o.op}"` : ''} d="${band(L, hem - 11, hem, 10)}"/>`);
  s += o.op ? pattern + sh : sh + pattern;
  return s;
}
/** Fabric lines: neckline and hem */
const edgesOf = (L: L_, o: Fab) => `<path class="line" fill="none" d="${pl(topPts(L, o.v))}"/>`
  + ((o.hem ?? BOT) < 470 ? `<path class="line" fill="none" d="${ring(L, o.hem!, 10)}"/>` : '');
/** Ribbing (neck, hem): band + thin vertical lines */
function rib(L: L_, y0: number, y1: number, fill: string, lineC: string, s0 = SAG, s1 = s0): string {
  let s = `<path fill="${fill}" d="${band(L, y0, y1, s0, s1)}"/>`;
  let d = '';
  for (const [x] of around(L, (y0 + y1) / 2, 7)) d += `M${f1(x)},${f1(ringY(L, x, y0, s0) + 3)} L${f1(x)},${f1(ringY(L, x, y1, s1) - 3)} `;
  s += `<path fill="none" stroke="${lineC}" stroke-width="2" stroke-linecap="round" d="${d}"/>`;
  return s;
}
/** Double stitching at the hem */
const stitch = (L: L_, y: number, color: string, sag = 10) =>
  `<path fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="6 5" d="${ring(L, y, sag)}"/>`;
/** Wrinkle (curve in front-view coordinates) */
const folds = (L: L_, d: string, color: string) => P(L, d, `fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"`);

/** Front, three-quarter, side: fabric (clipped) + chest decorations + behind the body */
function wear(clothes: string, chest = '', behind = ''): Out {
  const r: Out = [['clothes', clothes]];
  if (chest) r.push(['chest', chest]);
  if (behind) r.push(['back', behind]);
  return r;
}
/** Back view: overlaid on the body, clipped to the body shape (with the tail hole) */
function backside(clothes: string, over = ''): Out {
  const id = uid('cb');
  return [['back', `<defs><clipPath id="${id}"><path clip-rule="evenodd" d="${BODY_FRONT} `
    + 'M184.5,430 A15.5,12.5 0 1,0 215.5,430 A15.5,12.5 0 1,0 184.5,430 Z"/></clipPath></defs>'
    + `<g clip-path="url(#${id})">${clothes}</g>${over}`]];
}
const isBack = (L: L_) => L.view === 'back';

/** Thick band around the neck (collar, hood rim). Put into clothes so it is clipped exactly to the outline */
function collarBand(L: L_, y0: number, y1: number, c: string, sh: string, extra = ''): string {
  return `<path fill="${c}" d="${band(L, y0, y1)}"/>` + `<path fill="${sh}" d="${band(L, y1 - 7, y1)}"/>` + extra
    + `<path class="line" fill="none" d="${ring(L, y0)}"/>` + `<path class="thin" d="${ring(L, y1)}"/>`;
}
const hoodRim = (L: L_, c: string, s: string) => collarBand(L, 222, 246, c, s, P(L, 'M192,230 Q200,238 210,252', 'class="thin"'));
/** Hood lowered on the back (back view) */
const hoodDown = (c: string, s: string) =>
  `<path class="line" fill="${c}" d="M112,236 Q106,322 200,334 Q294,322 288,236 Z"/>`
  + '<path fill="' + s + '" d="M246,240 Q262,250 270,240 L288,236 Q290,300 230,326 Q270,292 246,240 Z"/>'
  + '<path class="thin" d="M200,240 L200,332"/>'
  + `<path class="line" fill="none" d="M112,236 Q106,322 200,334 Q294,322 288,236"/>`;

/** Button (front-view coordinates) */
const btn = (L: L_, x: number, y: number, r: number, fill: string, holes = true) =>
  dot(L, x, y, r, `class="line" stroke-width="3" fill="${fill}"`)
  + (holes ? dot(L, x - r * 0.3, y, 1.3, 'fill="#1A1A1A" opacity=".6"') + dot(L, x + r * 0.3, y, 1.3, 'fill="#1A1A1A" opacity=".6"') : '');
/** Right edge of a breast pocket on the far half (x0..x1): narrowed in side view, where it would run into the outline */
const pkR = (L: L_, x0: number, x1: number) => (L.view === 'side' ? x0 + (x1 - x0) * 0.6 : x1);
const mirror = (pts: Pt[]) => pts.map(([x, y]) => [400 - x, y] as Pt);
const font = 'font-family="Arial Black, Arial, sans-serif" font-weight="900"';

/** Go brand colors */
const GO = { B: '#00ADD8', LB: '#5DC9E2', A: '#00A29C', F: '#CE3262', Y: '#FDDD00' };
const mono = 'font-family="Menlo, Consolas, DejaVu Sans Mono, monospace" font-weight="700"';
/** Code text (color-coded tspans). (x, y) is the centered baseline */
const code = (x: number, y: number, parts: [string, string][], size: number, extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" xml:space="preserve" ${mono} font-size="${size}"${extra ? ' ' + extra : ''}>`
  + parts.map(([t, c]) => `<tspan fill="${c}">${t}</tspan>`).join('') + '</text>';
/** T-shirt base (neck ribbing, hem stitching, wrinkles, highlight) */
const teeBase = (L: L_, o: Fab, r1: string, r2: string, hlOp = 0.55) =>
  fabric(L, o) + rib(L, NY, 246, r1, r2) + `<path class="thin" d="${ring(L, 246)}"/>` + stitch(L, (o.hem ?? 426) - 9, r2)
  + folds(L, 'M110,396 Q124,388 138,398 M262,398 Q276,390 292,398', r1) + hl(L, 258, 330, 17, hlOp);

/** Hoodie (shared by hoodie and the go run . hoodie). print = chest print (goes into clothes) */
function hoodieOf(L: L_, c: string, sh: string, dk: string, print = '', cordC = '#F1F3F5', tipC = '#3A3F46'): Out {
  const o: Fab = { c, s: sh, hem: 432 };
  const base = fabric(L, o)
    + rib(L, 412, 432, sh, dk, 10, 10) + `<path class="thin" d="${ring(L, 412, 10)}"/>`
    + hl(L, 262, 330);
  if (isBack(L)) return backside(base + edgesOf(L, o) + hoodDown(c, sh) + hoodRim(L, c, sh));
  const pocket = 'M132,348 L268,348 Q278,348 281,358 L296,412 L104,412 L119,358 Q122,348 132,348 Z';
  const clothes = base
    + P(L, pocket, `fill="${c}"`) + P(L, 'M232,350 L268,348 Q278,348 281,358 L296,412 L250,412 Z', `fill="${sh}"`)
    + P(L, pocket, 'class="thin"')
    + P(L, 'M122,356 Q150,362 152,412 M278,356 Q250,362 248,412', 'class="thin"')
    + P(L, 'M128,358 Q144,372 146,408', `fill="none" stroke="${dk}" stroke-width="3" stroke-linecap="round"`)
    + P(L, 'M140,356 L260,356', `fill="none" stroke="${dk}" stroke-width="2" stroke-dasharray="5 4"`)
    + print + edgesOf(L, o) + hoodRim(L, c, sh);
  const cord = (d: string) => P(L, d, 'fill="none" stroke="#1A1A1A" stroke-width="8" stroke-linecap="round"')
    + P(L, d, `fill="none" stroke="${cordC}" stroke-width="3.5" stroke-linecap="round"`);
  const chest = cord('M184,246 Q180,272 182,300') + cord('M216,246 Q222,272 218,300')
    + P(L, 'M179,298 L185,298 L185,314 L179,314 Z', `class="line" stroke-width="3" fill="${tipC}"`)
    + P(L, 'M215,298 L221,298 L221,314 L215,314 Z', `class="line" stroke-width="3" fill="${tipC}"`)
    + dot(L, 184, 244, 4.5, 'class="line" stroke-width="2.5" fill="#D5DAE0"') + dot(L, 216, 244, 4.5, 'class="line" stroke-width="2.5" fill="#D5DAE0"');
  return wear(clothes, chest);
}

export const CLOTHES: Record<string, ItemDef> = {
  'shirt-tie': {
    label: 'Shirt and tie', cat: 'clothes', tint: ['#E5484D', '#B83A3F', '#2F3E7A'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#DCE3EB', hem: 432 };
      if (isBack(L)) {
        return backside(fabric(L, o)
          + `<path fill="#FFFFFF" d="${band(L, NY, 246)}"/><path class="thin" d="${ring(L, 246)}"/>`
          + `<path class="thin" stroke="#B9C3CF" d="${ring(L, 272, 6)}"/>`
          + '<path class="thin" stroke="#B9C3CF" d="M188,276 L184,304 M212,276 L216,304"/>'
          + folds(L, 'M112,404 Q126,396 140,404 M262,402 Q276,394 292,402', '#B9C3CF')
          + hl(L, 262, 330) + edgesOf(L, o));
      }
      const tieId = uid('tie'), pr = pkR(L, 236, 276);
      const blade = 'M192,266 L208,266 L222,352 L200,374 L178,352 Z';
      const clothes = fabric(L, o)
        + P(L, 'M207,250 L207,300 L207,350 L207,400 L207,430', 'fill="none" stroke="#B9C3CF" stroke-width="3"')
        + poly(L, [[236, 292], [pr, 292], [pr, 330], [(236 + pr) / 2, 336], [236, 330]], 'class="thin" fill="#F7F9FB"')
        + P(L, `M236,300 L${f1(pr)},300`, 'class="thin" stroke="#B9C3CF"')
        + folds(L, 'M108,398 Q124,388 140,398 M258,400 Q272,390 290,398 M150,420 Q162,412 172,420', '#B9C3CF')
        + hl(L, 262, 340) + edgesOf(L, o);
      const chest = btn(L, 201, 392, 4.5, '#FFFFFF', false) + btn(L, 201, 418, 4.5, '#FFFFFF', false)
        // Necktie
        + `<defs><clipPath id="${tieId}"><path d="${wp(L, blade)}"/></clipPath></defs>`
        + P(L, blade, 'fill="#E5484D"')
        + `<g clip-path="url(#${tieId})">`
        + P(L, 'M200,266 L230,266 L230,380 L200,380 Z', 'fill="#B83A3F"')
        + P(L, 'M170,296 L232,270 M170,326 L232,300 M170,356 L232,330', 'fill="none" stroke="#2F3E7A" stroke-width="7"')
        + '</g>'
        + P(L, 'M190,284 L184,340', 'fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".55"')
        + P(L, blade, 'class="line" fill="none"')
        + P(L, 'M188,246 L212,246 L207,267 L193,267 Z', 'class="line" fill="#E5484D"')
        + P(L, 'M200,247 L212,246 L207,267 L200,267 Z', 'fill="#B83A3F"')
        + P(L, 'M188,246 L212,246 L207,267 L193,267 Z', 'class="line" fill="none"')
        // Collar
        + P(L, 'M140,235 Q168,237 199,246 L184,288 Q170,272 146,256 Q137,246 140,235 Z', 'class="line" fill="#FFFFFF"')
        + P(L, 'M260,235 Q232,237 201,246 L216,288 Q230,272 254,256 Q263,246 260,235 Z', 'class="line" fill="#FFFFFF"')
        + P(L, 'M216,284 Q232,270 252,258 L256,252 Q236,266 214,278 Z', 'fill="#DCE3EB"');
      return wear(clothes, chest);
    },
  },
  tshirt: {
    label: 'Go T-shirt', cat: 'clothes', tint: ['#3A55B4', '#2D4494', '#22377A'],
    draw: L => {
      const o: Fab = { c: '#3A55B4', s: '#2D4494', hem: 426 };
      const neck = rib(L, NY, 246, '#2D4494', '#22377A') + `<path class="thin" d="${ring(L, 246)}"/>`;
      const base = fabric(L, o) + neck + stitch(L, 417, '#22377A')
        + folds(L, 'M110,396 Q124,388 138,398 M262,398 Q276,390 292,398', '#2D4494') + hl(L, 258, 330);
      if (isBack(L)) return backside(base + edgesOf(L, o));
      const logo = at(L, L.side ? 184 : 206, 334, unflip(0,
        `<text x="0" y="22" text-anchor="middle" ${font} font-style="italic" font-size="64" fill="#6AD7E5" `
        + 'stroke="#1A1A1A" stroke-width="3" paint-order="stroke" stroke-linejoin="round">GO</text>'))
        + P(L, 'M124,322 L146,322 M118,336 L142,336 M126,350 L144,350', 'fill="none" stroke="#6AD7E5" stroke-width="5" stroke-linecap="round"');
      return wear(base + logo + edgesOf(L, o));
    },
  },
  border: {
    label: 'Striped shirt', cat: 'clothes', tint: ['#2D3A7A'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#14204F', hem: 430, op: 0.16 };
      let stripes = '';
      for (let y = 262; y < 420; y += 26) stripes += `<path fill="#2D3A7A" d="${band(L, y, y + 12)}"/>`;
      const s = fabric(L, o, stripes)
        + `<path class="thin" stroke="#C9D1DA" d="${ring(L, 244)}"/>`
        + folds(L, 'M108,400 Q122,392 136,402 M264,402 Q278,392 294,402', '#14204F" opacity=".35')
        + hl(L, 250, 256, 18, 0.0) + edgesOf(L, o);
      return isBack(L) ? backside(s) : wear(s);
    },
  },
  sweater: {
    label: 'Sweater', cat: 'clothes', tint: ['#C2363B', '#A12A2F', '#7F1F24'],
    draw: L => {
      const o: Fab = { c: '#C2363B', s: '#5A1013', hem: 432, op: 0.22 };
      const W = '#F7F2EA';
      let pat = `<path fill="none" stroke="${W}" stroke-width="5" stroke-linejoin="round" d="${zig(L, 292, 6)}"/>`
        + `<path fill="none" stroke="${W}" stroke-width="5" stroke-linejoin="round" d="${zig(L, 352, 6)}"/>`;
      for (const [x, k] of around(L, 322, 30, 15)) pat += `<g transform="translate(${f1(x)},${f1(ringY(L, x, 322))}) scale(${f1(k)},1)"><path fill="${W}" d="${heart(0, 0, 9)}"/></g>`;
      for (const [x, k] of around(L, 272, 15)) pat += `<ellipse fill="${W}" cx="${f1(x)}" cy="${f1(ringY(L, x, 272))}" rx="${f1(3.2 * k)}" ry="3.2"/>`;
      for (const [x, k] of around(L, 374, 15, 7.5)) pat += `<ellipse fill="${W}" cx="${f1(x)}" cy="${f1(ringY(L, x, 374))}" rx="${f1(3.2 * k)}" ry="3.2"/>`;
      // Knit ribs (vertical ridges)
      let knit = '';
      for (const [x] of around(L, 400, 10, 5)) knit += `M${f1(x)},${f1(ringY(L, x, 392))} l0,10 `;
      pat += `<path fill="none" stroke="#A12A2F" stroke-width="2" stroke-linecap="round" d="${knit}"/>`;
      const s = fabric(L, o, pat)
        + rib(L, NY, 252, '#A12A2F', '#7F1F24') + `<path class="thin" d="${ring(L, 252)}"/>`
        + rib(L, 410, 432, '#A12A2F', '#7F1F24', 10, 10) + `<path class="thin" d="${ring(L, 410, 10)}"/>`
        + hl(L, 262, 330) + edgesOf(L, o);
      return isBack(L) ? backside(s) : wear(s);
    },
  },
  hoodie: {
    label: 'Hoodie', cat: 'clothes', tint: ['#8E99A6', '#7B8694', '#66717E'],
    draw: L => hoodieOf(L, '#8E99A6', '#7B8694', '#66717E'),
  },
  labcoat: {
    label: 'Lab coat', cat: 'clothes', tint: ['#A8D8F0', '#8EC3DF', '#2F3E7A'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#DCE3EB' };
      if (isBack(L)) {
        return backside(fabric(L, o)
          + `<path fill="#FFFFFF" d="${band(L, NY, 250)}"/><path class="thin" d="${ring(L, 250)}"/>`
          + '<path class="thin" stroke="#B9C3CF" d="M200,250 L200,378"/><path class="thin" d="M200,384 L200,408 M206,384 L206,408"/>'
          + '<rect class="thin" fill="#F2F5F8" x="140" y="366" width="120" height="18" rx="6"/>'
          + '<circle class="thin" fill="#FFFFFF" cx="154" cy="375" r="4"/><circle class="thin" fill="#FFFFFF" cx="246" cy="375" r="4"/>'
          + hl(L, 262, 360) + edgesOf(L, o));
      }
      const shirt = 'M150,' + f1(nk(L, 150)) + ' L250,' + f1(nk(L, 250)) + ' L200,324 Z';
      const pk = (x: number, w = 54) => poly(L, [[x, 384], [x + w, 384], [x + w - 2, 426], [x + 2, 426]], 'class="thin" fill="#F7F9FB"')
        + P(L, `M${x},392 L${x + w},392`, 'class="thin" stroke="#B9C3CF"');
      const clothes = fabric(L, o)
        + P(L, shirt, 'fill="#A8D8F0"') + P(L, `M200,${f1(nk(L, 200))} L250,${f1(nk(L, 250))} L200,324 Z`, 'fill="#8EC3DF"')
        + P(L, 'M194,242 L206,242 L204,254 L196,254 Z M196,254 L204,254 L210,300 L200,318 L190,300 Z', 'class="thin" fill="#2F3E7A"')
        + P(L, 'M200,326 L200,340 L200,380 L200,420 L200,470', 'class="thin"')
        + pk(94) + pk(252, phi(L) ? 36 : 54) // far pocket: narrower when turned so it stays inside the outline
        + folds(L, 'M118,446 Q130,438 142,446 M258,448 Q272,440 286,448 M226,360 Q232,378 228,396', '#B9C3CF')
        + hl(L, 262, 380) + edgesOf(L, o);
      const lapel: Pt[] = [[144, 236], [200, 324], [188, 342], [152, 290], [160, 278], [136, 268], [132, 250]];
      const pr = pkR(L, 236, 276), p1 = f1(236 + (pr - 236) * 0.3), p2 = f1(236 + (pr - 236) * 0.65);
      const chest = P(L, `M${p1},284 L${p1},306 M${p2},288 L${p2},306`, 'fill="none" stroke="#1A1A1A" stroke-width="9" stroke-linecap="round"')
        + P(L, `M${p1},284 L${p1},306`, 'fill="none" stroke="#3B82F6" stroke-width="4.5" stroke-linecap="round"')
        + P(L, `M${p2},288 L${p2},306`, 'fill="none" stroke="#E5484D" stroke-width="4.5" stroke-linecap="round"')
        + poly(L, [[236, 298], [pr, 298], [pr, 336], [(236 + pr) / 2, 342], [236, 336]], 'class="thin" fill="#FFFFFF"')
        + P(L, `M236,306 L${f1(pr)},306`, 'class="thin" stroke="#B9C3CF"')
        + poly(L, lapel, 'class="line" stroke-linejoin="round" fill="#FFFFFF"')
        + poly(L, mirror(lapel), 'class="line" stroke-linejoin="round" fill="#FFFFFF"')
        + poly(L, [[256, 236], [262, 250], [242, 262], [222, 300]], 'fill="none" stroke="#DCE3EB" stroke-width="4" stroke-linecap="round"', false)
        + btn(L, 212, 352, 6, '#F2F5F8') + btn(L, 212, 394, 6, '#F2F5F8') + btn(L, 212, 436, 6, '#F2F5F8');
      return wear(clothes, chest);
    },
  },
  santasuit: {
    label: 'Santa suit', cat: 'clothes', tint: ['#E5484D', '#C23A3F'],
    draw: L => {
      const o: Fab = { c: '#E5484D', s: '#C23A3F' };
      const fur = '#FFFFFF', furS = '#DDE3EA';
      const curls = (y: number, step: number) => around(L, y, step).map(([x, k]) =>
        `<path fill="none" stroke="#C9D1DA" stroke-width="2.5" stroke-linecap="round" d="M${f1(x - 5 * k)},${f1(ringY(L, x, y) + 2)} q${f1(5 * k)},-6 ${f1(10 * k)},0"/>`).join('');
      const belt = `<path fill="#2A2A2A" d="${band(L, 352, 376)}"/>`
        + `<path fill="none" stroke="#55595F" stroke-width="3" d="${ring(L, 358)}"/>`
        + `<path class="thin" d="${ring(L, 352)}"/><path class="thin" d="${ring(L, 376)}"/>`;
      const hem = `<path fill="${fur}" d="${band(L, 432, BOT)}"/><path fill="${furS}" d="${band(L, 452, BOT, 12)}"/>`
        + curls(444, 22) + `<path class="line" fill="none" d="${ring(L, 432)}"/>`;
      const collar = collarBand(L, 222, 252, fur, furS, curls(236, 20));
      const buckle = (x: number, k: number) => `<g transform="translate(${f1(x)},${f1(ringY(L, x, 364))}) scale(${f1(k)},1)">`
        + '<rect class="line" stroke-width="4" fill="#F5C542" x="-22" y="-17" width="44" height="34" rx="5"/>'
        + '<rect class="thin" fill="#2A2A2A" x="-12" y="-8" width="24" height="16" rx="2"/>'
        + '<path fill="none" stroke="#FFF3C4" stroke-width="2.5" stroke-linecap="round" d="M-17,-11 L-4,-11"/></g>';
      if (isBack(L)) {
        return backside(fabric(L, o) + belt + hem + hl(L, 262, 340) + edgesOf(L, o) + collar);
      }
      const strip = poly(L, [[186, 250], [214, 250], [214, 432], [186, 432]], `fill="${fur}"`)
        + poly(L, [[203, 250], [214, 250], [214, 432], [203, 432]], `fill="${furS}"`);
      const clothes = fabric(L, o) + strip
        + P(L, 'M186,250 L186,300 L186,352 M214,250 L214,300 L214,352 M186,376 L186,432 M214,376 L214,432', 'class="thin"')
        + belt + hem
        + folds(L, 'M118,412 Q130,404 144,412 M258,414 Q272,404 288,414', '#C23A3F')
        + hl(L, 262, 340) + edgesOf(L, o) + collar;
      const [bx, bk] = proj(L, 200, 364);
      const chest = btn(L, 200, 284, 6, '#2A2A2A', false) + btn(L, 200, 318, 6, '#2A2A2A', false) + buckle(bx, bk);
      return wear(clothes, chest);
    },
  },
  safetyvest: {
    label: 'Safety vest', cat: 'clothes', tint: ['#FF8A1F', '#E07415'],
    draw: L => {
      const shirt: Fab = { c: '#4A6FA5', s: '#3D5D8C' };
      const vest: Fab = { c: '#FF8A1F', s: '#E07415', hem: 434 };
      const tape = (y: number) => `<path fill="#E3E8EC" d="${band(L, y, y + 16)}"/>`
        + `<path fill="none" stroke="#FFFFFF" stroke-width="3" opacity=".9" d="${ring(L, y + 5)}"/>`
        + `<path fill="none" stroke="#AEB8C2" stroke-width="2" stroke-dasharray="2 6" d="${ring(L, y + 11)}"/>`
        + `<path class="thin" d="${ring(L, y)}"/><path class="thin" d="${ring(L, y + 16)}"/>`;
      const pants = `<path fill="#33476A" d="${band(L, 434, BOT)}"/>`;
      if (isBack(L)) {
        return backside(fabric(L, shirt) + pants + fabric(L, vest) + tape(326) + tape(370)
          + unflip(200, `<text x="200" y="304" text-anchor="middle" ${font} font-size="26" fill="#1A1A1A" opacity=".8">SAFETY</text>`)
          + hl(L, 262, 320) + edgesOf(L, vest));
      }
      const gap: Pt[] = [[172, nk(L, 172)], [228, nk(L, 228)], [214, 302], [214, 434], [186, 434], [186, 302]];
      const clothes = fabric(L, shirt) + pants + fabric(L, vest) + tape(326) + tape(370)
        + poly(L, gap, 'fill="#4A6FA5"')
        + poly(L, [[203, 290], [214, 302], [214, 434], [203, 434]], 'fill="#3D5D8C"')
        + P(L, `M172,${f1(nk(L, 172))} L186,302 L186,340 L186,400 L186,434 M228,${f1(nk(L, 228))} L214,302 L214,340 L214,400 L214,434`, 'class="line" fill="none"')
        + P(L, 'M200,302 L200,434', 'class="thin" stroke="#2E4A75"')
        + poly(L, [[124, 278], [158, 278], [158, 300], [124, 300]], 'class="thin" fill="#FFFFFF"')
        + P(L, 'M130,286 L150,286 M130,293 L144,293', 'fill="none" stroke="#9AA5B1" stroke-width="2.5" stroke-linecap="round"')
        + folds(L, 'M114,414 Q126,406 140,414 M262,414 Q276,404 290,414', '#E07415')
        + hl(L, 262, 318) + edgesOf(L, vest);
      const chest = P(L, 'M174,236 L198,250 L190,272 Z', 'class="line" fill="#4A6FA5"')
        + P(L, 'M226,236 L202,250 L210,272 Z', 'class="line" fill="#4A6FA5"')
        + btn(L, 200, 318, 4, '#2E4A75', false) + btn(L, 200, 352, 4, '#2E4A75', false) + btn(L, 200, 400, 4, '#2E4A75', false);
      return wear(clothes, chest);
    },
  },
  astronaut: {
    label: 'Space suit', cat: 'clothes', tint: ['#F2F4F7', '#D5DAE0', '#E3E7EC'],
    draw: L => {
      const o: Fab = { c: '#F2F4F7', s: '#D5DAE0' };
      let joint = '';
      for (const y of [380, 392, 404]) joint += `<path fill="#E3E7EC" d="${band(L, y, y + 6)}"/><path fill="none" stroke="#A9B3BE" stroke-width="2.5" d="${ring(L, y + 6)}"/>`;
      const collar = collarBand(L, 220, 246, '#B8C2CC', '#8D98A5', `<path fill="none" stroke="#E8EEF2" stroke-width="4" d="${ring(L, 227)}"/>`);
      const base = fabric(L, o) + joint
        + folds(L, 'M114,440 Q126,432 140,440 M260,442 Q274,434 288,442', '#C3CAD3') + hl(L, 258, 360);
      if (isBack(L)) {
        const pack = '<rect class="line" fill="#E3E7EC" x="122" y="258" width="156" height="150" rx="20"/>'
          + '<path fill="#C3CAD3" d="M236,262 L258,258 Q278,258 278,280 L278,386 Q278,408 256,408 L236,408 Z"/>'
          + '<rect class="line" fill="none" x="122" y="258" width="156" height="150" rx="20"/>'
          + '<path class="thin" d="M146,290 L254,290 M146,306 L254,306 M146,322 L254,322"/>'
          + '<circle class="line" stroke-width="3" fill="#E5484D" cx="160" cy="374" r="9"/><circle class="line" stroke-width="3" fill="#3B82F6" cx="188" cy="374" r="9"/>'
          + '<path class="line" fill="none" stroke-width="7" d="M122,300 Q96,308 98,340"/><path fill="none" stroke="#B8C2CC" stroke-width="3" d="M122,300 Q96,308 98,340"/>';
        return backside(base + edgesOf(L, o) + collar, pack);
      }
      const panel = P(L, 'M152,298 L248,298 L248,360 L152,360 Z', 'class="line" fill="#D5DAE0"')
        + P(L, 'M210,300 L248,300 L248,358 L210,358 Z', 'fill="#C3CAD3"')
        + P(L, 'M152,298 L248,298 L248,360 L152,360 Z', 'class="line" fill="none"')
        + P(L, 'M162,308 L200,308 L200,326 L162,326 Z', 'class="thin" fill="#2B3A4A"')
        + P(L, 'M166,318 L174,314 L180,320 L188,312 L196,318', 'fill="none" stroke="#6AE3A0" stroke-width="2" stroke-linecap="round"')
        + dot(L, 216, 316, 6, 'class="thin" fill="#E5484D"') + dot(L, 234, 316, 6, 'class="thin" fill="#3B82F6"')
        + dot(L, 216, 342, 6, 'class="thin" fill="#2BB673"') + dot(L, 234, 342, 6, 'class="thin" fill="#F5C542"')
        + P(L, 'M164,342 L198,342', 'fill="none" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round"')
        + P(L, 'M164,342 L184,342', 'fill="none" stroke="#F5C542" stroke-width="3" stroke-linecap="round"');
      const flag = poly(L, [[100, 280], [134, 280], [134, 302], [100, 302]], 'class="thin" fill="#FFFFFF"')
        + poly(L, [[100, 280], [114, 280], [114, 291], [100, 291]], 'fill="#3B5BAA"')
        + P(L, 'M114,284 L134,284 M114,291 L134,291 M100,297 L134,297', 'fill="none" stroke="#E5484D" stroke-width="2.5"')
        + poly(L, [[100, 280], [134, 280], [134, 302], [100, 302]], 'class="thin"');
      const hose = P(L, 'M160,360 Q150,396 104,398', 'fill="none" stroke="#1A1A1A" stroke-width="9" stroke-linecap="round"')
        + P(L, 'M160,360 Q150,396 104,398', 'fill="none" stroke="#B8C2CC" stroke-width="4" stroke-linecap="round"');
      const e = edges(L.body, 300)!;
      const pack = phi(L) ? `<rect class="line" fill="#E3E7EC" x="${f1(e[0] - (L.side ? 30 : 18))}" y="250" width="90" height="156" rx="18"/>`
        + `<path class="thin" d="M${f1(e[0] - (L.side ? 18 : 8))},280 l0,96"/>` : '';
      return wear(base + flag + edgesOf(L, o) + collar, hose + panel, pack);
    },
  },
  sailor: {
    label: 'Sailor outfit', cat: 'clothes', tint: ['#2D3A7A', '#232E63'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#DCE3EB', hem: 426 };
      const N = '#2D3A7A';
      if (isBack(L)) {
        return backside(fabric(L, o)
          + `<path fill="${N}" d="M84,${NY} L316,${NY} L316,332 L84,332 Z"/>`
          + '<path fill="#232E63" d="M280,232 L316,232 L316,332 L280,332 Z"/>'
          + '<path fill="none" stroke="#FFFFFF" stroke-width="4" d="M98,232 L98,318 L302,318 L302,232 M108,232 L108,308 L292,308 L292,232"/>'
          + '<path class="line" fill="none" d="M84,232 L84,332 L316,332 L316,232"/>'
          + folds(L, 'M110,400 Q124,392 138,402 M262,400 Q276,392 292,402', '#B9C3CF')
          + hl(L, 340, 390) + edgesOf(L, o));
      }
      const top: Pt[] = [];
      for (let x = 20; x <= 150; x += 13) top.push([x, nk(L, x)]);
      const collar: Pt[] = [...top, [200, 304], ...mirror(top).reverse(), [380, 272], [200, 334], [20, 272]];
      /* Turned views: points past the back of the torso (where X() clamps) are pushed off the body, so the collar
         wraps around to the outline and the clip makes the body outline its back edge (no sliver along the edge). */
      const vmap = (pts: Pt[]) => (phi(L)
        ? sub(pts).map(([x, y]) => [x < 202 - frontR(y) ? -40 : X(L, x, y), y] as Pt)
        : pts);
      const vpoly = (pts: Pt[], attrs: string, close = true) =>
        `<path ${attrs} d="${pl(vmap(close ? [...pts, pts[0]] : pts))}${close ? ' Z' : ''}"/>`;
      const stripe = (y0: number, y1: number) => vpoly([[20, y0], [200, y1], [380, y0]], 'fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"', false);
      // Side view: the back flap hangs down the back; its outer corner is rounded into the body outline
      let flap = '';
      if (L.view === 'side') {
        const xi = (y: number) => X(L, 60, y), e0 = (y: number) => (edges(L.body, y) ?? [70, 330])[0];
        const ty = (x: number) => f1(ringY(L, x, NY) + 3);
        const fy = 330, fp = `M${f1(xi(NY))},${ty(xi(NY))} L${f1(xi(fy) - 4)},${fy} L${f1(e0(fy) + 12)},${fy} `
          + `Q${f1(e0(fy) + 2)},${fy} ${f1(e0(fy - 14) - 2)},${fy - 14} L-40,${fy - 14} L-40,${NY + 3} L${f1(e0(NY) - 2)},${ty(e0(NY))} Z`;
        const cid = uid('flap');
        flap = `<defs><clipPath id="${cid}"><path d="${fp}"/></clipPath></defs><path fill="${N}" d="${fp}"/>`
          + `<g clip-path="url(#${cid})"><path fill="#FFFFFF" d="M-40,302 L${f1(xi(302))},302 L${f1(xi(306))},306 L-40,306 Z M-40,312 L${f1(xi(312))},312 L${f1(xi(316))},316 L-40,316 Z"/></g>`
          + `<path class="line" fill="none" stroke-linejoin="round" d="M${f1(xi(NY))},${f1(ringY(L, xi(NY), NY))} L${f1(xi(fy) - 4)},${fy} L${f1(e0(fy) + 12)},${fy} Q${f1(e0(fy) + 2)},${fy} ${f1(e0(fy - 14) - 2)},${fy - 14}"/>`;
      }
      const clothes = fabric(L, o)
        + vpoly(collar, `fill="${N}"`)
        + poly(L, [[200, 334], [380, 272], [380, 232], [270, 236]], 'fill="#232E63"')
        + stripe(262, 322) + stripe(252, 311)
        + vpoly(collar, 'class="line" stroke-linejoin="round" fill="none"') + flap
        + folds(L, 'M110,400 Q124,392 138,402 M262,400 Q276,392 292,402', '#B9C3CF')
        + hl(L, 340, 390) + edgesOf(L, o);
      const chest = P(L, 'M188,292 L212,292 L208,312 L192,312 Z', 'class="line" fill="#E5484D"')
        + P(L, 'M193,310 L174,354 L188,348 L199,314 Z', 'class="line" fill="#E5484D"')
        + P(L, 'M207,310 L226,354 L212,348 L201,314 Z', 'class="line" fill="#C23A3F"')
        + P(L, 'M200,293 L212,292 L208,312 L200,312 Z', 'fill="#C23A3F"')
        + P(L, 'M188,292 L212,292 L208,312 L192,312 Z', 'class="line" fill="none"');
      return wear(clothes, chest);
    },
  },
  hero: {
    label: 'Superhero', cat: 'clothes', tint: ['#3A55B4', '#2D4494'],
    draw: L => {
      const o: Fab = { c: '#3A55B4', s: '#2D4494' };
      const lower = `<path fill="#E5484D" d="${band(L, 398, BOT, 10)}"/>`
        + shade(L, 400, 462, 26, '#C23A3F') + `<path fill="#C23A3F" d="${band(L, 446, BOT, 12)}"/>`
        + `<path fill="#F5C542" d="${band(L, 380, 400, 10)}"/>` + `<path fill="#D9A92E" d="${band(L, 394, 400, 10)}"/>`
        + `<path class="thin" d="${ring(L, 380, 10)}"/><path class="line" fill="none" d="${ring(L, 400, 10)}"/>`;
      const base = fabric(L, o) + lower + hl(L, 262, 350);
      if (isBack(L)) return backside(base + edgesOf(L, o));
      const shield = 'M200,262 L248,278 Q248,334 200,360 Q152,334 152,278 Z';
      const clothes = base
        + folds(L, 'M150,346 Q172,356 196,350 M204,350 Q228,356 250,346', '#2D4494')
        + edgesOf(L, o);
      const chest = P(L, shield, 'class="line" fill="#F5C542"')
        + P(L, 'M200,264 L248,278 Q248,334 200,358 Z', 'fill="#D9A92E"')
        + P(L, 'M200,274 L236,286 Q236,328 200,348 Q164,328 164,286 Z', 'fill="none" stroke="#E5484D" stroke-width="3.5" stroke-linejoin="round"')
        + P(L, shield, 'class="line" fill="none"')
        + P(L, 'M164,284 L188,276', 'fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".7"')
        + at(L, 200, 312, unflip(0, `<text x="0" y="17" text-anchor="middle" ${font} font-size="48" fill="#E5484D" stroke="#1A1A1A" stroke-width="2.5" paint-order="stroke">G</text>`))
        + at(L, 200, 390, '<rect class="line" stroke-width="3.5" fill="#F5C542" x="-14" y="-12" width="28" height="22" rx="4"/><rect fill="#D9A92E" x="-7" y="-5" width="14" height="8" rx="2"/>');
      return wear(clothes, chest);
    },
  },
  happi: {
    label: 'Happi coat', cat: 'clothes', tint: ['#24407A', '#1B3263'],
    draw: L => {
      const o: Fab = { c: '#24407A', s: '#1B3263', hem: 446 };
      const W = '#F4F1EA';
      let dia = '';
      for (const [x, k] of around(L, 429, 14)) {
        if (isBack(L) && Math.abs(x - 200) < 22) continue; // the tail sits there
        const y = ringY(L, x, 429, 10);
        dia += `M${f1(x)},${f1(y - 5)} l${f1(5 * k)},5 l${f1(-5 * k)},5 l${f1(-5 * k)},-5 Z `;
      }
      const hemPat = `<path fill="${W}" d="${band(L, 420, 438, 10)}"/><path fill="#24407A" d="${dia}"/>`
        + `<path class="thin" d="${ring(L, 420, 10)}"/><path class="thin" d="${ring(L, 438, 10)}"/>`;
      const below = `<path fill="#2A2A2A" d="${band(L, 446, BOT, 10)}"/>`;
      if (isBack(L)) {
        return backside(fabric(L, o) + below + hemPat + `<path fill="${W}" d="${band(L, NY, 246)}"/><path class="thin" d="${ring(L, 246)}"/>`
          + '<circle class="line" fill="#F4F1EA" cx="200" cy="320" r="54"/><circle fill="none" stroke="#24407A" stroke-width="4" cx="200" cy="320" r="45"/>'
          + unflip(200, '<text x="200" y="342" text-anchor="middle" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-weight="700" font-size="62" fill="#E5484D">祭</text>')
          + hl(L, 262, 300) + edgesOf(L, o));
      }
      const shortB: Pt[] = [[142, nk(L, 142)], [172, nk(L, 172)], [222, 446], [192, 446]];
      const longB: Pt[] = [[228, nk(L, 228)], [258, nk(L, 258)], [210, 446], [180, 446]];
      const clothes = fabric(L, o) + below + hemPat
        + poly(L, shortB, `class="thin" fill="${W}"`)
        + poly(L, longB, `class="thin" fill="${W}"`)
        + poly(L, [[250, nk(L, 250)], [258, nk(L, 258)], [210, 446], [202, 446]], 'fill="#D9D3C5"')
        + poly(L, longB, 'class="thin"')
        + at(L, 236, 300, '<g transform="rotate(14)">' + unflip(0, '<text x="0" y="8" text-anchor="middle" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-weight="700" font-size="22" fill="#E5484D">祭</text>') + '</g>')
        + dot(L, 132, 360, 22, 'class="thin" fill="none" stroke="#F4F1EA" stroke-width="3"')
        + at(L, 132, 360, unflip(0, '<text x="0" y="9" text-anchor="middle" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-weight="700" font-size="26" fill="#F4F1EA">粋</text>'))
        + folds(L, 'M262,402 Q276,394 292,404', '#1B3263')
        + hl(L, 262, 330) + edgesOf(L, o);
      return wear(clothes);
    },
  },
  overalls: {
    label: 'Overalls', cat: 'clothes', tint: ['#4A78C2', '#3E67AA', '#335A99'],
    draw: L => {
      const shirt: Fab = { c: '#F5C542', s: '#DDAA2E' };
      const D = '#4A78C2', DS = '#3E67AA', ST = '#F0A23A';
      const sew = (d: string) => P(L, d, `fill="none" stroke="${ST}" stroke-width="2" stroke-dasharray="5 4"`);
      const pants = `<path fill="${D}" d="${band(L, 364, BOT, 10)}"/>` + shade(L, 366, 462, 26, DS)
        + `<path fill="${DS}" d="${band(L, 446, BOT, 12)}"/>`
        + `<path fill="none" stroke="${ST}" stroke-width="2" stroke-dasharray="5 4" d="${ring(L, 372, 10)}"/>`
        + `<path class="line" fill="none" d="${ring(L, 364, 10)}"/>`;
      const shirtPart = fabric(L, shirt) + rib(L, NY, 244, '#DDAA2E', '#C2922A') + `<path class="thin" d="${ring(L, 244)}"/>` + hl(L, 256, 300, 17, 0.5);
      if (isBack(L)) {
        const strap = (a: Pt[]) => poly(L, a, `class="line" fill="${D}"`);
        const pk = (x: number) => `<path class="thin" fill="${DS}" d="M${x},384 L${x + 52},384 L${x + 52},420 L${x + 26},432 L${x},420 Z"/>`
          + `<path fill="none" stroke="${ST}" stroke-width="2" stroke-dasharray="5 4" d="M${x + 5},390 L${x + 47},390"/>`;
        return backside(shirtPart + pants + pk(110) + pk(238)
          + strap([[132, nk(L, 132)], [162, nk(L, 162)], [276, 368], [246, 368]])
          + strap([[268, nk(L, 268)], [238, nk(L, 238)], [124, 368], [154, 368]])
          + `<path class="line" fill="none" d="${pl(topPts(L))}"/>`);
      }
      const bib: Pt[] = [[136, 296], [264, 296], [264, 366], [136, 366]];
      const clothes = shirtPart + pants
        + poly(L, [[104, nk(L, 104)], [134, nk(L, 134)], [152, 300], [132, 300]], `class="line" fill="${D}"`)
        + poly(L, [[296, nk(L, 296)], [266, nk(L, 266)], [248, 300], [268, 300]], `class="line" fill="${D}"`)
        + poly(L, bib, `fill="${D}"`) + poly(L, [[232, 296], [264, 296], [264, 366], [232, 366]], `fill="${DS}"`)
        + poly(L, bib, 'class="line" fill="none"')
        + sew('M142,302 L258,302 L258,362 M142,302 L142,362')
        + P(L, 'M96,366 Q120,388 104,420 M304,366 Q280,388 296,420', 'class="thin"')
        + P(L, 'M200,366 L200,420 Q200,436 216,438', 'class="thin"') + sew('M208,370 L208,418 Q208,428 218,430')
        + edgesOf(L, shirt);
      const chest = P(L, 'M172,312 L228,312 L228,342 Q228,350 220,350 L180,350 Q172,350 172,342 Z', `class="thin" fill="${DS}"`)
        + sew('M176,320 L224,320')
        + at(L, 200, 336, unflip(0, `<text x="0" y="6" text-anchor="middle" ${font} font-size="15" fill="#F5C542">G</text>`))
        + btn(L, 142, 306, 7, '#F5C542', false) + btn(L, 258, 306, 7, '#F5C542', false)
        + dot(L, 142, 306, 2.5, 'fill="#B07A1F"') + dot(L, 258, 306, 2.5, 'fill="#B07A1F"');
      return wear(clothes, chest);
    },
  },

  /* ---------- New clothes ---------- */
  suit: {
    label: 'Suit', cat: 'clothes', tint: ['#2F3A56', '#232C42', '#1A2133'],
    draw: L => {
      const o: Fab = { c: '#2F3A56', s: '#232C42' };
      if (isBack(L)) {
        return backside(fabric(L, o)
          + `<path fill="#2F3A56" d="${band(L, NY, 248)}"/><path class="thin" d="${ring(L, 248)}"/>`
          + '<path fill="none" stroke="#1A2133" stroke-width="3" d="M200,248 L200,378"/><path class="thin" d="M200,378 L200,408 M207,378 L207,408"/>'
          + hl(L, 262, 360, 17, 0.25) + edgesOf(L, o));
      }
      const vbot = 352, side = L.view === 'side', pr = phi(L) ? 290 : 308; // far pocket: narrower when turned so it stays inside the outline
      const clothes = fabric(L, o)
        + P(L, `M152,${f1(nk(L, 152))} L248,${f1(nk(L, 248))} L200,${vbot} Z`, 'fill="#FFFFFF"')
        + P(L, `M200,${f1(nk(L, 200))} L248,${f1(nk(L, 248))} L200,${vbot} Z`, 'fill="#DCE3EB"')
        + P(L, 'M193,256 L207,256 L215,326 L200,346 L185,326 Z', 'class="thin" fill="#C2363B"')
        + P(L, 'M200,256 L207,256 L215,326 L200,346 Z', 'fill="#9E2A2F"')
        + P(L, 'M190,242 L210,242 L206,258 L194,258 Z', 'class="thin" fill="#C2363B"')
        // Front opening (parts left and right below the button)
        + P(L, 'M200,404 Q206,436 236,476 L164,476 Q196,436 200,404 Z', 'fill="#1A2133"')
        + P(L, `M200,${vbot} L200,380 L200,404 Q196,436 164,476 M200,404 Q206,436 236,476`, 'class="line" fill="none"')
        + poly(L, [[92, 404], [150, 404], [150, 420], [92, 420]], 'class="thin" fill="#2F3A56"')
        // Side view: the far half is squeezed against the outline, so the far pocket, the darts (no seam to meet)
        // and the breast pocket are left out there
        + (side ? '' : poly(L, [[250, 404], [pr, 404], [pr, 420], [250, 420]], 'class="thin" fill="#2F3A56"')
          + P(L, 'M140,316 L146,396 M260,316 L254,396', 'fill="none" stroke="#1A2133" stroke-width="2.5" stroke-linecap="round"'))
        + hl(L, 262, 380, 17, 0.25) + edgesOf(L, o);
      const lapel: Pt[] = [[150, 236], [200, vbot], [186, vbot - 2], [148, 300], [158, 288], [134, 274], [130, 252]];
      const chest = P(L, 'M158,238 L198,248 L186,272 Z', 'class="thin" fill="#FFFFFF"')
        + P(L, 'M242,238 L202,248 L214,272 Z', 'class="thin" fill="#FFFFFF"')
        + P(L, 'M190,242 L210,242 L206,258 L194,258 Z', 'class="thin" fill="#C2363B"')
        + poly(L, lapel, 'class="line" fill="#2F3A56"') + poly(L, mirror(lapel), 'class="line" fill="#2F3A56"')
        + poly(L, [[250, 236], [270, 252], [252, 290]], 'fill="none" stroke="#232C42" stroke-width="5" stroke-linecap="round"', false)
        + (side ? '' : P(L, 'M244,302 L252,288 L258,296 L266,284 L272,300 Z', 'class="thin" fill="#FFFFFF"')
          + P(L, 'M238,302 L278,300', 'class="line" stroke-width="4" fill="none"'))
        + btn(L, 204, 364, 6, '#1A2133') + btn(L, 204, 396, 6, '#1A2133');
      return wear(clothes, chest);
    },
  },
  yukata: {
    label: 'Yukata', cat: 'clothes', tint: ['#2B3F73', '#22325C', '#1E2C52'],
    draw: L => {
      const o: Fab = { c: '#2B3F73', s: '#0E1733', op: 0.3 };
      // White flower pattern
      let pat = '';
      for (let r = 0; r < 7; r++) {
        const y = 262 + r * 32;
        for (const [x, k] of around(L, y, 36, r % 2 ? 18 : 0)) {
          let d = '';
          for (let i = 0; i < 5; i++) {
            const a = -PI / 2 + (i * 2 * PI) / 5, cx = x + 6 * Math.cos(a) * k, cy = y + 6 * Math.sin(a);
            d += `M${f1(cx - 4.2 * k)},${f1(cy)} a${f1(4.2 * k)},4.2 0 1,0 ${f1(8.4 * k)},0 a${f1(4.2 * k)},4.2 0 1,0 ${f1(-8.4 * k)},0 `;
          }
          pat += `<path fill="#EEF2F8" d="${d}"/><ellipse fill="#E3A93B" cx="${f1(x)}" cy="${y}" rx="${f1(2.6 * k)}" ry="2.6"/>`;
        }
      }
      const obi = `<path fill="#E3A93B" d="${band(L, 336, 372)}"/>` + shade(L, 338, 372, 26, '#C58E28')
        + `<path fill="none" stroke="#C58E28" stroke-width="2.5" d="${ring(L, 348)} ${ring(L, 360)}"/>`
        + `<path fill="none" stroke="#C2363B" stroke-width="5" d="${ring(L, 354)}"/>`
        + `<path class="line" fill="none" d="${ring(L, 336)}"/><path class="line" fill="none" d="${ring(L, 372)}"/>`;
      if (isBack(L)) {
        const bow = '<path class="line" fill="#E3A93B" d="M190,370 L180,426 L200,416 L220,426 L210,370 Z"/>'
          + '<path class="line" fill="#E3A93B" d="M188,334 Q132,306 116,338 Q130,378 188,372 Z"/>'
          + '<path class="line" fill="#E3A93B" d="M212,334 Q268,306 284,338 Q270,378 212,372 Z"/>'
          + '<path fill="#C58E28" d="M212,356 Q250,372 274,354 Q270,376 212,372 Z M188,356 Q150,372 126,354 Q130,376 188,372 Z"/>'
          + '<path class="thin" d="M150,330 Q168,340 186,342 M250,330 Q232,340 214,342"/>'
          + '<rect class="line" fill="#C58E28" x="186" y="332" width="28" height="44" rx="6"/>';
        return backside(fabric(L, o, pat) + `<path fill="#1E2C52" d="${band(L, NY, 248)}"/><path class="thin" d="${ring(L, 248)}"/>` + obi + edgesOf(L, o), bow);
      }
      const longE: Pt[] = [[246, nk(L, 246)], [198, 336]];
      const shortE: Pt[] = [[154, nk(L, 154)], [202, 304]];
      const eri = (e: Pt[], w: number) => poly(L, [e[0], e[1], [e[1][0] + w, e[1][1]], [e[0][0] + w, e[0][1]]], 'fill="#1E2C52"');
      const clothes = fabric(L, o, pat)
        + eri(shortE, -18) + P(L, `M154,${f1(nk(L, 154))} L202,304 M136,${f1(nk(L, 136))} L184,304`, 'class="thin"')
        + eri(longE, 18) + poly(L, [[264, nk(L, 264)], [216, 336]], 'class="thin"', false)
        + poly(L, [[246, nk(L, 246)], [198, 336]], 'class="line" fill="none"', false)
        + P(L, 'M196,372 L190,420 L184,470', 'class="line" fill="none"')
        + obi + hl(L, 262, 320, 17, 0.35) + edgesOf(L, o);
      return wear(clothes);
    },
  },
  jersey: {
    label: 'Track jacket', cat: 'clothes', tint: ['#2E7D4F', '#24663F', '#1D5233'],
    draw: L => {
      const o: Fab = { c: '#2E7D4F', s: '#24663F', hem: 432 };
      const stripes = [-74, -64, 64, 74].map(b => aline(L, b, 250, 412)).filter(Boolean)
        .map(d => `<path fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" d="${d}"/>`).join('');
      const base = fabric(L, o) + stripes
        + rib(L, 412, 432, '#24663F', '#1D5233', 10, 10) + `<path class="thin" d="${ring(L, 412, 10)}"/>` + hl(L, 262, 330);
      const collar = collarBand(L, 220, 246, '#2E7D4F', '#24663F', `<path fill="none" stroke="#FFFFFF" stroke-width="3" d="${ring(L, 230)}"/>`);
      if (isBack(L)) {
        return backside(base + unflip(200, `<text x="200" y="300" text-anchor="middle" ${font} font-size="34" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2" paint-order="stroke">GOPHER</text>`)
          + edgesOf(L, o) + collar);
      }
      const clothes = base
        + folds(L, 'M114,398 Q128,390 142,400 M260,398 Q274,390 288,400', '#1D5233')
        + edgesOf(L, o) + collar;
      const zip = 'M200,240 L200,300 L200,360 L200,432';
      const chest = P(L, zip, 'fill="none" stroke="#1A1A1A" stroke-width="7" stroke-linecap="round"')
        + P(L, zip, 'fill="none" stroke="#C9CED6" stroke-width="3" stroke-dasharray="2 3"')
        + P(L, 'M196,248 L204,248 L206,276 Q200,282 194,276 Z', 'class="line" stroke-width="3" fill="#C9CED6"')
        + dot(L, 246, 292, 11, 'class="thin" fill="#FFFFFF"')
        + at(L, 246, 292, unflip(0, `<text x="0" y="5" text-anchor="middle" ${font} font-size="14" fill="#2E7D4F">G</text>`));
      return wear(clothes, chest);
    },
  },
  raincoat: {
    label: 'Raincoat', cat: 'clothes', tint: ['#F2C230', '#D9A514', '#B98A0A'],
    draw: L => {
      const o: Fab = { c: '#F2C230', s: '#D9A514' };
      const gloss = hl(L, 262, 400, 18, 0.75, 7) + hl(L, 270, 296, 32, 0.6, 4);
      const base = fabric(L, o) + `<path fill="none" stroke="#B98A0A" stroke-width="2.5" d="${ring(L, 276, 6)}"/>`;
      if (isBack(L)) {
        return backside(base + gloss + '<path class="thin" stroke="#B98A0A" d="M200,280 L200,408"/>' + edgesOf(L, o) + hoodDown('#F2C230', '#D9A514') + hoodRim(L, '#F2C230', '#D9A514'),
          '');
      }
      const flap = (x: number, w = 58) => poly(L, [[x, 380], [x + w, 380], [x + w - 2, 398], [x + 2, 398]], 'class="thin" fill="#E2B020"');
      const clothes = base
        + poly(L, [[200, 250], [218, 250], [218, 444], [200, 444]], 'fill="#E2B020"')
        + P(L, 'M218,250 L218,300 L218,350 L218,400 L218,444', 'class="thin"')
        + flap(90) + flap(252, phi(L) ? 36 : 58) // far pocket: narrower when turned so it stays inside the outline
        + folds(L, 'M118,440 Q130,432 144,440 M262,442 Q276,434 290,442', '#B98A0A')
        + gloss + P(L, 'M240,300 Q236,330 240,360', 'fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".6"')
        + edgesOf(L, o);
      const snap = (y: number) => dot(L, 209, y, 6, 'class="line" stroke-width="3" fill="#E8EEF2"') + dot(L, 208, y - 1.5, 2, 'fill="#FFFFFF"');
      const chest = snap(282) + snap(324) + snap(366) + snap(408);
      return wear(clothes + hoodRim(L, '#F2C230', '#D9A514'), chest);
    },
  },
  pajama: {
    label: 'Pajamas', cat: 'clothes', tint: ['#A7CBEB', '#86B2DA'],
    draw: L => {
      const o: Fab = { c: '#A7CBEB', s: '#3D6C99', op: 0.22, v: isBack(L) ? undefined : [40, 292] };
      let pat = '';
      for (let r = 0; r < 7; r++) {
        const y = 260 + r * 32;
        for (const [x, k] of around(L, y, 30, r % 2 ? 15 : 0)) {
          if (r % 2) pat += `<ellipse fill="#FFFFFF" opacity=".85" cx="${f1(x)}" cy="${y}" rx="${f1(3 * k)}" ry="3"/>`;
          else pat += `<g transform="translate(${f1(x)},${y}) scale(${f1(k)},1)"><path fill="#FFF3B8" d="M0,-8 Q1.8,-1.8 8,0 Q1.8,1.8 0,8 Q-1.8,1.8 -8,0 Q-1.8,-1.8 0,-8 Z"/></g>`;
        }
      }
      const pipe = (y: number) => `<path fill="none" stroke="#FFFFFF" stroke-width="4" d="${ring(L, y, 10)}"/>`;
      const hem = pipe(418) + `<path class="thin" d="${ring(L, 421, 10)}"/>`;
      if (isBack(L)) {
        return backside(fabric(L, o, pat) + `<path fill="#A7CBEB" d="${band(L, NY, 248)}"/><path fill="none" stroke="#FFFFFF" stroke-width="4" d="${ring(L, 245)}"/>`
          + `<path class="thin" d="${ring(L, 248)}"/>` + hem + hl(L, 262, 330) + edgesOf(L, o));
      }
      const clothes = fabric(L, o, pat) + hem
        + P(L, 'M200,292 L200,340 L200,380 L200,418', 'class="thin"')
        + poly(L, [[232, 300], [pkR(L, 232, 270), 300], [pkR(L, 232, 270), 334], [(232 + pkR(L, 232, 270)) / 2, 340], [232, 334]], 'class="thin" fill="#A7CBEB"')
        + P(L, `M234,304 L${f1(pkR(L, 232, 270) - 2)},304`, 'fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"')
        + hl(L, 262, 330) + edgesOf(L, o);
      const col: Pt[] = [[150, 236], [160, 236], [200, 292], [192, 302], [160, 280], [140, 270], [134, 248]];
      const chest = poly(L, col, 'class="line" fill="#A7CBEB"')
        + poly(L, [[155, 242], [194, 296]], 'fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"', false)
        + poly(L, mirror(col), 'class="line" fill="#A7CBEB"')
        + poly(L, mirror([[155, 242], [194, 296]]), 'fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"', false)
        + btn(L, 200, 324, 6, '#FFFFFF') + btn(L, 200, 360, 6, '#FFFFFF') + btn(L, 200, 396, 6, '#FFFFFF');
      return wear(clothes, chest);
    },
  },
  soccer: {
    label: 'Soccer jersey', cat: 'clothes', tint: ['#1F6FD1', '#185BB0'],
    draw: L => {
      const o: Fab = { c: '#1F6FD1', s: '#185BB0', hem: 404, v: isBack(L) ? undefined : [34, 282] };
      const shorts = `<path fill="#F4F6F8" d="${band(L, 404, BOT, 10)}"/>` + shade(L, 406, 462, 26, '#D5DAE0')
        + `<path fill="#D5DAE0" d="${band(L, 446, BOT, 12)}"/>`
        + [-70, 70].map(b => aline(L, b, 410, 470)).filter(Boolean).map(d => `<path fill="none" stroke="#1F6FD1" stroke-width="6" d="${d}"/>`).join('');
      const panels = [-70, 70].map(b => aline(L, b, 246, 400)).filter(Boolean)
        .map(d => `<path fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" d="${d}"/>`).join('');
      const base = shorts + fabric(L, o) + panels + hl(L, 262, 330);
      if (isBack(L)) {
        return backside(base + `<path fill="none" stroke="#FFFFFF" stroke-width="6" d="${ring(L, 237)}"/>`
          + unflip(200, `<text x="200" y="280" text-anchor="middle" ${font} font-size="22" fill="#FFFFFF">GOPHER</text>`
            + `<text x="200" y="368" text-anchor="middle" ${font} font-size="84" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3" paint-order="stroke">10</text>`)
          + edgesOf(L, o));
      }
      const clothes = base
        + at(L, 200, 348, unflip(0, `<text x="0" y="10" text-anchor="middle" ${font} font-style="italic" font-size="30" fill="#FFFFFF">GO</text>`))
        + folds(L, 'M112,384 Q126,376 140,386 M262,384 Q276,376 290,386', '#185BB0')
        + edgesOf(L, o);
      const vd = `M164,${f1(nk(L, 164))} L200,284 L236,${f1(nk(L, 236))}`;
      const chest = P(L, vd, 'fill="none" stroke="#1A1A1A" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"')
        + P(L, vd, 'fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"')
        + P(L, 'M240,284 L262,284 L262,300 Q262,312 251,318 Q240,312 240,300 Z', 'class="thin" fill="#FFFFFF"')
        + P(L, 'M244,288 L258,288 L258,300 Q258,308 251,312 Q244,308 244,300 Z', 'fill="#E5484D"')
        + at(L, 251, 298, '<path fill="#FFFFFF" d="M0,-5 L1.4,-1.6 L5,-1.5 L2.2,0.8 L3.1,4.3 L0,2.3 L-3.1,4.3 L-2.2,0.8 L-5,-1.5 L-1.4,-1.6 Z"/>');
      return wear(clothes, chest);
    },
  },
  dress: {
    label: 'Dress', cat: 'clothes', tint: ['#E5789A', '#C95F80', '#B04D6C'],
    draw: L => {
      const o: Fab = { c: '#E5789A', s: '#6E1F3A', op: 0.2 };
      let pat = '';
      for (let r = 0; r < 7; r++) {
        const y = 262 + r * 30;
        for (const [x, k] of around(L, y, 30, r % 2 ? 15 : 0)) pat += `<ellipse fill="#FFFFFF" cx="${f1(x)}" cy="${f1(ringY(L, x, y))}" rx="${f1(4.5 * k)}" ry="4.5"/>`;
      }
      let fold = '';
      for (const b of [-60, -36, -12, 12, 36, 60]) fold += aline(L, b, 374, 438) + ' ';
      let lace = '';
      for (const [x, k] of around(L, 440, 12)) lace += `M${f1(x - 6 * k)},${f1(ringY(L, x, 440, 10))} a${f1(6 * k)},6 0 0,1 ${f1(12 * k)},0 `;
      const skirt = `<path fill="none" stroke="#B04D6C" stroke-width="3" stroke-linecap="round" d="${fold}"/>`
        + `<path fill="#FFFFFF" d="${band(L, 440, BOT, 10)}"/><path fill="#FFFFFF" class="thin" d="${lace}"/>`
        + `<path fill="#E3E8EE" d="${band(L, 452, BOT, 12)}"/>`
        + `<path fill="#B04D6C" d="${band(L, 346, 362)}"/><path class="thin" d="${ring(L, 346)}"/><path class="thin" d="${ring(L, 362)}"/>`;
      if (isBack(L)) {
        const bow = '<path class="line" fill="#B04D6C" d="M196,354 Q160,328 146,346 Q150,372 196,358 Z"/>'
          + '<path class="line" fill="#B04D6C" d="M204,354 Q240,328 254,346 Q250,372 204,358 Z"/>'
          + '<path class="line" fill="#B04D6C" d="M194,360 L178,402 L192,398 L200,362 Z M206,360 L222,402 L208,398 L200,362 Z"/>'
          + '<rect class="line" fill="#C95F80" x="190" y="346" width="20" height="18" rx="5"/>';
        let bt = '';
        for (const y of [262, 290, 318]) bt += `<circle class="thin" fill="#FFFFFF" cx="200" cy="${y}" r="5"/>`;
        return backside(fabric(L, o, pat) + skirt + '<path class="thin" stroke="#B04D6C" d="M200,240 L200,346"/>' + bt + hl(L, 262, 330) + edgesOf(L, o), bow);
      }
      const clothes = fabric(L, o, pat) + skirt + hl(L, 262, 330) + edgesOf(L, o);
      const col = 'M140,235 Q168,237 198,244 Q198,276 170,280 Q144,278 138,256 Q137,244 140,235 Z';
      const colR = 'M260,235 Q232,237 202,244 Q202,276 230,280 Q256,278 262,256 Q263,244 260,235 Z';
      const chest = P(L, col, 'class="line" fill="#FFFFFF"') + P(L, colR, 'class="line" fill="#FFFFFF"')
        + P(L, 'M204,250 Q206,272 230,274 Q250,272 256,258 Q248,278 230,280 Q206,278 204,250 Z', 'fill="#DCE3EB"')
        + P(L, 'M150,250 Q166,256 184,256', 'fill="none" stroke="#E5789A" stroke-width="2.5" stroke-linecap="round" opacity=".6"')
        + P(L, 'M196,354 Q164,330 150,344 Q152,370 196,360 Z', 'class="line" fill="#B04D6C"')
        + P(L, 'M204,354 Q236,330 250,344 Q248,370 204,360 Z', 'class="line" fill="#B04D6C"')
        + P(L, 'M194,362 L180,400 L192,396 L200,364 Z M206,362 L220,400 L208,396 L200,364 Z', 'class="line" fill="#B04D6C"')
        + P(L, 'M190,346 L210,346 L210,364 L190,364 Z', 'class="line" stroke-width="4" fill="#C95F80"');
      return wear(clothes, chest);
    },
  },

  /* ---------- Go clothes ---------- */
  errtee: {
    label: 'if err != nil T-shirt', cat: 'clothes', tint: ['#2B2F36', '#202329', '#15171B'],
    draw: L => {
      const o: Fab = { c: '#2B2F36', s: '#202329', hem: 426 };
      const base = teeBase(L, o, '#202329', '#15171B', 0.28);
      if (isBack(L)) {
        return backside(base + unflip(200, code(200, 296, [['return ', GO.F], ['err', '#FFFFFF']], 26)) + edgesOf(L, o));
      }
      const print = at(L, L.side ? 186 : 202, 318, unflip(0,
        code(0, -6, [['if ', GO.F], ['err', '#FFFFFF']], 34) + code(0, 30, [['!= ', GO.Y], ['nil', GO.LB]], 34)))
        + at(L, L.side ? 186 : 202, 318, `<path fill="none" stroke="${GO.B}" stroke-width="4" stroke-linecap="round" opacity=".9" d="M-56,44 L56,44"/>`);
      return wear(base + print + edgesOf(L, o));
    },
  },
  gorunhoodie: {
    label: 'go run . hoodie', cat: 'clothes', tint: ['#00ADD8', '#0093BA', '#00789A'],
    draw: L => {
      const print = isBack(L) ? '' : at(L, L.side ? 190 : 200, 330, unflip(0,
        code(-8, 12, [['go run .', '#FFFFFF']], 25, 'stroke="#1A1A1A" stroke-width="2.5" paint-order="stroke" stroke-linejoin="round"')
        + `<rect class="thin" fill="${GO.Y}" x="57" y="-6" width="11" height="19" rx="1.5"/>`));
      return hoodieOf(L, '#00ADD8', '#0093BA', '#00789A', print, '#FFFFFF', GO.Y);
    },
  },
  stafftee: {
    label: 'Staff T-shirt', cat: 'clothes', tint: ['#CE3262', '#AD2652', '#922046'],
    draw: L => {
      const o: Fab = { c: '#CE3262', s: '#AD2652', hem: 426 };
      const base = teeBase(L, o, '#AD2652', '#922046');
      const big = (x: number, y: number, t: string, size: number) =>
        `<text x="${x}" y="${y}" text-anchor="middle" ${font} font-size="${size}" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
      if (isBack(L)) {
        return backside(base
          + unflip(200, `<text x="200" y="286" text-anchor="middle" ${font} font-size="17" fill="${GO.LB}" letter-spacing="2">GO CONF</text>`
            + big(200, 344, 'STAFF', 58))
          + `<path fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" d="M120,362 L280,362"/>`
          + edgesOf(L, o));
      }
      // Chest logo (left chest): GO in a circle + STAFF
      const logo = at(L, 250, 300, '<circle class="thin" fill="#FFFFFF" cx="-22" cy="0" r="14"/>'
        + unflip(-22, `<text x="-22" y="5" text-anchor="middle" ${font} font-style="italic" font-size="13" fill="${GO.B}">GO</text>`)
        + unflip(16, `<text x="16" y="6" text-anchor="middle" ${font} font-size="15" fill="#FFFFFF">STAFF</text>`));
      return wear(base + logo + edgesOf(L, o));
    },
  },
  codeshirt: {
    label: 'Code-print shirt', cat: 'clothes', tint: ['#00A29C', '#00807B', '#006662'],
    draw: L => {
      const o: Fab = { c: '#00A29C', s: '#003F3C', hem: 430, op: 0.25, v: isBack(L) ? undefined : [40, 296] };
      // All-over pattern of { } / := / <- / ( ) (wraps around the torso)
      const sym: [string, string][] = [['{ }', '#E8FBF9'], [':=', GO.Y], ['&lt;-', '#E8FBF9'], ['( )', GO.LB]];
      let pat = '';
      for (let r = 0; r < 7; r++) {
        const y = 264 + r * 28;
        around(L, y, 34, r % 2 ? 17 : 0).forEach(([x, k], i) => {
          const [t, c] = sym[(i + r * 3) % 4];
          pat += `<g transform="translate(${f1(x)},${f1(ringY(L, x, y))}) scale(${f1(k)},1)">`
            + unflip(0, `<text x="0" y="5" text-anchor="middle" ${mono} font-size="15" fill="${c}">${t}</text>`) + '</g>';
        });
      }
      const pipe = stitch(L, 421, '#006662');
      if (isBack(L)) {
        return backside(fabric(L, o, pat) + `<path fill="#00A29C" d="${band(L, NY, 248)}"/><path class="thin" d="${ring(L, 248)}"/>`
          + `<path class="thin" stroke="#006662" d="${ring(L, 280, 6)}"/>` + pipe + hl(L, 262, 330, 17, 0.45) + edgesOf(L, o));
      }
      const clothes = fabric(L, o, pat) + pipe
        + P(L, 'M204,296 L204,340 L204,380 L204,430', 'class="thin"')
        + poly(L, [[232, 300], [pkR(L, 232, 270), 300], [pkR(L, 232, 270), 334], [(232 + pkR(L, 232, 270)) / 2, 340], [232, 334]], 'class="thin" fill="#00A29C"')
        + P(L, `M234,305 L${f1(pkR(L, 232, 270) - 2)},305`, 'fill="none" stroke="#006662" stroke-width="2" stroke-dasharray="4 3"')
        + folds(L, 'M110,400 Q124,392 138,402 M262,400 Q276,392 292,402', '#006662')
        + hl(L, 262, 330, 17, 0.45) + edgesOf(L, o);
      const col: Pt[] = [[150, 236], [160, 236], [200, 296], [192, 306], [160, 284], [138, 272], [132, 248]];
      const chest = poly(L, col, 'class="line" fill="#00A29C"')
        + poly(L, [[154, 244], [192, 298], [186, 302], [150, 252]], 'fill="#00807B"')
        + poly(L, mirror(col), 'class="line" fill="#00A29C"')
        + poly(L, mirror([[154, 244], [192, 298], [186, 302], [150, 252]]), 'fill="#00807B"')
        + poly(L, col, 'class="line" fill="none"') + poly(L, mirror(col), 'class="line" fill="none"')
        + btn(L, 210, 330, 5, '#F4F1EA') + btn(L, 210, 366, 5, '#F4F1EA') + btn(L, 210, 402, 5, '#F4F1EA');
      return wear(clothes, chest);
    },
  },
  gocoverall: {
    label: 'Engineer coveralls', cat: 'clothes', tint: ['#00ADD8', '#0091B6', '#00789A'],
    draw: L => {
      const o: Fab = { c: '#00ADD8', s: '#0091B6' };
      const DK = '#00789A', ST = '#E6F7FC';
      const sew = (d: string) => P(L, d, `fill="none" stroke="${ST}" stroke-width="2" stroke-dasharray="5 4" opacity=".8"`);
      const belt = `<path fill="${DK}" d="${band(L, 352, 368)}"/>`
        + `<path fill="none" stroke="${ST}" stroke-width="2" stroke-dasharray="5 4" opacity=".7" d="${ring(L, 356)} ${ring(L, 364)}"/>`
        + `<path class="thin" d="${ring(L, 352)}"/><path class="thin" d="${ring(L, 368)}"/>`;
      const cuff = `<path fill="${DK}" d="${band(L, 440, BOT, 10)}"/><path class="thin" d="${ring(L, 440, 10)}"/>`;
      const base = fabric(L, o) + belt + cuff + hl(L, 262, 340, 17, 0.5);
      if (isBack(L)) {
        return backside(base
          + `<path fill="${DK}" d="${band(L, NY, 262, SAG, 4)}"/>` + `<path class="thin" d="${ring(L, 262, 4)}"/>`
          + '<path fill="none" stroke="#E6F7FC" stroke-width="2" stroke-dasharray="5 4" opacity=".8" d="M90,268 Q200,274 310,268"/>'
          + unflip(200, `<text x="200" y="322" text-anchor="middle" ${font} font-size="34" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3" paint-order="stroke" stroke-linejoin="round">GOPHER</text>`)
          + '<path class="thin" d="M200,368 L200,408"/>' + edgesOf(L, o));
      }
      const pr = pkR(L, 230, 272);
      const pk = poly(L, [[230, 282], [pr, 282], [pr, 324], [(230 + pr) / 2, 330], [230, 324]], `class="thin" fill="${o.c}"`)
        + poly(L, [[230, 282], [pr, 282], [pr, 294], [230, 294]], `class="thin" fill="${o.s}"`);
      const clothes = base + pk
        + P(L, 'M200,368 L200,400 L200,440 L200,470', 'class="thin"')
        + sew('M120,380 Q136,400 132,436 M280,380 Q264,400 268,436')
        + folds(L, 'M114,420 Q126,412 140,420 M260,420 Q274,412 288,420 M150,322 Q160,332 158,344', DK)
        + edgesOf(L, o);
      const zip = 'M200,246 L200,300 L200,352';
      // Name patch (right chest), pen, collar, zipper
      const patch = at(L, 150, 298, '<rect class="thin" fill="#FFFFFF" x="-28" y="-12" width="56" height="24" rx="10"/>'
        + `<rect fill="none" stroke="${GO.B}" stroke-width="2" x="-24" y="-8" width="48" height="16" rx="7"/>`
        + unflip(0, `<text x="0" y="4" text-anchor="middle" ${font} font-size="10.5" fill="${DK}">GOPHER</text>`));
      const p1 = f1(230 + (pr - 230) * 0.29), p2 = f1(230 + (pr - 230) * 0.62); // pens follow the pocket width
      const pens = P(L, `M${p1},270 L${p1},290`, 'fill="none" stroke="#1A1A1A" stroke-width="8" stroke-linecap="round"')
        + P(L, `M${p1},270 L${p1},290`, `fill="none" stroke="${GO.Y}" stroke-width="3.5" stroke-linecap="round"`)
        + P(L, `M${p2},274 L${p2},290`, 'fill="none" stroke="#1A1A1A" stroke-width="8" stroke-linecap="round"')
        + P(L, `M${p2},274 L${p2},290`, `fill="none" stroke="${GO.F}" stroke-width="3.5" stroke-linecap="round"`);
      const col: Pt[] = [[146, 236], [196, 244], [184, 276], [150, 260]];
      const chest = pens + pk.replace(/fill="#00ADD8"/, 'fill="none"')
        + P(L, zip, 'fill="none" stroke="#1A1A1A" stroke-width="7" stroke-linecap="round"')
        + P(L, zip, 'fill="none" stroke="#C9CED6" stroke-width="3" stroke-dasharray="2 3"')
        + P(L, 'M196,252 L204,252 L206,278 Q200,284 194,278 Z', 'class="line" stroke-width="3" fill="#C9CED6"')
        + patch
        + poly(L, col, `class="line" stroke-linejoin="round" fill="${o.c}"`)
        + poly(L, mirror(col), `class="line" stroke-linejoin="round" fill="${o.c}"`)
        + poly(L, [[200, 246], [222, 266], [216, 276]], `fill="${o.s}"`)
        + poly(L, mirror(col), 'class="line" stroke-linejoin="round" fill="none"');
      return wear(clothes, chest);
    },
  },
  goroutinetee: {
    label: 'Goroutine stripes', cat: 'clothes', tint: ['#00ADD8', '#0089AD'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#0B3F55', hem: 426, op: 0.13 };
      // Small arrows running side by side (goroutines). Each row is offset a little
      let pat = '';
      for (let r = 0; r < 7; r++) {
        const y = 266 + r * 22;
        const c = r % 2 ? '#0089AD' : '#00ADD8';
        let d = '';
        for (const [x, k] of around(L, y, 22, (r * 9) % 22)) {
          const yy = ringY(L, x, y), w = (r % 3 === 1 ? 11 : 7) * k;
          d += `M${f1(x - w)},${f1(yy)} L${f1(x + 5 * k)},${f1(yy)} M${f1(x + 1 * k)},${f1(yy - 4.5)} L${f1(x + 7 * k)},${f1(yy)} L${f1(x + 1 * k)},${f1(yy + 4.5)} `;
        }
        pat += `<path fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
      }
      const base = fabric(L, o, pat) + rib(L, NY, 246, '#00ADD8', '#0089AD') + `<path class="thin" d="${ring(L, 246)}"/>`
        + stitch(L, 417, '#9FB3C2') + folds(L, 'M110,398 Q124,390 138,400 M262,400 Q276,392 292,400', '#0B3F55" opacity=".3')
        + edgesOf(L, o);
      return isBack(L) ? backside(base) : wear(base);
    },
  },
  chefcoat: {
    label: 'Chef\'s jacket', cat: 'clothes', tint: ['#00ADD8', '#0089AD'],
    draw: L => {
      const o: Fab = { c: '#FFFFFF', s: '#DCE3EB', hem: 432 };
      let check = '';
      for (let r = 0; r < 3; r++) for (const [x, k] of around(L, 442 + r * 10, 10, r % 2 ? 5 : 0)) check += `<rect fill="#C9CED6" x="${f1(x - 2.6 * k)}" y="${f1(ringY(L, x, 442 + r * 10, 10) - 2.6)}" width="${f1(5.2 * k)}" height="5.2"/>`;
      const pants = `<path fill="#3A3F46" d="${band(L, 432, BOT, 10)}"/>` + check + `<path fill="#2A2E34" opacity=".6" d="${band(L, 454, BOT, 12)}"/>`;
      const collar = collarBand(L, 222, 248, '#FFFFFF', '#DCE3EB', `<path fill="none" stroke="${GO.B}" stroke-width="3.5" d="${ring(L, 241)}"/>`);
      const base = pants + fabric(L, o) + stitch(L, 424, '#B9C3CF') + hl(L, 262, 340);
      if (isBack(L)) {
        return backside(base + '<path class="thin" stroke="#B9C3CF" d="M200,252 L200,408"/>'
          + folds(L, 'M118,404 Q130,396 144,404 M258,404 Q272,396 286,404', '#B9C3CF') + edgesOf(L, o) + collar);
      }
      const clothes = base
        + P(L, 'M244,248 L244,300 L244,350 L244,400 L244,432', `fill="none" stroke="${GO.B}" stroke-width="3"`)
        + P(L, 'M248,248 L248,300 L248,350 L248,400 L248,432', 'class="thin"')
        + poly(L, [[248, 250], [262, 250], [262, 432], [248, 432]], 'fill="#DCE3EB"')
        + poly(L, [[120, 300], [150, 300], [150, 338], [120, 338]], 'class="thin" fill="#F7F9FB"')
        + folds(L, 'M118,404 Q130,396 144,404 M206,380 Q214,396 210,414', '#B9C3CF')
        + edgesOf(L, o) + collar;
      const pen = P(L, 'M128,286 L128,306', 'fill="none" stroke="#1A1A1A" stroke-width="8" stroke-linecap="round"')
        + P(L, 'M128,286 L128,306', `fill="none" stroke="${GO.B}" stroke-width="3.5" stroke-linecap="round"`)
        + P(L, 'M140,290 L140,306', 'fill="none" stroke="#1A1A1A" stroke-width="7" stroke-linecap="round"')
        + P(L, 'M140,290 L140,306', 'fill="none" stroke="#C9CED6" stroke-width="3" stroke-linecap="round"');
      let bt = '';
      for (const y of [288, 330, 372]) bt += btn(L, 176, y, 6, '#F4F6F8') + btn(L, 228, y, 6, '#F4F6F8');
      const emb = at(L, 172, 410, unflip(0, `<text x="0" y="5" text-anchor="middle" ${font} font-style="italic" font-size="15" fill="${GO.B}">GO</text>`));
      const scarf = P(L, 'M186,250 L214,250 L208,272 Q200,278 192,272 Z', `class="line" stroke-width="4" fill="${GO.B}"`)
        + P(L, 'M200,252 L214,250 L208,272 Q204,276 200,276 Z', 'fill="#0089AD"')
        + P(L, 'M186,250 L214,250 L208,272 Q200,278 192,272 Z', 'class="line" stroke-width="4" fill="none"');
      return wear(clothes, pen + bt + emb + scarf);
    },
  },
};
