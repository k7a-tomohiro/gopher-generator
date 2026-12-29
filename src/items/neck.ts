// Neckwear, outerwear and bags (category neck; multiple can be selected).
// Coordinates are plain gopher coordinates (neck line y≈232, below the teeth).
//   chest   = neck bands, knots, pendants, etc. (not clipped)
//   clothes = fabric lying on the body (clipped to the body shape)
//   back    = behind the body (cape, backpack). In the back view it is drawn topmost
import type { ItemDef, Slot, View } from '../items';
import type { ViewLayout } from '../gopher';
import { f1, star, uid } from '../shapes';
import { edges, unflip } from './kit';

type L_ = ViewLayout;
type P = [number, number];
const INK = '#1A1A1A';
const GOLD = '#F2C14E', GOLD_D = '#C9952B', GOLD_L = '#FBE7A1';

/* ---------- Helpers ---------- */
const E = (L: L_, y: number): P => edges(L.body, y) ?? [200, 200];

/**
 * Front of the chest (center below the neck). Per view: [x at the neck line, x at the belly (y=400), horizontal compression].
 * In three-quarter and side views the front of the neck is under the face (muzzle), and the belly sits slightly toward the back
 */
const FRONT: Record<View, [number, number, number]> = {
  front: [200, 200, 1],
  'three-quarter': [274, 252, 0.8],
  side: [306, 292, 0.46],
  back: [200, 200, 1],
};
const nx = (L: L_) => FRONT[L.view][0];

/** Map something drawn on the front-view chest onto the chest front of the current view (aligns points on the neck line and pulls lower points toward the center of the front) */
function onFront(L: L_, svg: string, keep = 1): string {
  const [x0, x1, k0] = FRONT[L.view];
  if (k0 === 1 && x0 === 200 && x1 === 200) return svg;
  const k = Math.min(1, k0 * keep);
  const s = (x1 - x0) / (400 - 240); // shift x more as y goes down
  const tx = x0 - 200 * k - 240 * s;
  return `<g transform="matrix(${Math.round(k * 1000) / 1000} 0 ${(Math.round(s * 1000) / 1000)} 1 ${f1(tx)} 0)">${svg}</g>`;
}
/** The same mapping as onFront, applied to a single point */
function frontPt(L: L_, x: number, y: number, keep = 1): P {
  const [x0, x1, k0] = FRONT[L.view];
  const k = Math.min(1, k0 * keep), s = (x1 - x0) / 160;
  return [k * x + s * y + x0 - 200 * k - 240 * s, y];
}
/** Place at point (x, y) with scale k (places small items drawn centered on (0,0) in the front view) */
const at = (x: number, y: number, svg: string, kx = 1, ky = 1, rot = 0) =>
  `<g transform="translate(${f1(x)},${f1(y)})${rot ? ` rotate(${rot})` : ''}${kx !== 1 || ky !== 1 ? ` scale(${kx},${ky})` : ''}">${svg}</g>`;

/** Point on a quadratic Bezier */
const qp = (a: P, c: P, b: P, u: number): P => {
  const v = 1 - u;
  return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]];
};

/**
 * Ring around the neck (scarf, collar, lapels). y0 to y1 are the top and bottom edges at both sides of the body;
 * at the front (cx) it drops by sag (the near side of a ring seen slightly from above). pad = thickness extending outside the outline
 */
function ring(L: L_, y0: number, y1: number, sag: number, pad: number, cx = nx(L), bulge = 0): string {
  const l: string[] = [], r: string[] = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    const [a, b] = E(L, y);
    l.push(`${f1(a - pad)},${f1(y)}`);
    r.push(`${f1(b + pad)},${f1(y)}`);
  }
  const top = `Q${f1(cx)},${f1(y0 + 2 * sag)} `, bot = `Q${f1(cx)},${f1(y1 + 2 * sag)} `;
  if (bulge) {
    // Round out both sides (thick fabric wrapping around the neck)
    const [a, b] = E(L, (y0 + y1) / 2);
    const ym = f1((y0 + y1) / 2);
    return `M${l[0]} Q${f1(a - pad - 2 * bulge)},${ym} ${l[n]} ${bot}${r[n]} Q${f1(b + pad + 2 * bulge)},${ym} ${r[0]} ${top}${l[0]} Z`;
  }
  return `M${l.join(' L')} ${bot}${r[n]} L${r.slice().reverse().join(' L')} ${top}${l[0]} Z`;
}
/** Line inside the ring (at height y; used for stripes and seams) */
function ringLine(L: L_, y: number, sag: number, pad: number, cx = nx(L)): [P, P, P] {
  const [a, b] = E(L, y);
  return [[a - pad, y], [cx, y + 2 * sag], [b + pad, y]];
}
const qd = ([a, c, b]: [P, P, P]) => `M${f1(a[0])},${f1(a[1])} Q${f1(c[0])},${f1(c[1])} ${f1(b[0])},${f1(b[1])}`;

/** Fill shape d with fill, keep inner (shading, patterns) inside the shape, then draw the outline last */
function part(d: string, fill: string, inner = '', line = 'line'): string {
  if (!inner) return `<path class="${line}" fill="${fill}" d="${d}"/>`;
  const id = uid('nk');
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path fill="${fill}" d="${d}"/>`
    + `<g clip-path="url(#${id})">${inner}</g><path class="${line}" fill="none" d="${d}"/>`;
}
const fillP = (d: string, fill: string, extra = '') => `<path fill="${fill}" d="${d}"${extra}/>`;
const hl = (d: string, w = 4, op = 0.7) => `<path fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${op}" d="${d}"/>`;
/** Outlined thick line (string, belt). w = inner width */
const strap = (d: string, fill: string, w: number) =>
  `<path fill="none" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`
  + `<path fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;

const NOT_BACK: View[] = ['front', 'three-quarter', 'side'];

/* ---------- Scarf ---------- */
const SC = ['#2E9E6A', '#1F7A50', '#F4EBD9'];
const scarfBand = (L: L_, y0: number, y1: number, sag: number, pad: number) => {
  const cx = nx(L);
  const d = ring(L, y0, y1, sag, pad, cx, 5);
  const h = y1 - y0;
  // Knit ribs (vertical ridges): connect matching positions on the top and bottom edges
  const T = ringLine(L, y0 - 4, sag, pad + 10), B = ringLine(L, y1 + 4, sag, pad + 10);
  let ribs = '';
  for (let i = 1; i < 26; i++) {
    const u = i / 26, p = qp(...T, u), q = qp(...B, u);
    ribs += `M${f1(p[0])},${f1(p[1])} L${f1(q[0])},${f1(q[1])}`;
  }
  const inner = `<path fill="none" stroke="${SC[1]}" stroke-width="2" opacity=".35" d="${ribs}"/>`
    + `<path fill="none" stroke="${SC[2]}" stroke-width="6" d="${qd(ringLine(L, y0 + h * 0.36, sag, pad + 12))}"/>`
    + `<path fill="none" stroke="${SC[2]}" stroke-width="6" d="${qd(ringLine(L, y0 + h * 0.62, sag, pad + 12))}"/>`
    + `<path fill="${SC[1]}" d="${ring(L, y1 - h * 0.2, y1 + 16, sag, pad + 14)}"/>`;
  const [a, c, e] = ringLine(L, y0 + 6, sag, pad);
  const m = qp(a, c, e, 0.2), m0 = qp(a, c, e, 0.04);
  return part(d, SC[0], inner) + hl(`M${f1(m0[0])},${f1(m0[1])} L${f1(m[0])},${f1(m[1])}`, 3.5, 0.6);
};
/** Knot and two hanging ends (knot drawn at (0,0)) */
const scarfKnot = () => {
  const fringe = (x0: number, y0: number, x1: number, y1: number) => {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      s += `M${f1(x)},${f1(y)} l0,12`;
    }
    return `<path fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" d="${s}"/>`
      + `<path fill="none" stroke="${SC[0]}" stroke-width="3.5" stroke-linecap="round" d="${s}"/>`;
  };
  const stripes = (y: number, a = 4) => `<path stroke="${SC[2]}" stroke-width="6" fill="none" d="M-80,${y} L90,${y + a} M-80,${y + 13} L90,${y + 13 + a}"/>`;
  const ribs = (x0: number, x1: number) => `<path fill="none" stroke="${SC[1]}" stroke-width="2" opacity=".35" d="${
    Array.from({ length: 5 }, (_, i) => { const x = x0 + ((x1 - x0) * (i + 1)) / 6; return `M${x},0 L${x + 6},140`; }).join(' ')}"/>`;
  // Far-side end: short, opening slightly to the lower right
  const tb = 'M4,6 C18,8 30,10 40,14 C48,44 54,74 60,104 C44,110 28,112 14,110 C12,78 8,42 4,6 Z';
  // Near-side end: long and straight down, widening slightly toward the bottom
  const ta = 'M-20,6 C-6,11 9,11 21,6 C22,48 25,92 28,132 C10,138 -8,138 -24,133 C-23,92 -22,48 -20,6 Z';
  const knot = 'M-20,-19 C-7,-26 15,-24 24,-13 C32,-3 30,15 19,23 C7,31 -12,30 -21,19 C-31,8 -31,-10 -20,-19 Z';
  return fringe(14, 110, 60, 104)
    + part(tb, SC[0], ribs(8, 56) + stripes(78) + fillP('M40,0 L80,0 L80,130 L46,130 Z', SC[1]))
    + fringe(-24, 133, 28, 132)
    + part(ta, SC[0], ribs(-22, 26) + stripes(104, 1) + fillP('M10,0 L50,0 L50,150 L13,150 Z', SC[1])
      + '<path class="thin" stroke-width="2.5" d="M-3,26 C-2,56 -1,84 0,104"/>')
    + part(knot, SC[0], fillP('M-40,8 C-14,32 18,24 40,0 L40,40 L-40,40 Z', SC[1])
      + '<path class="thin" stroke-width="2.5" d="M-8,-16 C-14,-3 -11,10 -3,21 M10,-20 C14,-12 16,-4 15,4"/>')
    + hl('M-15,-11 Q-6,-18 8,-17', 3.5, 0.75)
    + hl('M-13,32 L-13,80', 3, 0.45);
};

