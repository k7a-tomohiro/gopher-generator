// Hats.
// Every hat is built as a 3D solid worn on the head and rotated for each view (front, three-quarter, side, back).
//   - The hat's central axis is the vertical line through the center of the head (the midpoint of the outline at the height of the hat opening)
//   - Dimensions are fitted to the head in the front view (hat opening radius r = half-width of the front-view head + padding)
//   - In three-quarter and side views the head is shallower in depth (DZ), so the hat is lowered until the opening fits the head outline exactly (seat)
//   - Viewed slightly from above (K): the near edge shifts down and the far edge shifts up
// The outline is built by projecting the solid's points onto the screen and taking their silhouette (top and bottom of each column).
import type { ItemDef } from '../items';
import type { ViewLayout } from '../gopher';
import { BODY_FRONT, edges } from '../body';
import { f1, star, uid } from '../shapes';
import { one, unflip } from './kit';

type P3 = [number, number, number]; // hat coordinates: x = right (in the front view), y = screen y, z = toward the viewer (in the front view)
type P2 = [number, number];
type Prof = [number, number][]; // [y, radius]

const K = 0.13; // strength of the top-down view
const DZ = 0.8; // depth compression (the head is narrow when seen from the side)
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const PHI: Record<string, number> = { front: 0, 'three-quarter': 42, side: 90, back: 180 };

interface F {
  L: ViewLayout;
  /** Screen x of the central axis */
  c: number;
  /** Height and radius of the hat opening, based on the front view */
  yb: number;
  r: number;
  /** Amount to lower the hat for the view */
  dy: number;
  cs: number; sn: number;
  /** Apparent width scale */
  app: number;
  /** Hat tilt (backward = +) and sideways tilt */
  pitch: number; roll: number;
}

const halfF = (y: number) => { const e = edges(BODY_FRONT, y)!; return (e[1] - e[0]) / 2; };

/** Hat frame for a view. yb = height of the hat opening in the front view, pad = padding from the head outline */
function frame(L: ViewLayout, yb: number, pad = 6, o: { pitch?: number; roll?: number; r?: number } = {}): F {
  const r = o.r ?? halfF(yb) + pad;
  const phi = (PHI[L.view] ?? 0) * RAD;
  const cs = Math.cos(phi), sn = Math.sin(phi);
  const app = Math.hypot(cs, DZ * sn);
  let y = yb;
  if (L.view === 'three-quarter' || L.view === 'side') {
    // Height at which the apparent width of the hat opening equals the head width
    const need = r * app - pad;
    for (y = 34; y < 160; y += 0.5) {
      const e = edges(L.body, y);
      if (e && (e[1] - e[0]) / 2 >= need) break;
    }
  }
  const e = edges(L.body, y)!;
  return { L, c: (e[0] + e[1]) / 2, yb, r, dy: y - yb, cs, sn, app, pitch: (o.pitch ?? 0) * RAD, roll: (o.roll ?? 0) * RAD };
}

/** Tilt the hat (around the center of the hat opening) */
function tilt(F: F, [x, y, z]: P3): P3 {
  let v = y - F.yb;
  if (F.roll) {
    const c = Math.cos(F.roll), s = Math.sin(F.roll);
    [x, v] = [x * c - v * s, v * c + x * s];
  }
  if (F.pitch) {
    const c = Math.cos(F.pitch), s = Math.sin(F.pitch);
    [v, z] = [v * c - z * s, z * c + v * s];
  }
  return [x, F.yb + v, z];
}
/** To screen: [X, Y, depth toward the viewer] */
function pr(F: F, p: P3): [number, number, number] {
  const [x, y, z] = tilt(F, p);
  const zz = z * DZ;
  const d = -x * F.sn + zz * F.cs;
  return [F.c + x * F.cs + zz * F.sn, y + F.dy + K * d, d];
}
/** Whether a surface direction (horizontal normal x,z) faces the viewer (> 0) */
const facing = (F: F, x: number, z: number) => -x * F.sn + z * F.cs;
/** Azimuth that appears at the upper left of the screen (the lit side) */
const screenTh = (F: F, a: number) => a * RAD - Math.atan2(F.sn, F.cs);

/* ---------- Shape points ---------- */
function densify(prof: Prof, step = 2): Prof {
  const out: Prof = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, r0] = prof[i], [y1, r1] = prof[i + 1];
    const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / step), Math.ceil(Math.abs(r1 - r0) / (step * 2)));
    for (let k = 0; k < n; k++) out.push([y0 + ((y1 - y0) * k) / n, r0 + ((r1 - r0) * k) / n]);
  }
  out.push(prof[prof.length - 1]);
  return out;
}
const rAt = (prof: Prof, y: number) => {
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, r0] = prof[i], [y1, r1] = prof[i + 1];
    if ((y - y0) * (y - y1) <= 0) return y0 === y1 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return prof[prof.length - 1][1];
};
/** Points of a solid of revolution. rf = radius scale per azimuth, yf = height per azimuth */
function revolve(prof: Prof, o: { n?: number; rf?: (th: number, y: number) => number; yf?: (th: number, y: number, r: number) => number } = {}): P3[] {
  const n = o.n ?? 320, pts: P3[] = [];
  for (const [y, r] of densify(prof)) {
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU, rr = r * (o.rf ? o.rf(th, y) : 1);
      pts.push([rr * Math.sin(th), o.yf ? o.yf(th, y, rr) : y, rr * Math.cos(th)]);
    }
  }
  return pts;
}
/** Points of a disc (brim). yf(ρ, θ, t), t = 0 inner to 1 outer */
function disk(rIn: number, rOut: (th: number) => number, yf: (rho: number, th: number, t: number) => number, n = 360, m = 10): P3[] {
  const pts: P3[] = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * TAU, R = rOut(th);
    for (let k = 0; k <= m; k++) {
      const t = k / m, rho = rIn + (R - rIn) * t;
      pts.push([rho * Math.sin(th), yf(rho, th, t), rho * Math.cos(th)]);
    }
  }
  return pts;
}
const frontOnly = (F: F, pts: P3[]) => pts.filter(([x, , z]) => facing(F, x, z) >= -0.5);
const ring = (y: number, r: number, n = 96, rf?: (th: number) => number, yf?: (th: number) => number): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const th = (i / n) * TAU, rr = r * (rf ? rf(th) : 1);
    return [rr * Math.sin(th), yf ? yf(th) : y, rr * Math.cos(th)] as P3;
  });
const meridian = (prof: Prof, th: number, k = 1, y0 = -1e9, y1 = 1e9): P3[] =>
  densify(prof, 3).filter(([y]) => y <= Math.max(y0, y1) && y >= Math.min(y0, y1))
    .map(([y, r]) => [r * k * Math.sin(th), y, r * k * Math.cos(th)] as P3);

/** In the three-quarter view the far ear sticks out at the upper right of the head, so head-hugging hats bulge slightly there to cover the ear */
const fit = (F: F) => (F.L.q34 ? (th: number) => 1 + 0.15 * Math.exp(-((((th / RAD) - 80) / 30) ** 2)) : undefined);

/** Shape of a head-hugging hat (front-view head outline + padding). vol = how much to bulge toward the top, top = extra height at the top */
function capProf(yb: number, pad: number, vol = 0, top = 0): Prof {
  const out: Prof = [];
  const rr = (y: number) => halfF(y) + pad + vol * Math.min(1, ((yb - y) / (yb - 36)) ** 0.7);
  for (let y = yb; y > 44; y -= 2) out.push([y, rr(y)]);
  const r44 = rr(44), yTop = 36 - pad - top;
  for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * (Math.PI / 2);
    out.push([44 - (44 - yTop) * Math.sin(a), r44 * Math.cos(a)]);
  }
  return out;
}

/* ---------- Screen shapes ---------- */
/** Thin out points that are too close (smoothness is unchanged and the SVG gets lighter). End points are kept */
function thin(p: P2[], min = 4): P2[] {
  if (p.length < 4) return p;
  const out: P2[] = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = out[out.length - 1];
    if (Math.hypot(p[i][0] - x, p[i][1] - y) >= min) out.push(p[i]);
  }
  out.push(p[p.length - 1]);
  return out;
}
function smooth(p0: P2[], closed: boolean): string {
  const p = thin(p0);
  const n = p.length;
  if (n < 2) return '';
  const g = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f1(p[0][0])},${f1(p[0][1])}`;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), t = 1 / 6;
    d += ` C${f1(b[0] + (c[0] - a[0]) * t)},${f1(b[1] + (c[1] - a[1]) * t)} ${f1(c[0] - (e[0] - b[0]) * t)},${f1(c[1] - (e[1] - b[1]) * t)} ${f1(c[0])},${f1(c[1])}`;
  }
  return closed ? d + 'Z' : d;
}
const poly = (p: P2[]) => 'M' + p.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' L') + 'Z';

/** Silhouette of a solid (top and bottom of each column on screen) */
function hull(F: F, pts: P3[], bins = 64): string {
  const q = pts.map(p => pr(F, p));
  let x0 = Infinity, x1 = -Infinity;
  for (const [X] of q) { x0 = Math.min(x0, X); x1 = Math.max(x1, X); }
  const w = (x1 - x0) / bins || 1;
  const top = new Array(bins + 1).fill(Infinity), bot = new Array(bins + 1).fill(-Infinity);
  for (const [X, Y] of q) {
    const i = Math.round((X - x0) / w);
    if (Y < top[i]) top[i] = Y;
    if (Y > bot[i]) bot[i] = Y;
  }
  for (const a of [top, bot]) {
    for (let i = 0; i <= bins; i++) {
      if (Number.isFinite(a[i])) continue;
      let l = i - 1, h = i + 1;
      while (l >= 0 && !Number.isFinite(a[l])) l--;
      while (h <= bins && !Number.isFinite(a[h])) h++;
      a[i] = l < 0 ? a[h] : h > bins ? a[l] : a[l] + ((a[h] - a[l]) * (i - l)) / (h - l);
    }
  }
  const up: P2[] = top.map((y, i) => [x0 + i * w, y]);
  const lo: P2[] = bot.map((y, i) => [x0 + i * w, y] as P2).reverse();
  // Collapse both ends into a single point
  const L0: P2 = [x0 - w * 0.3, (top[0] + bot[0]) / 2], R0: P2 = [x1 + w * 0.3, (top[bins] + bot[bins]) / 2];
  const ring0: P2[] = [L0, ...up.slice(1, -1), R0, ...lo.slice(1, -1)];
  // Split long steps (the vertical sides of tall shapes) into short straight pieces:
  // a single long segment would make the spline overshoot into lumps at the corners
  const out: P2[] = [];
  ring0.forEach((p, i) => {
    const q = ring0[(i + 1) % ring0.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = len > 20 ? Math.floor(len / 5) : 1;
    for (let k = 0; k < Math.max(1, n); k++) out.push([p[0] + ((q[0] - p[0]) * k) / Math.max(1, n), p[1] + ((q[1] - p[1]) * k) / Math.max(1, n)]);
  });
  return smooth(out, true);
}

/** Line (visible parts only). vis: 'radial' = line on an outward-facing surface / 'all' = always visible (top surface) */
function line3(F: F, pts: P3[], vis: 'radial' | 'all' = 'radial', closed = false): string {
  const runs: P2[][] = [];
  let cur: P2[] = [];
  for (const p of pts) {
    const ok = vis === 'all' || facing(F, p[0], p[2]) >= -0.5;
    if (ok) { const [X, Y] = pr(F, p); cur.push([X, Y]); } else if (cur.length) { runs.push(cur); cur = []; }
  }
  if (cur.length) runs.push(cur);
  if (closed && runs.length > 1 && vis === 'radial' && facing(F, pts[0][0], pts[0][2]) >= -0.5) {
    const last = runs.pop()!;
    runs[0] = [...last, ...runs[0]];
  }
  return runs.filter(r => r.length > 1).map(r => smooth(r, false)).join(' ');
}

const stroke = (d: string, color: string, w: number, extra = '') =>
  d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>` : '';
const hi = (d: string, w = 5, op = 0.6) => stroke(d, '#FFFFFF', w, ` opacity="${op}"`);
/** Double line (band with a border): black -> color */
const rib = (d: string, color: string, w: number) => (d ? stroke(d, '#1A1A1A', w + 6) + stroke(d, color, w) : '');

/**
 * Filled shape. Several paths are filled together as one shape (no lines at the seams).
 * Shade = crescent at the lower right (the shape shifted up-left and overlaid in the base color), inner = details kept inside the shape
 */
