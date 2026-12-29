// Face items (any number can be stacked).
// Shapes are drawn per view to fit the eyes (L.eyes, three-quarter/side tilt L.tilt), the far eye (L.farEye: a thin eye at the front edge of the face), the muzzle (L.muzzle) and the nose (L.nose).
// The gopher itself has no eyebrows or mouth, so there are no eyebrow or mouth items (mustaches are fine).
import type { ItemDef } from '../items';
import type { ViewLayout } from '../gopher';
import { NOT_BACK, edges, one, unflip } from './kit';
import { onHeadOnly } from './head';
import { f1, uid } from '../shapes';

const INK = '#1A1A1A';
const ATTR_ROUND = 'stroke-linecap="round" stroke-linejoin="round"';

/* ---------- Eye positions ---------- */
interface Lens { cx: number; cy: number; rx: number; ry: number; rot: number; d: string; far: boolean }
const rotAttr = (r: number, x: number, y: number) => (r ? ` transform="rotate(${f1(r)} ${f1(x)} ${f1(y)})"` : '');

/** Scale a path made only of absolute coordinates (M / C / L / Q / Z) around (cx, cy) */
function scalePath(d: string, cx: number, cy: number, sx: number, sy: number) {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, m => {
    const v = Number(m);
    return f1(i++ % 2 === 0 ? cx + (v - cx) * sx : cy + (v - cy) * sy);
  });
}
const ellipseD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f1(cx - rx)},${f1(cy)} A${f1(rx)},${f1(ry)} 0 1,0 ${f1(cx + rx)},${f1(cy)} A${f1(rx)},${f1(ry)} 0 1,0 ${f1(cx - rx)},${f1(cy)} Z`;
/** Rounded rectangle (larger k = closer to a square) */
function squircle(cx: number, cy: number, rx: number, ry: number, k = 0.78) {
  const p = (x: number, y: number) => `${f1(cx + x)},${f1(cy + y)}`;
  return `M${p(rx, 0)} C${p(rx, ry * k)} ${p(rx * k, ry)} ${p(0, ry)} C${p(-rx * k, ry)} ${p(-rx, ry * k)} ${p(-rx, 0)} `
    + `C${p(-rx, -ry * k)} ${p(-rx * k, -ry)} ${p(0, -ry)} C${p(rx * k, -ry)} ${p(rx, -ry * k)} ${p(rx, 0)} Z`;
}
/** Sunglasses lens shape: flat on top, rounding inward toward the bottom. in = nose side (-1 left / +1 right) */
function shadeShape(cx: number, cy: number, rx: number, ry: number, inw: number) {
  const p = (x: number, y: number) => `${f1(cx + x * -inw)},${f1(cy + y)}`; // +x = outward
  return `M${p(-rx, -ry * 0.72)} C${p(-rx * 0.4, -ry * 0.95)} ${p(rx * 0.5, -ry * 0.98)} ${p(rx, -ry * 0.78)} `
    + `C${p(rx * 1.06, -ry * 0.2)} ${p(rx * 0.9, ry * 0.55)} ${p(rx * 0.45, ry * 0.9)} C${p(0, ry * 1.08)} ${p(-rx * 0.72, ry * 0.98)} ${p(-rx * 0.92, ry * 0.45)} `
    + `C${p(-rx * 1.04, ry * 0.05)} ${p(-rx * 1.04, -ry * 0.45)} ${p(-rx, -ry * 0.72)} Z`;
}
function heartD(cx: number, cy: number, rx: number, ry: number) {
  const p = (x: number, y: number) => `${f1(cx + x * rx)},${f1(cy + y * ry)}`;
  return `M${p(0, 0.98)} C${p(-0.42, 0.72)} ${p(-1.02, 0.28)} ${p(-1, -0.28)} C${p(-0.98, -0.78)} ${p(-0.56, -1)} ${p(-0.3, -1)} `
    + `C${p(-0.12, -1)} ${p(0, -0.86)} ${p(0, -0.66)} C${p(0, -0.86)} ${p(0.12, -1)} ${p(0.3, -1)} `
    + `C${p(0.56, -1)} ${p(0.98, -0.78)} ${p(1, -0.28)} C${p(1.02, 0.28)} ${p(0.42, 0.72)} ${p(0, 0.98)} Z`;
}

type Shape = 'oval' | 'round' | 'shade' | 'heart';
/**
 * Build the lens shape around each eye, for the near-side eye (with tilt) and the far-side eye (thin oval).
 * pad = padding from the eye outline
 */
function lenses(L: ViewLayout, shape: Shape, pad: number): Lens[] {
  const [tN, tF] = L.tilt ?? [0, 0];
  const out: Lens[] = L.eyes.map(([ex, ey, rx, ry, side]) => {
    let r1 = rx + pad, r2 = ry + pad;
    if (shape === 'round') { r1 = r2 = Math.max(rx, ry) + pad; }
    if (shape === 'heart') { r1 = rx + pad + 4; r2 = ry + pad + 2; }
    const cy = shape === 'heart' ? ey + 4 : ey;
    const inw = L.eyes.length === 2 ? -side : 1; // nose side
    const d = shape === 'shade' ? shadeShape(ex, cy, r1, r2, inw)
      : shape === 'heart' ? heartD(ex, cy, r1, r2)
        : shape === 'round' ? ellipseD(ex, cy, r1, r2) : squircle(ex, cy, r1, r2, 0.68);
    return { cx: ex, cy, rx: r1, ry: r2, rot: tN, d, far: false };
  });
  const F = L.farEye;
  if (F) {
    const [x0, y0, x1, y1] = F.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = (x1 - x0) / 2, h = (y1 - y0) / 2;
    const p = pad * 0.85;
    const d = shape === 'heart' ? heartD(cx + 2, cy + 2, w + p + 4, h + p)
      : shape === 'shade' ? shadeShape(cx + 1, cy, w + p, h + p * 0.8, -1)
        : scalePath(F.d, cx, cy, (w + p) / w, (h + p) / h);
    out.push({ cx, cy, rx: w + p, ry: h + p, rot: tF, d, far: true });
  }
  return out;
}
const lensPath = (l: Lens, attrs: string) => `<path ${attrs} d="${l.d}"${rotAttr(l.rot, l.far ? l.cx : l.cx, l.cy)}/>`;
/** Point on the lens outline (angle deg, 0 = right, 90 = down). Tilt is applied too */
function rimPt(l: Lens, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180, r = (l.rot * Math.PI) / 180;
  const x = Math.cos(a) * l.rx, y = Math.sin(a) * l.ry;
  return [l.cx + x * Math.cos(r) - y * Math.sin(r), l.cy + x * Math.sin(r) + y * Math.cos(r)];
}
const P = (q: [number, number]) => `${f1(q[0])},${f1(q[1])}`;

/** Lines for the bridge (between the lenses) and the temples (to the side and back of the head) */
function bridgeAndTemples(L: ViewLayout, ls: Lens[], lift = 0.3) {
  const near = ls.filter(l => !l.far);
  const far = ls.find(l => l.far);
  const bridges: string[] = [], temples: string[] = [];
  if (near.length === 2) {
    const [a, b] = near;
    const p = rimPt(a, -18), q = rimPt(b, 198);
    bridges.push(`M${P(p)} Q${f1((p[0] + q[0]) / 2)},${f1(Math.min(p[1], q[1]) - 14)} ${P(q)}`);
    for (const l of near) {
      const s = l.cx < 200 ? -1 : 1;
      const r = rimPt(l, s < 0 ? 190 : -10);
      const e = edges(L.body, r[1] - 8);
      const x = e ? (s < 0 ? e[0] + 3 : e[1] - 3) : r[0] + s * 16;
      temples.push(`M${P(r)} L${f1(x)},${f1(r[1] - 8)}`);
    }
  } else if (near.length === 1) {
    const l = near[0];
    const p = rimPt(l, -24), q = far && rimPt(far, 200);
    // Big lenses (goggles) overlap the far lens in the side view: the far end is then behind the near rim and a bridge
    // would double back as a hook, so there is nothing to bridge
    if (far && q && q[0] > p[0] + 2) {
      bridges.push(`M${P(p)} Q${f1((p[0] + q[0]) / 2)},${f1(Math.min(p[1], q[1]) - 10 * (1 + lift))} ${P(q)}`);
    }
    // The near-side temple runs along the side of the head down to below the ear
    const r = rimPt(l, 188);
    const ear = L.ears[0];
    temples.push(`M${P(r)} Q${f1((r[0] + ear[0]) / 2)},${f1(r[1] - 10)} ${f1(ear[0] + 8)},${f1(ear[1] + ear[2] + 14)}`);
  }
  return { bridges, temples };
}

/** Common drawing for glasses: lenses -> black rim -> colored rim (shade and light) */
function glassesSvg(L: ViewLayout, o: {
  shape: Shape; pad: number; frame: string; frameShade: string; w: number;
  lens: string; lensOp: number; glare?: boolean; temples?: boolean; extra?: string;
}) {
  const ls = lenses(L, o.shape, o.pad);
  const { bridges, temples } = bridgeAndTemples(L, ls);
  const tm = o.temples === false ? [] : temples;
  let s = '';
  // Lenses and gloss
  for (const l of ls) {
    const id = uid('ln');
    s += `<clipPath id="${id}">${lensPath(l, '')}</clipPath>`
      + lensPath(l, `fill="${o.lens}" fill-opacity="${o.lensOp}"`);
    if (o.glare !== false) {
      const k = l.far ? 0.5 : 1;
      const g = rimPt(l, 215);
      s += `<g clip-path="url(#${id})"><path fill="#fff" opacity=".42" d="M${f1(g[0] - 6)},${f1(g[1] + 26 * k)} L${f1(g[0] + 24 * k)},${f1(g[1] - 8)} L${f1(g[0] + 36 * k)},${f1(g[1] + 2)} L${f1(g[0] + 6 * k)},${f1(g[1] + 38 * k)} Z"/>`
        + `<path fill="#fff" opacity=".3" d="M${f1(g[0] + 10 * k)},${f1(g[1] + 46 * k)} L${f1(g[0] + 42 * k)},${f1(g[1] + 10)} L${f1(g[0] + 47 * k)},${f1(g[1] + 16)} L${f1(g[0] + 15 * k)},${f1(g[1] + 52 * k)} Z"/></g>`;
    }
  }
  const lines = (stroke: string, w: number) =>
    [...tm, ...bridges].map(d => `<path fill="none" stroke="${stroke}" stroke-width="${w}" ${ATTR_ROUND} d="${d}"/>`).join('')
    + ls.map(l => lensPath(l, `fill="none" stroke="${stroke}" stroke-width="${w}" ${ATTR_ROUND}`)).join('');
  s += lines(INK, o.w + 5);
  s += lines(o.frameShade, o.w);
  // Brighter color only at the lit upper left (the shade color remains at the lower right)
  const id = uid('fl');
  const lit = ls.map(l => {
    const x = l.cx, y = l.cy, R = Math.max(l.rx, l.ry) + 20;
    return `M${f1(x - R)},${f1(y + R * 0.35)} L${f1(x + R * 0.35)},${f1(y - R)} L${f1(x - R)},${f1(y - R)} Z`;
  }).join(' ');
  s += `<clipPath id="${id}"><path d="${lit} M-50,-50 L450,-50 L450,${f1(Math.min(...ls.map(l => l.cy)) - 30)} L-50,${f1(Math.min(...ls.map(l => l.cy)) - 30)} Z ${tm.length ? 'M-50,0 L170,0 L170,500 L-50,500 Z' : ''}"/></clipPath>`
    + `<g clip-path="url(#${id})">${lines(o.frame, o.w)}</g>`;
  // Rim gloss
  for (const l of ls) {
    if (l.far) continue;
    const a = rimPt(l, 200), b = rimPt(l, 240);
    s += `<path fill="none" stroke="#fff" stroke-width="${Math.max(1.5, o.w * 0.35)}" stroke-linecap="round" opacity=".6" d="M${P(a)} Q${P(rimPt(l, 222))} ${P(b)}"/>`;
  }
  return s + (o.extra ?? '');
}

/* ---------- Mustaches ---------- */
/** Right half (from center 0,0 toward +x). Mirrored for the left */
const STACHE_HALF = 'M0,-4 C10,-10 26,-10 38,-4 C46,0 52,2 58,-4 C62,-8 62,-14 58,-18 C68,-14 70,-2 62,6 C52,16 32,14 18,8 C10,5 4,4 0,6 Z';
const STACHE_SHADE = 'M0,6 C4,4 10,5 18,8 C32,14 52,16 62,6 C64,4 65,1 66,-2 C60,10 40,10 22,4 C12,1 6,1 0,2 Z';
function stache(L: ViewLayout, col: string, shade: string, k = 1) {
  if (!L.muzzle || !L.nose) return '';
  const [nx, ny] = L.nose;
  // Center (below the nose) and length scale of the near-side and far-side halves
  const [cx, cy, kl, kr, rot] = L.side ? [nx - 4, ny + 13, 0.9, 0.36, -4]
    : L.q34 ? [nx - 2, ny + 15, 0.95, 0.55, -2] : [nx, ny + 16, 1, 1, 0];
  const half = (sx: number) => {
    const id = uid('st');
    return `<g transform="scale(${f1(sx * k)},${f1(k)})"><clipPath id="${id}"><path d="${STACHE_HALF}"/></clipPath>`
      + `<path class="line" stroke-width="4" fill="${col}" d="${STACHE_HALF}"/>`
      + `<g clip-path="url(#${id})"><path fill="${shade}" d="${STACHE_SHADE}"/>`
      + `<path fill="none" stroke="${shade}" stroke-width="2" stroke-linecap="round" d="M10,-2 Q20,0 26,4 M24,-4 Q34,-1 40,4"/></g>`
      + `<path class="line" stroke-width="4" fill="none" d="${STACHE_HALF}"/>`
      + `<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".45" d="M8,-6 Q18,-9 28,-6"/></g>`;
  };
  // Far-side half first
  return `<g transform="translate(${f1(cx)},${f1(cy)}) rotate(${rot})">${half(kr)}${half(-kl)}</g>`;
}

/* ---------- Cheeks ---------- */
function cheeks(L: ViewLayout): [number, number][] {
  if (L.cheeks) return L.cheeks;
  if (!L.muzzle) return [];
  const [mx, , ms] = L.muzzle;
  return L.eyes.map(([ex, ey, , , side]) => {
    const edge = mx + side * (46 * ms + 20);
    return [side < 0 ? Math.min(ex + side * 16, edge) : Math.max(ex + side * 16, edge), ey + 58];
  });
}
/** Sticker: black rim -> white rim -> color */
function sticker(d: string, col: string, shade: string, hi: string, clipShade: string) {
  const id = uid('sk');
  return `<path fill="${INK}" stroke="${INK}" stroke-width="13" ${ATTR_ROUND} d="${d}"/>`
    + `<path fill="#fff" stroke="#fff" stroke-width="7" ${ATTR_ROUND} d="${d}"/>`
    + `<clipPath id="${id}"><path d="${d}"/></clipPath><path fill="${col}" d="${d}"/>`
    + `<g clip-path="url(#${id})"><path fill="${shade}" d="${clipShade}"/></g>`
    + `<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8" d="${hi}"/>`;
}
const STAR = (r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((i * 36 - 90) * Math.PI) / 180, rr = i % 2 ? r * 0.48 : r;
    pts.push(`${f1(Math.cos(a) * rr)},${f1(Math.sin(a) * rr)}`);
  }
  return `M${pts.join(' L')} Z`;
};