/* ---------- Bow tie ---------- */
const BT = ['#D9443F', '#A8302C', '#EF7D76'];
const bowtie = () => {
  const wl = 'M-6,-4 C-20,-14 -38,-20 -48,-16 C-56,-11 -57,11 -50,17 C-40,22 -20,16 -6,6 Z';
  const wr = 'M6,-4 C20,-14 38,-20 48,-16 C56,-11 57,11 50,17 C40,22 20,16 6,6 Z';
  const shade = fillP('M-60,6 C-30,26 30,26 60,6 L60,40 L-60,40 Z', BT[1]);
  const pleats = '<path class="thin" stroke-width="2.5" d="M-38,-8 Q-30,0 -38,10 M-24,-6 Q-18,0 -24,6 M38,-8 Q30,0 38,10 M24,-6 Q18,0 24,6"/>';
  const knot = 'M-11,-11 Q0,-14 11,-11 Q15,0 11,12 Q0,15 -11,12 Q-15,0 -11,-11 Z';
  return part(wl, BT[0], shade) + part(wr, BT[0], shade + fillP('M30,-30 L60,-30 L60,30 L36,30 Z', BT[1], ' opacity=".6"'))
    + pleats
    + part(knot, BT[0], fillP('M-20,4 Q0,10 20,2 L20,20 L-20,20 Z', BT[1]))
    + hl('M-44,-10 Q-36,-14 -26,-11', 3.5, 0.75) + hl('M-6,-7 Q0,-9 5,-7', 2.5, 0.7);
};

/* ---------- Necktie ---------- */
const TI = ['#2F5DA8', '#22457E', '#E9C34B'];
const necktie = (L: L_) => {
  const cx = nx(L);
  const blade = 'M-9,20 L9,20 L22,112 L0,134 L-22,112 Z';
  const stripes = Array.from({ length: 6 }, (_, i) => `M-40,${30 + i * 24} L40,${2 + i * 24}`).join(' ');
  const knot = 'M-13,0 L13,0 Q12,12 8,22 L-8,22 Q-12,12 -13,0 Z';
  const tie = part(blade, TI[0],
    `<path fill="none" stroke="${TI[2]}" stroke-width="5" d="${stripes}"/>` + fillP('M2,10 L40,10 L40,150 L0,150 Z', TI[1], ' opacity=".55"'))
    + part(knot, TI[0], `<path fill="none" stroke="${TI[2]}" stroke-width="4" d="M-20,14 L20,-2"/>` + fillP('M3,-5 L20,-5 L20,30 L1,30 Z', TI[1], ' opacity=".55"'))
    + hl('M-8,32 L-14,100', 3, 0.55);
  // Shirt collar (white): ring around the neck + triangular collar points at the front
  const collar = part(ring(L, 214, 238, 9, 4, cx, 3), '#FFFFFF', `<path fill="#E3E6EA" d="${ring(L, 230, 250, 9, 10)}"/>`);
  const k = FRONT[L.view][2];
  const tips = at(cx, 238, part('M-2,0 L-34,-8 Q-30,14 -20,30 Z', '#FFFFFF', fillP('M-40,14 L0,14 L0,40 L-40,40 Z', '#E3E6EA'))
    + part('M2,0 L34,-8 Q30,14 20,30 Z', '#FFFFFF', fillP('M0,14 L40,14 L40,40 L0,40 Z', '#E3E6EA')), Math.max(0.5, k) * 1.3, 1.3);
  return collar + tips + onFront(L, at(200, 232, tie, 1.3, 1.3), 1.2);
};

/* ---------- Collar and bell ---------- */
const BC = ['#C9473F', '#9C332D', '#F3D9C2'];
const bell = (s = 1) => at(0, 0,
  `<ellipse class="line" stroke-width="4" fill="${GOLD}" cx="0" cy="-17" rx="6" ry="5"/>`
  + part('M0,-14 C9,-14 15,-7 15,1 C15,9 9,15 0,15 C-9,15 -15,9 -15,1 C-15,-7 -9,-14 0,-14 Z', GOLD,
    fillP('M-20,4 C-8,16 10,12 20,-6 L20,20 L-20,20 Z', GOLD_D)
    + '<path fill="none" stroke="#1A1A1A" stroke-width="2.5" d="M-15,-1 Q0,4 15,-1 M-14,3 Q0,8 14,3"/>')
  + `<circle fill="${INK}" cx="0" cy="8" r="3.4"/><path stroke="${INK}" stroke-width="2.5" stroke-linecap="round" d="M0,10 L0,15"/>`
  + `<ellipse fill="#fff" opacity=".8" cx="-6" cy="-6" rx="4" ry="3" transform="rotate(-30 -6 -6)"/>`, s, s);
const collar = (L: L_, back: boolean) => {
  const y0 = 224, y1 = 248, sag = back ? 4 : L.side ? 4 : 9, pad = 4;
  const d = ring(L, y0, y1, sag, pad, nx(L), 3);
  const stitch = (y: number) => `<path fill="none" stroke="${BC[2]}" stroke-width="2" stroke-dasharray="5 5" d="${qd(ringLine(L, y, sag, pad + 4))}"/>`;
  let s = part(d, BC[0], `<path fill="${BC[1]}" d="${ring(L, y1 - 6, y1 + 12, sag, pad + 10)}"/>` + stitch(y0 + 5) + stitch(y1 - 7));
  const top = ringLine(L, y0 + 4, sag, pad);
  const m = qp(...top, 0.2);
  s += hl(`M${f1(top[0][0] + 10)},${f1(top[0][1] - 1)} L${f1(m[0])},${f1(m[1] - 1)}`, 3, 0.45);
  const c = qp(...ringLine(L, y1, sag, 0), 0.5);
  if (back) {
    // Back view: buckle
    s += at(c[0] - 6, c[1] - 12, `<rect class="line" stroke-width="3.5" fill="none" stroke="${GOLD_D}" x="-10" y="-7" width="20" height="14" rx="3"/>`
      + `<rect fill="none" stroke="${GOLD}" stroke-width="3" x="-10" y="-7" width="20" height="14" rx="3"/><path stroke="${INK}" stroke-width="3" stroke-linecap="round" d="M0,-6 L0,6"/>`);
  } else {
    const k = FRONT[L.view][2];
    s += at(c[0], c[1] + 18, bell(), Math.max(0.8, k + 0.2) * 1.45, 1.45);
  }
  return s;
};