function solid(ds: string | string[], fill: string, shade: string, o: { dx?: number; dy?: number; inner?: string } = {}): string {
  const list = Array.isArray(ds) ? ds : [ds];
  const id = uid('hat');
  const dx = o.dx ?? 9, dy = o.dy ?? 7;
  return `<clipPath id="${id}">${list.map(d => `<path d="${d}"/>`).join('')}</clipPath>`
    + list.map(d => `<path d="${d}" fill="${shade}" stroke="#1A1A1A" stroke-width="10" stroke-linejoin="round"/>`).join('')
    + list.map(d => `<path d="${d}" fill="${shade}"/>`).join('')
    + `<g clip-path="url(#${id})">${list.map(d => `<path d="${d}" fill="${fill}" transform="translate(${-dx},${-dy})"/>`).join('')}${o.inner ?? ''}</g>`;
}

/** Place a small decoration on a surface (squeezed horizontally depending on the view). svg is drawn around the origin */
function place(F: F, p: P3, svg: string, s = 1, min = 0.25): string {
  const f = Math.cos(Math.atan2(p[0], p[2]) + Math.atan2(F.sn, F.cs));
  if (f < min) return '';
  const [X, Y] = pr(F, p);
  return `<g transform="translate(${f1(X)},${f1(Y)}) scale(${f1(f * s)},${s})">${svg}</g>`;
}

/** Fluffy ball (pompom) */
function puff(x: number, y: number, r: number, fill: string, shade: string, bumps = 9): string {
  const pts: P2[] = [];
  for (let i = 0; i < bumps * 4; i++) {
    const a = (i / (bumps * 4)) * TAU, k = 1 + 0.07 * Math.cos(a * bumps);
    pts.push([x + r * k * Math.cos(a), y + r * k * Math.sin(a)]);
  }
  const d = smooth(pts, true);
  return solid(d, fill, shade, { dx: r * 0.3, dy: r * 0.3, inner: hi(`M${f1(x - r * 0.55)},${f1(y - r * 0.1)} Q${f1(x - r * 0.5)},${f1(y - r * 0.55)} ${f1(x - r * 0.05)},${f1(y - r * 0.6)}`, 3.5, 0.75) });
}

/* ---------- Curved tube (tip of a pointed hat, horns) ---------- */
function spline3(c: P3[], n: number): { p: P3[]; t: number[] } {
  const p: P3[] = [], t: number[] = [];
  const g = (i: number) => c[Math.max(0, Math.min(c.length - 1, i))];
  const seg = c.length - 1;
  for (let k = 0; k <= n; k++) {
    const u = (k / n) * seg, i = Math.min(seg - 1, Math.floor(u)), s = u - i;
    const a = g(i - 1), b = g(i), cc = g(i + 1), d = g(i + 2);
    const q = [0, 1, 2].map(j => 0.5 * (2 * b[j] + (-a[j] + cc[j]) * s + (2 * a[j] - 5 * b[j] + 4 * cc[j] - d[j]) * s * s + (-a[j] + 3 * b[j] - 3 * cc[j] + d[j]) * s * s * s)) as P3;
    p.push(q); t.push(u);
  }
  return { p, t };
}
interface Tube { d: string; A: P2[]; B: P2[]; S: P2[]; W: number[]; end: P2 }
/**
 * Tube along the axis ctrl. radii = thickness at each ctrl point. base = close the root with the hat opening ring (near-side arc)
 */