/* ---------- Shared by masks and goggles: merge parts into one shape and cut eye holes ---------- */
function unionMask(parts: string[], holes: string[], fill: string, inner: string) {
  const U = uid('mu'), H = uid('mh');
  return `<clipPath id="${U}">${parts.join('')}</clipPath>`
    + `<clipPath id="${H}"><path clip-rule="evenodd" d="M-100,-100 H500 V600 H-100 Z ${holes.join(' ')}"/></clipPath>`
    + `<g clip-path="url(#${H})">`
    + parts.map(p => p.replace('<path ', `<path fill="${INK}" stroke="${INK}" stroke-width="10" ${ATTR_ROUND} `).replace('<ellipse ', `<ellipse fill="${INK}" stroke="${INK}" stroke-width="10" `)).join('')
    + `<g clip-path="url(#${U})"><rect x="-100" y="-100" width="600" height="700" fill="${fill}"/>${inner}</g></g>`;
}

export const FACE: Record<string, ItemDef> = {
/* ---------- Face ---------- */
  glasses: {
    label: 'Glasses', cat: 'face', tint: ['#2F5D8A', '#1F4166'], views: NOT_BACK,
    draw: L => one('face', glassesSvg(L, { shape: 'oval', pad: 6, frame: '#2F5D8A', frameShade: '#1F4166', w: 5, lens: '#CFE8F5', lensOp: 0.18 })),
  },
  sunglasses: {
    label: 'Sunglasses', cat: 'face', tint: ['#2B2F3A', '#454C5E'], views: NOT_BACK,
    draw: L => one('face', glassesSvg(L, { shape: 'shade', pad: 8, frame: '#2B2F3A', frameShade: '#2B2F3A', w: 5, lens: '#2B2F3A', lensOp: 0.92 })
      + lenses(L, 'shade', 8).map(l => {
        // Bright color reflected on the lower part of the lens
        const id = uid('sg');
        return `<clipPath id="${id}">${lensPath(l, '')}</clipPath><g clip-path="url(#${id})">`
          + `<ellipse fill="#454C5E" cx="${f1(l.cx)}" cy="${f1(l.cy + l.ry * 0.95)}" rx="${f1(l.rx * 1.1)}" ry="${f1(l.ry * 0.5)}"/></g>`
          + lensPath(l, `fill="none" class="line" stroke-width="5"`);
      }).join('')),
  },
  heartglasses: {
    label: 'Heart glasses', cat: 'face', tint: ['#E5484D', '#B83236', '#F7A8C4'], views: NOT_BACK,
    draw: L => one('face', glassesSvg(L, { shape: 'heart', pad: 5, frame: '#E5484D', frameShade: '#B83236', w: 6, lens: '#F7A8C4', lensOp: 0.62 })),
  },
  roundglasses: {
    label: 'Round glasses', cat: 'face', tint: ['#C9A227', '#9C7A12'], views: NOT_BACK,
    draw: L => one('face', glassesSvg(L, { shape: 'round', pad: 6, frame: '#C9A227', frameShade: '#9C7A12', w: 3.5, lens: '#E8F4FA', lensOp: 0.15 })),
  },
  monocle: {
    label: 'Monocle', cat: 'face', tint: ['#D4A73A', '#A87F1E', '#F2D27A'], views: NOT_BACK,
    draw: L => {
      const [ex, ey, rx, ry] = L.eyes[L.eyes.length - 1];
      const t = L.tilt?.[0] ?? 0;
      const l: Lens = { cx: ex, cy: ey, rx: rx + 8, ry: ry + 8, rot: t, d: ellipseD(ex, ey, rx + 8, ry + 8), far: false };
      // Chain: hangs from the bottom of the ring to the chest (avoiding the muzzle)
      const front = L.eyes.length === 2;
      const a = rimPt(l, front ? 50 : 118);
      const end: [number, number] = front ? [ex + 38, 262] : [ex - 20, 268];
      const chain = `M${P(a)} C${f1(a[0] + (front ? 18 : -14))},${f1(a[1] + 50)} ${f1(end[0] + (front ? 14 : -12))},${f1(end[1] - 40)} ${P(end)}`;
      const id = uid('mo');
      const s = `<path fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-dasharray="0 8" d="${chain}"/>`
        + `<path fill="none" stroke="#D4A73A" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 8" d="${chain}"/>`
        + `<circle fill="#D4A73A" stroke="${INK}" stroke-width="3" cx="${f1(end[0])}" cy="${f1(end[1])}" r="6"/>`
        + `<clipPath id="${id}">${lensPath(l, '')}</clipPath>` + lensPath(l, 'fill="#E8F4FA" fill-opacity=".18"')
        + `<g clip-path="url(#${id})"><path fill="#fff" opacity=".5" d="M${f1(ex - 40)},${f1(ey + 10)} L${f1(ex - 6)},${f1(ey - 40)} L${f1(ex + 6)},${f1(ey - 32)} L${f1(ex - 30)},${f1(ey + 20)} Z"/></g>`
        + lensPath(l, `fill="none" stroke="${INK}" stroke-width="14"`)
        + lensPath(l, 'fill="none" stroke="#A87F1E" stroke-width="8"')
        + `<path fill="none" stroke="#D4A73A" stroke-width="8" stroke-linecap="round" d="M${P(rimPt(l, 120))} A${f1(l.rx)},${f1(l.ry)} ${f1(t)} 1,1 ${P(rimPt(l, 340))}"/>`
        + `<path fill="none" stroke="#F2D27A" stroke-width="3" stroke-linecap="round" d="M${P(rimPt(l, 195))} A${f1(l.rx)},${f1(l.ry)} ${f1(t)} 0,1 ${P(rimPt(l, 250))}"/>`
        + `<circle fill="#F2D27A" stroke="${INK}" stroke-width="3" cx="${f1(a[0])}" cy="${f1(a[1])}" r="5"/>`;
      return one('face', s);
    },
  },
  eyepatch: {
    label: 'Eye patch', cat: 'face', tint: ['#2A2A2A', '#3E3E3E'], views: NOT_BACK,
    draw: L => {
      const [ex, ey, rx, ry] = L.eyes[0];
      const t = L.tilt?.[0] ?? 0;
      const sx = rx / 48, sy = ry / 46;
      const R = (x: number, y: number): [number, number] => {
        const r = (t * Math.PI) / 180, X = x * sx, Y = y * sy;
        return [ex + X * Math.cos(r) - Y * Math.sin(r), ey + 2 + X * Math.sin(r) + Y * Math.cos(r)];
      };
      // Large enough to cover the whole eye with its outline in every view
      const patch = 'M-52,-34 C-36,-62 36,-62 52,-34 C64,-4 44,56 0,58 C-44,56 -64,-4 -52,-34 Z';
      const tf = `translate(${f1(ex)},${f1(ey + 2)}) rotate(${t}) scale(${f1(sx)},${f1(sy)})`;
      // Strap: on the left to the back of the head (outline), on the right diagonally across the forehead over the top of the head.
      // Both run past the outline and are clipped to the head, so they end on the silhouette
      const a = R(-48, -36);
      let b = R(48, -38);
      let back: [number, number], over: [number, number];
      if (L.eyes.length === 2) { const e = edges(L.body, a[1] - 8)!; back = [e[0] - 8, a[1] - 8]; over = [262, 24]; }
      // Three-quarter / side: the patch is near the front edge, so the strap goes up from the top of the patch over the top of the head
      else if (L.q34) { back = [72, 92]; b = R(26, -54); over = [226, 6]; }
      else { back = [92, 84]; b = R(26, -54); over = [252, 8]; }
      const straps = `M${P(a)} Q${f1((a[0] + back[0]) / 2)},${f1(Math.min(a[1], back[1]) - 6)} ${P(back)} M${P(b)} Q${f1(b[0] + 18)},${f1(b[1] - 22)} ${P(over)}`;
      const id = uid('ep');
      const s = onHeadOnly(L, `<path fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" d="${straps}"/>`
        + `<path fill="none" stroke="#3E3E3E" stroke-width="4" stroke-linecap="round" d="${straps}"/>`, 3)
        + `<g transform="${tf}"><clipPath id="${id}"><path d="${patch}"/></clipPath>`
        + `<path class="line" fill="#2A2A2A" d="${patch}"/>`
        + `<g clip-path="url(#${id})"><path fill="#3E3E3E" d="M-60,-60 L60,-60 L60,-10 C30,-30 -20,-34 -60,-14 Z" opacity=".9"/></g>`
        + `<path fill="none" stroke="#555" stroke-width="2" stroke-dasharray="4 4" d="${scalePath(patch, 0, 0, 0.84, 0.84)}"/>`
        + `<path class="line" fill="none" d="${patch}"/>`
        + '<path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35" d="M-36,-42 Q-12,-52 14,-50"/></g>';
      return one('face', s);
    },
  },
  domino: {
    label: 'Domino mask', cat: 'face', tint: ['#33333A', '#202024', '#5A5A66'], views: NOT_BACK,
    draw: L => {
      const ls = lenses(L, 'oval', 0);
      const parts: string[] = [];
      const [tN] = L.tilt ?? [0, 0];
      for (const l of ls) {
        if (l.far) {
          const [x0, y0, x1, y1] = L.farEye!.box, w = (x1 - x0) / 2, h = (y1 - y0) / 2;
          const oy = y0 + h * 1.5; // do not widen much at the bottom (don't hide the nose)
          parts.push(`<path d="${scalePath(L.farEye!.d, l.cx + 3, oy, (w + 11) / w, (h + 10) / h)}"${rotAttr(l.rot, l.cx, l.cy)}/>`);
        } else {
          parts.push(`<ellipse cx="${f1(l.cx)}" cy="${f1(l.cy - 4)}" rx="${f1(l.rx + 17)}" ry="${f1(l.ry + 11)}"${rotAttr(l.rot, l.cx, l.cy)}/>`);
        }
      }
      const polyEllipse = (cx: number, cy: number, rx: number, ry: number, r: number) => {
        const a = (r * Math.PI) / 180, pts: string[] = [];
        for (let k = 0; k < 48; k++) {
          const u = (k / 48) * Math.PI * 2, x = Math.cos(u) * rx, y = Math.sin(u) * ry;
          pts.push(`${f1(cx + x * Math.cos(a) - y * Math.sin(a))},${f1(cy + x * Math.sin(a) + y * Math.cos(a))}`);
        }
        return `M${pts.join(' L')} Z`;
      };
      const holeD = ls.map(l => l.far
        ? polyRot(scalePath(L.farEye!.d, l.cx + 1, l.cy, ((L.farEye!.box[2] - L.farEye!.box[0]) / 2 - 4) / ((L.farEye!.box[2] - L.farEye!.box[0]) / 2), ((L.farEye!.box[3] - L.farEye!.box[1]) / 2 - 5) / ((L.farEye!.box[3] - L.farEye!.box[1]) / 2)), l.rot, l.cx, l.cy)
        : polyEllipse(l.cx, l.cy, l.rx - 7, l.ry - 7, l.rot));
      // Nose bridge and the outer corners
      if (ls.length === 2 && !ls[1].far) {
        parts.push('<ellipse cx="200" cy="104" rx="26" ry="22"/>');
        parts.push('<path d="M100,92 C84,80 70,70 56,62 C58,84 72,112 96,136 Z"/><path d="M300,92 C316,80 330,70 344,62 C342,84 328,112 304,136 Z"/>');
      } else {
        const n = ls[0], f = ls[1];
        const p = rimPt(n, -20), q = f ? [f.cx - (f.rx - 6), f.cy - 8] : [p[0] + 20, p[1]];
        parts.push(`<ellipse cx="${f1((p[0] + q[0]) / 2)}" cy="${f1((p[1] + q[1]) / 2 - 2)}" rx="${f1(Math.abs(q[0] - p[0]) / 2 + 14)}" ry="20"/>`);
        const b = rimPt(n, 190);
        const r = (tN * Math.PI) / 180;
        const tip = [b[0] - 36, b[1] - 34 + 0 * r];
        parts.push(`<path d="M${f1(b[0] + 8)},${f1(b[1] - 22)} C${f1(b[0] - 10)},${f1(b[1] - 30)} ${f1(tip[0] + 8)},${f1(tip[1] + 2)} ${f1(tip[0])},${f1(tip[1])} C${f1(tip[0] + 4)},${f1(tip[1] + 26)} ${f1(b[0] - 6)},${f1(b[1] + 22)} ${f1(b[0] + 10)},${f1(b[1] + 34)} Z"/>`);
      }
      const top = Math.min(...ls.map(l => l.cy)) + 16;
      const inner = `<path fill="#202024" d="M-100,${f1(top)} C100,${f1(top + 30)} 300,${f1(top + 30)} 500,${f1(top)} L500,600 L-100,600 Z"/>`
        + ls.filter(l => !l.far).map(l => {
          const a = rimPt({ ...l, rx: l.rx + 6, ry: l.ry + 3 }, 200), b = rimPt({ ...l, rx: l.rx + 6, ry: l.ry + 3 }, 255);
          return `<path fill="none" stroke="#5A5A66" stroke-width="4" stroke-linecap="round" d="M${P(a)} Q${P(rimPt({ ...l, rx: l.rx + 8, ry: l.ry + 5 }, 228))} ${P(b)}"/>`;
        }).join('')
        + '';
      return one('face', unionMask(parts, holeD, '#33333A', inner)
        + holeD.map(d => `<path class="line" fill="none" d="${d}"/>`).join(''));
    },
  },
  goggles: {
    label: 'Goggles', cat: 'face', tint: ['#7A4A2A', '#5C3720'], views: NOT_BACK,
    draw: L => {
      // The far lens first: in three-quarter and side views the big lenses overlap, and the near one must cover the far rim
      const ls = lenses(L, 'round', 7).sort((a, b) => Number(!!b.far) - Number(!!a.far));
      // Strap: around the head at eye height (drawn only inside the head)
      const near = ls.filter(l => !l.far);
      const [ex, ey] = [near[0].cx, near[0].cy];
      const yAt = (x: number) => L.eyes.length === 2 ? 104 + 0.0004 * (x - 200) ** 2 : ey - 12 + (ex - x) * 0.14;
      const w = 13;
      const bandFor = (x0: number, x1: number) => {
        const xs: number[] = [];
        for (let x = x0; x < x1; x += 6) xs.push(x);
        xs.push(x1);
        const edge = (dy: number) => xs.map(x => `${f1(x)},${f1(yAt(x) + dy)}`);
        return { edge, band: `M${edge(-w).join(' L')} L${edge(w).reverse().join(' L')} Z` };
      };
      // The strap runs from outside the lenses to the side and back of the head (not between the lenses)
      const runs = L.eyes.length === 2 ? [bandFor(-20, near[0].cx - near[0].rx + 4), bandFor(near[1].cx + near[1].rx - 4, 420)] : [bandFor(-20, ex - near[0].rx + 4)];
      const strap = runs.map(({ edge, band }) => onHeadOnly(L,
        `<path fill="#7A4A2A" d="${band}"/>`
        + `<path fill="#5C3720" d="M${edge(4).join(' L')} L${edge(w).reverse().join(' L')} Z"/>`
        + `<path fill="none" stroke="#A8744E" stroke-width="2" stroke-dasharray="5 5" d="M${edge(-w + 5).join(' L')}"/>`
        + `<path class="line" fill="none" d="M${edge(-w).join(' L')}"/><path class="line" fill="none" d="M${edge(w).join(' L')}"/>`, 3)).join('');
      const { bridges } = bridgeAndTemples(L, ls, 0);
      let s = strap + bridges.map(d => `<path fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round" d="${d}"/>`
        + `<path fill="none" stroke="#A07E2A" stroke-width="7" stroke-linecap="round" d="${d}"/>`).join('');
      // Each lens is drawn whole (glass, rim, rivets) so a nearer lens covers the one behind it
      const lensSvg = (l: Lens) => {
        const id = uid('gg'), k = l.far ? 0.6 : 1;
        return `<clipPath id="${id}">${lensPath(l, '')}</clipPath>` + lensPath(l, 'fill="#9ED8F0" fill-opacity=".42"')
          + `<g clip-path="url(#${id})"><path fill="#fff" opacity=".55" d="M${f1(l.cx - l.rx)},${f1(l.cy)} L${f1(l.cx)},${f1(l.cy - l.ry)} L${f1(l.cx + 12)},${f1(l.cy - l.ry + 6)} L${f1(l.cx - l.rx + 8)},${f1(l.cy + 14)} Z"/></g>`
          + lensPath(l, `fill="none" stroke="${INK}" stroke-width="17"`) + lensPath(l, 'fill="none" stroke="#A07E2A" stroke-width="11"')
          + `<path fill="none" stroke="#D9B445" stroke-width="5" stroke-linecap="round" d="M${P(rimPt(l, 150))} A${f1(l.rx)},${f1(l.ry)} ${f1(l.rot)} 0,1 ${P(rimPt(l, 320))}"/>`
          + [45, 135, 225, 315].map(a => { const q = rimPt(l, a); return `<circle fill="#E9D37A" stroke="${INK}" stroke-width="2" cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(2.6 * k)}"/>`; }).join('')
          + lensPath(l, `fill="none" stroke="${INK}" stroke-width="2.5"`);
      };
      // The far lens is on the other side of the face: where the near lens (with its rim) overlaps it, it is hidden
      const front = ls.filter(l => !l.far);
      for (const l of ls) {
        if (!l.far) { s += lensSvg(l); continue; }
        const m = uid('ggm');
        s += `<mask id="${m}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="600" height="700"><rect x="-100" y="-100" width="600" height="700" fill="#fff"/>`
          + front.map(n => lensPath(n, 'fill="#000" stroke="#000" stroke-width="17"')).join('') + `</mask><g mask="url(#${m})">${lensSvg(l)}</g>`;
      }
      return one('face', s);
    },
  },
  hanamegane: {
    label: 'Groucho glasses', cat: 'face', tint: ['#F2A98F', '#D9876C'], views: NOT_BACK,
    draw: L => {
      if (!L.nose) return [];
      const [nx, ny] = L.nose;
      const specs = glassesSvg(L, { shape: 'round', pad: 5, frame: '#2A2A2A', frameShade: '#2A2A2A', w: 7, lens: '#E8F4FA', lensOp: 0.15 });
      // Fake nose: a round nose that completely covers the real one
      const [cx, cy, rx, ry, rot] = L.side ? [nx + 6, ny - 2, 22, 20, -10] : L.q34 ? [nx + 2, ny - 2, 24, 22, -4] : [nx, ny - 2, 26, 23, 0];
      const id = uid('hn');
      const nose = `<g transform="translate(${f1(cx)},${f1(cy)}) rotate(${rot})"><clipPath id="${id}"><ellipse cx="0" cy="0" rx="${rx}" ry="${ry}"/></clipPath>`
        + `<ellipse class="line" fill="#F2A98F" cx="0" cy="0" rx="${rx}" ry="${ry}"/>`
        + `<g clip-path="url(#${id})"><ellipse fill="#D9876C" cx="${f1(rx * 0.35)}" cy="${f1(ry * 0.55)}" rx="${f1(rx * 0.95)}" ry="${f1(ry * 0.6)}"/></g>`
        + `<ellipse class="line" fill="none" cx="0" cy="0" rx="${rx}" ry="${ry}"/>`
        + `<ellipse fill="#fff" opacity=".75" cx="${f1(-rx * 0.35)}" cy="${f1(-ry * 0.4)}" rx="${f1(rx * 0.22)}" ry="${f1(ry * 0.16)}" transform="rotate(-25 ${f1(-rx * 0.35)} ${f1(-ry * 0.4)})"/></g>`;
      return one('face', stache(L, '#2E2A28', '#1E1B1A', 1.08) + specs + nose);
    },
  },
  mustache: {
    label: 'Mustache', cat: 'face', tint: ['#5A3E2B', '#3E2A1C'], views: NOT_BACK,
    draw: L => one('face', stache(L, '#5A3E2B', '#3E2A1C')),
  },
  mask: {
    label: 'Face mask', cat: 'face', tint: ['#FFFFFF', '#DCE3EA', '#BAC6D2'], views: NOT_BACK,
    draw: L => {
      let shape: string, pleats: string, loops: string, shadeD: string;
      if (L.side) {
        shape = 'M290,170 C304,154 332,148 354,150 C366,154 372,170 370,192 C368,216 358,234 338,238 C316,240 298,234 290,224 C284,208 284,186 290,170 Z';
        pleats = 'M294,186 C316,180 344,180 368,184 M292,204 C316,200 344,200 368,204 M294,220 C316,218 340,220 360,222';
        shadeD = 'M330,150 C352,150 370,160 372,180 L372,240 L320,240 C340,226 350,200 348,176 C346,164 340,156 330,150 Z';
        loops = 'M290,176 C262,178 240,186 226,196 M290,220 C262,214 240,204 226,198';
      } else if (L.q34) {
        shape = 'M246,174 C252,156 268,146 292,144 C312,143 330,146 338,156 C344,170 344,198 338,216 C332,232 316,240 296,240 C276,240 258,236 248,228 C240,214 240,190 246,174 Z';
        pleats = 'M248,190 C276,182 312,182 340,188 M246,208 C276,202 312,202 340,208 M252,224 C280,222 310,222 334,224';
        shadeD = 'M316,144 C334,148 346,164 346,190 L346,244 L290,244 C318,234 332,210 332,184 C332,168 326,154 316,144 Z';
        loops = 'M247,180 C226,186 208,196 194,206 M248,226 C226,220 208,212 194,207';
      } else {
        shape = 'M144,158 C160,146 184,142 200,142 C216,142 240,146 256,158 C262,178 262,206 256,224 C240,236 220,240 200,240 C180,240 160,236 144,224 C138,206 138,178 144,158 Z';
        pleats = 'M144,184 C168,176 232,176 256,184 M142,204 C168,196 232,196 258,204 M146,222 C170,216 230,216 254,222';
        shadeD = 'M236,146 C252,152 262,166 262,190 L262,244 L196,244 C230,236 248,220 248,190 C248,170 244,156 236,146 Z';
        const le = edges(L.body, 176)!;
        loops = `M144,162 C118,162 90,166 ${f1(le[0] + 3)},176 M144,222 C118,212 90,190 ${f1(le[0] + 3)},178 `
          + `M256,162 C282,162 310,166 ${f1(le[1] - 3)},176 M256,222 C282,212 310,190 ${f1(le[1] - 3)},178`;
      }
      const id = uid('mk');
      const s = `<path fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" d="${loops}"/>`
        + `<path fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" d="${loops}"/>`
        + `<clipPath id="${id}"><path d="${shape}"/></clipPath>`
        + `<path class="line" fill="#FFFFFF" d="${shape}"/>`
        + `<g clip-path="url(#${id})"><path fill="#DCE3EA" d="${shadeD}"/>`
        + `<path fill="none" stroke="#BAC6D2" stroke-width="3" stroke-linecap="round" d="${pleats}"/></g>`
        + `<path class="line" fill="none" d="${shape}"/>`;
      return one('face', s);
    },
  },
  bandaid: {
    label: 'Bandage', cat: 'face', tint: ['#EFC08F', '#D9A26E', '#F8DDBF'], views: NOT_BACK,
    draw: L => {
      const c = cheeks(L)[0];
      if (!c) return [];
      const [x, y] = L.eyes.length === 2 ? [c[0] - 16, c[1] + 12] : L.side ? [c[0] - 22, c[1] + 2] : [c[0] - 18, c[1] + 4];
      const rot = -20;
      const sx = L.side ? 0.72 : L.q34 ? 0.82 : 0.86;
      const id = uid('ba');
      const body = 'M-30,-11 L30,-11 Q41,-11 41,0 Q41,11 30,11 L-30,11 Q-41,11 -41,0 Q-41,-11 -30,-11 Z';
      const dots = [-32, -26, 26, 32].flatMap(dx => [-4, 4].map(dy => `<circle fill="#C9905C" cx="${dx}" cy="${dy}" r="1.6"/>`)).join('');
      const s = `<g transform="translate(${f1(x)},${f1(y)}) rotate(${rot}) scale(${sx},1)"><clipPath id="${id}"><path d="${body}"/></clipPath>`
        + `<path class="line" stroke-width="4" fill="#EFC08F" d="${body}"/>`
        + `<g clip-path="url(#${id})"><rect fill="#D9A26E" x="-45" y="4" width="90" height="10"/></g>`
        + '<rect fill="#F8DDBF" stroke="#C9905C" stroke-width="2" x="-12" y="-8" width="24" height="16" rx="3"/>'
        + dots
        + `<path class="line" stroke-width="4" fill="none" d="${body}"/>`
        + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6" d="M-32,-6 L-18,-6"/></g>';
      return one('face', s);
    },
  },
  cheekseal: {
    label: 'Cheek sticker', cat: 'face', tint: ['#F28CB1', '#D9668F'], views: NOT_BACK,
    draw: L => {
      const cs = cheeks(L);
      const heart = (x: number, y: number, r: number, k = 1) => `<g transform="translate(${f1(x)},${f1(y)}) rotate(-12) scale(${k},1)">`
        + sticker(heartD(0, 0, r, r * 0.92), '#F28CB1', '#D9668F', `M${f1(-r * 0.62)},${f1(-r * 0.3)} Q${f1(-r * 0.55)},${f1(-r * 0.7)} ${f1(-r * 0.2)},${f1(-r * 0.68)}`,
          `M${f1(r * 0.2)},${f1(r * 1.2)} C${f1(r * 0.6)},${f1(r * 0.6)} ${f1(r * 1.1)},${f1(r * 0.1)} ${f1(r * 1.1)},${f1(-r * 0.3)} L${f1(r * 1.3)},${f1(r * 1.3)} Z`) + '</g>';
      const star = (x: number, y: number, r: number, k = 1) => `<g transform="translate(${f1(x)},${f1(y)}) rotate(14) scale(${k},1)">`
        + sticker(STAR(r), '#F5C542', '#DDA92A', `M${f1(-r * 0.2)},${f1(-r * 0.55)} L${f1(-r * 0.08)},${f1(-r * 0.75)}`,
          `M0,0 L${f1(r)},${f1(-r * 0.3)} L${f1(r)},${f1(r)} L0,${f1(r)} Z`) + '</g>';
      if (cs.length === 2) return one('face', heart(cs[0][0] - 6, cs[0][1] + 2, 15) + star(cs[1][0] + 6, cs[1][1] + 2, 15));
      const [x, y] = cs[0];
      const k = L.side ? 0.85 : 1;
      return one('face', star(x + 18 * k, y - 12, 9, k) + heart(x - 4, y + 4, 15, k));
    },
  },
/* ---------- Go-themed face items ---------- */
  termshades: {
    label: 'Terminal shades', cat: 'face', tint: ['#2B2F3A', '#1A1D24'], views: NOT_BACK,
    draw: L => {
      const ls = lenses(L, 'shade', 8);
      let s = glassesSvg(L, { shape: 'shade', pad: 8, frame: '#2B2F3A', frameShade: '#1A1D24', w: 5, lens: '#14201A', lensOp: 0.95, glare: false });
      const front = L.eyes.length === 2;
      ls.forEach((l, i) => {
        const id = uid('ts');
        const txt = front ? (i === 0 ? '&gt;_' : 'go') : l.far ? '_' : 'go';
        const size = l.far ? 26 : front ? 30 : 32;
        const tx = l.cx + (l.far ? 2 : 0), ty = l.cy + size * 0.34;
        // Scan lines -> green text (glow -> body) -> small gloss
        const lines = [-0.6, -0.3, 0, 0.3, 0.6].map(k => `M${f1(l.cx - l.rx)},${f1(l.cy + l.ry * k)} L${f1(l.cx + l.rx)},${f1(l.cy + l.ry * k)}`).join(' ');
        const t = (attr: string) => unflip(tx, `<text x="${f1(tx)}" y="${f1(ty)}" text-anchor="middle" ${MONO} font-size="${size}" ${attr}>${txt}</text>`);
        s += `<clipPath id="${id}">${lensPath(l, '')}</clipPath><g clip-path="url(#${id})"><g${rotAttr(l.rot, l.cx, l.cy)}>`
          + `<path fill="none" stroke="#3FCF7A" stroke-width="1.5" opacity=".18" d="${lines}"/>`
          + t('fill="none" stroke="#3FCF7A" stroke-width="5" stroke-linejoin="round" opacity=".3"')
          + t('fill="#7CF0A6"')
          + `<path fill="#fff" opacity=".22" d="M${f1(l.cx - l.rx)},${f1(l.cy - l.ry * 0.2)} L${f1(l.cx - l.rx * 0.3)},${f1(l.cy - l.ry)} L${f1(l.cx - l.rx * 0.05)},${f1(l.cy - l.ry)} L${f1(l.cx - l.rx)},${f1(l.cy + l.ry * 0.15)} Z"/>`
          + '</g></g>' + lensPath(l, 'fill="none" class="line" stroke-width="5"');
      });
      return one('face', s);
    },
  },
  visor: {
    label: 'Gaming visor', cat: 'face', tint: ['#00ADD8', '#0B6E8C', '#5DC9E2'], views: NOT_BACK,
    draw: L => {
      // Visor shape (a single piece covering both eyes), rotation center, strap root
      let shape: string, rot = 0, rc: [number, number] = [200, 110], ends: [number, number][];
      if (L.side) {
        shape = 'M194,112 C194,80 226,66 266,66 C304,66 336,70 344,94 C350,118 346,142 334,152 C322,160 310,170 292,180 C262,194 214,188 198,162 C192,148 192,128 194,112 Z';
        rot = -6; rc = [270, 124]; ends = [[196, 112]];
      } else if (L.q34) {
        shape = 'M158,104 C158,74 196,62 246,62 C290,62 328,64 338,86 C344,108 340,136 326,148 C314,156 304,148 292,150 C276,154 266,170 246,178 C214,188 170,176 162,148 C158,136 156,118 158,104 Z';
        rot = -6; rc = [246, 120]; ends = [[160, 104]];
      } else {
        shape = 'M82,96 C80,70 132,62 200,62 C268,62 320,70 318,96 C318,132 302,160 266,162 C238,164 222,146 200,146 C178,146 162,164 134,162 C98,160 82,132 82,96 Z';
        ends = [[84, 100], [316, 100]];
      }
      const tf = rotAttr(rot, rc[0], rc[1]);
      // Strap: from the root to the head outline (back)
      const straps = ends.map(([x, y]) => {
        const yy = y - 4, e = edges(L.body, yy)!;
        const tx = x < 200 || L.eyes.length === 1 ? e[0] + 2 : e[1] - 2;
        return `M${f1(x)},${f1(y)} L${f1(tx)},${f1(yy)}`;
      }).join(' ');
      const id = uid('vz');
      const s = `<path fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round" d="${straps}"/>`
        + `<path fill="none" stroke="#2E3036" stroke-width="10" stroke-linecap="round" d="${straps}"/>`
        + `<path fill="none" stroke="#4A4D55" stroke-width="2" stroke-linecap="round" d="${straps}"/>`
        + `<g${tf}><clipPath id="${id}"><path d="${shape}"/></clipPath>`
        + `<path fill="${INK}" stroke="${INK}" stroke-width="14" ${ATTR_ROUND} d="${shape}"/>`
        + `<path fill="#2E3036" stroke="#2E3036" stroke-width="5" ${ATTR_ROUND} d="${shape}"/>`
        + `<g clip-path="url(#${id})"><path fill="#00ADD8" opacity=".78" d="${shape}"/>`
        // Shade at the lower right, glowing line, gloss at the upper left
        + `<path fill="#0B6E8C" opacity=".85" d="M-50,${f1(rc[1] + 20)} C100,${f1(rc[1] + 50)} 260,${f1(rc[1] + 30)} 450,${f1(rc[1] - 40)} L450,400 L-50,400 Z"/>`
        + `<path fill="none" stroke="#5DC9E2" stroke-width="5" stroke-linecap="round" d="M-50,${f1(rc[1] + 6)} C100,${f1(rc[1] + 30)} 260,${f1(rc[1] + 12)} 450,${f1(rc[1] - 56)}"/>`
        + `<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7" d="M-50,${f1(rc[1] + 6)} C100,${f1(rc[1] + 30)} 260,${f1(rc[1] + 12)} 450,${f1(rc[1] - 56)}"/>`
        + `<path fill="#fff" opacity=".38" d="M${f1(rc[0] - 120)},${f1(rc[1] - 8)} L${f1(rc[0] - 70)},${f1(rc[1] - 60)} L${f1(rc[0] - 48)},${f1(rc[1] - 60)} L${f1(rc[0] - 104)},${f1(rc[1] + 4)} Z"/>`
        + `<path fill="#fff" opacity=".25" d="M${f1(rc[0] - 92)},${f1(rc[1] + 10)} L${f1(rc[0] - 34)},${f1(rc[1] - 60)} L${f1(rc[0] - 24)},${f1(rc[1] - 60)} L${f1(rc[0] - 82)},${f1(rc[1] + 14)} Z"/></g>`
        + `<path fill="none" stroke="${INK}" stroke-width="3" ${ATTR_ROUND} d="${shape}"/></g>`;
      return one('face', s);
    },
  },
  pixelshades: {
    label: 'Pixel shades', cat: 'face', tint: ['#2B2F3A', '#1A1D24'], views: NOT_BACK,
    draw: L => {
      const p = 14;
      const cells: [number, number][] = [], shine: [number, number][] = [];
      let rot = 0, rc: [number, number] = [200, 110], pw = p;
      /** Outline of an eye (ellipse with its tilt, widened by its outline stroke), in the rotated frame of the shades */
      const eyePts = (cx: number, cy: number, rx: number, ry: number, t: number): [number, number][] => {
        const pts: [number, number][] = [];
        const a = (t * Math.PI) / 180, b = (-rot * Math.PI) / 180;
        for (let k = 0; k < 96; k++) {
          const u = (k / 96) * Math.PI * 2, x = Math.cos(u) * (rx + 3), y = Math.sin(u) * (ry + 3);
          const X = cx + x * Math.cos(a) - y * Math.sin(a), Y = cy + x * Math.sin(a) + y * Math.cos(a);
          pts.push([rc[0] + (X - rc[0]) * Math.cos(b) - (Y - rc[1]) * Math.sin(b), rc[1] + (X - rc[0]) * Math.sin(b) + (Y - rc[1]) * Math.cos(b)]);
        }
        return pts;
      };
      /**
       * Single stepped lens of n columns from (x0, y0) that covers the eye: the upper rows are full width, then each row keeps only
       * the columns the eye reaches (the black rim, 5 wide, covers the rest), and the lens stops right below the eye (never on the snout).
       * keepIn = never trim the inner (left) column
       */
      const lens = (x0: number, y0: number, n: number, eye: [number, number][], hi: boolean, w = p, keepIn = false) => {
        const midY = (Math.min(...eye.map(q => q[1])) + Math.max(...eye.map(q => q[1]))) / 2, maxY = Math.max(...eye.map(q => q[1]));
        for (let r = 0, y = y0; y + 4 < maxY; r++, y += p) {
          let a = 0, b = n - 1;
          if (y > midY - p) {
            const xs = eye.filter(q => q[1] >= y && q[1] <= y + p + 5).map(q => q[0]);
            if (!xs.length) break;
            a = keepIn ? 0 : Math.max(0, Math.floor((Math.min(...xs) + 4 - x0) / w));
            b = Math.min(n - 1, Math.ceil((Math.max(...xs) - 4 - x0) / w) - 1);
          }
          for (let c = a; c <= b; c++) cells.push([x0 + c * w, y]);
        }
        if (hi) shine.push([x0 + 1 * w, y0 + 1 * p], [x0 + 2 * w, y0 + 2 * p], [x0 + 3 * w, y0 + 1 * p]);
      };
      const bar = (xa: number, xb: number, y: number, w = p) => { for (let x = xa; x < xb - 0.5; x += w) cells.push([x, y]); };
      if (L.eyes.length === 2) {
        const y0 = 70;
        const e = edges(L.body, y0 + p / 2)!;
        for (const [ex, ey, rx, ry] of L.eyes) lens(ex < 200 ? 96 : 208, y0, 7, eyePts(ex, ey, rx, ry, 0), true);
        bar(e[0] + 4, 96, y0); bar(194, 208, y0); bar(306, e[1] - 4, y0);
      } else {
        const [ex, ey, rx, ry] = L.eyes[0];
        const [tN, tF] = L.tilt ?? [0, 0];
        const F = L.farEye!.box;
        rot = tN * 0.6; rc = [ex, ey];
        const near = eyePts(ex, ey, rx, ry, tN);
        const far = eyePts((F[0] + F[2]) / 2, (F[1] + F[3]) / 2, (F[2] - F[0]) / 2, (F[3] - F[1]) / 2, tF);
        const y0 = Math.min(ey - 50, Math.min(...near.map(q => q[1])) + 3), x0 = ex - rx;
        lens(x0, y0, 7, near, true);
        const fx = Math.max(x0 + 7 * p + 2, F[0] + 2);
        pw = (F[2] + 4 - fx) / 4;
        // The far lens keeps its inner column so it joins the near lens without a gap
        lens(fx, Math.min(y0 + 2, Math.min(...far.map(q => q[1])) + 3), 4, far, false, pw, true);
        bar(x0 + 7 * p, fx + 0.5, y0);
        const e = edges(L.body, y0 + p / 2)!;
        bar(Math.max(L.ears[0][0] + 14, e[0] + 4), x0, y0);
      }
      const sq = (x: number, y: number, w: number, attr: string) => `<rect ${attr} x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${p}"/>`;
      const wOf = (x: number) => (L.eyes.length === 1 && x >= (L.farEye?.box[0] ?? 999) - 2 ? pw : p);
      const s = `<g${rotAttr(rot, rc[0], rc[1])}>`
        + cells.map(([x, y]) => sq(x - 0.5, y - 0.5, wOf(x) + 1, `fill="${INK}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"`)).join('')
        + cells.map(([x, y]) => sq(x - 0.5, y - 0.5, wOf(x) + 1, 'fill="#2B2F3A"')).join('')
        // Bottom rows darker (shade)
        + cells.filter(([, y]) => y >= Math.max(...cells.map(c => c[1])) - p).map(([x, y]) => sq(x - 0.5, y - 0.5, wOf(x) + 1, 'fill="#1A1D24"')).join('')
        + shine.map(([x, y]) => sq(x, y, p, 'fill="#fff" opacity=".85"')).join('')
        + '</g>';
      return one('face', s);
    },
  },
  gocheek: {
    label: 'GO on cheek', cat: 'face', tint: ['#CE3262', '#9E2048', '#F28AA8'], views: NOT_BACK,
    draw: L => {
      const cs = cheeks(L);
      // out = direction of the speed lines (-1 = left, +1 = right). Both flow toward the outside of the face so they stay off the muzzle
      const paint = (x: number, y: number, k: number, rot: number, out = -1) => {
        // Speed lines + slanted "GO" (painted look: the shade color offset to the lower right underneath)
        const speed = out < 0 ? 'M-34,-6 L-26,-6 M-38,2 L-28,2 M-34,10 L-28,10' : 'M50,-6 L42,-6 M54,2 L44,2 M50,10 L44,10';
        const t = (dx: number, dy: number, fill: string, extra = '') =>
          `<text x="${f1(dx)}" y="${f1(9 + dy)}" text-anchor="middle" ${FONT} font-style="italic" font-size="26" fill="${fill}" ${extra}>GO</text>`;
        const g = `<path fill="none" stroke="#9E2048" stroke-width="4" stroke-linecap="round" transform="translate(1.5,1.5)" d="${speed}"/>`
          + `<path fill="none" stroke="#CE3262" stroke-width="4" stroke-linecap="round" d="${speed}"/>`
          + t(9.5, 1.5, '#9E2048') + t(8, 0, '#CE3262')
          + t(8, 0, 'none', 'stroke="#F28AA8" stroke-width="1" opacity=".9"');
        return `<g transform="translate(${f1(x)},${f1(y)}) rotate(${rot}) scale(${f1(k)},1)">${unflip(0, g)}</g>`;
      };
      // Placed toward the outer side of the cheek, slightly up (clear of the mouth, nose and muzzle)
      if (cs.length === 2) return one('face', paint(cs[0][0] - 28, cs[0][1] + 4, 0.78, -8) + paint(cs[1][0] + 12, cs[1][1] + 4, 0.78, -8, 1));
      const [x, y] = cs[0];
      return one('face', paint(x - 28, y + 4, L.side ? 0.7 : 0.78, -10));
    },
  },
  duckbill: {
    label: 'Duck bill', cat: 'face', tint: ['#F5A23A', '#D9822A', '#FBC97A'], views: NOT_BACK,
    draw: L => {
      let upper: string, lower: string, nostrils: [number, number][], shadeD: string, hi: string, ends: [number, number][];
      if (L.side) {
        upper = 'M276,174 C278,150 312,144 342,148 C368,152 392,162 396,178 C398,192 372,202 336,202 C300,204 276,196 276,174 Z';
        lower = 'M284,192 C290,218 332,224 356,218 C374,214 384,204 386,194 Z';
        nostrils = [[360, 162]];
        shadeD = 'M290,186 C320,194 370,192 398,178 L400,210 L280,210 Z';
        hi = 'M298,164 Q316,152 340,154';
        ends = [[282, 194]];
      } else if (L.q34) {
        upper = 'M244,170 C246,150 274,144 302,146 C332,148 356,158 362,174 C364,190 340,198 302,200 C270,202 244,194 244,170 Z';
        lower = 'M250,190 C254,222 290,230 320,224 C338,220 348,206 350,194 Z';
        nostrils = [[318, 160], [340, 166]];
        shadeD = 'M250,186 C290,196 340,192 364,176 L366,210 L240,210 Z';
        hi = 'M258,164 Q276,152 300,154';
        ends = [[248, 190]];
      } else {
        upper = 'M134,178 C134,154 170,146 200,146 C230,146 266,154 266,178 C266,198 236,206 200,206 C164,206 134,198 134,178 Z';
        lower = 'M148,196 C152,222 180,232 200,232 C220,232 248,222 252,196 Z';
        nostrils = [[186, 162], [214, 162]];
        shadeD = 'M134,184 C160,200 240,200 266,184 L270,214 L130,214';
        hi = 'M148,166 Q160,152 182,150';
        ends = [[136, 174], [264, 174]];
      }
      // Strap to the back of the head (three-quarter / side: below the eye, so it never crosses the eye outline)
      const straps = ends.map(([x, y]) => {
        const yy = L.eyes.length === 2 ? y - 14 : y + 4, e = edges(L.body, yy)!;
        const tx = x < 200 || L.eyes.length === 1 ? e[0] + 2 : e[1] - 2;
        return `M${f1(x)},${f1(y)} Q${f1((x + tx) / 2)},${f1(yy + 2)} ${f1(tx)},${f1(yy)}`;
      }).join(' ');
      const id = uid('db');
      const s = `<path fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" d="${straps}"/>`
        + `<path fill="none" stroke="#F5F0E6" stroke-width="2.5" stroke-linecap="round" d="${straps}"/>`
        + `<path class="line" fill="#D9822A" d="${lower}"/>`
        + `<clipPath id="${id}"><path d="${upper}"/></clipPath>`
        + `<path class="line" fill="#F5A23A" d="${upper}"/>`
        + `<g clip-path="url(#${id})"><path fill="#D9822A" d="${shadeD}"/></g>`
        + `<path class="line" fill="none" d="${upper}"/>`
        + nostrils.map(([x, y]) => `<ellipse fill="${INK}" cx="${x}" cy="${y}" rx="4" ry="2.6" transform="rotate(-8 ${x} ${y})"/>`).join('')
        + `<path fill="none" stroke="#FBC97A" stroke-width="5" stroke-linecap="round" d="${hi}"/>`
        + `<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7" d="${hi}"/>`;
      return one('face', s);
    },
  },
};

const FONT = 'font-family="Arial Black, Arial, sans-serif" font-weight="900"';
const MONO = 'font-family="Menlo, Consolas, \'DejaVu Sans Mono\', monospace" font-weight="700"';

/** Rotate a point-list path (M / C / L / Z, absolute coordinates) */
function polyRot(d: string, r: number, x: number, y: number) {
  if (!r) return d;
  const a = (r * Math.PI) / 180;
  const nums = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  let k = 0;
  return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, () => {
    const px = nums[k++] - x, py = nums[k++] - y;
    return `${f1(x + px * Math.cos(a) - py * Math.sin(a))},${f1(y + px * Math.sin(a) + py * Math.cos(a))}`;
  });
}