/* ---------- Gold medal ---------- */
const MD = ['#2F6FD1', '#20509C', '#FFFFFF'];
const medal = (L: L_, back: boolean) => {
  const sag = back ? 3 : L.side ? 3 : 7;
  const band = ring(L, 224, 240, sag, 3, nx(L), 2);
  let s = part(band, MD[0], `<path fill="${MD[1]}" d="${ring(L, 234, 250, sag, 9)}"/>` + `<path fill="none" stroke="${MD[2]}" stroke-width="3" d="${qd(ringLine(L, 231, sag, 8))}"/>`);
  if (back) return s;
  const ribbon = (d: string, flip: number) => part(d, MD[0],
    `<path fill="none" stroke="${MD[2]}" stroke-width="4" d="M${flip * -45},-10 L${flip * -3},78"/>`
    + (flip > 0 ? fillP('M0,-20 L60,-20 L60,100 L10,100 Z', MD[1], ' opacity=".5"') : ''));
  const front = L.view === 'front';
  const m = front ? ribbon('M-54,-6 L-36,-10 L6,70 L-12,78 Z', -1) + ribbon('M54,-6 L36,-10 L-6,70 L12,78 Z', 1) : '';
  // Three-quarter / side: ribbons in gopher coordinates, so their tops stay inside the outline on the far side
  let rib = '';
  if (!front) {
    const k = Math.min(1, FRONT[L.view][2] * 1.3), w = 23 * Math.max(k, 0.7);
    const bl = frontPt(L, 197, 327, 1.3), br = frontPt(L, 203, 327, 1.3);
    const [, eR] = E(L, 228);
    const tl: P = L.side ? [bl[0] - 62, 226] : frontPt(L, 144, 225, 1.3);
    const tr: P = [Math.min(frontPt(L, 256, 225, 1.3)[0], eR - w / 2 - 6), 225];
    const quad = (t: P, b: P, flip: number) => {
      const d = `M${f1(t[0] - w / 2)},${f1(t[1] + 2 * flip)} L${f1(t[0] + w / 2)},${f1(t[1] - 2 * flip)} L${f1(b[0] + 6)},${f1(b[1] - 4 * flip)} L${f1(b[0] - 6)},${f1(b[1] + 4 * flip)} Z`;
      return part(d, MD[0], `<path fill="none" stroke="${MD[2]}" stroke-width="4" d="M${f1(t[0] - flip * w * 0.1)},${f1(t[1] - 4)} L${f1(b[0])},${f1(b[1] + 6)}"/>`
        + (flip > 0 ? fillP(`M${f1(t[0] - 40)},${f1(t[1] - 10)} L${f1(t[0] + 40)},${f1(t[1] - 10)} L${f1(b[0] + 40)},${f1(b[1] + 10)} L${f1(b[0] - 40)},${f1(b[1] + 10)} Z`, MD[1], ' opacity=".5"') : ''));
    };
    rib = quad(tr, br, 1) + quad(tl, bl, -1);
  }
  const disk = `<ellipse class="line" fill="${GOLD_D}" cx="0" cy="70" rx="12" ry="7"/>`
    + part('M0,64 C17,64 30,77 30,94 C30,111 17,124 0,124 C-17,124 -30,111 -30,94 C-30,77 -17,64 0,64 Z', GOLD,
      fillP('M-34,104 C-14,128 18,124 34,96 L34,130 L-34,130 Z', GOLD_D))
    + `<circle fill="none" stroke="${GOLD_D}" stroke-width="3" cx="0" cy="94" r="21"/>`
    + star(0, 95, 14, GOLD_L)
    + hl('M-20,80 Q-12,70 0,70', 3.5, 0.75);
  return s + rib + onFront(L, at(200, 234, m + disk, 1.25, 1.25), 1.3);
};

/* ---------- Necklace ---------- */
const NL = ['#3FB7C4', '#22808C', '#B4ECF1'];
const necklace = (L: L_, back: boolean) => {
  const cx = nx(L);
  const [a, b] = E(L, 234);
  const p0: P = [a + 2, 234], p1: P = [b - 2, 234], c: P = [cx, back ? 252 : 330];
  const d = `M${f1(p0[0])},${f1(p0[1])} Q${f1(c[0])},${f1(c[1])} ${f1(p1[0])},${f1(p1[1])}`;
  let s = `<path fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" d="${d}"/>`
    + `<path fill="none" stroke="${GOLD}" stroke-width="3.5" stroke-linecap="round" d="${d}"/>`
    + `<path fill="none" stroke="${GOLD_D}" stroke-width="3.5" stroke-dasharray="3 5" d="${d}"/>`;
  const m = qp(p0, c, p1, back ? 0.5 : (cx - p0[0]) / (p1[0] - p0[0]));
  if (back) return s + `<ellipse class="line" stroke-width="3" fill="${GOLD}" cx="${f1(m[0])}" cy="${f1(m[1])}" rx="6" ry="4"/>`;
  const k = FRONT[L.view][2];
  const gem = `<ellipse class="line" stroke-width="3.5" fill="${GOLD}" cx="0" cy="2" rx="5" ry="6"/>`
    + part('M0,8 C12,8 18,18 18,28 C18,40 9,48 0,48 C-9,48 -18,40 -18,28 C-18,18 -12,8 0,8 Z', GOLD, '', 'line')
    + '<g transform="translate(0,28) scale(.78) translate(0,-28)">'
    + part('M0,13 C8,13 13,20 13,28 C13,37 7,43 0,43 C-7,43 -13,37 -13,28 C-13,20 -8,13 0,13 Z', NL[0],
      fillP('M-16,30 C-6,44 10,42 16,26 L16,50 L-16,50 Z', NL[1])
      + `<path fill="none" stroke="${NL[2]}" stroke-width="2" d="M0,13 L-6,26 L0,43 M0,13 L6,26 L0,43 M-13,26 L13,26"/>`, 'thin') + '</g>'
    + `<ellipse fill="#fff" opacity=".85" cx="-5" cy="20" rx="3.5" ry="2.5" transform="rotate(-35 -5 20)"/>`;
  return s + at(m[0], m[1] - 2, gem, Math.max(0.7, k + 0.15) * 1.3, 1.3);
};

/* ---------- Lei ---------- */
const LE = ['#F07FA8', '#D9558A', '#FFD45C', '#FF9466'];
const LEAF = '#4FAF5F';
function flower(r: number, fill: string, rot: number): string {
  let d = '';
  const pt = (a: number, rr: number) => `${f1(rr * Math.cos(a))},${f1(rr * Math.sin(a))}`;
  for (let i = 0; i < 5; i++) {
    const a = ((rot + i * 72) * Math.PI) / 180, w = (34 * Math.PI) / 180;
    if (i === 0) d += `M${pt(a - w, r * 0.42)}`;
    d += ` C${pt(a - w * 1.1, r * 1.5)} ${pt(a + w * 1.1, r * 1.5)} ${pt(a + w, r * 0.42)}`;
  }
  d += ' Z';
  let creases = '';
  for (let i = 0; i < 5; i++) {
    const a = ((rot + i * 72) * Math.PI) / 180;
    creases += `M${pt(a, r * 0.32)} L${pt(a, r * 0.62)}`;
  }
  return `<path class="line" stroke-width="3" fill="${fill}" d="${d}"/>`
    + `<path fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity=".55" d="${creases}"/>`
    + `<circle class="line" stroke-width="2.5" fill="${LE[2]}" cx="0" cy="0" r="${f1(r * 0.24)}"/>`;
}
const lei = (L: L_, back: boolean) => {
  const cx = nx(L);
  const [a, b] = E(L, 236);
  const p0: P = [a + 8, 238], p1: P = [b - 8, 238], c: P = [cx, back ? 262 : 336];
  const n = back ? 11 : 14;
  const cols = [LE[0], '#FFF3E0', LE[3], LE[0], LE[2], '#FFF3E0'];
  const pts = Array.from({ length: n }, (_, i) => qp(p0, c, p1, i / (n - 1)));
  // Draw from the ends toward the middle, so the near-side (lower) flowers overlap on top
  const order = pts.map((_, i) => i).sort((i, j) => pts[i][1] - pts[j][1]);
  let leaves = '';
  for (let i = 0; i + 1 < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + 13;
    const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 90;
    leaves += at(mx, my, `<path class="line" stroke-width="3" fill="${LEAF}" d="M0,-4 C10,3 10,16 0,24 C-10,16 -10,3 0,-4 Z"/>`
      + `<path stroke="#2F7D3E" stroke-width="2" stroke-linecap="round" d="M0,1 L0,18"/>`, 1, 1, ang - 90 + (i % 2 ? 22 : -22));
  }
  const k = FRONT[L.view][2];
  const fl = order.map(i => {
    // Larger toward the near side of the ring seen from the side, smaller at both sides (near the outline)
    const t = Math.abs(pts[i][0] - cx) / Math.max(cx - p0[0], p1[0] - cx);
    const r = 22 - 5 * t;
    return at(pts[i][0], pts[i][1], flower(r, cols[i % cols.length], i * 23), k < 0.6 && t > 0.4 ? 0.8 : 1, 1);
  }).join('');
  return leaves + fl;
};