function tube(F: F, ctrl: P3[], radii: number[], o: { base?: boolean; n?: number } = {}): Tube {
  const n = o.n ?? 48;
  const { p, t } = spline3(ctrl, n);
  const S = p.map(q => { const [X, Y] = pr(F, q); return [X, Y] as P2; });
  const W = t.map((u, k) => {
    const i = Math.min(radii.length - 2, Math.floor(u)), s = u - i;
    const r = radii[i] + (radii[i + 1] - radii[i]) * s;
    const a = p[Math.max(0, k - 1)], b = p[Math.min(n, k + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const h = Math.hypot(b[0] - a[0], b[2] - a[2]) / len; // how much it points sideways
    return r * (F.app * (1 - h) + h);
  });
  const A: P2[] = [], B: P2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = S[Math.max(0, k - 1)], b = S[Math.min(n, k + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const nx = -ty, ny = tx;
    A.push([S[k][0] + nx * W[k], S[k][1] + ny * W[k]]);
    B.push([S[k][0] - nx * W[k], S[k][1] - ny * W[k]]);
  }
  // Rounded tip
  const e = S[n], pe = S[n - 1];
  let tx = e[0] - pe[0], ty = e[1] - pe[1];
  const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  const nx = -ty, ny = tx, we = Math.max(W[n], 1.5);
  const cap: P2[] = [];
  for (let k = 1; k < 8; k++) {
    const a = (k / 8) * Math.PI;
    cap.push([e[0] - nx * we * Math.cos(a) + tx * we * Math.sin(a), e[1] - ny * we * Math.cos(a) + ty * we * Math.sin(a)]);
  }
  const baseArc: P2[] = [];
  if (o.base) {
    // Root: near-side arc of the hat opening ring (A0 -> B0)
    const r0 = radii[0], y0 = ctrl[0][1];
    const pts = ring(y0, r0, 96).map(q => pr(F, q)).filter(q => q[2] >= 0).sort((u, v) => v[0] - u[0]);
    const [ax] = A[0], [bx] = B[0];
    for (const q of pts) if (q[0] < Math.max(ax, bx) - 2 && q[0] > Math.min(ax, bx) + 2) baseArc.push([q[0], q[1]]);
    if (A[0][0] < B[0][0]) baseArc.reverse();
  }
  const d = smooth([...B, ...cap, ...A.slice().reverse(), ...baseArc], true);
  return { d, A, B, S, W, end: e };
}
/** Band over a part of the tube (k0 to k1) */
const tubeBand = (T: Tube, k0: number, k1: number) => poly([...T.B.slice(k0, k1 + 1), ...T.A.slice(k0, k1 + 1).reverse()]);

/* ---------- Skull (pirate) ---------- */
const SKULL = '<path fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M-17,8 L17,-8 M-17,-8 L17,8"/>'
  + '<circle cx="-18" cy="9" r="3.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/><circle cx="18" cy="9" r="3.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>'
  + '<circle cx="-18" cy="-9" r="3.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/><circle cx="18" cy="-9" r="3.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>'
  + '<path fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round" d="M0,-17 C10,-17 15,-10 15,-3 C15,3 11,5 9,7 L9,11 L-9,11 L-9,7 C-11,5 -15,3 -15,-3 C-15,-10 -10,-17 0,-17 Z"/>'
  + '<circle cx="-5.5" cy="-3" r="3.6" fill="#1A1A1A"/><circle cx="5.5" cy="-3" r="3.6" fill="#1A1A1A"/>'
  + '<path fill="#1A1A1A" d="M0,1.5 L-2,5 L2,5 Z"/><path stroke="#1A1A1A" stroke-width="1.6" d="M-3,8 L-3,11 M3,8 L3,11"/>';

/* ---------- Per-hat shapes ---------- */
type Out = [import('../items').Slot, string][];

/** Common drawing for hats with a brim and a crown */
function brimmed(F: F, brim: P3[], crown: P3[], c: { fill: string; shade: string; brimFill?: string; brimShade?: string; brimInner?: string; crownInner?: string; after?: string; bdy?: number }): string {
  return solid(hull(F, brim, 80), c.brimFill ?? c.fill, c.brimShade ?? c.shade, { dx: 8, dy: c.bdy ?? 6, inner: c.brimInner })
    + solid(hull(F, crown), c.fill, c.shade, { dx: 12, dy: 5, inner: c.crownInner }) + (c.after ?? '');
}
/** Highlight at the upper left of the crown (azimuth that appears at the upper left of the screen) */
const crownHi = (F: F, prof: Prof, y0: number, y1: number, k = 0.9, a = -52) => hi(line3(F, meridian(prof, screenTh(F, a), k, y0, y1)));

function cowboy(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 6, { pitch: 5 }), r = F.r, R = r * 1.8;
  const brim = disk(r * 0.9, () => R, (_rho, th, t) => yb + 3 + 4 * Math.cos(th) * t * t - 30 * t ** 2.6 * Math.sin(th) ** 2);
  const rt = r * 0.8, yt = yb - 66;
  const prof: Prof = [[yb + 1, r * 0.98], [yb - 22, r * 0.95], [yb - 50, r * 0.86], [yb - 58, rt]];
  const topY = (x: number, z: number) => {
    const rho = Math.hypot(x, z) / rt;
    return yt + 9 * rho ** 4 + 15 * Math.exp(-((x / (0.3 * rt)) ** 2)) * (0.75 + 0.25 * z / rt) + 5 * Math.max(0, z / rt) ** 3;
  };
  const top: P3[] = [];
  for (let i = 0; i < 320; i++) for (let k = 0; k <= 8; k++) {
    const th = (i / 320) * TAU, rho = (k / 8) * rt, x = rho * Math.sin(th), z = rho * Math.cos(th);
    top.push([x, topY(x, z), z]);
  }
  const crown = [...revolve(prof), ...top];
  const crease = Array.from({ length: 21 }, (_, i) => { const z = (i / 20 - 0.5) * 1.6 * rt; return [0, topY(0, z) + 1, z] as P3; });
  const band = frontOnly(F, revolve([[yb, r * 0.985], [yb - 13, r * 0.965]]));
  const bandD = hull(F, band);
  const rim = line3(F, ring(0, R * 0.93, 144, undefined, th => yb + 3 + 4 * Math.cos(th) * 0.86 - 30 * 0.93 ** 2.6 * Math.sin(th) ** 2), 'all');
  return one('hat', brimmed(F, brim, crown, {
    fill: '#C98B52', shade: '#A86E3B',
    brimInner: stroke(rim, '#A86E3B', 3),
    crownInner: `<path d="${bandD}" fill="#5A3A1E"/>` + stroke(line3(F, crease, 'all'), '#7A4E26', 4)
      + crownHi(F, prof, yb - 20, yb - 52),
  }));
}

function beanie(L: ViewLayout): Out {
  const yb = 57, F = frame(L, yb, 7), r = F.r;
  const prof = capProf(yb, 7, 14, 28);
  const body = solid(hull(F, revolve(prof, { rf: fit(F) })), '#E5484D', '#BE3338', {
    dx: 12, dy: 8,
    inner: [-60, -30, 0, 30, 60, 120, 150, 180, 210, 240].map(a => stroke(line3(F, meridian(prof, a * RAD, 0.99, yb - 22, 20)), '#BE3338', 3, ' opacity=".7"')).join('')
      + hi(line3(F, meridian(prof, screenTh(F, -45), 0.9, yb - 30, 22)), 6, 0.45),
  });
  const cp: Prof = [[yb + 2, r + 2], [yb - 1, r + 6], [yb - 21, r + 6], [yb - 24, r + 2]];
  const ribs = Array.from({ length: 36 }, (_, i) => stroke(line3(F, [[0, yb, 0], [0, yb - 22, 0]].map(([, y]) => {
    const th = (i / 36) * TAU, rr = r + 5;
    return [rr * Math.sin(th), y, rr * Math.cos(th)] as P3;
  })), '#8E2226', 3, ' opacity=".55"')).join('');
  const cuff = solid(hull(F, frontOnly(F, revolve(cp, { rf: fit(F) }))), '#D23D42', '#A82D32', { dx: 7, dy: 5, inner: ribs });
  const [px, py] = pr(F, [0, 36 - 7 - 28 - 12, 0]);
  return one('hat', body + cuff + puff(px, py, 19, '#F4F1EA', '#D9D2C4'));
}

function crown(L: ViewLayout): Out {
  const yb = 50, F = frame(L, yb, 4), r = F.r * 0.98, h = 25;
  const wrap = (th: number) => { let a = ((th / RAD) % 45 + 45) % 45; if (a > 22.5) a -= 45; return a; };
  const peak = (th: number) => Math.max(0, 1 - Math.abs(wrap(th)) / 22.5) ** 1.4;
  const wall: P3[] = [];
  for (let i = 0; i < 480; i++) {
    const th = (i / 480) * TAU, yt = yb - h - 24 * peak(th);
    for (let k = 0; k <= 12; k++) { const y = yb + ((yt - yb) * k) / 12, rr = r * (1 + 0.06 * (k / 12)); wall.push([rr * Math.sin(th), y, rr * Math.cos(th)]); }
  }
  const back = solid(hull(F, wall, 96), '#C99A2E', '#A87C1E', { dx: 4, dy: 3 });
  const velvet = solid(hull(F, revolve([[yb - 4, r * 0.96], [yb - 30, r * 0.92], [yb - 44, r * 0.66], [yb - 50, r * 0.25], [yb - 51, 0]])), '#B8323A', '#8E2226', {
    dx: 10, dy: 6, inner: hi(line3(F, meridian([[yb - 30, r * 0.9], [yb - 44, r * 0.62], [yb - 50, r * 0.2]], screenTh(F, -40), 1), 'all'), 4, 0.35),
  });
  const fw = frontOnly(F, wall);
  const jewels: string[] = [];
  for (let k = 0; k < 8; k++) {
    const th = k * 45 * RAD, col = ['#E5484D', '#3B82F6', '#2BB673', '#3B82F6'][k % 4];
    jewels.push(place(F, [r * 1.03 * Math.sin(th), yb - 12, r * 1.03 * Math.cos(th)],
      `<ellipse rx="${k % 2 ? 5 : 7}" ry="${k % 2 ? 5 : 7.5}" fill="${col}" stroke="#1A1A1A" stroke-width="2.5"/><circle cx="-2" cy="-2.5" r="1.8" fill="#FFFFFF" opacity=".8"/>`));
    const tp = [r * 1.06 * Math.sin(th), yb - h - 26, r * 1.06 * Math.cos(th)] as P3;
    if (facing(F, tp[0], tp[2]) > -8) {
      const [X, Y] = pr(F, tp);
      jewels.push(`<circle cx="${f1(X)}" cy="${f1(Y)}" r="6.5" fill="#F5C542" stroke="#1A1A1A" stroke-width="3.5"/>`);
    }
  }
  const front = solid(hull(F, fw, 96), '#F5C542', '#D9A520', {
    dx: 7, dy: 4,
    inner: stroke(line3(F, ring(yb - 4, r * 1.01)), '#D9A520', 3) + stroke(line3(F, ring(yb - 21, r * 1.05)), '#D9A520', 3)
      + hi(line3(F, ring(yb - 9, r * 1.02, 96).filter(([x, , z]) => Math.atan2(x, z) < screenTh(F, -15) && Math.atan2(x, z) > screenTh(F, -70))), 3.5, 0.7),
  });
  return one('hat', back + velvet + front + jewels.join(''));
}

function chef(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5), r = F.r;
  const pp: Prof = [[yb - 26, r * 0.98], [yb - 38, r * 1.16], [yb - 58, r * 1.27], [yb - 80, r * 1.2], [yb - 98, r * 0.92], [yb - 108, r * 0.5], [yb - 111, 0]];
  const lump = (th: number) => 1 + 0.045 * Math.cos(th * 7);
  const pleats = Array.from({ length: 7 }, (_, i) => {
    const th = ((i + 0.5) / 7) * TAU;
    return stroke(line3(F, meridian(pp, th, 0.985, yb - 32, yb - 96)), '#C3CAD4', 3);
  }).join('');
  const top = solid(hull(F, revolve(pp, { rf: lump })), '#FAFAF7', '#DCE1E8', { dx: 13, dy: 8, inner: pleats });
  const bp: Prof = [[yb + 1, r], [yb - 32, r * 1.0]];
  const folds = [-50, -20, 15, 45, 75, 105, 140, 170, 200, 230, 260, 290, 320].map(a => {
    const th = a * RAD;
    return stroke(line3(F, [[r * Math.sin(th), yb - 3, r * Math.cos(th)], [r * Math.sin(th + 0.05), yb - 29, r * Math.cos(th + 0.05)]]), '#C3CAD4', 3);
  }).join('');
  const band = solid(hull(F, frontOnly(F, revolve(bp))), '#FAFAF7', '#DCE1E8', { dx: 8, dy: 4, inner: folds });
  return one('hat', top + band);
}

function graduation(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 5), r = F.r;
  const cap = solid(hull(F, frontOnly(F, revolve([[yb + 1, r], [yb - 26, r * 0.96]]))), '#2A2A2E', '#1B1B1E', { dx: 8, dy: 4 });
  const S = r * 1.55, by = yb - 28;
  const corners = (y: number) => [0, 90, 180, 270].map(a => [S * Math.sin(a * RAD), y, S * Math.cos(a * RAD)] as P3);
  const topC = corners(by).map(p => pr(F, p));
  const all = [...corners(by), ...corners(by + 7)];
  const thick = solid(hull(F, densifyPoly(all)), '#1B1B1E', '#141416', { dx: 0, dy: 0 });
  const topFace = `<path d="${poly(topC.map(([x, y]) => [x, y]))}" fill="#2F2F34" stroke="#1A1A1A" stroke-width="5" stroke-linejoin="round"/>`;
  // Tassel (at the right corner in the front view)
  const corner = [S * 0.97, by + 1, 0] as P3;
  const [cx0, cy0, cd] = pr(F, corner);
  const [bx, byy] = pr(F, [0, by - 1, 0]);
  const cord = stroke(`M${f1(bx)},${f1(byy)} Q${f1((bx + cx0) / 2)},${f1(Math.min(byy, cy0) - 6)} ${f1(cx0)},${f1(cy0)}`, '#F5C542', 4);
  const hang = `<path d="M${f1(cx0)},${f1(cy0)} L${f1(cx0 + 2)},${f1(cy0 + 26)}" stroke="#E2B13A" stroke-width="4" stroke-linecap="round"/>`
    + `<path d="M${f1(cx0 - 6)},${f1(cy0 + 26)} L${f1(cx0 + 10)},${f1(cy0 + 26)} L${f1(cx0 + 13)},${f1(cy0 + 52)} L${f1(cx0 - 9)},${f1(cy0 + 52)} Z" fill="#F5C542" stroke="#1A1A1A" stroke-width="3.5" stroke-linejoin="round"/>`
    + `<path d="M${f1(cx0 - 2)},${f1(cy0 + 31)} L${f1(cx0 - 3)},${f1(cy0 + 49)} M${f1(cx0 + 5)},${f1(cy0 + 31)} L${f1(cx0 + 6)},${f1(cy0 + 49)}" stroke="#C9952A" stroke-width="2" stroke-linecap="round"/>`
    + `<rect x="${f1(cx0 - 7)}" y="${f1(cy0 + 22)}" width="18" height="7" rx="3" fill="#E2B13A" stroke="#1A1A1A" stroke-width="3"/>`;
  const button = `<ellipse cx="${f1(bx)}" cy="${f1(byy)}" rx="8" ry="5" fill="#F5C542" stroke="#1A1A1A" stroke-width="3"/>`;
  const sheen = hi(`M${f1(topC[3][0] + (topC[2][0] - topC[3][0]) * 0.2)},${f1(topC[3][1] + (topC[2][1] - topC[3][1]) * 0.2 + 4)} L${f1(topC[3][0] + (topC[2][0] - topC[3][0]) * 0.55)},${f1(topC[3][1] + (topC[2][1] - topC[3][1]) * 0.55 + 4)}`, 4, 0.3);
  const behind = cd < -20;
  return one('hat', (behind ? hang : '') + cap + thick + topFace + sheen + cord + button + (behind ? '' : hang));
}
/** Subdivide polygon points along the edges (to get an accurate silhouette) */
function densifyPoly(pts: P3[]): P3[] {
  const out: P3[] = [];
  const n = pts.length / 2;
  for (const off of [0, n]) for (let i = 0; i < n; i++) {
    const a = pts[off + i], b = pts[off + ((i + 1) % n)];
    for (let k = 0; k < 120; k++) { const t = k / 120; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  }
  return out;
}

function party(L: ViewLayout): Out {
  const yb = 42, F = frame(L, yb, 5, { roll: 12 }), r = F.r, H = 118;
  const cone: Prof = [[yb, r], [yb - H, 0]];
  const d = hull(F, revolve(cone));
  const stripes: string[] = [];
  const cols = ['#F5C542', '#4C8DF6'];
  for (let k = 0; k < 4; k++) {
    const t0 = 0.12 + k * 0.22, t1 = t0 + 0.09;
    const y0 = yb - H * t0, y1 = yb - H * t1;
    stripes.push(`<path d="${hull(F, frontOnly(F, revolve([[y0, r * (1 - t0)], [y1, r * (1 - t1)]])))}" fill="${cols[k % 2]}"/>`);
  }
  const body = solid(d, '#F7A8C4', '#E08AAA', {
    dx: 10, dy: 4,
    inner: stripes.join('') + hi(line3(F, meridian(cone, screenTh(F, -50), 0.8, yb - 10, yb - 80)), 5, 0.5),
  });
  const trim = solid(hull(F, frontOnly(F, revolve([[yb + 2, r + 3], [yb - 6, r * 0.97]]))), '#FFFFFF', '#E6E1F0', { dx: 4, dy: 3 });
  const [px, py] = pr(F, [0, yb - H - 6, 0]);
  return one('hat', body + trim + puff(px, py, 14, '#F5C542', '#D9A520'));
}

/** Axis of a drooping tip (Santa hat, nightcap). dir = droop direction (x, z) */
function floppy(yb: number, r: number, reach: number, drop: number): { ctrl: P3[]; radii: number[] } {
  const dx = -0.85, dz = -0.5;
  const at = (s: number, y: number): P3 => [dx * s, y, dz * s];
  return {
    ctrl: [at(0, yb - 54), at(8, yb - 76), at(reach * 0.45, yb - 86), at(reach * 0.85, yb - 66), at(reach, yb - 30 + drop * 0.4), at(reach * 1.04, yb + drop)],
    radii: [r * 0.5, r * 0.36, r * 0.24, r * 0.16, r * 0.11, r * 0.08],
  };
}

function santa(L: ViewLayout): Out {
  const yb = 58, F = frame(L, yb, 6), r = F.r;
  const prof: Prof = [[yb, r * 0.98], [yb - 26, r * 0.92], [yb - 48, r * 0.72], [yb - 62, r * 0.45], [yb - 70, 0]];
  const fl = floppy(yb, r, 118, 8);
  const T = tube(F, fl.ctrl, fl.radii);
  const tipBehind = facing(F, -0.85, -0.5) < 0;
  const body = solid([hull(F, revolve(prof, { rf: fit(F) })), T.d], '#D93A3F', '#AE2A30', {
    dx: 11, dy: 7,
    inner: hi(line3(F, meridian(prof, screenTh(F, -48), 0.85, yb - 22, yb - 56)), 5, 0.5)
      + stroke(`M${f1(T.S[14][0])},${f1(T.S[14][1])} Q${f1(T.S[20][0])},${f1(T.S[20][1] + 6)} ${f1(T.S[26][0])},${f1(T.S[26][1])}`, '#AE2A30', 3, ' opacity=".7"'),
  });
  const fp: Prof = [[yb + 6, r + 5], [yb + 2, r + 11], [yb - 12, r + 12], [yb - 18, r + 7]];
  const fuzz = Array.from({ length: 14 }, (_, i) => {
    const th = (i / 14) * TAU + 0.2, rr = r + 12;
    const p = [rr * Math.sin(th), yb - 6 + (i % 2) * 6, rr * Math.cos(th)] as P3;
    if (facing(F, p[0], p[2]) < 10) return '';
    const [X, Y] = pr(F, p);
    return `<path d="M${f1(X - 5)},${f1(Y)} q5,-4 10,0" fill="none" stroke="#D3CCBF" stroke-width="3" stroke-linecap="round"/>`;
  }).join('');
  const cuff = solid(hull(F, frontOnly(F, revolve(fp, { rf: th => (1 + 0.012 * Math.cos(th * 18)) * (fit(F)?.(th) ?? 1) }))), '#FAF7F2', '#DCD6CC', { dx: 6, dy: 6, inner: fuzz });
  const pom = puff(T.end[0], T.end[1] + 6, 17, '#FAF7F2', '#DCD6CC');
  return one('hat', tipBehind ? pom + body + cuff : body + cuff + pom);
}

function beret(L: ViewLayout): Out {
  const yb = 50, F = frame(L, yb, 4, { roll: -9 }), r = F.r;
  const band = solid(hull(F, frontOnly(F, revolve([[yb + 3, r * 0.98], [yb - 6, r * 0.98]]))), '#2C3360', '#232850', { dx: 4, dy: 2 });
  const R = r * 1.24, hh = 19, cx = 10, cy = yb - 17;
  const ell: P3[] = [];
  for (let i = 0; i < 320; i++) for (let k = 0; k <= 16; k++) {
    const th = (i / 320) * TAU, v = (k / 16) * Math.PI - Math.PI / 2;
    const rr = R * Math.cos(v);
    ell.push([cx + rr * Math.sin(th), cy + hh * Math.sin(v) - (v < 0 ? 4 * Math.cos(v) : 0), rr * Math.cos(th)]);
  }
  const top = solid(hull(F, ell, 80), '#3A4275', '#2C3360', {
    dx: 10, dy: 10,
    inner: hi(line3(F, ring(cy - 10, R * 0.7, 96).filter(([x, , z]) => { const a = Math.atan2(x, z); return a < screenTh(F, -30) && a > screenTh(F, -100); }), 'all'), 5, 0.4),
  });
  const [tx, ty] = pr(F, [cx, cy - hh - 3, 0]);
  const tab = `<path d="M${f1(tx - 4)},${f1(ty + 4)} C${f1(tx - 5)},${f1(ty - 6)} ${f1(tx + 1)},${f1(ty - 12)} ${f1(tx + 5)},${f1(ty - 10)} C${f1(tx + 6)},${f1(ty - 4)} ${f1(tx + 5)},${f1(ty)} ${f1(tx + 4)},${f1(ty + 4)} Z" fill="#2C3360" stroke="#1A1A1A" stroke-width="4" stroke-linejoin="round"/>`;
  return one('hat', band + top + tab);
}

function hardhat(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 8), r = F.r;
  const prof = capProf(yb, 8, 12, 30);
  const brim = disk(r * 0.92, th => r * (1.1 + 0.2 * Math.max(0, Math.cos(th)) ** 2), (_rho, _th, t) => yb + 1 + 6 * t);
  const brimS = solid(hull(F, brim, 80), '#F5C542', '#D9A520', { dx: 4, dy: 5 });
  const ridgePts = [...meridian(prof, 0, 1.0), ...meridian(prof, Math.PI, 1.0).reverse()];
  const ridge = line3(F, ridgePts.filter(p => p[1] < yb - 3));
  const side = (s: number) => line3(F, densify(prof, 3).filter(([y]) => y < yb - 8 && y > 26).map(([y, rr]) => {
    const x = s * Math.min(rr * 0.98, 30); return [x, y, Math.sqrt(Math.max(0, rr * rr - x * x))] as P3;
  }));
  const shell = solid(hull(F, revolve(prof, { rf: fit(F) })), '#F5C542', '#D9A520', {
    dx: 12, dy: 8,
    inner: stroke(side(-1), '#D9A520', 3) + stroke(side(1), '#D9A520', 3)
      + hi(line3(F, meridian(prof, screenTh(F, -55), 0.88, yb - 12, 30)), 6, 0.55),
  });
  const sticker = place(F, [0, yb - 22, r * 0.92], '<circle r="11" fill="#3DAE63" stroke="#1A1A1A" stroke-width="3"/><path d="M0,-6 L0,6 M-6,0 L6,0" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>');
  return one('hat', brimS + shell + rib(ridge, '#FADB72', 9) + sticker);
}