/* ---------- Apron ---------- */
const AP = ['#E07A5F', '#BC5A42', '#F4E1C8'];
const apron = (L: L_): [Slot, string][] => {
  const cx = nx(L);
  // Fabric on the body (clipped): bib -> waist -> widening toward the hem
  const body = 'M152,252 Q200,248 248,252 L254,320 C276,326 300,340 306,360 L312,438 Q200,468 88,438 L94,360 C100,340 124,326 146,320 Z';
  const pocket = 'M168,356 L232,356 L230,396 Q200,402 170,396 Z';
  const fabric = part(body, AP[0],
    fillP('M200,250 L330,250 L330,480 L240,480 Q252,380 230,330 Q214,300 200,250 Z', AP[1], ' opacity=".35"')
    + `<path fill="none" stroke="${AP[2]}" stroke-width="4" d="M154,259 Q200,255 246,259 M92,430 Q200,460 308,430"/>`
    + '<path class="thin" stroke-width="2.5" opacity=".6" d="M140,346 Q132,394 126,440 M262,346 Q268,394 274,440 M200,410 L200,456"/>')
    + part(pocket, AP[0], fillP('M150,388 Q200,410 250,384 L250,420 L150,420 Z', AP[1], ' opacity=".6"')
      + `<path fill="none" stroke="${AP[2]}" stroke-width="2" stroke-dasharray="4 4" d="M172,362 L228,362 M200,362 L200,396"/>`)
    + hl('M160,266 Q158,292 160,312', 3.5, 0.55);
  // Waist tie (all the way around the body)
  const waist = part(ring(L, 314, 326, 3, 0, cx), AP[1], hl(qd(ringLine(L, 317, 3, 0, cx)), 2, 0.35));
  // Neck strap: from the bib corners to the back of the neck (goes behind the body at the edge of the outline)
  const neckStrap = (side: number) => {
    const [a, b] = E(L, 226);
    // The far-side end stops a little inside the outline (in three-quarter it would poke out at the shoulder)
    const e = side < 0 ? a + 2 : b - (L.q34 ? 4 : 2);
    // Bib corner in front-view coordinates -> chest position for the view (the same transform as onFront, applied to a point)
    const [x0, x1, k] = FRONT[L.view];
    const s = (x1 - x0) / 160;
    const px = x0 + k * side * 46 + s * 14, py = 254;
    return strap(`M${f1(px)},${py} C${f1(px + side * 8)},${236} ${f1((px + e) / 2)},${226} ${f1(e)},${226}`, AP[1], 5);
  };
  return [
    ['clothes', onFront(L, fabric) + waist],
    // Side: only the near-side strap shows, running up and back around the neck (the far one is behind the body)
    ['chest', neckStrap(-1) + (L.view === 'side' ? '' : neckStrap(1))],
  ];
};
/** Apron in the back view: neck strap and a bow at the waist */
const apronBack = (L: L_) => {
  const neck = part(ring(L, 224, 232, 2, 2), AP[1]);
  const waist = part(ring(L, 314, 326, -2, 0), AP[1]);
  const loop = (s: number) => part(`M0,0 C${s * 10},-16 ${s * 30},-18 ${s * 34},-6 C${s * 36},4 ${s * 22},10 0,4 Z`, AP[1],
    fillP(`M${s * 40},0 L0,6 L${s * 40},20 Z`, AP[1], ' opacity=".5"'));
  const tail = (s: number) => part(`M0,2 C${s * 6},20 ${s * 12},36 ${s * 18},50 L${s * 30},44 C${s * 22},30 ${s * 12},16 ${s * 4},0 Z`, AP[1]);
  const bow = at(200, 320, tail(-1) + tail(1) + loop(-1) + loop(1)
    + `<rect class="line" fill="${AP[1]}" x="-8" y="-7" width="16" height="14" rx="5"/>`, 1.4, 1.4);
  return neck + waist + bow;
};

/* ---------- Cape ---------- */
const CP = ['#C8363D', '#94252B', '#E9686D'];
const CAPE_HEM = (x0: number, x1: number, y: number, n: number) => {
  // Wavy hem from the right end (x1) to the left end (x0)
  let s = '';
  for (let i = 1; i <= n; i++) {
    const xa = x1 + ((x0 - x1) * (i - 0.5)) / n, xb = x1 + ((x0 - x1) * i) / n;
    s += ` Q${f1(xa)},${f1(y + 14)} ${f1(xb)},${f1(y + (i % 2 ? 2 : 0))}`;
  }
  return s;
};
const cape = (L: L_): [Slot, string][] => {
  const cx = nx(L);
  const out: [Slot, string][] = [];
  const clasp = (x: number, y: number) => at(x, y, `<circle class="line" stroke-width="4" fill="${GOLD}" cx="0" cy="0" r="11"/>`
    + `<circle fill="${GOLD_D}" cx="2" cy="2" r="6"/><circle fill="none" stroke="${INK}" stroke-width="2" cx="0" cy="0" r="6"/>`
    + `<circle fill="#fff" opacity=".85" cx="-4" cy="-4" r="2.6"/>`, FRONT[L.view][2] < 0.6 ? 0.8 : 1, 1);
  const collar = part(ring(L, 222, 238, L.side ? 3 : 7, 5, nx(L), 2), CP[0], `<path fill="${CP[1]}" d="${ring(L, 232, 250, L.side ? 3 : 7, 9)}"/>`)
    + hl(qd(ringLine(L, 224, 5, -8)).replace(/Q[^ ]+ /, m => m), 2.5, 0.35);
  if (L.view === 'back') {
    // Back view: covers the whole back (drawn on top of the body)
    const [a0, b0] = E(L, 224);
    const d = `M${f1(a0 - 6)},224 Q200,238 ${f1(b0 + 6)},224 C346,262 356,322 362,382 C366,422 372,428 378,452`
      + CAPE_HEM(22, 378, 454, 7) + ' C28,428 34,422 38,382 C44,322 54,262 ' + `${f1(a0 - 6)},224 Z`;
    const folds = '<path class="thin" stroke-width="3" d="M132,300 Q120,390 106,450 M200,312 L200,458 M268,300 Q280,390 294,450"/>';
    out.push(['back', part(d, CP[0], fillP('M200,230 C260,232 340,250 360,330 L400,476 L230,476 Q240,380 200,230 Z', CP[1], ' opacity=".45"')
      + fillP('M60,300 L340,300 L400,496 L0,496 Z', CP[1], ' opacity=".12"')) + folds
      + hl('M74,280 Q62,340 56,400', 4, 0.4)
      + part(ring(L, 216, 236, 3, 7), CP[0], `<path fill="${CP[1]}" d="${ring(L, 228, 244, 3, 11)}"/>`)]);
    return out;
  }
  if (L.view === 'front') {
    const d = 'M98,226 Q200,214 302,226 C330,250 348,300 356,360 C362,410 370,422 378,452' + CAPE_HEM(22, 378, 454, 7)
      + ' C30,422 38,410 44,360 C52,300 70,250 98,226 Z';
    out.push(['back', part(d, CP[1], fillP('M300,200 C340,260 360,380 380,456 L330,456 C330,380 320,280 300,200 Z', CP[0])
      + fillP('M100,200 C60,260 40,380 20,456 L70,456 C70,380 80,280 100,200 Z', CP[0]))
      + '<path class="thin" stroke-width="3" d="M70,330 Q56,404 46,446 M330,330 Q344,404 354,446"/>']);
    // Fabric over the shoulders (on the body, extending slightly outside the outline)
    const shoulder = (side: number) => {
      const ys = [226, 250, 280, 310, 340];
      const pts = ys.map(y => { const [a, b] = E(L, y); return `${f1(side < 0 ? a - 6 : b + 6)},${y}`; });
      const ix = (x: number) => f1(side < 0 ? x : 400 - x);
      return part(`M${pts.join(' L')} Q${ix(90)},322 ${ix(104)},286 Q${ix(112)},250 ${ix(128)},232 Z`, CP[0],
        fillP(`M${ix(60)},300 L${ix(140)},270 L${ix(140)},360 L${ix(60)},360 Z`, CP[1], ' opacity=".5"'));
    };
    out.push(['chest', shoulder(-1) + shoulder(1) + collar + clasp(cx, 242)]);
    return out;
  }
  if (L.view === 'three-quarter') {
    const d = 'M150,224 Q120,230 100,250 C68,290 48,350 36,400 C28,436 18,436 10,456' + ''
      .concat(' Q40,470 70,460 Q104,474 140,462 Q176,474 212,462 L230,300 Q232,250 220,226 Z');
    out.push(['back', part(d, CP[1], fillP('M120,220 C70,280 40,380 14,456 L60,460 C70,380 92,280 140,220 Z', CP[0]))
      + '<path class="thin" stroke-width="3" d="M70,340 Q56,410 44,450"/>']);
    // Fabric hanging along the outline on the back side (left)
    out.push(['clothes', part('M60,226 L150,226 Q118,260 108,330 Q102,400 116,500 L40,500 Z', CP[0],
      fillP('M96,240 Q90,300 92,360 L130,360 L130,240 Z', CP[1], ' opacity=".35"'))
      + '<path class="thin" stroke-width="3" d="M90,300 Q84,360 88,430"/>']);
    out.push(['chest', collar + clasp(cx, 244)]);
    return out;
  }
  // Side: flowing from the neck down the back
  const d = 'M232,224 Q150,222 110,248 C82,290 64,350 50,400 C42,436 32,436 22,456'
    + ' Q52,470 82,460 Q116,474 150,462 Q180,472 200,464 L210,300 Z';
  out.push(['back', part(d, CP[1], fillP('M120,236 C80,290 50,380 26,456 L70,462 C80,380 100,290 150,232 Z', CP[0]))
    + '<path class="thin" stroke-width="3" d="M80,340 Q66,410 54,450"/>']);
  out.push(['clothes', part('M250,226 Q206,252 196,320 Q188,400 198,500 L40,500 L40,226 Z', CP[0],
    fillP('M150,240 Q130,320 138,500 L100,500 L100,240 Z', CP[1], ' opacity=".3"'))
    + '<path class="thin" stroke-width="3" d="M160,290 Q150,370 156,426 M114,300 Q104,380 110,432"/>']);
  out.push(['chest', collar + clasp(cx, 244)]);
  return out;
};