function wizard(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 6, { pitch: 4 }), r = F.r, R = r * 1.62;
  const brim = disk(r * 0.9, () => R, (_rho, _th, t) => yb + 2 + 6 * t * t);
  const ctrl: P3[] = [[0, yb, 0], [0, yb - 60, -2], [6, yb - 110, -12], [28, yb - 146, -34], [62, yb - 158, -56]];
  const T = tube(F, ctrl, [r * 0.96, r * 0.6, r * 0.34, r * 0.15, r * 0.04], { base: true });
  const band = `<path d="${tubeBand(T, 0, 6)}" fill="#E8B84A"/>` + stroke(smooth(T.A.slice(6, 7).concat(T.B.slice(6, 7)), false), '#1A1A1A', 3);
  const deco: string[] = [];
  const spots: [number, number, number, number][] = [[-30, 12, 13, 0], [35, 22, 9, 0], [5, 30, 8, 1], [-10, 40, 7, 0]];
  for (const [a, k, s, moon] of spots) {
    const f = Math.cos(a * RAD + Math.atan2(F.sn, F.cs));
    if (f < 0.25) continue;
    const i = Math.min(T.S.length - 1, k);
    const X = T.S[i][0] + Math.sin(a * RAD + Math.atan2(F.sn, F.cs)) * T.W[i] * 0.85, Y = T.S[i][1];
    deco.push(`<g transform="translate(${f1(X)},${f1(Y)}) scale(${f1(f)},1)">${moon ? '<path d="M3,-9 A9,9 0 1,0 3,9 A7,7 0 1,1 3,-9 Z" fill="#F5C542" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round"/>' : star(0, 0, s)}</g>`);
  }
  const cone = solid(T.d, '#6E4BC4', '#54389E', {
    dx: 11, dy: 4,
    inner: band + deco.join('') + hi(smooth(T.B.slice(10, 30).map(([x, y], i) => [x + 9 + i * 0.1, y + 2] as P2), false), 5, 0.45),
  });
  return one('hat', solid(hull(F, brim, 80), '#6E4BC4', '#54389E', { dx: 8, dy: 6, inner: stroke(line3(F, ring(yb + 7, R * 0.88, 144), 'all'), '#54389E', 3) }) + cone);
}

function strawhat(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5, { pitch: 4 }), r = F.r, R = r * 1.92;
  const by = (_rho: number, t: number) => yb + 2 + 8 * t * t;
  const brim = disk(r * 0.9, () => R, (rho, _th, t) => by(rho, t));
  const prof: Prof = [[yb + 1, r * 0.97], [yb - 26, r * 0.93], [yb - 40, r * 0.8], [yb - 48, r * 0.48], [yb - 50, 0]];
  const rings = [0.25, 0.5, 0.75].map(t => stroke(line3(F, ring(by(0, t), r * 0.9 + (R - r * 0.9) * t, 144), 'all'), '#C9A85A', 3)).join('');
  const ticks = Array.from({ length: 40 }, (_, i) => {
    const th = (i / 40) * TAU, a = [R * 0.97 * Math.sin(th), by(0, 0.97), R * 0.97 * Math.cos(th)] as P3, b = [R * 1.04 * Math.sin(th + 0.02), by(0, 1), R * 1.04 * Math.cos(th + 0.02)] as P3;
    return `M${pr(F, a).slice(0, 2).map(f1).join(',')} L${pr(F, b).slice(0, 2).map(f1).join(',')}`;
  }).join(' ');
  const weave = [yb - 30, yb - 38].map(y => stroke(line3(F, ring(y, rAt(prof, y) * 1.0)), '#C9A85A', 3)).join('');
  const band = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.975], [yb - 17, r * 0.94]])))}" fill="#D94545"/>`
    + stroke(line3(F, ring(yb - 14, r * 0.95)), '#B23434', 3);
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#F2D78A', shade: '#D9B866',
    brimInner: rings + stroke(ticks, '#C9A85A', 3),
    crownInner: band + weave + crownHi(F, prof, yb - 22, yb - 44, 0.85, -60),
  }));
}

function tophat(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5), r = F.r, R = r * 1.42;
  const brim = disk(r * 0.9, () => R, (_rho, th, t) => yb + 2 + 3 * Math.cos(th) * t - 14 * t ** 2.4 * Math.sin(th) ** 2);
  const H = 104;
  const prof: Prof = [[yb + 1, r * 0.94], [yb - 60, r * 0.9], [yb - H, r * 0.97]];
  const topD = hull(F, ring(yb - H, r * 0.97, 96));
  const band = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.94], [yb - 22, r * 0.925]])))}" fill="#8E2226"/>`
    + stroke(line3(F, ring(yb - 20, r * 0.93)), '#6E1A1E', 3);
  const sheen = (a: number, w: number, op: number) => hi(line3(F, meridian(prof, screenTh(F, a), 0.97, yb - 28, yb - H + 8)), w, op);
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#33343A', shade: '#222327', bdy: 5,
    brimInner: stroke(line3(F, ring(yb + 2, R * 0.9, 144, undefined, th => yb + 2 + 3 * Math.cos(th) * 0.9 - 14 * 0.88 * Math.sin(th) ** 2), 'all'), '#4A4C54', 3),
    crownInner: band + sheen(-50, 9, 0.18) + sheen(-58, 3.5, 0.45),
    after: `<path d="${topD}" fill="#3B3C43" stroke="#1A1A1A" stroke-width="5"/>`,
  }));
}

function pirate(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5), r = F.r;
  const edgeR = (th: number) => r * (1.0 + 0.66 * Math.sin(th) ** 2) + 10 * Math.cos(th) ** 2;
  const edgeH = (th: number) => 6 + 72 * Math.cos(th) ** 2 * (1 - 0.15 * Math.cos(th) ** 2);
  const wall: P3[] = [];
  const edge: P3[] = [];
  for (let i = 0; i < 360; i++) {
    const th = (i / 360) * TAU;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, rr = r + (edgeR(th) - r) * t ** 1.4, y = yb + 2 - edgeH(th) * t;
      wall.push([rr * Math.sin(th), y, rr * Math.cos(th)]);
    }
    edge.push([edgeR(th) * Math.sin(th), yb + 2 - edgeH(th), edgeR(th) * Math.cos(th)]);
  }
  edge.push(edge[0]);
  const near = (p: P3) => facing(F, p[0], p[2]) >= 0;
  const trimFor = (front: boolean) => {
    const pts = edge.map(p => [p[0], p[1] + 5, p[2]] as P3);
    const runs: P2[][] = []; let cur: P2[] = [];
    for (const p of pts) { if (near(p) === front) { const [X, Y] = pr(F, p); cur.push([X, Y]); } else if (cur.length) { runs.push(cur); cur = []; } }
    if (cur.length) runs.push(cur);
    return runs.filter(u => u.length > 1).map(u => smooth(u, false)).join(' ');
  };
  // Three-quarter: the far wall reaches a little under the near wall, so no gap opens between the two silhouettes
  const backD = hull(F, wall.filter(p => (L.q34 ? facing(F, p[0], p[2]) < r * 0.15 : !near(p))), 80);
  const domeD = hull(F, revolve([[yb, r * 0.98], [yb - 30, r * 0.86], [yb - 46, r * 0.45], [yb - 49, 0]]));
  const frontD = hull(F, wall.filter(near), 80);
  const skull = place(F, [0, yb - 36, r + 8], SKULL, 1.05, 0.35);
  // Highlight on the front flap (front and back views only: in the turned views it is clipped down to a stray fragment)
  const sheen = L.view === 'front' || L.view === 'back'
    ? hi(trimFor(true) ? line3(F, edge.map(p => [p[0] * 0.95, p[1] + 14, p[2] * 0.95] as P3).filter(p => { const a = Math.atan2(p[0], p[2]); return a > screenTh(F, -75) && a < screenTh(F, -25); }), 'all') : '', 4, 0.3)
    : '';
  if (L.q34) {
    // Three-quarter: the far flap, the crown and the near flap overlap in a tangle of outlines,
    // so they are filled as one shape and the parts are told apart by color and the gold trim only
    const id = uid('hat');
    const inner = `<path d="${backD}" fill="#26262B"/>` + stroke(trimFor(false), '#E8B84A', 5)
      + `<path d="${domeD}" fill="#2E2E33"/>`
      + `<clipPath id="${id}"><path d="${frontD}"/></clipPath><path d="${frontD}" fill="#1F1F23"/>`
      // shade only along the outer edge of the whole hat (the union shifted up-left), not along the inner seams
      + `<g clip-path="url(#${id})">${[backD, domeD, frontD].map(d => `<path d="${d}" fill="#2E2E33" transform="translate(-8,-7)"/>`).join('')}</g>`
      + stroke(trimFor(true), '#E8B84A', 5);
    return one('hat', solid([backD, domeD, frontD], '#2E2E33', '#1F1F23', { dx: 8, dy: 7, inner }) + skull);
  }
  const back = solid(backD, '#26262B', '#1B1B1F', { dx: 5, dy: 4, inner: stroke(trimFor(false), '#E8B84A', 5) });
  const dome = solid(domeD, '#2E2E33', '#1F1F23', { dx: 9, dy: 6 });
  const front = solid(frontD, '#2E2E33', '#1F1F23', { dx: 8, dy: 7, inner: stroke(trimFor(true), '#E8B84A', 5) + sheen });
  return one('hat', back + dome + front + skull);
}

function helmet(L: ViewLayout): Out {
  // Space helmet: a glass globe enclosing the whole head and a ring around the neck
  const yc = 250;
  const e = edges(L.body, yc)!, hw = (e[1] - e[0]) / 2;
  const Fc = frame(L, yc, 0, { r: 1 });
  const phi = (PHI[L.view] ?? 0) * RAD;
  const app = Math.hypot(Math.cos(phi), DZ * Math.sin(phi));
  const cr = (hw + 12) / app;
  const collarF: F = { ...Fc, c: (e[0] + e[1]) / 2, dy: 0, r: cr, yb: yc };
  const hx = L.side ? L.head.cx + 6 : L.q34 ? (L.head.cx + collarF.c) / 2 + 6 : 200;
  const Rs = 172, cy = 126;
  const glass = `<circle cx="${hx}" cy="${cy}" r="${Rs}" fill="#BFEFFF" fill-opacity=".22" stroke="#1A1A1A" stroke-width="5"/>`
    + `<path d="M${hx - 122},${cy - 52} Q${hx - 96},${cy - 126} ${hx - 22},${cy - 150}" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" opacity=".8"/>`
    + `<circle cx="${hx - 136}" cy="${cy - 12}" r="6" fill="#FFFFFF" opacity=".75"/>`
    + `<path d="M${hx + 120},${cy + 70} Q${hx + 140},${cy + 20} ${hx + 132},${cy - 30}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".45"/>`;
  const cp: Prof = [[yc + 16, cr * 0.98], [yc + 8, cr * 1.04], [yc - 8, cr * 1.04], [yc - 16, cr * 0.98]];
  const bolts = Array.from({ length: 10 }, (_, i) => {
    const th = (i / 10) * TAU + 0.3, p = [cr * 1.05 * Math.sin(th), yc, cr * 1.05 * Math.cos(th)] as P3;
    if (facing(collarF, p[0], p[2]) < 20) return '';
    const [X, Y] = pr(collarF, p);
    return `<circle cx="${f1(X)}" cy="${f1(Y)}" r="4" fill="#AEB5BE" stroke="#1A1A1A" stroke-width="2.5"/>`;
  }).join('');
  const collar = solid(hull(collarF, frontOnly(collarF, revolve(cp))), '#D5DAE0', '#AEB5BE', {
    dx: 8, dy: 6, inner: hi(line3(collarF, ring(yc - 6, cr * 1.04).filter(([x, , z]) => { const a = Math.atan2(x, z); return a > screenTh(collarF, -80) && a < screenTh(collarF, -20); })), 4, 0.7),
  });
  // Glass only above the neck ring
  const id = uid('hat');
  const clip = `<clipPath id="${id}"><path d="M-100,-200 L500,-200 L500,${yc} L-100,${yc} Z"/></clipPath>`;
  return one('hat', clip + `<g clip-path="url(#${id})">${glass}</g>` + collar + bolts);
}

/* ---------- New hats ---------- */
function cap(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 6), r = F.r;
  const prof = capProf(yb, 6, 10, 22);
  const seams = [0, 60, 120, 180, 240, 300].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb - 2, 30)), '#1F4D80', 3)).join('');
  const crownS = solid(hull(F, revolve(prof, { rf: fit(F) })), '#2F6FB5', '#245891', {
    dx: 12, dy: 8,
    inner: seams + hi(line3(F, meridian(prof, screenTh(F, -40), 0.9, yb - 14, 30)), 5, 0.45),
  });
  const R = (th: number) => r + r * 0.88 * Math.max(0, Math.cos(th)) ** 0.75;
  const vis: P3[] = [];
  const vy = (rho: number, th: number) => yb + 2 + 0.06 * (rho - r) + 7 * Math.sin(th) ** 2 * ((rho - r) / (r * 0.88)) ** 0.5;
  // Sampled densely so every silhouette column gets a point on the outer edge (sparse samples leave a jagged edge)
  for (let i = 0; i <= 320; i++) {
    const th = (-78 + (156 * i) / 320) * RAD;
    for (let k = 0; k <= 16; k++) { const rho = r * 0.94 + (R(th) - r * 0.94) * (k / 16); vis.push([rho * Math.sin(th), vy(rho, th), rho * Math.cos(th)]); }
  }
  const stitch = line3(F, Array.from({ length: 41 }, (_, i) => {
    const th = (-62 + (124 * i) / 40) * RAD, rho = r + (R(th) - r) * 0.78;
    return [rho * Math.sin(th), vy(rho, th) - 1, rho * Math.cos(th)] as P3;
  }), 'all');
  const visor = solid(hull(F, vis, 72), '#2A64A3', '#1F4D80', { dx: 6, dy: 5, inner: stroke(stitch, '#4F8BD0', 2.5, ' stroke-dasharray="5 5"') });
  const [bx, byy] = pr(F, [0, 36 - 6 - 22 - 1, 0]);
  const button = `<ellipse cx="${f1(bx)}" cy="${f1(byy)}" rx="9" ry="5.5" fill="#2F6FB5" stroke="#1A1A1A" stroke-width="3.5"/>`;
  const logo = place(F, [0, yb - 22, r * 0.97], '<circle r="11" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3"/><path d="M4,-4 A6,6 0 1,0 5,3 L1,3" fill="none" stroke="#2F6FB5" stroke-width="3" stroke-linecap="round"/>');
  const front = facing(F, 0, 1) > -0.3; // back view: the visor goes behind the crown
  return one('hat', front ? crownS + logo + button + visor : visor + crownS + button);
}

function bucket(L: ViewLayout): Out {
  const yb = 52, F = frame(L, yb, 6, { pitch: 5 }), r = F.r, R = r * 1.42;
  const by = (t: number) => yb + 1 + 14 * t ** 1.2;
  const brim = disk(r * 0.92, () => R, (_rho, _th, t) => by(t));
  const prof: Prof = [[yb + 1, r * 0.98], [yb - 38, r * 0.88], [yb - 50, r * 0.82], [yb - 54, r * 0.6], [yb - 55, 0]];
  const stitches = [0.3, 0.55, 0.8].map(t => stroke(line3(F, ring(by(t) - 1, r * 0.92 + (R - r * 0.92) * t, 144), 'all'), '#5F7043', 2.5, ' stroke-dasharray="5 5"')).join('');
  const cst = [yb - 8, yb - 16].map(y => stroke(line3(F, ring(y, rAt(prof, y) * 0.99)), '#5F7043', 2.5, ' stroke-dasharray="5 5"')).join('');
  const eyelets = [-90, 90].map(a => place(F, [r * 0.9 * Math.sin(a * RAD), yb - 34, r * 0.9 * Math.cos(a * RAD)], '<circle r="5" fill="#5F7043" stroke="#C8CDD2" stroke-width="2.5"/>', 1, 0.2)).join('');
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#8FA06A', shade: '#728552', bdy: 7,
    brimInner: stitches,
    crownInner: cst + crownHi(F, prof, yb - 24, yb - 48) + eyelets,
  }));
}

function fedora(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5, { pitch: 4 }), r = F.r, R = r * 1.5;
  // The brim is lowered at the front and curls up slightly at the sides and back (snap brim)
  const brimY = (th: number, t: number) => yb + 2 + 12 * Math.cos(th) * t ** 1.5 - 8 * Math.sin(th) ** 2 * t * t;
  const brim = disk(r * 0.9, () => R, (_rho, th, t) => brimY(th, t));
  // The crown tapers toward the top
  const rt = r * 0.68, yt = yb - 64;
  const prof: Prof = [[yb + 1, r * 0.95], [yb - 28, r * 0.87], [yb - 50, r * 0.75], [yb - 58, rt]];
  // Pinched dents at the front left and right. Deeper toward the top
  const PINCH = 40;
  const pinch = (th: number, y: number) => 1 - 0.26 * Math.min(1, Math.max(0, (yb - 18 - y) / 38)) * (Math.exp(-((((th / RAD) - PINCH) / 17) ** 2)) + Math.exp(-((((th / RAD) + PINCH) / 17) ** 2)));
  const topY = (x: number, z: number) => {
    const rho = Math.hypot(x, z) / rt;
    // Deep crease running front to back along the middle of the top (center crease). The left and right edges become ridges
    return yt + 6 * rho ** 3 + 18 * Math.exp(-((x / (0.36 * rt)) ** 2)) * Math.max(0, 1 - (z / (1.25 * rt)) ** 6);
  };
  const top: P3[] = [];
  for (let i = 0; i < 320; i++) for (let k = 0; k <= 8; k++) {
    const th = (i / 320) * TAU, rho = (k / 8) * rt * pinch(th, yb - 56), x = rho * Math.sin(th), z = rho * Math.cos(th);
    top.push([x, topY(x, z), z]);
  }
  // Crease on top: shown as a long, soft shaded groove rather than a line (connects to the pinch shading)
  const creaseShade = (() => {
    const zs = Array.from({ length: 13 }, (_, i) => (0.62 - i / 12) * 1.5 * rt);
    const hw = 0.16 * rt;
    const side = (sg: number) => zs.map(z => { const q = pr(F, [sg * hw, topY(sg * hw, z) + 1, z]); return [q[0], q[1]] as P2; });
    return `<path d="${smooth([...side(-1), ...side(1).reverse()], true)}" fill="#3A3D44" opacity=".45"/>`;
  })();
  // Shading of the pinch dents (the pinched areas are shown as tall, soft shaded patches). Sides facing away are not drawn
  const pinchLines = [PINCH, -PINCH].map(deg => {
    const th0 = deg * RAD;
    if (facing(F, Math.sin(th0), Math.cos(th0)) < 0.15) return '';
    const at = (th: number, y: number): P2 => {
      const rr = (prof[1][1] + (prof[3][1] - prof[1][1]) * ((yb - 22 - y) / 36)) * pinch(th, y) * 0.995;
      const q = pr(F, [rr * Math.sin(th), y, rr * Math.cos(th)]);
      return [q[0], q[1]];
    };
    const ys = Array.from({ length: 9 }, (_, i) => yb - 18 - (i / 8) * 30);
    const w = (y: number) => (9 + 5 * ((yb - 18 - y) / 30)) * RAD; // wider toward the top
    const left = ys.map(y => at(th0 - w(y), y)), right = ys.map(y => at(th0 + w(y), y)).reverse();
    return `<path d="${smooth([...left, ...right], true)}" fill="#3A3D44" opacity=".45"/>`;
  }).join('');
  const band = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.95], [yb - 14, r * 0.925]])))}" fill="#24252A"/>`;
  const bow = place(F, [r * 0.96, yb - 7, 0], '<path d="M0,0 C-6,-9 -15,-8 -15,0 C-15,8 -6,9 0,0 Z M0,0 C6,-9 15,-8 15,0 C15,8 6,9 0,0 Z" fill="#24252A" stroke="#1A1A1A" stroke-width="2"/><ellipse rx="4" ry="5" fill="#33343A" stroke="#1A1A1A" stroke-width="2"/>', 1, 0.3);
  // The top edge of the crown wall follows the dent (crease) on top -> the top looks dented even from the front
  const yTop = yb - 58;
  const wall = revolve(prof, {
    rf: pinch,
    yf: (th, y, rr) => {
      const f = Math.min(1, Math.max(0, (yb - 28 - y) / 30));
      return y + (topY(rr * Math.sin(th), rr * Math.cos(th)) - yTop) * f;
    },
  });
  return one('hat', brimmed(F, brim, [...wall, ...top], {
    fill: '#6B6F78', shade: '#52555D',
    brimInner: stroke(line3(F, Array.from({ length: 145 }, (_, i) => { const th = (i / 144) * TAU; return [R * 0.9 * Math.sin(th), brimY(th, 0.88), R * 0.9 * Math.cos(th)] as P3; }), 'all'), '#52555D', 3),
    crownInner: band + creaseShade + pinchLines + crownHi(F, prof, yb - 18, yb - 50),
    after: bow,
  }));
}