/* ---------- Backpack ---------- */
const BP = ['#3E7CB1', '#2B5C88', '#E8B04A'];
const backpack = (L: L_): [Slot, string][] => {
  const pack = (w: number, h: number) => {
    // (0,0) is the top center of the back. Bag body of width w and height h + flap + front pocket
    const x0 = -w / 2, x1 = w / 2;
    const bodyD = `M${x0 + 16},0 L${x1 - 16},0 Q${x1},0 ${x1},18 L${x1 + 4},${h - 18} Q${x1 + 4},${h} ${x1 - 16},${h} L${x0 + 16},${h} Q${x0 - 4},${h} ${x0 - 4},${h - 18} L${x0},18 Q${x0},0 ${x0 + 16},0 Z`;
    const flap = `M${x0 + 2},14 Q${x0 + 2},-4 ${x0 + 20},-4 L${x1 - 20},-4 Q${x1 - 2},-4 ${x1 - 2},14 L${x1 - 4},${h * 0.34} Q0,${h * 0.42} ${x0 + 4},${h * 0.34} Z`;
    const pocket = `M${x0 + 16},${h * 0.56} L${x1 - 16},${h * 0.56} L${x1 - 14},${h - 16} Q0,${h - 8} ${x0 + 14},${h - 16} Z`;
    return `<path fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round" d="M-14,-4 Q0,-24 14,-4"/>`
      + `<path fill="none" stroke="${BP[1]}" stroke-width="5" stroke-linecap="round" d="M-14,-4 Q0,-24 14,-4"/>`
      + part(bodyD, BP[0], fillP(`M${x1 - 18},0 L${x1 + 10},0 L${x1 + 10},${h} L${x1 - 24},${h} Z`, BP[1], ' opacity=".55"'))
      + part(pocket, BP[0], fillP(`M${x0},${h - 26} Q0,${h - 14} ${x1},${h - 30} L${x1},${h} L${x0},${h} Z`, BP[1], ' opacity=".6"')
        + `<path fill="none" stroke="${BP[2]}" stroke-width="3" d="M${x0 + 20},${h * 0.56 + 9} L${x1 - 20},${h * 0.56 + 9}"/>`)
      + `<rect class="line" stroke-width="2.5" fill="#D8DEE6" x="${x1 - 32}" y="${h * 0.56 + 4}" width="8" height="12" rx="2"/>`
      + part(flap, BP[0], fillP(`M${x0},${h * 0.26} Q0,${h * 0.36} ${x1},${h * 0.26} L${x1},${h * 0.5} L${x0},${h * 0.5} Z`, BP[1], ' opacity=".6"'))
      + `<path fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" d="M0,${h * 0.36} L0,${h * 0.52}"/>`
      + `<path fill="none" stroke="${BP[2]}" stroke-width="4" stroke-linecap="round" d="M0,${h * 0.36} L0,${h * 0.52}"/>`
      + `<rect class="line" stroke-width="3" fill="${GOLD}" x="-7" y="${h * 0.46}" width="14" height="10" rx="2"/>`
      + hl(`M${x0 + 10},${h * 0.62} L${x0 + 8},${h - 30}`, 3.5, 0.45) + hl(`M${x0 + 16},6 Q${x0 + 24},2 ${x0 + 38},2`, 3, 0.6);
  };
  // Shoulder straps (front): from the neck line down the chest, around to the back under the arms
  const frontStrap = (x: number, side: number, ytop = 230) => {
    const [a, b] = E(L, 372);
    const e = side < 0 ? a + 4 : b - 4;
    const d = `M${f1(x)},${ytop} C${f1(x - side * 2)},290 ${f1(x)},336 ${f1(x + side * 6)},352 Q${f1((x + e) / 2)},372 ${f1(e)},374`;
    return strap(d, BP[1], 16)
      + `<rect class="line" stroke-width="3" fill="#D8DEE6" x="${f1(x - 13 - side * 1)}" y="298" width="26" height="12" rx="3"/>`
      + `<path fill="none" stroke="${BP[0]}" stroke-width="2" stroke-dasharray="4 4" d="M${f1(x)},${ytop + 12} L${f1(x - side * 1)},292"/>`;
  };
  if (L.view === 'back') {
    const straps = strap('M146,232 Q142,250 150,262 M254,232 Q258,250 250,262', BP[1], 14);
    return [['back', straps + at(200, 254, pack(172, 184))]];
  }
  if (L.view === 'front') {
    // The bag's corners peek out from both sides of the body
    const peek = (s: number) => part(`M${200 + s * 110},270 L${200 + s * 140},272 Q${200 + s * 146},274 ${200 + s * 146},290 L${200 + s * 148},392 Q${200 + s * 148},404 ${200 + s * 134},404 L${200 + s * 110},404 Z`, BP[0],
      fillP(`M${200 + s * 120},270 L${200 + s * 160},270 L${200 + s * 160},410 L${200 + s * 120},410 Z`, BP[1], ' opacity=".5"'));
    return [['back', peek(-1) + peek(1)], ['chest', frontStrap(116, -1) + frontStrap(284, 1)
      + strap('M116,318 L284,318', BP[1], 5) + `<rect class="line" stroke-width="3" fill="#1F2A36" x="188" y="311" width="24" height="14" rx="4"/>`]];
  }
  if (L.view === 'three-quarter') {
    // Sticks out from the back (left). The near-side strap is toward the right of the chest
    return [['back', at(78, 246, pack(104, 166), 0.62, 1)],
      ['chest', frontStrap(108, -1, 232) + frontStrap(296, 1, 232)]];
  }
  // Side: the bag on the back is shown with its thickness from the side. The strap goes over the shoulder to the front of the chest
  const side = `M66,240 Q86,232 102,236 L106,420 Q90,430 66,426 Q22,420 20,378 L22,290 Q26,244 66,240 Z`;
  const sideD = part(side, BP[0], fillP('M10,366 Q60,394 112,380 L112,440 L10,440 Z', BP[1], ' opacity=".6"')
    + fillP('M84,230 L112,230 L112,440 L88,440 Z', BP[1], ' opacity=".5"'))
    + part('M28,312 Q26,300 40,298 L62,298 L64,404 Q34,406 28,392 Z', BP[0], fillP('M20,372 L80,372 L80,410 L20,410 Z', BP[1], ' opacity=".5"'))
    + `<path fill="none" stroke="${BP[2]}" stroke-width="3" d="M46,300 L48,402"/>`
    + `<path fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round" d="M70,238 Q84,218 98,232"/>`
    + `<path fill="none" stroke="${BP[1]}" stroke-width="5" stroke-linecap="round" d="M70,238 Q84,218 98,232"/>`
    + hl('M32,304 L32,372', 3.5, 0.45) + hl('M44,246 Q60,240 80,240', 3, 0.55);
  // Strap: from the top of the bag over the shoulder to under the near-side arm, and from under the arm to the bottom of the bag on the back
  const [bt] = E(L, 240), [bb] = E(L, 394);
  // Both ends stop at the back outline, where the strap meets the pack behind the body
  const st = strap(`M${f1(bt - 2)},240 C150,232 200,262 214,302 M214,318 C196,362 140,392 ${f1(bb + 2)},394`, BP[1], 13)
    + `<rect class="line" stroke-width="3" fill="#D8DEE6" x="150" y="230" width="12" height="22" rx="3" transform="rotate(-4 156 241)"/>`;
  return [['back', sideD], ['chest', st]];
};