function bikehelmet(L: ViewLayout): Out {
  const yb = 58, F = frame(L, yb, 9), r = F.r;
  const prof = capProf(yb, 9, 16, 30);
  const pts = revolve(prof, { rf: fit(F) }).map(([x, y, z]) => (z < 0 ? [x, y + Math.min(0, z) * -0.06, z * 1.18] : [x, y, z]) as P3);
  // Vents right at the silhouette would stick out of the outline as stubs, so only those clearly facing the viewer are drawn
  const vent = (a: number, y0: number, y1: number) => facing(F, Math.sin(a * RAD), Math.cos(a * RAD)) < 0.3 ? '' : line3(F, meridian(prof, a * RAD, 1.0, y0, y1).map(([x, y, z]) => (z < 0 ? [x, y - z * 0.06, z * 1.18] : [x, y, z]) as P3));
  const vents = [[-28, yb - 14, 34], [28, yb - 14, 34], [-72, yb - 10, 38], [72, yb - 10, 38], [-130, yb - 10, 36], [130, yb - 10, 36], [180, yb - 16, 34]]
    .map(([a, y0, y1]) => stroke(vent(a, y0, y1), '#1A1A1A', 13) + stroke(vent(a, y0, y1), '#3A3A40', 7)).join('');
  const shell = solid(hull(F, pts), '#F08A24', '#C96E15', {
    dx: 12, dy: 8,
    inner: vents + hi(line3(F, meridian(prof, screenTh(F, -50), 0.86, yb - 10, 32)), 5, 0.5),
  });
  const rim = solid(hull(F, frontOnly(F, revolve([[yb + 3, r + 1], [yb - 5, r + 2]]).map(([x, y, z]) => (z < 0 ? [x, y, z * 1.18] : [x, y, z]) as P3))), '#3A3A40', '#2A2A2E', { dx: 3, dy: 2 });
  const vis: P3[] = [];
  for (let i = 0; i <= 200; i++) {
    const th = (-55 + 110 * i / 200) * RAD;
    for (let k = 0; k <= 12; k++) { const rho = r + 2 + r * 0.22 * Math.cos(th) * (k / 12); vis.push([rho * Math.sin(th), yb - 2 - 0.25 * (rho - r), rho * Math.cos(th)]); }
  }
  // The visor is at the front: hidden behind the shell in the back view
  const front = facing(F, 0, 1) > -0.3;
  const visor = front ? solid(hull(F, vis, 48), '#3A3A40', '#2A2A2E', { dx: 3, dy: 3 }) : '';
  return one('hat', front ? shell + rim + visor : shell + rim);
}

function viking(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 7), r = F.r;
  const prof = capProf(yb, 7, 6, 10);
  const ridge = line3(F, [...meridian(prof, 0), ...meridian(prof, Math.PI).reverse()].filter(p => p[1] < yb - 8));
  const dome = solid(hull(F, revolve(prof, { rf: fit(F) })), '#A9B1BA', '#88919B', {
    dx: 12, dy: 8,
    inner: hi(line3(F, meridian(prof, screenTh(F, -50), 0.85, yb - 14, 30)), 7, 0.55) + hi(line3(F, meridian(prof, screenTh(F, -30), 0.9, yb - 20, 34)), 3, 0.45),
  });
  const rivets = Array.from({ length: 16 }, (_, i) => {
    const th = (i / 16) * TAU + 0.2, p = [(r + 4) * Math.sin(th), yb - 3, (r + 4) * Math.cos(th)] as P3;
    if (facing(F, p[0], p[2]) < 15) return '';
    const [X, Y] = pr(F, p);
    return `<circle cx="${f1(X)}" cy="${f1(Y)}" r="3.2" fill="#E2B866" stroke="#6E4E1E" stroke-width="1.5"/>`;
  }).join('');
  const band = solid(hull(F, frontOnly(F, revolve([[yb + 4, r + 3], [yb - 10, r + 4]]))), '#B8863B', '#94692A', { dx: 5, dy: 4 });
  // Horns: in front and three-quarter views they come from the left and right of the head. In the side view the two horns would overlap exactly and look like one, so they are spread front and back (a cartoon convention)
  const horn = (a: number) => {
    const ux = Math.sin(a), uz = Math.cos(a), out = (k: number) => [ux * r * k, uz * r * k] as const;
    const at = (k: number, y: number): P3 => { const [x, z] = out(k); return [x, y, z]; };
    const ctrl: P3[] = [at(0.86, yb - 26), at(1.3, yb - 34), at(1.6, yb - 62), at(1.62, yb - 98), at(1.46, yb - 122)];
    const T = tube(F, ctrl, [18, 16, 12, 7, 2]);
    return solid(T.d, '#F1E6C8', '#D2C49C', {
      dx: 5, dy: 3,
      inner: `<path d="${tubeBand(T, 0, 9)}" fill="#B8863B"/>` + stroke(smooth([T.A[9], T.B[9]], false), '#1A1A1A', 3)
        + stroke(smooth([T.A[22], T.B[22]], false), '#C9BB92', 2.5) + stroke(smooth([T.A[32], T.B[32]], false), '#C9BB92', 2.5),
    });
  };
  const az = L.side ? [-25, 155] : [-90, 90];
  const hn = az.map(a => ({ a: a * RAD, d: facing(F, Math.sin(a * RAD), Math.cos(a * RAD)) }));
  const behind = hn.filter(h => h.d < -0.3).map(h => horn(h.a)).join('');
  const front = hn.filter(h => h.d >= -0.3).map(h => horn(h.a)).join('');
  return one('hat', behind + dome + rib(ridge, '#B8863B', 9) + band + rivets + front);
}

function sombrero(L: ViewLayout): Out {
  const yb = 52, F = frame(L, yb, 5, { pitch: 7 }), r = F.r, R = r * 2.08;
  const by = (t: number) => yb + 3 + 9 * t - 26 * Math.max(0, (t - 0.72) / 0.28) ** 2;
  const brim = disk(r * 0.9, () => R, (_rho, _th, t) => by(t), 400, 14);
  const prof: Prof = [[yb + 1, r * 0.9], [yb - 40, r * 0.76], [yb - 68, r * 0.62], [yb - 84, r * 0.42], [yb - 90, 0]];
  const zig = (y: number, rr: number, amp: number) => Array.from({ length: 97 }, (_, i) => {
    const th = (i / 96) * TAU; return [rr * Math.sin(th), y + (i % 2 ? amp : -amp), rr * Math.cos(th)] as P3;
  });
  const band = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.9], [yb - 18, r * 0.86]])))}" fill="#2E8B57"/>`
    + `<path d="${line3(F, zig(yb - 9, r * 0.885, 5))}" fill="none" stroke="#F5C542" stroke-width="3" stroke-linejoin="round"/>`;
  const trim = stroke(line3(F, ring(by(0.86), r * 0.9 + (R - r * 0.9) * 0.86, 160), 'all'), '#C0392B', 6)
    + stroke(line3(F, ring(by(0.55), r * 0.9 + (R - r * 0.9) * 0.55, 160), 'all'), '#2E8B57', 3, ' stroke-dasharray="2 9"');
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#E2B85A', shade: '#BF9440', bdy: 8,
    brimInner: trim,
    crownInner: band + crownHi(F, prof, yb - 26, yb - 76, 0.85),
  }));
}

function nightcap(L: ViewLayout): Out {
  const yb = 58, F = frame(L, yb, 6), r = F.r;
  const prof: Prof = [[yb, r * 0.98], [yb - 26, r * 0.92], [yb - 48, r * 0.72], [yb - 62, r * 0.45], [yb - 70, 0]];
  const fl = floppy(yb, r, 128, 52);
  const T = tube(F, fl.ctrl, fl.radii, { n: 60 });
  const tipBehind = facing(F, -0.85, -0.5) < 0;
  const stripes: string[] = [];
  for (const y of [yb - 22, yb - 44]) stripes.push(`<path d="${hull(F, frontOnly(F, revolve([[y, rAt(prof, y) + 2], [y - 10, rAt(prof, y - 10) + 2]])))}" fill="#F4F1EA"/>`);
  for (let k = 8; k < 56; k += 12) stripes.push(`<path d="${tubeBand(T, k, k + 5)}" fill="#F4F1EA"/>`);
  const body = solid([hull(F, revolve(prof, { rf: fit(F) })), T.d], '#5B7BD5', '#4562B5', { dx: 10, dy: 7, inner: stripes.join('') + hi(line3(F, meridian(prof, screenTh(F, -48), 0.85, yb - 14, yb - 56)), 5, 0.45) });
  const hem = solid(hull(F, frontOnly(F, revolve([[yb + 3, r + 2], [yb - 1, r + 5], [yb - 10, r + 5], [yb - 13, r + 2]]))), '#4562B5', '#38509A', {
    dx: 4, dy: 3,
    inner: Array.from({ length: 40 }, (_, i) => { const th = (i / 40) * TAU, rr = r + 5; return stroke(line3(F, [[rr * Math.sin(th), yb + 1, rr * Math.cos(th)], [rr * Math.sin(th), yb - 11, rr * Math.cos(th)]]), '#2E4384', 2.5, ' opacity=".6"'); }).join(''),
  });
  const pom = puff(T.end[0], T.end[1] + 6, 15, '#F4F1EA', '#D9D2C4');
  return one('hat', tipBehind ? pom + body + hem : body + hem + pom);
}

function safari(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 6), r = F.r;
  const brim = disk(r * 0.92, th => r * (1.3 + 0.14 * Math.cos(th) ** 2), (_rho, _th, t) => yb + 2 + 13 * t);
  const prof: Prof = [[yb + 1, r * 0.99], [yb - 28, r * 0.97], [yb - 56, r * 0.8], [yb - 74, r * 0.5], [yb - 82, r * 0.15], [yb - 83, 0]];
  const seams = [0, 60, 120, 180, 240, 300].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb - 14, yb - 80)), '#A8955F', 2.5)).join('');
  const band = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.99], [yb - 13, r * 0.985]])))}" fill="#9C8A55"/>`;
  const [bx, byy] = pr(F, [0, yb - 84, 0]);
  const button = `<ellipse cx="${f1(bx)}" cy="${f1(byy)}" rx="10" ry="5.5" fill="#C9B784" stroke="#1A1A1A" stroke-width="3.5"/>`;
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#D8C79A', shade: '#B8A676', bdy: 6,
    brimInner: stroke(line3(F, Array.from({ length: 145 }, (_, i) => { const th = (i / 144) * TAU, rr = r * (1.3 + 0.14 * Math.cos(th) ** 2) * 0.9; return [rr * Math.sin(th), yb + 2 + 13 * 0.86, rr * Math.cos(th)] as P3; }), 'all'), '#A8955F', 2.5, ' stroke-dasharray="5 5"'),
    crownInner: seams + band + crownHi(F, prof, yb - 20, yb - 66),
    after: button,
  }));
}

/* ---------- Go hats and fun hats ---------- */
const FONT = 'font-family="Arial Black, Arial, sans-serif" font-weight="900"';

/** Points of a visor (a plate extending outward from part of the hat opening). a = center azimuth, half = half-width (degrees), R(w) = radius of the outer edge, yf = height */
function peakPts(r: number, a: number, half: number, R: (w: number) => number, yf: (rho: number, w: number) => number): P3[] {
  const pts: P3[] = [], n = Math.ceil(half * 2.4), m = 12;
  for (let i = 0; i <= n; i++) {
    const w = (-half + (2 * half * i) / n) * RAD, th = a + w, Ro = R(w);
    for (let k = 0; k <= m; k++) { const rho = r * 0.94 + (Ro - r * 0.94) * (k / m); pts.push([rho * Math.sin(th), yf(rho, w), rho * Math.cos(th)]); }
  }
  return pts;
}
/** Line along the visor edge (t = 0 inner to 1 outer) */
const peakLine = (r: number, a: number, half: number, R: (w: number) => number, yf: (rho: number, w: number) => number, t: number, dy = -1): P3[] =>
  Array.from({ length: 41 }, (_, i) => {
    const w = (-half + (2 * half * i) / 40) * RAD, rho = r + (R(w) - r) * t;
    return [rho * Math.sin(a + w), yf(rho, w) + dy, rho * Math.cos(a + w)] as P3;
  });

/** Draw only outside the head (in the back view, show only the visor ends beyond the head) */
function outsideHead(L: ViewLayout, svg: string): string {
  const lp: P2[] = [], rp: P2[] = [];
  for (let y = 30; y <= 300; y += 6) { const e = edges(L.body, Math.max(37, y)); if (e) { lp.push([e[0], y]); rp.push([e[1], y]); } }
  const id = uid('hat');
  const head = poly([...rp, ...lp.reverse()]);
  return `<clipPath id="${id}"><path clip-rule="evenodd" d="M-200,-300 L600,-300 L600,700 L-200,700 Z ${head}"/></clipPath><g clip-path="url(#${id})">${svg}</g>`;
}