/* ---------- Shoulder bag ---------- */
const SB = ['#A0643A', '#7A4626', '#E9C79B'];
const bag = (k = 1) => at(0, 0,
  part('M-30,-4 Q-30,-14 -20,-14 L20,-14 Q30,-14 30,-4 L32,28 Q32,40 20,40 L-20,40 Q-32,40 -32,28 Z', SB[0],
    fillP('M-40,24 Q0,34 40,20 L40,50 L-40,50 Z', SB[1], ' opacity=".7"')
    + `<path fill="none" stroke="${SB[2]}" stroke-width="2" stroke-dasharray="4 4" d="M-26,30 Q0,36 26,30"/>`)
  + part('M-31,-6 Q-31,-16 -20,-16 L20,-16 Q31,-16 31,-6 L30,12 Q0,30 -30,12 Z', SB[0],
    fillP('M-40,4 Q0,22 40,2 L40,30 L-40,30 Z', SB[1], ' opacity=".55"')
    + `<path fill="none" stroke="${SB[2]}" stroke-width="2" stroke-dasharray="4 4" d="M-25,-9 L25,-9 L24,8 Q0,22 -24,8 Z"/>`)
  + `<circle class="line" stroke-width="3" fill="${GOLD}" cx="0" cy="18" r="5.5"/><circle fill="#fff" opacity=".8" cx="-1.8" cy="16" r="1.8"/>`
  + hl('M-22,-10 L-8,-10', 3, 0.6), k, 1);
const shoulderbag = (L: L_): [Slot, string][] => {
  const ring2 = (x: number, y: number) => `<rect class="line" stroke-width="3" fill="${GOLD}" x="${f1(x - 5)}" y="${f1(y - 6)}" width="10" height="12" rx="4"/>`;
  if (L.view === 'back') {
    // Back view: from the right shoulder (screen right) to the left hip (screen left). The bag peeks out from the side of the body
    const [, b] = E(L, 234);
    const [a2] = E(L, 384);
    return [['back', strap(`M${f1(b + 2)},234 C270,270 160,330 ${f1(a2 + 14)},376`, SB[0], 9) + at(a2 + 4, 400, bag(), 0.5, 1.3)]];
  }
  if (L.view === 'front') {
    const [a] = E(L, 234);
    // One strap across the chest; the bag sits on the hip inside the outline (the outline would otherwise cross it)
    const st = strap(`M${f1(a)},236 C120,250 210,312 236,356`, SB[0], 9);
    return [['chest', st + ring2(236, 362) + at(268, 382, bag(), 1.25, 1.25)]];
  }
  if (L.view === 'three-quarter') {
    const [a] = E(L, 236);
    const st = strap(`M${f1(a)},238 C130,258 232,320 268,366`, SB[0], 9);
    return [['chest', st + ring2(268, 372) + at(300, 394, bag(), 1.15, 1.35)]];
  }
  // Side: the bag is at the near-side hip. The strap goes to the shoulder at the front of the chest and to the shoulder at the back
  const [a, b] = E(L, 248);
  const st = strap(`M${f1(b)},250 C290,300 270,340 248,366 M172,366 C150,320 120,280 ${f1(a)},250`, SB[0], 9);
  return [['chest', st + ring2(248, 372) + ring2(172, 372) + at(210, 398, bag(), 1.3, 1.35)]];
};

/* ---------- Go neckwear ---------- */
const GOB = '#00ADD8', GOB_D = '#0089AD', GO_Y = '#FDDD00', GO_F = '#CE3262';
const FONT = 'font-family="Arial Black, Arial, sans-serif" font-weight="900"';

/* Conference lanyard name badge */
const LY = [GOB, GOB_D, '#FFFFFF'];
const lanyard = (L: L_, back: boolean) => {
  const sag = back ? 3 : L.side ? 3 : 7;
  let s = part(ring(L, 225, 236, sag, 2, nx(L), 1), LY[0],
    `<path fill="${LY[1]}" d="${ring(L, 233, 244, sag, 8)}"/>`
    + `<path fill="none" stroke="${LY[2]}" stroke-width="2" stroke-dasharray="6 6" d="${qd(ringLine(L, 230, sag, 6))}"/>`);
  if (back) return s;
  const dash = (d: string) => `<path fill="none" stroke="${LY[2]}" stroke-width="2" stroke-dasharray="5 6" d="${d}"/>`;
  const front = L.view === 'front';
  const straps = !front ? '' : strap('M-46,2 L-7,62', LY[0], 7) + dash('M-46,2 L-7,62') + strap('M46,2 L7,62', LY[0], 7) + dash('M46,2 L7,62')
    + fillP('M44,0 L50,6 L11,64 L7,62 Z', LY[1], ' opacity=".6"');
  if (!front) {
    // Three-quarter / side: straps in gopher coordinates, so the far one stays inside the outline
    const bl = frontPt(L, 193, 296, 1.3), br = frontPt(L, 207, 296, 1.3);
    const [, eR] = E(L, 236);
    const tl: P = L.side ? [bl[0] - 50, 236] : frontPt(L, 154, 236, 1.3);
    const tr: P = [Math.min(frontPt(L, 246, 236, 1.3)[0], eR - 12), 236];
    const ln = (a: P, b: P) => `M${f1(a[0])},${a[1]} L${f1(b[0])},${b[1]}`;
    s += strap(ln(tr, br), LY[1], 7) + dash(ln(tr, br)) + strap(ln(tl, bl), LY[0], 7) + dash(ln(tl, bl));
  }
  const clip = `<rect class="line" stroke-width="3.5" fill="#C9CED6" x="-10" y="58" width="20" height="14" rx="4"/>`
    + `<path fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" d="M0,72 L0,84"/>`
    + `<rect fill="#fff" opacity=".8" x="-6" y="61" width="7" height="3" rx="1.5"/>`;
  const holder = 'M-30,84 L30,84 Q38,84 38,92 L38,172 Q38,180 30,180 L-30,180 Q-38,180 -38,172 L-38,92 Q-38,84 -30,84 Z';
  const header = 'M-30,92 L30,92 L30,112 L-30,112 Z';
  const avatar = `<circle class="thin" fill="#6AD7E5" cx="0" cy="132" r="13"/>`
    + `<circle fill="#fff" stroke="${INK}" stroke-width="1.5" cx="-5" cy="129" r="4.5"/><circle fill="#fff" stroke="${INK}" stroke-width="1.5" cx="5" cy="129" r="4.5"/>`
    + `<circle fill="${INK}" cx="-4" cy="129.5" r="1.6"/><circle fill="${INK}" cx="6" cy="129.5" r="1.6"/>`
    + `<ellipse fill="#F6D2A2" cx="0" cy="137" rx="4" ry="2.6"/>`;
  const card = part(holder, '#EAF4F8',
    `<rect fill="#FFFFFF" x="-31" y="92" width="62" height="80" rx="3"/>`
    + fillP(header, LY[0])
    + unflip(0, `<text x="0" y="107" text-anchor="middle" ${FONT} font-size="11" fill="#FFFFFF">HELLO</text>`
      + `<text x="0" y="163" text-anchor="middle" ${FONT} font-size="11.5" fill="${INK}">GOPHER</text>`)
    + avatar
    + fillP('M18,84 L40,84 L40,182 L8,182 Z', '#9DB4C0', ' opacity=".22"'))
    + `<rect class="thin" stroke-width="2.5" fill="#FFFFFF" x="-9" y="86" width="18" height="4" rx="2"/>`
    + hl('M-32,100 L-32,150', 3, 0.7);
  return s + onFront(L, at(200, 234, straps + clip + card), 1.3);
};

/* Headphones around the neck */
const HP = ['#2B2F36', '#1C1F24', GOB, GOB_D];
const cup = () => part('M0,-27 C14,-27 24,-15 24,0 C24,16 14,27 0,27 C-14,27 -24,16 -24,0 C-24,-15 -14,-27 0,-27 Z', HP[0],
  fillP('M-30,8 C-14,30 16,28 30,4 L30,40 L-30,40 Z', HP[1]))
  + part('M0,-16 C9,-16 15,-9 15,0 C15,9 9,16 0,16 C-9,16 -15,9 -15,0 C-15,-9 -9,-16 0,-16 Z', HP[2],
    fillP('M-18,5 C-8,18 10,16 18,0 L18,20 L-18,20 Z', HP[3]), 'thin')
  + unflip(0, `<text x="0" y="4.5" text-anchor="middle" ${FONT} font-style="italic" font-size="12" fill="#FFFFFF">GO</text>`)
  + `<rect class="line" stroke-width="3" fill="#8D96A0" x="-5" y="-37" width="10" height="13" rx="3"/>`
  + hl('M-17,-12 Q-12,-20 -4,-22', 3, 0.5);
const hband = (d: string) => strap(d, HP[0], 8) + `<path fill="none" stroke="${HP[2]}" stroke-width="2.5" stroke-linecap="round" d="${d}"/>`;
const neckphones = (L: L_): [Slot, string][] => {
  const [a, b] = E(L, 238);
  if (L.view === 'back') return [['back', hband(`M${f1(a + 2)},236 Q200,252 ${f1(b - 2)},236`)]];
  if (L.view === 'front') {
    const cable = strap('M134,284 C138,320 168,330 176,352', '#2B2F36', 3)
      + at(178, 362, `<rect class="line" stroke-width="3" fill="#C9CED6" x="-4" y="-10" width="8" height="18" rx="2"/>`, 1, 1, -20);
    return [['chest', hband(`M${f1(a + 2)},240 Q92,222 126,222`) + hband(`M${f1(b - 2)},240 Q308,222 274,222`)
      + cable + at(128, 256, cup(), 1, 1, 12) + at(272, 256, cup(), 1, 1, -12)]];
  }
  if (L.view === 'three-quarter') {
    return [['chest', at(316, 254, cup(), 0.5, 1, -8)
      + hband(`M${f1(a + 2)},242 Q150,222 206,222`)
      + strap('M210,284 C214,318 236,330 242,350', '#2B2F36', 3)
      + at(206, 256, cup(), 0.86, 1, 8)]];
  }
  return [['chest', hband(`M${f1(a + 2)},244 Q170,220 262,224`) + at(264, 258, cup(), 0.8, 1, 4)]];
};

/* Towel around the neck (sports towel scarf) */
const TW = [GO_Y, '#E3C200', GOB];
const necktowel = (L: L_, back: boolean) => {
  const sag = back ? 4 : L.side ? 4 : 11;
  const pile = (d: string) => `<path fill="none" stroke="${TW[1]}" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".7" d="${d}"/>`;
  const band = part(ring(L, 216, 248, sag, 6, nx(L), 4), TW[0],
    pile(qd(ringLine(L, 226, sag, 12)) + ' ' + qd(ringLine(L, 236, sag, 12)))
    + `<path fill="${TW[1]}" d="${ring(L, 240, 262, sag, 14)}"/>`)
    + hl(qd(ringLine(L, 222, sag, 0)), 3, 0.4);
  if (back) return band;
  const end = (x0: number, x1: number, y1: number, label: boolean) => {
    const d = `M${x0},238 Q${(x0 + x1) / 2},234 ${x1},238 L${x1 + 2},${y1} L${x0 - 2},${y1} Z`;
    const stripes = `<path fill="none" stroke="${TW[2]}" stroke-width="4" d="M${x0 - 4},${y1 - 22} L${x1 + 4},${y1 - 22} M${x0 - 4},${y1 - 14} L${x1 + 4},${y1 - 14}"/>`;
    let fr = '';
    for (let i = 0; i < 5; i++) fr += `M${f1(x0 + ((x1 - x0) * (i + 0.5)) / 5)},${y1} l0,9 `;
    return `<path fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" d="${fr}"/><path fill="none" stroke="${TW[0]}" stroke-width="3" stroke-linecap="round" d="${fr}"/>`
      + part(d, TW[0], stripes + pile(`M${x0 + 6},250 L${x0 + 6},${y1 - 30} M${x1 - 8},250 L${x1 - 8},${y1 - 30}`)
        + fillP(`M${x1 - 10},230 L${x1 + 10},230 L${x1 + 10},${y1 + 4} L${x1 - 10},${y1 + 4} Z`, TW[1])
        + (label ? unflip((x0 + x1) / 2, `<text x="${(x0 + x1) / 2}" y="300" text-anchor="middle" ${FONT} font-style="italic" font-size="19" fill="${TW[2]}">GO</text>`) : ''));
  };
  const ends = end(216, 258, 334, false) + end(140, 186, 364, true);
  return band + onFront(L, ends, 1.15);
};