/** Go cap: flat visor, "GO" on the front, snap strap at the back */
function gocap(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 6), r = F.r;
  const prof = capProf(yb, 6, 14, 26);
  const seams = [30, 90, 150, 210, 270, 330].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb - 2, 30)), '#0086A8', 3)).join('');
  const eyelets = [60, -60].map(a => place(F, [rAt(prof, yb - 30) * Math.sin(a * RAD), yb - 30, rAt(prof, yb - 30) * Math.cos(a * RAD)], '<circle r="3.2" fill="#0086A8" stroke="#1A1A1A" stroke-width="2"/>', 1, 0.3)).join('');
  const crownS = solid(hull(F, revolve(prof, { rf: fit(F) })), '#00ADD8', '#0090B5', {
    dx: 12, dy: 8,
    inner: seams + eyelets + hi(line3(F, meridian(prof, screenTh(F, -48), 0.9, yb - 14, 30)), 5, 0.45),
  });
  const half = 76, R = (w: number) => r + r * 0.8 * Math.max(0, Math.cos(w)) ** 0.42;
  const vy = (rho: number) => yb + 2 + 0.04 * (rho - r);
  const vis = peakPts(r, 0, half, R, vy);
  const st = [0.6, 0.84].map(t => stroke(line3(F, peakLine(r, 0, half - 6, R, vy, t), 'all'), '#4A4D57', 2.5)).join('');
  const visor = solid(hull(F, vis, 72), '#2A2C33', '#1C1D22', { dx: 6, dy: 4, inner: st });
  const yg = yb - 21, rg = rAt(prof, yg);
  const logo = place(F, [0, yg, rg], unflip(0, `<text x="0" y="11" text-anchor="middle" ${FONT} font-style="italic" font-size="31" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round">GO</text>`), 1, 0.3);
  const [bx, byy] = pr(F, [0, 36 - 6 - 26 - 1, 0]);
  const button = `<ellipse cx="${f1(bx)}" cy="${f1(byy)}" rx="9" ry="5.5" fill="#00ADD8" stroke="#1A1A1A" stroke-width="3.5"/>`;
  const strap = place(F, [0, yb + 1, -rAt(prof, yb)], '<path d="M-15,1 L-15,-9 C-15,-21 15,-21 15,-9 L15,1 Z" class="body" stroke="#1A1A1A" stroke-width="3.5" stroke-linejoin="round"/>'
    + '<rect x="-22" y="-8" width="44" height="8" rx="3" fill="#2A2C33" stroke="#1A1A1A" stroke-width="3"/><circle cx="-6" cy="-4" r="2" fill="#B8BEC6"/><circle cx="2" cy="-4" r="2" fill="#B8BEC6"/><circle cx="10" cy="-4" r="2" fill="#B8BEC6"/>', 1, 0.3);
  const front = facing(F, 0, 1) > -0.1;
  return one('hat', front ? crownS + logo + button + visor : visor + crownS + strap + button);
}

/** Propeller beanie: 6-panel dome (light blue x yellow), propeller on top */
function propeller(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 7), r = F.r;
  const prof = capProf(yb, 7, 10, 18);
  const rf = fit(F);
  const phi = Math.atan2(F.sn, F.cs);
  const gore = (a0: number, a1: number) => {
    const ths: number[] = [];
    for (let a = a0; a <= a1 + 0.01; a += 2) if (Math.cos(a * RAD + phi) >= -0.02) ths.push(a * RAD);
    if (ths.length < 2) return '';
    const mer = (th: number) => densify(prof, 3).map(([y, rr]) => { const k = rr * 1.05 * (rf ? rf(th) : 1); return [k * Math.sin(th), y, k * Math.cos(th)] as P3; });
    const arc = ths.slice().reverse().map(th => { const k = r * 1.08 * (rf ? rf(th) : 1); return [k * Math.sin(th), yb + 8, k * Math.cos(th)] as P3; });
    const pts = [...mer(ths[0]), ...mer(ths[ths.length - 1]).reverse(), ...arc].map(p => { const [X, Y] = pr(F, p); return [X, Y] as P2; });
    return `<path d="${poly(thin(pts, 3))}" fill="#F7D53A"/>`;
  };
  const gores = [30, 150, 270].map(a => gore(a, a + 60)).join('');
  const seams = [30, 90, 150, 210, 270, 330].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb - 2, 16)), '#1A1A1A', 2.5, ' opacity=".55"')).join('');
  const dome = solid(hull(F, revolve(prof, { rf })), '#00ADD8', '#0090B5', {
    dx: 12, dy: 8,
    inner: gores + `<path d="${hull(F, revolve(prof, { rf }))}" fill="#000000" opacity=".12" transform="translate(9,7)"/>` + seams
      + hi(line3(F, meridian(prof, screenTh(F, -45), 0.88, yb - 12, 24)), 5, 0.5),
  });
  const hem = solid(hull(F, frontOnly(F, revolve([[yb + 3, r + 2], [yb - 6, r + 3]], { rf }))), '#CE3262', '#A82850', { dx: 3, dy: 2 });
  // Propeller: two slightly twisted blades, spread roughly sideways relative to the view direction
  const yT = 36 - 7 - 18, yh = yT - 14;
  const psi = phi + 22 * RAD, tw = 38 * RAD;
  const dx = Math.cos(psi), dz = Math.sin(psi);
  const blade = (sg: number) => {
    const out: P3[] = [];
    const N = 16;
    const side = (v: number) => Array.from({ length: N + 1 }, (_, i) => {
      const s = 7 + (60 * i) / N, wdt = 15 * Math.sin(Math.PI * Math.min(1, (s - 3) / 64)) ** 0.7 * v;
      return [sg * (dx * s - dz * wdt * Math.cos(tw)), yh - wdt * Math.sin(tw) * sg, sg * (dz * s + dx * wdt * Math.cos(tw))] as P3;
    });
    out.push(...side(1), ...side(-1).reverse());
    const q = out.map(p => pr(F, p));
    const depth = q.reduce((s, p) => s + p[2], 0) / q.length;
    const d = smooth(q.map(([X, Y]) => [X, Y] as P2), true);
    return { depth, svg: solid(d, sg > 0 ? '#CE3262' : '#E0577F', '#A82850', { dx: 4, dy: 3, inner: hi(smooth(side(1).slice(4, 12).map(p => { const [X, Y] = pr(F, p); return [X, Y + 3] as P2; }), false), 2.5, 0.6) }) };
  };
  const bl = [blade(1), blade(-1)].sort((u, v) => u.depth - v.depth);
  const [sx0, sy0] = pr(F, [0, yT + 2, 0]), [sx1, sy1] = pr(F, [0, yh, 0]);
  const stem = stroke(`M${f1(sx0)},${f1(sy0)} L${f1(sx1)},${f1(sy1)}`, '#1A1A1A', 10) + stroke(`M${f1(sx0)},${f1(sy0)} L${f1(sx1)},${f1(sy1)}`, '#B8BEC6', 4.5);
  const hub = `<ellipse cx="${f1(sx1)}" cy="${f1(sy1)}" rx="8" ry="6" fill="#FDDD00" stroke="#1A1A1A" stroke-width="3.5"/><circle cx="${f1(sx1 - 2.5)}" cy="${f1(sy1 - 2)}" r="1.8" fill="#FFFFFF" opacity=".8"/>`;
  return one('hat', dome + hem + bl[0].svg + stem + hub + bl[1].svg);
}

/** Staff sun visor: a band around the head and a large visor. "STAFF" on the band */
function staffvisor(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 5), r = F.r;
  const bp: Prof = [[yb + 2, halfF(yb + 2) + 5], [yb - 15, halfF(yb - 15) + 5]];
  const band = solid(hull(F, frontOnly(F, revolve(bp, { rf: fit(F) }))), '#CE3262', '#A82850', {
    dx: 6, dy: 4,
    inner: stroke(line3(F, ring(yb - 13, rAt(bp, yb - 13) * 1.0)), '#E8789A', 2, ' stroke-dasharray="4 4"')
      + stroke(line3(F, ring(yb, rAt(bp, yb) * 1.0)), '#E8789A', 2, ' stroke-dasharray="4 4"'),
  });
  const half = 86, R = (w: number) => r + r * 0.98 * Math.max(0, Math.cos(w)) ** 0.62;
  const vy = (rho: number) => yb + 2 + 0.07 * (rho - r);
  const visor = solid(hull(F, peakPts(r, 0, half, R, vy), 72), '#CE3262', '#A82850', {
    dx: 6, dy: 5,
    inner: stroke(line3(F, peakLine(r, 0, half - 8, R, vy, 0.86), 'all'), '#E8789A', 2.5, ' stroke-dasharray="5 5"')
      + hi(line3(F, peakLine(r, 0, 40, R, vy, 0.55).slice(0, 18), 'all'), 3.5, 0.45),
  });
  // Lettering sits in the strip of band visible above the visor (lower, and the visor cuts off its bottom)
  const ys = yb - 6;
  const text = place(F, [0, ys, rAt(bp, ys) + 1], unflip(0, `<text x="0" y="-2.5" text-anchor="middle" ${FONT} font-size="13" fill="#FFFFFF" letter-spacing="1">STAFF</text>`), 1, 0.35);
  const tab = place(F, [0, ys, -(rAt(bp, ys) + 1)], '<rect x="-16" y="-8" width="32" height="15" rx="4" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3"/><path d="M-10,-1 L10,-1" stroke="#C3CAD4" stroke-width="2.5" stroke-linecap="round"/>', 1, 0.3);
  const front = facing(F, 0, 1) > -0.1;
  return one('hat', front ? band + text + visor : outsideHead(L, visor) + band + tab);
}

/** Pompom beanie with Go-colored stripes */
function gobeanie(L: ViewLayout): Out {
  const yb = 57, F = frame(L, yb, 7), r = F.r;
  const prof = capProf(yb, 7, 14, 30);
  const rf = fit(F);
  const band = (y0: number, y1: number, col: string) => `<path d="${hull(F, frontOnly(F, revolve([[y0, rAt(prof, y0) + 2], [y1, rAt(prof, y1) + 2]], { rf })))}" fill="${col}"/>`;
  const stripes = band(yb - 27, yb - 36, '#FFFFFF') + band(yb - 36, yb - 40, '#2A2C33') + band(yb - 47, yb - 55, '#FFFFFF');
  const knit = [-60, -30, 0, 30, 60, 120, 150, 180, 210, 240].map(a => stroke(line3(F, meridian(prof, a * RAD, 0.99, yb - 22, 16)), '#0086A8', 3, ' opacity=".45"')).join('');
  const body = solid(hull(F, revolve(prof, { rf })), '#00ADD8', '#0090B5', {
    dx: 12, dy: 8,
    inner: stripes + `<path d="${hull(F, revolve(prof, { rf }))}" fill="#000000" opacity=".1" transform="translate(10,7)"/>` + knit
      + hi(line3(F, meridian(prof, screenTh(F, -45), 0.9, yb - 58, 20)), 6, 0.45),
  });
  const cp: Prof = [[yb + 2, r + 2], [yb - 1, r + 6], [yb - 23, r + 6], [yb - 26, r + 2]];
  const ribs = Array.from({ length: 36 }, (_, i) => {
    const th = (i / 36) * TAU, rr = r + 5;
    return stroke(line3(F, [[rr * Math.sin(th), yb, rr * Math.cos(th)], [rr * Math.sin(th), yb - 24, rr * Math.cos(th)]]), '#4A4D57', 3, ' opacity=".8"');
  }).join('');
  const tag = place(F, [r * 0.42, yb - 12, Math.sqrt((r + 7) ** 2 - (r * 0.42) ** 2)],
    unflip(0, `<rect x="-16" y="-10" width="32" height="20" rx="3.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.5"/><text x="0" y="6" text-anchor="middle" ${FONT} font-style="italic" font-size="15" fill="#00ADD8">GO</text>`), 1, 0.35);
  const cuff = solid(hull(F, frontOnly(F, revolve(cp, { rf }))), '#2A2C33', '#1C1D22', { dx: 7, dy: 5, inner: ribs + hi(line3(F, ring(yb - 20, r + 6).filter(([x, , z]) => { const a = Math.atan2(x, z); return a > screenTh(F, -80) && a < screenTh(F, -35); })), 3, 0.35) });
  const [px, py] = pr(F, [0, 36 - 7 - 30 - 13, 0]);
  return one('hat', body + cuff + tag + puff(px, py, 21, '#F4F1EA', '#D9D2C4', 10));
}

/** Deerstalker (detective hat): front and back brims, ear flaps tied with a bow on top, check pattern. A debugging buddy */
function deerstalker(L: ViewLayout): Out {
  const yb = 56, F = frame(L, yb, 7), r = F.r;
  const prof = capProf(yb, 7, 10, 20);
  const rf = fit(F);
  const checks = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb, 14)), '#6E5236', 3, ' opacity=".55"')).join('')
    + [yb - 10, yb - 24].map(y => stroke(line3(F, ring(y, rAt(prof, y))), '#6E5236', 3, ' opacity=".55"')).join('')
    + [15, 75, 135, 195, 255, 315].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb, 18)), '#C9A878', 1.8, ' opacity=".7"')).join('');
  const crownS = solid(hull(F, revolve(prof, { rf })), '#A8865A', '#8A6C44', {
    dx: 12, dy: 8, inner: checks + hi(line3(F, meridian(prof, screenTh(F, -48), 0.88, yb - 14, 24)), 5, 0.4),
  });
  const half = 62, R = (w: number) => r + r * 0.42 * Math.max(0, Math.cos(w)) ** 0.8;
  const vy = (rho: number) => yb + 2 + 0.3 * (rho - r);
  const peak = (a: number) => solid(hull(F, peakPts(r, a, half, R, vy), 56), '#A8865A', '#8A6C44', {
    dx: 4, dy: 4, inner: stroke(line3(F, peakLine(r, a, half - 6, R, vy, 0.7), 'all'), '#6E5236', 2.5, ' stroke-dasharray="4 4"'),
  });
  // Ear flaps (folded up and tied in a bow on top)
  const flap = (s: number) => {
    const th = s * 90 * RAD, k = rAt(prof, yb - 2) + 4;
    return place(F, [k * Math.sin(th), yb - 1, k * Math.cos(th)],
      '<path d="M-21,3 L-21,-9 C-21,-27 21,-27 21,-9 L21,3 Z" fill="#9A7A50" stroke="#1A1A1A" stroke-width="4" stroke-linejoin="round"/>'
      + '<path d="M-15,-1 L-15,-9 C-15,-20 15,-20 15,-9 L15,-1" fill="none" stroke="#6E5236" stroke-width="2" stroke-dasharray="3 3"/>'
      + '<path d="M-6,-21 Q-12,-14 -11,-6" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity=".45"/>', 1, 0.2);
  };
  const yTop = 36 - 7 - 20;
  const strings = [-1, 1].map(s => {
    const th = s * 90 * RAD;
    if (facing(F, Math.sin(th), Math.cos(th)) < -0.35) return '';
    return stroke(line3(F, meridian(prof, th, 1.03, yb - 24, yTop + 6)), '#5A4630', 3);
  }).join('');
  const [kx, ky] = pr(F, [0, yTop + 1, 0]);
  const bow = `<g transform="translate(${f1(kx)},${f1(ky)})"><path d="M0,0 C-6,-10 -17,-9 -16,-1 C-15,6 -6,5 0,0 Z M0,0 C6,-10 17,-9 16,-1 C15,6 6,5 0,0 Z" fill="#8A6C44" stroke="#1A1A1A" stroke-width="3" stroke-linejoin="round"/>`
    + '<path d="M-2,2 L-7,12 M2,2 L7,12" stroke="#5A4630" stroke-width="3" stroke-linecap="round"/><ellipse rx="4.5" ry="4" fill="#A8865A" stroke="#1A1A1A" stroke-width="2.5"/></g>';
  const fF = facing(F, 0, 1), fB = facing(F, 0, -1);
  return one('hat', (fF < -0.1 ? peak(0) : '') + (fB < -0.1 ? peak(Math.PI) : '') + crownS + flap(-1) + flap(1) + strings + bow
    + (fB >= -0.1 ? peak(Math.PI) : '') + (fF >= -0.1 ? peak(0) : ''));
}

/** Flat cap: a flat crown sloping low toward the front, and a short brim */
function flatcap(L: ViewLayout): Out {
  const yb = 55, F = frame(L, yb, 6, { pitch: -3 }), r = F.r;
  const prof = capProf(yb, 6, 6, 4);
  const H = yb - (36 - 6 - 4);
  const shape = ([x, y, z]: P3): P3 => {
    const h = yb - y, zn = z / r, u = h / H;
    return [x * (1 + 0.06 * u), yb - h * (0.66 - 0.3 * zn), z + r * 0.12 * u * (0.6 + 0.4 * zn)];
  };
  const rf = fit(F);
  const crownPts = revolve(prof, { rf }).map(shape);
  const tweed = [-50, -25, 0, 25, 50, 130, 155, 180, 205, 230, 75, 105, 255, 285].map(a => stroke(line3(F, meridian(prof, a * RAD, 1, yb - 3, 14).map(shape)), '#6B5A46', 2.5, ' stroke-dasharray="3 5" opacity=".75"')).join('');
  const seam = stroke(line3(F, ring(yb - 12, rAt(prof, yb - 12)).map(shape)), '#6B5A46', 3);
  const crownS = solid(hull(F, crownPts), '#9A8468', '#7C6850', {
    dx: 12, dy: 6, inner: tweed + seam + hi(line3(F, meridian(prof, screenTh(F, -45), 0.86, yb - 16, 20).map(shape)), 5, 0.4),
  });
  const half = 74, R = (w: number) => r + r * 0.46 * Math.max(0, Math.cos(w)) ** 0.7;
  const vy = (rho: number) => yb + 2 + 0.3 * (rho - r);
  const visor = solid(hull(F, peakPts(r, 0, half, R, vy), 60), '#8A7458', '#6E5C46', {
    dx: 4, dy: 3, inner: stroke(line3(F, peakLine(r, 0, half - 8, R, vy, 0.65), 'all'), '#5C4C3A', 2.5, ' stroke-dasharray="4 4"'),
  });
  const sp = shape([0, yb - 14, rAt(prof, yb - 14)]);
  const snap = place(F, sp, '<circle r="5" fill="#7C6850" stroke="#1A1A1A" stroke-width="3"/>', 1, 0.3);
  const front = facing(F, 0, 1) > -0.1;
  return one('hat', front ? visor + crownS + snap : visor + crownS);
}

/** Boater: flat crown and flat brim, Gopher Blue ribbon */
function boater(L: ViewLayout): Out {
  const yb = 54, F = frame(L, yb, 5, { pitch: 3 }), r = F.r, R = r * 1.52, H = 40;
  const by = (t: number) => yb + 2 + 3 * t;
  const brim = disk(r * 0.9, () => R, (_rho, _th, t) => by(t));
  const prof: Prof = [[yb + 1, r * 0.96], [yb - H, r * 0.95]];
  const rings = [0.3, 0.6, 0.86].map(t => stroke(line3(F, ring(by(t) - 0.5, r * 0.9 + (R - r * 0.9) * t, 144), 'all'), '#C9A85A', 2.5)).join('');
  const weave = [yb - 24, yb - 32].map(y => stroke(line3(F, ring(y, r * 0.955)), '#C9A85A', 2.5)).join('');
  const ribbon = `<path d="${hull(F, frontOnly(F, revolve([[yb, r * 0.96], [yb - 17, r * 0.957]])))}" fill="#00ADD8"/>`
    + stroke(line3(F, ring(yb - 8.5, r * 0.962)), '#FFFFFF', 3)
    + stroke(line3(F, ring(yb - 17, r * 0.958)), '#1A1A1A', 2.5);
  const bowP: P3 = [-r * 0.97 * Math.sin(55 * RAD), yb - 9, r * 0.97 * Math.cos(55 * RAD)];
  const bow = place(F, bowP, '<path d="M0,0 C-5,-10 -15,-10 -15,-1 C-15,8 -5,8 0,0 Z M0,0 C5,-10 15,-10 15,-1 C15,8 5,8 0,0 Z" fill="#00ADD8" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round"/><rect x="-4" y="-6" width="8" height="12" rx="2.5" fill="#0090B5" stroke="#1A1A1A" stroke-width="2"/>', 1.3, 0.3);
  const topD = hull(F, ring(yb - H, r * 0.95, 96));
  const topIn = stroke(line3(F, ring(yb - H, r * 0.62, 96), 'all'), '#C9A85A', 2.5);
  return one('hat', brimmed(F, brim, revolve(prof), {
    fill: '#EBD08A', shade: '#CDB06A', bdy: 4,
    brimInner: rings,
    crownInner: weave + ribbon + crownHi(F, prof, yb - 20, yb - H + 4, 0.95, -55),
    after: `<path d="${topD}" fill="#F2DA9C" stroke="#1A1A1A" stroke-width="5"/>` + topIn + bow,
  }));
}

export const HATS: Record<string, ItemDef> = {
/* ---------- Hats ---------- */
  cowboy: { label: 'Cowboy hat', cat: 'hat', tint: ['#C98B52', '#A86E3B', '#5A3A1E', '#7A4E26'], draw: cowboy },
  beanie: { label: 'Beanie', cat: 'hat', tint: ['#E5484D', '#BE3338', '#D23D42', '#A82D32', '#8E2226'], draw: beanie },
  crown: { label: 'Crown', cat: 'hat', tint: ['#F5C542', '#D9A520', '#C99A2E', '#A87C1E'], draw: crown },
  chef: { label: 'Chef\'s hat', cat: 'hat', tint: ['#FAFAF7', '#DCE1E8', '#C3CAD4'], draw: chef },
  graduation: { label: 'Graduation cap', cat: 'hat', tint: ['#2A2A2E', '#1B1B1E', '#141416', '#2F2F34'], draw: graduation },
  party: { label: 'Party hat', cat: 'hat', tint: ['#F7A8C4', '#E08AAA'], draw: party },
  santa: { label: 'Santa hat', cat: 'hat', tint: ['#D93A3F', '#AE2A30'], draw: santa },
  beret: { label: 'Beret', cat: 'hat', tint: ['#3A4275', '#2C3360', '#232850'], draw: beret },
  hardhat: { label: 'Hard hat', cat: 'hat', tint: ['#F5C542', '#D9A520', '#FADB72'], draw: hardhat },
  wizard: { label: 'Wizard hat', cat: 'hat', tint: ['#6E4BC4', '#54389E'], draw: wizard },
  strawhat: { label: 'Straw hat', cat: 'hat', tint: ['#F2D78A', '#D9B866', '#C9A85A'], draw: strawhat },
  tophat: { label: 'Top hat', cat: 'hat', tint: ['#33343A', '#222327', '#3B3C43', '#4A4C54'], draw: tophat },
  pirate: { label: 'Pirate hat', cat: 'hat', tint: ['#2E2E33', '#1F1F23', '#26262B', '#1B1B1F'], draw: pirate },
  helmet: { label: 'Space helmet', cat: 'hat', tint: ['#BFEFFF'], draw: helmet },
  cap: { label: 'Cap', cat: 'hat', tint: ['#2F6FB5', '#245891', '#2A64A3', '#1F4D80', '#4F8BD0'], draw: cap },
  bucket: { label: 'Bucket hat', cat: 'hat', tint: ['#8FA06A', '#728552', '#5F7043'], draw: bucket },
  fedora: { label: 'Fedora', cat: 'hat', tint: ['#6B6F78', '#52555D', '#45484F'], draw: fedora },
  bikehelmet: { label: 'Bike helmet', cat: 'hat', tint: ['#F08A24', '#C96E15'], draw: bikehelmet },
  viking: { label: 'Viking helmet', cat: 'hat', tint: ['#A9B1BA', '#88919B'], draw: viking },
  sombrero: { label: 'Sombrero', cat: 'hat', tint: ['#E2B85A', '#BF9440'], draw: sombrero },
  nightcap: { label: 'Nightcap', cat: 'hat', tint: ['#5B7BD5', '#4562B5', '#38509A', '#2E4384'], draw: nightcap },
  safari: { label: 'Safari hat', cat: 'hat', tint: ['#D8C79A', '#B8A676', '#A8955F', '#9C8A55', '#C9B784'], draw: safari },
  gocap: { label: 'Go cap', cat: 'hat', tint: ['#00ADD8', '#0090B5', '#0086A8'], draw: gocap },
  propeller: { label: 'Propeller hat', cat: 'hat', tint: ['#00ADD8', '#0090B5', '#F7D53A'], draw: propeller },
  staffvisor: { label: 'Staff visor', cat: 'hat', tint: ['#CE3262', '#A82850', '#E8789A'], draw: staffvisor },
  gobeanie: { label: 'Go striped pom-pom beanie', cat: 'hat', tint: ['#00ADD8', '#0090B5', '#0086A8'], draw: gobeanie },
  deerstalker: { label: 'Detective hat (debugging)', cat: 'hat', tint: ['#A8865A', '#8A6C44', '#6E5236', '#C9A878', '#5A4630'], draw: deerstalker },
  flatcap: { label: 'Flat cap', cat: 'hat', tint: ['#9A8468', '#7C6850', '#8A7458', '#6E5C46', '#6B5A46', '#5C4C3A'], draw: flatcap },
  boater: { label: 'Boater', cat: 'hat', tint: ['#EBD08A', '#CDB06A', '#F2DA9C', '#C9A85A'], draw: boater },
};