/* Go-colored bandana */
const BD = [GO_F, '#A82550', '#FFFFFF'];
const gobandana = (L: L_, back: boolean) => {
  const sag = back ? 3 : L.side ? 3 : 7;
  const band = part(ring(L, 222, 238, sag, 3, nx(L), 2), BD[0], `<path fill="${BD[1]}" d="${ring(L, 234, 250, sag, 9)}"/>`
    + `<circle fill="${BD[2]}" cx="${f1(nx(L) - 40)}" cy="232" r="2.5"/><circle fill="${BD[2]}" cx="${f1(nx(L) + 30)}" cy="233" r="2.5"/>`);
  if (back) {
    const tail = (s: number) => part(`M0,0 C${s * 8},14 ${s * 14},26 ${s * 22},36 L${s * 30},28 C${s * 22},18 ${s * 12},8 ${s * 6},-2 Z`, BD[0]);
    const loop = (s: number) => part(`M0,0 C${s * 8},-12 ${s * 22},-14 ${s * 26},-4 C${s * 26},4 ${s * 16},8 0,4 Z`, BD[0], fillP(`M${s * 30},0 L0,4 L${s * 30},14 Z`, BD[1], ' opacity=".6"'));
    return band + at(200, 240, tail(-1) + tail(1) + loop(-1) + loop(1)
      + `<rect class="line" stroke-width="4" fill="${BD[1]}" x="-7" y="-7" width="14" height="13" rx="5"/>`, 1.6, 1.6);
  }
  const tri = 'M126,236 Q200,252 274,236 L212,334 Q200,348 188,334 Z';
  let dots = '';
  for (let r = 0; r < 6; r++) for (let i = 0; i <= 7 - r; i++) {
    const x = 200 + (i - (7 - r) / 2) * 17, y = 254 + r * 15;
    dots += (i + r) % 2 ? `<circle fill="${BD[2]}" cx="${x}" cy="${y}" r="2.6"/>`
      : `<path fill="none" stroke="${BD[2]}" stroke-width="2" d="M${x - 4},${y + 3} Q${x - 4},${y - 5} ${x + 2},${y - 4} Q${x + 6},${y} ${x},${y + 4}"/>`;
  }
  const seam = 'M140,245 Q200,259 260,245 L207,328 Q200,338 193,328 Z';
  const shade = fillP('M200,252 L280,236 L280,360 L200,360 L216,330 Z', BD[1], ' opacity=".55"');
  const gloss = hl('M146,248 Q164,253 180,255', 3, 0.6);
  if (L.view === 'front') {
    return band + part(tri, BD[0], dots + `<path fill="none" stroke="${BD[2]}" stroke-width="2.5" stroke-dasharray="5 4" d="${seam}"/>` + shade) + gloss;
  }
  // Three-quarter / side: map the triangle point by point and pull the far corner back inside the outline
  const [, eR] = E(L, 236);
  const pt = (x: number, y: number) => frontPt(L, x, y, 1.2);
  const triD = (l: P, c: P, r: P, t1: P, tc: P, t2: P, inset: number) => {
    const [lx] = pt(...l), [cx, cy] = pt(...c), [tx1] = pt(...t1), [tcx, tcy] = pt(...tc), [tx2] = pt(...t2);
    const rx = Math.min(pt(...r)[0], eR - 6 - inset);
    return `M${f1(lx)},${l[1]} Q${f1(cx)},${f1(cy)} ${f1(rx)},${r[1]} L${f1(tx1)},${t1[1]} Q${f1(tcx)},${f1(tcy)} ${f1(tx2)},${t2[1]} Z`;
  };
  const d = triD([126, 236], [200, 252], [274, 236], [212, 334], [200, 348], [188, 334], 0);
  const sd = triD([140, 245], [200, 259], [260, 245], [207, 328], [200, 338], [193, 328], 12);
  return band + part(d, BD[0], onFront(L, dots + shade, 1.2)
    + `<path fill="none" stroke="${BD[2]}" stroke-width="2.5" stroke-dasharray="5 4" d="${sd}"/>`) + onFront(L, gloss, 1.2);
};

/* Rubber duck pendant (rubber duck debugging) */
const DK = [GO_Y, '#E0BC00', '#F28C28'];
const duck = () => part('M-20,22 C-24,12 -16,6 -6,10 C-10,-4 -2,-14 8,-14 C18,-14 24,-6 22,4 C30,6 30,14 24,16 C28,22 28,34 18,40 C6,46 -14,44 -20,36 C-26,32 -26,24 -20,22 Z', DK[0],
  fillP('M-30,30 C-14,44 10,44 30,24 L30,50 L-30,50 Z', DK[1]))
  + part('M20,-2 C28,-4 34,-2 35,3 C32,8 25,9 20,6 Z', DK[2], '', 'thin')
  + `<circle fill="${INK}" cx="11" cy="-5" r="2.8"/><circle fill="#fff" cx="12" cy="-6" r="1"/>`
  + '<path class="thin" stroke-width="2.5" d="M-10,22 Q2,30 12,22"/>'
  + hl('M-2,-6 Q2,-11 7,-11', 2.5, 0.75);
const duckpendant = (L: L_, back: boolean) => {
  const cx = nx(L);
  const [a, b] = E(L, 234);
  const p0: P = [a + 2, 234], p1: P = [b - 2, 234], c: P = [cx, back ? 250 : 318];
  const d = `M${f1(p0[0])},${f1(p0[1])} Q${f1(c[0])},${f1(c[1])} ${f1(p1[0])},${f1(p1[1])}`;
  const s = `<path fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" d="${d}"/>`
    + `<path fill="none" stroke="${GO_F}" stroke-width="3.5" stroke-linecap="round" d="${d}"/>`;
  if (back) return s;
  const m = qp(p0, c, p1, (cx - p0[0]) / (p1[0] - p0[0]));
  const k = FRONT[L.view][2];
  const charm = `<circle fill="none" stroke="${INK}" stroke-width="6" cx="0" cy="0" r="5"/><circle fill="none" stroke="#C9CED6" stroke-width="2.5" cx="0" cy="0" r="5"/>`
    + at(0, 18, duck(), 0.8, 0.8);
  return s + at(m[0], m[1] - 2, charm, Math.max(0.75, k + 0.2) * 1.3, 1.3);
};

export const NECK: Record<string, ItemDef> = {
/* ---------- Neckwear and outerwear ---------- */
  scarf: {
    label: 'Scarf', cat: 'neck', tint: SC.slice(0, 2),
    draw: L => {
      if (L.view === 'back') return [['back', scarfBand(L, 218, 254, 6, 5)]];
      const [x, y, k] = L.view === 'front' ? [238, 250, 1] : L.view === 'three-quarter' ? [282, 250, 0.86] : [308, 248, 0.66];
      return [['chest', scarfBand(L, 216, 252, L.side ? 4 : L.q34 ? 11 : 14, 5) + at(x, y, scarfKnot(), k, 1)]];
    },
  },
  bowtie: {
    label: 'Bow tie', cat: 'neck', tint: BT, views: NOT_BACK,
    draw: L => {
      const k = FRONT[L.view][2];
      return [['chest', at(nx(L), 242, bowtie(), (L.side ? 0.55 : k) * 1.3, 1.3)]];
    },
  },
  necktie: {
    label: 'Necktie', cat: 'neck', tint: TI,
    draw: L => L.view === 'back'
      ? [['back', part(ring(L, 216, 234, 3, 4), '#FFFFFF', `<path fill="#E3E6EA" d="${ring(L, 228, 242, 3, 8)}"/>`)]]
      : [['chest', necktie(L)]],
  },
  lei: {
    label: 'Lei', cat: 'neck', tint: LE,
    draw: L => L.view === 'back' ? [['back', lei(L, true)]] : [['chest', lei(L, false)]],
  },
  necklace: {
    label: 'Necklace', cat: 'neck', tint: NL,
    draw: L => L.view === 'back' ? [['back', necklace(L, true)]] : [['chest', necklace(L, false)]],
  },
  bellcollar: {
    label: 'Bell collar', cat: 'neck', tint: BC.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', collar(L, true)]] : [['chest', collar(L, false)]],
  },
  medal: {
    label: 'Gold medal', cat: 'neck', tint: MD.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', medal(L, true)]] : [['chest', medal(L, false)]],
  },
  apron: {
    label: 'Apron', cat: 'neck', tint: AP.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', apronBack(L)]] : apron(L),
  },
  cape: {
    label: 'Cape', cat: 'neck', tint: CP.slice(0, 2),
    draw: cape,
  },
  backpack: {
    label: 'Backpack', cat: 'neck', tint: BP.slice(0, 2),
    draw: backpack,
  },
  shoulderbag: {
    label: 'Shoulder bag', cat: 'neck', tint: SB.slice(0, 2),
    draw: shoulderbag,
  },

  /* ---------- Go neckwear ---------- */
  lanyard: {
    label: 'Lanyard', cat: 'neck', tint: LY.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', lanyard(L, true)]] : [['chest', lanyard(L, false)]],
  },
  neckphones: {
    label: 'Headphones around neck', cat: 'neck', tint: HP,
    draw: neckphones,
  },
  necktowel: {
    label: 'Neck towel', cat: 'neck', tint: TW.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', necktowel(L, true)]] : [['chest', necktowel(L, false)]],
  },
  gobandana: {
    label: 'Go bandana', cat: 'neck', tint: BD.slice(0, 2),
    draw: L => L.view === 'back' ? [['back', gobandana(L, true)]] : [['chest', gobandana(L, false)]],
  },
  duckpendant: {
    label: 'Rubber duck pendant', cat: 'neck', tint: DK,
    draw: L => L.view === 'back' ? [['back', duckpendant(L, true)]] : [['chest', duckpendant(L, false)]],
  },
};
