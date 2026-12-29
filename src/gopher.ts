// Drawing of the gopher itself (the source of truth for shape values).
// The coordinate system is the gopher coordinates in docs/gopher-design.md (viewBox 0 0 400 500, center line x = 200, body bottom y = 462).
// When changing shape values, update the values in docs/gopher-design.md to match.
import { CAT_ANCHOR, ITEMS, sortItems, type View } from './items';
import { BODY_34, BODY_FRONT, BODY_SIDE, BODY_SIT, edges, polyline, top } from './body';
import { TEAR, ctx, f1, heart, star, uid } from './shapes';
import { moveTransform, type Move } from './svg';

export type { View };

/* ---------- Body shape (body.ts) ---------- */

// Hand: a round paddle shape plus one finger line. The origin is the root at the body; it extends in the -x direction
// The root is not tapered: it keeps the same thickness, extends slightly into the body, and is rounded (hidden behind the body).
// Even so, the root looks pointed when the arm is raised or lowered, so armWebs() adds flesh outside the corner
const ARM = 'M6,-15 C-10,-17 -28,-12 -36,-1 C-42,8 -38,18 -29,18 C-20,18 -10,16 0,15 C8,14 15,12 17,4 C19,-5 14,-15 6,-15 Z';
const ARM_CREASE = 'M-33,9 Q-27,8 -24,2';
const ARM_REST = -15;
const ARM_SCALE = 1.2;
/** x of the palm center (the rounded tip of ARM) */
const PALM_X = -31;

/**
 * Arm made longer by a factor of len without scaling it: the hand keeps its size and the outline its width.
 * The root end (x ≥ 0) stays put, the hand end (x ≤ -24) slides outward as a whole, and the part in between stretches.
 * The slide is chosen so the palm center ends up where a uniform scale by len would put it (held items stay in place)
 */
const armShapes = new Map<number, { d: string; crease: string; pts: [number, number][]; palm: number }>();
function armShape(len: number) {
  let a = armShapes.get(len);
  if (!a) {
    const shift = -PALM_X * (len - 1);
    const sx = (x: number) => x - shift * Math.min(1, Math.max(0, -x / 24));
    const map = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${f1(sx(Number(x)))},${y}`);
    const d = map(ARM);
    a = { d, crease: map(ARM_CREASE), pts: polyline(d), palm: sx(PALM_X) };
    armShapes.set(len, a);
  }
  return a;
}
const MUZZLE = 'M0,-11 C9,-11 24,-21 37,-14 C49,-7 49,10 38,16 C27,22 9,14 0,14 '
  + 'C-9,14 -27,22 -38,16 C-49,10 -49,-7 -37,-14 C-24,-21 -9,-11 0,-11 Z';
// Muzzle (three-quarter): the near bulge is large; the far bulge shrinks with depth
const MUZZLE_34 = 'M0,-11 C7,-12 17,-19 27,-14 C36,-9 36,8 28,13 C20,18 7,13 0,13 '
  + 'C-9,13 -26,21 -37,15 C-48,9 -48,-7 -36,-14 C-24,-20 -9,-11 0,-11 Z';
const MUZZLE_SIDE = 'M-30,-6 C-26,-20 6,-24 28,-16 C44,-10 47,10 31,18 C12,26 -20,22 -28,10 C-32,4 -32,-2 -30,-6 Z';
const NOSE = 'M0,-12 C14,-12 21,-7 21,0 C21,8 10,12 0,12 C-10,12 -21,8 -21,0 C-21,-7 -14,-12 0,-12 Z';

function tooth(x: number, top: number, w: number, h: number) {
  const r = 6;
  return `<path class="white line" d="M${x},${top} L${x},${top + h - r} Q${x},${top + h} ${x + r},${top + h} L${x + w - r},${top + h} `
    + `Q${x + w},${top + h} ${x + w},${top + h - r} L${x + w},${top} Z"/>`;
}

/** Two front teeth: drawn as one white shape, split into two by a thin center line */
function teeth(cx: number, top: number, w: number, h: number) {
  const r = 7, ri = 3.5, b = top + h;
  return `<path class="white line" d="M${cx - w},${top} L${cx - w},${b - r} Q${cx - w},${b} ${cx - w + r},${b} `
    + `L${cx - ri},${b} Q${cx},${b} ${cx},${b - ri} Q${cx},${b} ${cx + ri},${b} L${cx + w - r},${b} `
    + `Q${cx + w},${b} ${cx + w},${b - r} L${cx + w},${top} Z"/>`
    + `<path class="thin" d="M${cx},${top} L${cx},${b - ri}"/>`;
}

/** Three-quarter front teeth: the near tooth is full width; the far tooth looks narrower with depth */
function teeth34(cx: number, top: number, wl: number, wr: number, h: number) {
  const r = 6, ri = 3, b = top + h;
  return `<path class="white line" d="M${cx - wl},${top} L${cx - wl},${b - r} Q${cx - wl},${b} ${cx - wl + r},${b} `
    + `L${cx - ri},${b} Q${cx},${b} ${cx},${b - ri} Q${cx},${b} ${cx + ri},${b} L${cx + wr - r},${b} `
    + `Q${cx + wr},${b} ${cx + wr},${b - r} L${cx + wr},${top} Z"/>`
    + `<path class="thin" d="M${cx},${top} L${cx},${b - ri}"/>`;
}

const FOOT_RX = 30, FOOT_RY = 15;

function foot(x: number, y: number, rot: number, tip: number) {
  return `<g transform="translate(${x},${y}) rotate(${rot})">`
    + `<ellipse class="skin line" rx="${FOOT_RX}" ry="${FOOT_RY}"/>`
    + (tip ? `<path class="thin" d="M${tip * (FOOT_RX - 3)},2 Q${tip * 20},1 ${tip * 12},-2"/>` : '')
    + '</g>';
}

/** Body outline the arm roots are matched to (set per view by draw(); gopher coordinates, standing pose) */
let armBody: string | null = null;

/** len = arm length factor (1 = normal). It lengthens the arm only; the hand and the outline keep their size */
function arm(x: number, y: number, mirror = false, rot = ARM_REST, len = 1) {
  const a = armShape(len), k = ARM_SCALE, sx = mirror ? -k : k;
  return `<g transform="translate(${f1(x)},${f1(y)}) scale(${sx},${k}) rotate(${rot})">`
    + `<path class="skin line" d="${a.d}"/><path class="thin" d="${a.crease}"/></g>`
    + armWebs(a.pts, x, y, sx, k, rot);
}

/** Position of the center of the arm's hand (the rounded tip of ARM at (PALM_X, 4)). The point where held items are held */
function palmAt(x: number, y: number, mirror: boolean, rot: number, len = 1): [number, number] {
  const k = ARM_SCALE, sx = mirror ? -k : k, px = armShape(len).palm;
  const r = (rot * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
  return [x + sx * (c * px - sn * 4), y + k * (sn * px + c * 4)];
}

/**
 * When the arm is raised or lowered, the straight edge of the arm crosses the body outline at an angle, and the root looks like a sharp corner.
 * Add a little flesh outside the corner (armpit / shoulder) so the arm edge joins the body outline smoothly (the arm is not made thinner).
 * Drawn behind the body, like the arm
 */
function armWebs(armPts: [number, number][], x: number, y: number, sx: number, sy: number, rot: number): string {
  if (!armBody) return '';
  const r = (rot * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
  // Arm outline as a polyline in gopher coordinates (in the order translate, scale, rotate)
  const pts = armPts.map(([px, py]) => [x + sx * (c * px - sn * py), y + sy * (sn * px + c * py)] as [number, number]);
  const side = x < 200 ? 0 : 1; // which outline (left or right)
  const inward = side === 0 ? 1 : -1; // x direction pointing into the body
  const edgeX = (yy: number) => edges(armBody!, yy)?.[side] ?? NaN;
  const outside = ([px, py]: [number, number]) => (side === 0 ? px < edgeX(py) : px > edgeX(py));
  const mid = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
  const k = Math.abs(sy), n = pts.length, d = 16 * k;
  const P = (p: [number, number]) => `${f1(p[0])},${f1(p[1])}`;
  const res: string[] = [];
  for (let i = 0; i < n; i++) {
    for (const dir of [1, -1]) {
      // Point C where the outline goes from inside the body to outside (dir = direction of travel along the outline)
      const C = pts[(i + dir + n) % n];
      if (outside(pts[i]) || !outside(C)) continue;
      // Point A on the outline, d further outward (also remember the outline points from C to A)
      const path: [number, number][] = [C];
      let j = (i + dir + n) % n, A = C;
      for (let s = 0; s < n; s++) {
        j = (j + dir + n) % n;
        A = pts[j];
        path.push(A);
        if (Math.hypot(A[0] - C[0], A[1] - C[1]) >= d) break;
      }
      const ax = A[0] - C[0], ay = A[1] - C[1], al = Math.hypot(ax, ay) || 1;
      // Direction of the body outline that goes into the arm (up or down). Fix only when the angle with the arm edge is sharp
      const into = (mid[1] - C[1]) > 0 ? 1 : -1;
      const ie = [edgeX(C[1] + into * 4) - C[0], into * 4];
      const cos = (ie[0] * ax + ie[1] * ay) / (Math.hypot(ie[0], ie[1]) * al);
      if (!(cos > 0.34)) continue; // if wider than 70°, the corner is not noticeable
      // Point B on the body outline going the opposite way (outside the arm), tucked well under the body. The outline here is the
      // unbent body: in bent poses (gaze, dance) the real edge shifts a little, and an end right on the edge would stick out as a stub
      const by = C[1] - into * d * 0.9;
      const B: [number, number] = [edgeX(by) + inward * 8, by];
      if (!Number.isFinite(B[0])) continue;
      // Leave A along the arm edge (its tangent there, not the chord to C: near the rounded root the edge curves, and a chord
      // would cross the arm outline and leave a dark lump), and arrive at B along the body outline (second control point at C)
      const T = path[Math.max(0, path.length - 4)];
      const tx = T[0] - A[0], ty = T[1] - A[1], tl = Math.hypot(tx, ty) || 1, h = al * 0.55;
      const c1: [number, number] = [A[0] + (tx / tl) * h, A[1] + (ty / tl) * h];
      const curve = `M${P(A)} C${P(c1)} ${P(C)} ${P(B)}`;
      // Fill: enclosed by the new curve and the arm edge from C to A (following the outline points, shifted inward to also cover the inner half of the stroke)
      const ox = mid[0] - C[0], oy = mid[1] - C[1], ol = Math.hypot(ox, oy) || 1;
      // The inward shift is maximal at C and 0 at A (so it joins the arm edge beyond A without a step)
      const inn = (p: [number, number], w: number) => P([p[0] + (ox / ol) * 4 * k * w, p[1] + (oy / ol) * 4 * k * w]);
      const m = path.length - 1;
      const back = path.map((p, q) => inn(p, 1 - q / m)).join(' L');
      res.push(`<path class="skin" stroke="none" d="${curve} L${P([C[0] + inward * 3, C[1]])} L${back} Z"/>`
        + `<path class="line" fill="none" stroke-width="${f1(5 * k)}" d="${curve}"/>`);
    }
  }
  return res.join('');
}

/* ---------- Views ---------- */
/** Eyes: [cx, cy, rx, ry, side] (side = -1 left eye / +1 right eye) */
export type Eye = [number, number, number, number, number];
export interface ViewLayout {
  view: View;
  body: string;
  /** Head: center x, top y, and half-width at brow height (y=100). Hats and head decorations are fitted to this */
  head: { cx: number; top: number; hw: number };
  /** Center of the neck line (below the teeth). Collars and neckwear are fitted to this */
  neck: { cx: number; y: number };
  /** Arm root on the held-item side (right) */
  hand: [number, number];
  ears: [number, number, number, string][];
  eyes: Eye[];
  farEye?: FarEye;
  muzzle: [number, number, number] | null;
  nose?: [number, number];
  side?: boolean;
  /** Three-quarter: the muzzle uses the angled shape (the far eye is drawn thin near the front edge of the face via farEye) */
  q34?: boolean;
  /** Cheek blush position (omitted = computed as in the front view) */
  cheeks?: [number, number][];
  /** Center x and horizontal compression of the chest front (where clothing decorations go) */
  chest: [number, number];
  /** Center x and horizontal compression of things hanging down the back (cape, hood) */
  drape: [number, number];
  arms: [number, number, boolean, number][];
  nearArm?: [number, number];
  feet: [number, number, number][];
  tail?: [number, number];
  cx: number;
  /** Three-quarter / side: eye tilt [near, far] (degrees). The top of the eye tilts toward the back of the head, following the front edge of the head curving back at the top */
  tilt?: [number, number];
}

/**
 * Far eye: an eye narrowed by depth. Drawn on top of the face (near the front edge); only its outer rim slightly pushes out the face silhouette.
 * Not an ellipse but an egg shape: flat on the inner side (toward the face center) and round on the outer side. The pupil sits toward the outside (front edge) (per the model sheet).
 *   d: shape of the eye white / box: bounding box [x0,y0,x1,y1] / rim: pupil position [x, y, tilt]
 */
export interface FarEye {
  d: string;
  box: [number, number, number, number];
  rim: { fwd: [number, number, number]; up: [number, number, number]; down: [number, number, number] };
}
const FAR_34: FarEye = {
  d: 'M293,67 C316,63 332,85 332,111 C332,137 321,159 300,159 C279,159 270,137 270,112 C270,87 277,69 293,67 Z',
  box: [270, 65, 332, 159],
  rim: { fwd: [323, 113, 90], up: [304, 80, 20], down: [318, 138, 105] },
};
const FAR_SIDE: FarEye = {
  d: 'M310,74 C328,76 339,97 338,119 C336,137 321,156 308,154 C300,149 296,130 297,111 C297,93 300,76 310,74 Z',
  box: [296, 74, 339, 156],
  rim: { fwd: [328, 117, 90], up: [318, 88, 45], down: [326, 140, 108] },
};

type RawLayout = Omit<ViewLayout, 'view' | 'head' | 'neck' | 'hand'>;
const layoutCache = new Map<View, ViewLayout>();
export function viewLayout(view: View): ViewLayout {
  let L = layoutCache.get(view);
  if (!L) {
    const raw = rawLayout(view);
    const [xl, xr] = edges(raw.body, 100)!;
    const arm = raw.arms[raw.arms.length - 1];
    L = {
      ...raw, view,
      head: { cx: Math.round((xl + xr) / 2), top: Math.round(top(raw.body)[1]), hw: Math.round((xr - xl) / 2) },
      neck: { cx: raw.chest[0], y: 232 },
      hand: [arm[0], arm[1]],
    };
    layoutCache.set(view, L);
  }
  return L;
}

function rawLayout(view: View): RawLayout {
  switch (view) {
    case 'three-quarter':
      return {
        body: BODY_34,
        // The ear on the back side shows its inner part; the far ear peeks out small, forward on the top of the head
        ears: [[100, 64, 25, 'face'], [278, 46, 18, 'back']],
        // The near eye is large, mid-face. The far eye is hidden behind the head and only partly peeks past the front silhouette (per the model sheet)
        eyes: [[214, 122, 49, 54, -1]], tilt: [-8, -14],
        farEye: FAR_34,
        muzzle: [292, 180, 0.92], nose: [296, 160], q34: true,
        cheeks: [[222, 188]],
        // The near arm wraps around the front of the body, so it becomes a small ellipse on the body
        arms: [[324, 280, true, 1]], nearArm: [178, 304],
        feet: [[166, 462, 10], [272, 460, 24]],
        cx: 240, chest: [240, 0.82], drape: [184, 0.94],
      };
    case 'side':
      return {
        body: BODY_SIDE,
        // Ears: the ear on the back of the head has the inner mark; the ear on top of the head is small and plain
        ears: [[124, 68, 23, 'side'], [226, 42, 16, 'back']],
        eyes: [[248, 128, 50, 56, 1]], tilt: [-8, -16], // near eye: large, toward the front of the head
        farEye: FAR_SIDE, // far eye: thin crescent near the front edge
        muzzle: [312, 182, 1], nose: [346, 168], side: true,
        cheeks: [[252, 196]],
        arms: [[316, 266, true, 1]], nearArm: [226, 310],
        feet: [[176, 462, 6], [258, 462, 8]],
        tail: [68, 410],
        cx: 284, chest: [290, 0.42], drape: [150, 0.72],
      };
    case 'back':
      return {
        body: BODY_FRONT,
        ears: [[84, 84, 26, 'back'], [316, 84, 26, 'back']],
        eyes: [], muzzle: null,
        arms: [[72, 278, false, 1], [328, 278, true, 1]],
        feet: [[134, 458, -30], [266, 458, 30]],
        tail: [200, 430],
        cx: 200, chest: [200, 1], drape: [200, 1],
      };
    default:
      return {
        body: BODY_FRONT,
        ears: [[84, 84, 26, 'in'], [316, 84, 26, 'in']],
        eyes: [[144, 116, 48, 46, -1], [256, 116, 48, 46, 1]],
        muzzle: [200, 182, 1], nose: [200, 160],
        arms: [[72, 278, false, 1], [328, 278, true, 1]],
        feet: [[134, 458, -30], [266, 458, 30]],
        cx: 200, chest: [200, 1], drape: [200, 1],
      };
  }
}

/* ---------- Face ---------- */
/** Draws one eye. Emotion is expressed only by the eye shape (no eyebrows or mouth) */
function eye(cx: number, cy: number, rx: number, ry: number, side: number, expr: string, out: boolean): string {
  const look = out ? side : 1; // front / three-quarter look outward; side looks forward
  const inw = out ? -side : 1; // inward (toward the nose); forward in the side view
  const clip = uid('eye');
  const white = (rx_ = rx, ry_ = ry) => `<ellipse class="white line" cx="${cx}" cy="${cy}" rx="${f1(rx_)}" ry="${f1(ry_)}"/>`;
  const pupil = (dx: number, dy: number, r = 13) => {
    const px = cx + dx, py = cy + dy;
    // The highlight is always at the lower right (even when flipped)
    return `<circle class="ink" cx="${f1(px)}" cy="${f1(py)}" r="${r}"/>`
      + `<circle class="white" cx="${f1(px + (ctx.flip ? -1 : 1) * r * 0.36)}" cy="${f1(py + r * 0.3)}" r="${f1(r * 0.3)}"/>`;
  };
  const outline = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" class="line"/>`;
  const clipDef = (id: string) => `<clipPath id="${id}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>`;
  const lid = (yl: number, yr: number) => {
    const top = cy - ry - 10;
    const pts = `${cx - rx - 8},${top} ${cx + rx + 8},${top} ${cx + rx + 8},${f1(yr)} ${cx - rx - 8},${f1(yl)}`;
    return clipDef(clip) + `<g clip-path="url(#${clip})"><polygon class="body line" points="${pts}"/></g>` + outline;
  };
  // Lower eyelid: a curve pushed up by the cheek (smug)
  const lowlid = (yEdge: number, yMid: number) => {
    const c2 = clip + 'b', bot = cy + ry + 10;
    const d = `M${cx - rx - 8},${bot} L${cx - rx - 8},${f1(yEdge)} Q${cx},${f1(yMid)} ${cx + rx + 8},${f1(yEdge)} L${cx + rx + 8},${bot} Z`;
    return clipDef(c2) + `<g clip-path="url(#${c2})"><path class="body line" d="${d}"/></g>` + outline;
  };
  const closed = (up = true) => {
    const k = up ? -32 : 22;
    return `<path class="thick" d="M${f1(cx - rx * 0.7)},${cy + 6} Q${cx},${cy + k} ${f1(cx + rx * 0.7)},${cy + 6}"/>`;
  };
  const water = () => clipDef(clip + 'w')
    + `<g clip-path="url(#${clip}w)"><path fill="${TEAR}" opacity=".55" `
    + `d="M${cx - rx},${f1(cy + ry * 0.35)} Q${cx},${f1(cy + ry * 0.55)} ${cx + rx},${f1(cy + ry * 0.35)} L${cx + rx},${cy + ry} L${cx - rx},${cy + ry} Z"/></g>`
    + outline;
  const lids = (outer: number, inner: number) => (side < 0 ? [outer, inner] : [inner, outer]) as [number, number];

  switch (expr) {
    case 'normal': return white() + pupil(look * rx * 0.42, 2, 14);
    case 'happy': return closed(true);
    case 'surprised': return white(rx * 1.06, ry * 1.08) + pupil(0, 0, 8);
    case 'sleepy': return white() + pupil(look * 8, ry * 0.45, 12) + lid(cy - 4, cy - 4);
    case 'sad': return white() + pupil(inw * 8, ry * 0.4, 13) + lid(...lids(cy - ry * 0.25, cy - ry * 0.75));
    case 'angry': return white() + pupil(inw * 10, 10, 13) + lid(...lids(cy - ry * 0.8, cy - ry * 0.2));
    case 'wink': return side > 0 ? closed(true) : white() + pupil(look * rx * 0.42, 2, 14);
    case 'sparkle': {
      const px = cx + look * 6, py = cy + 4;
      return white() + `<circle class="ink" cx="${px}" cy="${py}" r="22"/>`
        + `<circle class="white" cx="${px - 8}" cy="${py - 8}" r="7"/><circle class="white" cx="${px + 8}" cy="${py + 8}" r="3.5"/>`;
    }
    case 'dizzy':
      return white() + `<path class="thin" d="M${cx},${cy} m-4,0 a4,4 0 1,1 8,0 a8,8 0 1,1 -16,0 a12,12 0 1,1 24,0 a16,16 0 1,1 -32,0"/>`;
    case 'love': return white() + `<path class="line" stroke-width="3" fill="#E5484D" d="${heart(cx + look * 4, cy + 4, 22)}"/>`;
    case 'star': return white() + star(cx + look * 4, cy + 2, 26);
    case 'cry': return white() + pupil(inw * 6, ry * 0.3, 12) + water() + lid(...lids(cy - ry * 0.3, cy - ry * 0.8));
    case 'teary': {
      const px = cx + look * 4, py = cy + 6;
      return white() + `<circle class="ink" cx="${px}" cy="${py}" r="22"/>`
        + `<circle class="white" cx="${px - 8}" cy="${py - 9}" r="7"/><circle class="white" cx="${px + 9}" cy="${py + 3}" r="4"/>`
        + `<circle class="white" cx="${px - 3}" cy="${py + 12}" r="2.5"/>` + water();
    }
    case 'jito': return white() + pupil(rx * 0.45, ry * 0.3, 11) + lid(cy - ry * 0.05, cy - ry * 0.05);
    case 'tired': // tired: heavy lids drooping outward plus bags under the eyes
      return white() + pupil(look * 6, ry * 0.42, 11) + lid(...lids(cy + ry * 0.08, cy - ry * 0.12))
        + `<path class="thin" opacity=".55" d="M${f1(cx - rx * 0.52)},${f1(cy + ry * 1.16)} Q${cx},${f1(cy + ry * 1.36)} ${f1(cx + rx * 0.52)},${f1(cy + ry * 1.16)}"/>`;
    case 'determined': { // determined: lids dipping slightly inward, larger pupils looking straight ahead
      const px = cx + look * 4, py = cy + 4;
      return white() + `<circle class="ink" cx="${px}" cy="${py}" r="16"/><circle class="white" cx="${px - 6}" cy="${py - 6}" r="5"/>`
        + lid(...lids(cy - ry * 0.72, cy - ry * 0.4));
    }
    case 'blank': return white() + `<circle class="ink" cx="${cx}" cy="${cy + 2}" r="5.5"/>`; // blank: dot pupils with no highlight
    case 'smug':
      return white() + pupil(inw * 8, -ry * 0.02, 12) + lid(...lids(cy - ry * 0.05, cy - ry * 0.45)) + lowlid(cy + ry * 0.62, cy + ry * 0.12);
    case 'xx': {
      const d = rx * 0.45;
      return `<path class="thick" d="M${f1(cx - d)},${f1(cy - d)} L${f1(cx + d)},${f1(cy + d)} M${f1(cx + d)},${f1(cy - d)} L${f1(cx - d)},${f1(cy + d)}"/>`;
    }
    case 'squeeze': {
      const d = rx * 0.5;
      const tip = cx + inw * d * 0.7, back = cx - inw * d * 0.7; // the tip is on the nose side (forward in three-quarter / side)
      return `<path class="thick" d="M${f1(back)},${f1(cy - d)} L${f1(tip)},${cy + 2} L${f1(back)},${f1(cy + d)}"/>`;
    }
    case 'asleep': return closed(false);
    case 'shock': return white(rx * 1.04, ry * 1.06);
    case 'scared': return white(rx * 1.06, ry * 1.08) + pupil(look * 3, 2, 6);
    case 'panic': return white() + pupil(side < 0 ? inw * rx * 0.4 : look * 10, side > 0 ? -ry * 0.3 : ry * 0.2, 9);
    case 'rage': return white() + pupil(inw * 6, 12, 9) + lid(...lids(cy - ry * 0.9, cy - ry * 0.05));
    case 'think': return white() + pupil(-rx * 0.4, -ry * 0.5, 12);
    case 'puzzled': {
      const k = side > 0 ? 1.08 : 0.88;
      return white(rx * k, ry * k) + pupil(look * 6, 0, side > 0 ? 12 : 9);
    }
    case 'lookup': return white() + pupil(look * 6, -ry * 0.58, 13);
    case 'gazeup': return white() + pupil(rx * 0.3, -ry * 0.56, 13);
    case 'lookaway': return white() + pupil(rx * 0.55, 2, 13);
    case 'shy': return white() + pupil(-rx * 0.42, ry * 0.42, 11) + lid(cy - ry * 0.4, cy - ry * 0.4);
    case 'excited': {
      const px = cx + look * 4, py = cy + 4;
      return white() + star(px, py, 24, '#1A1A1A') + `<circle class="white" cx="${px - 6}" cy="${py - 6}" r="4"/>`;
    }
  }
  return white() + pupil(look * rx * 0.42, 2, 14);
}

function muzzleParts(L: ViewLayout, teethK = 1) {
  if (!L.muzzle || !L.nose) return '';
  const [mx, my, s] = L.muzzle, [nx, ny] = L.nose;
  if (L.side) {
    // Stacking order: teeth -> muzzle -> nose (the nose sits on the tip of the muzzle)
    return tooth(mx + 12, my + 8, 16, 36)
      + `<path class="skin line" d="${MUZZLE_SIDE}" transform="translate(${mx},${my})"/>`
      + `<path class="ink" d="${NOSE}" transform="translate(${nx},${ny}) scale(0.62,0.8)"/>`;
  }
  if (L.q34) {
    return teeth34(mx - 2, my + 2, 15 * s, 11 * s, 38 * s * teethK)
      + `<path class="skin line" d="${MUZZLE_34}" transform="translate(${mx},${my}) scale(${s})"/>`
      + `<path class="ink" d="${NOSE}" transform="translate(${nx},${ny}) scale(${0.82 * s},${s})"/>`;
  }
  // Stacking order: teeth -> muzzle -> nose (the nose half sits in the dip on top of the muzzle). The teeth look shorter when looking up
  return teeth(mx, my + 2, 17 * s, 40 * s * teethK)
    + `<path class="skin line" d="${MUZZLE}" transform="translate(${mx},${my}) scale(${s})"/>`
    + `<path class="ink" d="${NOSE}" transform="translate(${nx},${ny}) scale(${s})"/>`;
}

/** Far-eye expressions. The eye white keeps its shape; expression comes from pupil position/size and the eyelids */
function farEye(F: FarEye, expr: string): string {
  const [x0, y0, x1, y1] = F.box, w = x1 - x0, h = y1 - y0;
  const clip = uid('far');
  const shape = (cls: string) => `<path class="${cls}" d="${F.d}"/>`;
  const clipped = (inner: string) => `<g clip-path="url(#${clip})">${inner}</g>`;
  let s = `<clipPath id="${clip}"><path d="${F.d}"/></clipPath>`;

  // Closed eyes: just a thin arc (× and >< also become arcs on the far eye)
  if (['happy', 'xx', 'squeeze', 'asleep'].includes(expr)) {
    const up = expr !== 'asleep';
    // The far eye's outer side is the head silhouette itself: end the arc well inside it, or its tip sticks out of the head
    const ax = x0 + w * 0.12, bx = x0 + w * 0.6, my = y0 + h * 0.5;
    return `<path class="thick" d="M${f1(ax)},${f1(my + 6)} Q${f1((ax + bx) / 2)},${f1(my + (up ? -18 : 14))} ${f1(bx)},${f1(my + (up ? 2 : -2))}"/>`;
  }
  s += shape('white line');
  // Pupil: placed at the cornea position on the silhouette, as an ellipse elongated along the tangent
  const pupilAt = (where: keyof FarEye['rim'], k = 1) => {
    const [px, py, rot] = F.rim[where];
    return `<ellipse class="ink" cx="${px}" cy="${py}" rx="${f1(12 * k)}" ry="${f1(8.5 * k)}" transform="rotate(${rot} ${px} ${py})"/>`;
  };
  // Eyelid: covers the top of the eye white with the body color. l = inner (toward the face center = left), r = outer; heights as a fraction from the top of the box
  const lid = (l: number, r: number) => clipped(
    `<path class="body line" d="M${x0 - 10},${y0 - 10} L${x1 + 10},${y0 - 10} L${x1 + 10},${f1(y0 + h * r)} L${x0 - 10},${f1(y0 + h * l)} Z"/>`)
    + shape('line" fill="none');
  const water = () => clipped(`<rect fill="${TEAR}" opacity=".55" x="${x0 - 4}" y="${f1(y0 + h * 0.7)}" width="${w + 8}" height="${h}"/>`) + shape('line" fill="none');
  const [fx, fy] = F.rim.fwd;
  switch (expr) {
    case 'surprised': return s + pupilAt('fwd', 0.6);
    case 'scared': return s + pupilAt('fwd', 0.5);
    case 'shock': return s;
    case 'panic': return s + pupilAt('up', 0.7);
    case 'sleepy': return s + pupilAt('down', 0.9) + lid(0.5, 0.5);
    case 'sad': return s + pupilAt('down') + lid(0.12, 0.4);
    case 'cry': return s + pupilAt('down', 0.9) + water() + lid(0.1, 0.36);
    case 'angry': return s + pupilAt('fwd') + lid(0.42, 0.14);
    case 'rage': return s + pupilAt('fwd', 0.75) + lid(0.48, 0.06);
    case 'jito': return s + pupilAt('down', 0.9) + lid(0.52, 0.52);
    case 'tired': return s + pupilAt('down', 0.8) + lid(0.5, 0.62);
    case 'determined': return s + pupilAt('fwd', 1.1) + lid(0.3, 0.16);
    case 'blank': return s + pupilAt('fwd', 0.38);
    case 'smug': return s + pupilAt('down', 0.9) + lid(0.3, 0.5);
    case 'shy': return s + pupilAt('down', 0.85) + lid(0.34, 0.34);
    case 'lookup': case 'gazeup': case 'think': return s + pupilAt('up');
    case 'teary': return s + pupilAt('fwd', 1.25) + water();
    case 'sparkle': return s + pupilAt('fwd', 1.3);
    // Shapes at the cornea sit on the rim: keep them inside the eye white and redraw the rim over them
    case 'love': return s + clipped(`<path class="line" stroke-width="3" fill="#E5484D" d="${heart(fx - 9, fy + 2, 10)}"/>`) + shape('line" fill="none');
    case 'star': return s + clipped(star(fx - 10, fy + 2, 11)) + shape('line" fill="none');
    case 'excited': return s + clipped(star(fx - 10, fy + 2, 10, '#1A1A1A')) + shape('line" fill="none');
    case 'dizzy': return s + `<path class="thin" d="M${fx - 8},${fy + 8} m-3,0 a3,3 0 1,1 6,0 a6,6 0 1,1 -12,0 a9,9 0 1,1 18,0"/>`;
    default: return s + pupilAt('fwd'); // normal / wink / puzzled / lookaway
  }
}

function ear(x: number, y: number, r: number, kind: string, swept: boolean) {
  if (swept) { // when running, the ears stream backward
    return `<ellipse class="body line" cx="${x - 10}" cy="${y + 6}" rx="${r + 6}" ry="${r - 8}" transform="rotate(-25 ${x - 10} ${y + 6})"/>`;
  }
  let s = `<circle class="body line" cx="${x}" cy="${y}" r="${r}"/>`;
  if (kind === 'in') { // the black inner part sits toward the head, slightly lower
    const inward = x < 200 ? 1 : -1;
    s += `<circle class="ink" cx="${x + inward * 4}" cy="${y + 4}" r="${f1(r * 0.4)}"/>`;
  } else if (kind === 'face') {
    s += `<circle class="ink" cx="${x - 5}" cy="${y - 2}" r="${f1(r * 0.38)}"/>`;
  } else if (kind === 'side') {
    s += `<ellipse class="ink" cx="${x - 4}" cy="${y - 5}" rx="${f1(r * 0.3)}" ry="${f1(r * 0.42)}" transform="rotate(-35 ${x - 4} ${y - 5})"/>`;
  }
  return s;
}

/* ---------- Poses ----------
   Poses do not rotate the front view; they redraw the body by bending it.
     bend   : angle to arch/tilt everything above the hips (YLO). The head rotates as a rigid body; the torso bends smoothly
     lean   : angle to tilt the whole body forward/back about the feet (forward lean when running)
     stretch: stretch/squash (sx, sy). Face parts keep their size; only the torso length changes
     lift   : height off the ground (jump)
     faceUp : amount to shift face parts upward along the head surface (face direction when looking up) */
const YLO = 372, YHI = 168;
/** Arm direction. rot = rotation (rest −15, larger as it goes up), dx/dy = root offset (dx: outward is +), sc = length multiplier.
 *  front = brought in front of the body (draws a small elliptical hand at [x, y, rotation] and omits the side arm) */
interface ArmSpec { rot?: number; dx?: number; dy?: number; sc?: number; front?: [number, number, number] }
interface PoseDef {
  bend?: number; lean?: number; stretch?: [number, number]; lift?: number; faceUp?: number;
  /** Left arm / right arm on screen (right = held-item side) */
  left?: ArmSpec; right?: ArmSpec;
  /** Offset of the near arm (ellipse on the body) in three-quarter / side views [dx, dy, rotation] */
  near?: [number, number, number];
  /** Foot offsets [dx, dy, extra rotation] (in the order of L.feet) */
  feet?: ([number, number, number] | null)[];
}
export const POSE_DEFS: Record<string, PoseDef> = {
  stand: {},
  wave: { bend: -3 },
  banzai: { stretch: [0.97, 1.04] },
  jump: { stretch: [0.94, 1.07], lift: 46 },
  tilt: { bend: -9 },
  chin: { bend: 6 },
  gaze: { bend: -8, faceUp: 14 },
  run: { bend: 5, lean: 8 },
  sit: {},
  point: { bend: -2, right: { rot: 18, dx: 4, dy: -8, sc: 1.25 } },
  shrug: { bend: -4, left: { rot: 52, dy: -20, sc: 1.15 }, right: { rot: 52, dy: -20, sc: 1.15 } },
  shy: { bend: 3, left: { front: [186, 340, 28] }, right: { front: [214, 340, 152] } },
  bow: { bend: 16, right: { rot: -32 }, near: [2, 6, 72] },
  dance: { bend: -7, left: { rot: 60, dx: -8, dy: -30, sc: 1.3 }, right: { rot: -42, dy: 6 }, feet: [[-4, -16, -28], null] },
  walk: { lean: 3, right: { rot: 18 }, near: [-10, 2, 56], feet: [[-16, -8, -22], [14, 0, 8]] },
  cheer: { stretch: [0.98, 1.03], right: { rot: 66, dx: -8, dy: -38, sc: 1.45 }, left: { front: [150, 318, -35] } },
  // For reaction emoji, giving talks, and event staff
  clap: { bend: -2, left: { front: [189, 302, 64] }, right: { front: [211, 299, 116] }, near: [54, -4, 64] },
  pray: { bend: 5, left: { front: [194, 316, 86] }, right: { front: [206, 316, 94] }, near: [60, 12, 86] },
  raise: { bend: -3, right: { rot: 72, dx: 2, dy: -40, sc: 1.6 } },
  present: { bend: -3, right: { rot: 4, dx: 6, dy: -4, sc: 1.32 }, left: { front: [156, 334, -28] } },
  typing: { bend: 4, left: { front: [168, 352, 12] }, right: { front: [232, 352, 168] }, near: [26, 46, 14] },
};

class Pose {
  bend: number; lean: number; sx: number; sy: number; lift: number; faceUp: number; shift: number; ylo: number;
  constructor(name: string) {
    const p = POSE_DEFS[name] ?? {};
    this.bend = p.bend ?? 0;
    this.lean = p.lean ?? 0;
    [this.sx, this.sy] = p.stretch ?? [1, 1];
    this.lift = p.lift ?? 0;
    this.faceUp = p.faceUp ?? 0;
    this.shift = (462 - YHI) * (this.sy - 1); // the head rises by the stretched amount
    this.ylo = 462 - (462 - YLO) * this.sy;
  }
  static w(y: number) {
    const t = Math.min(1, Math.max(0, (YLO - y) / (YLO - YHI)));
    return t * t * (3 - 2 * t);
  }
  angle(y: number) {
    return this.bend * Pose.w(y) + this.lean;
  }
  pt(x: number, y: number): [number, number] {
    const w = Pose.w(y);
    x = 200 + (x - 200) * this.sx;
    y = 462 - (462 - y) * this.sy;
    for (const [a, [ox, oy]] of [[this.bend * w, [200, this.ylo]], [this.lean, [200, 462]]] as [number, [number, number]][]) {
      if (!a) continue;
      const r = (a * Math.PI) / 180, dx = x - ox, dy = y - oy;
      [x, y] = [ox + dx * Math.cos(r) - dy * Math.sin(r), oy + dx * Math.sin(r) + dy * Math.cos(r)];
    }
    return [x, y];
  }
  path(d: string) {
    return d.replace(/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g, m => {
      const [x, y] = m.split(',').map(Number);
      const [nx, ny] = this.pt(x, y);
      return `${nx.toFixed(1)},${ny.toFixed(1)}`;
    });
  }
  /** The head (face, ears, hat) is treated as a rigid body */
  head() {
    const t: string[] = [];
    if (this.lean) t.push(`rotate(${this.lean} 200 462)`);
    if (this.bend) t.push(`rotate(${this.bend} 200 ${this.ylo.toFixed(1)})`);
    if (this.shift) t.push(`translate(0,${(-this.shift).toFixed(1)})`);
    return t.join(' ');
  }
  /** Applies the same transform as head() to a point */
  apply(x: number, y: number): [number, number] {
    if (this.shift) y -= this.shift;
    for (const [a, [ox, oy]] of [[this.bend, [200, this.ylo]], [this.lean, [200, 462]]] as [number, [number, number]][]) {
      if (!a) continue;
      const r = (a * Math.PI) / 180, dx = x - ox, dy = y - oy;
      [x, y] = [ox + dx * Math.cos(r) - dy * Math.sin(r), oy + dx * Math.sin(r) + dy * Math.cos(r)];
    }
    return [x, y];
  }
  /** Places parts attached near point (x, y) (arms, clothes, tail) to follow the bend at that height */
  local(x: number, y: number) {
    const [nx, ny] = this.pt(x, y);
    const a = this.angle(y);
    if (!(a || nx !== x || ny !== y)) return '';
    return `translate(${(nx - x).toFixed(1)},${(ny - y).toFixed(1)}) rotate(${a.toFixed(1)} ${x} ${y})`;
  }
}

const g_ = (tf: string, inner: string) => (tf && inner ? `<g transform="${tf}">${inner}</g>` : inner);

/** Near arm: a small ellipse on the body plus a finger line (shared by side and three-quarter) */
function nearNub(x: number, y: number, rot: number, rx = 21, ry = 11) {
  return `<g transform="rotate(${rot} ${x} ${y})"><ellipse class="skin line" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`
    + `<path class="thin" d="M${x + rx - 9},${y - ry + 4} Q${x + rx - 5},${y} ${x + rx - 9},${y + ry - 4}"/></g>`;
}

/* ---------- Gopher ---------- */
export type CheekMode = 'auto' | 'on' | 'off';
export const AUTO_CHEEK = ['happy', 'love', 'shy', 'squeeze'];

export type ItemOffset = Move;
export interface GopherOpts {
  expr: string;
  view: View;
  pose: string;
  items: string[];
  flip: boolean;
  cheek: CheekMode;
  cheekColor: string;
  /** Changes how an item is drawn (recolor / move). id = acc:name */
  wrapItem?: (name: string, svg: string) => string;
}

/** One stackable piece of the drawing. id = part:<name> (a part of the Gopher's body) / acc:<name> / acc:<name>:back */
export interface Piece { id: string; svg: string }

/** The Gopher's own parts (layer ID part:<name>). Default stacking: ears, arms, feet, tail, body, outline, near-arm, front-hands, face, chin-arm */
export type Part = 'ears' | 'arms' | 'feet' | 'tail' | 'body' | 'outline' | 'near-arm' | 'front-hands' | 'face' | 'chin-arm';

/** Whether the pose brings the right (held-item) hand in front of the body */
function rightHandInFront(view: View, pose: string): boolean {
  return viewLayout(view).arms.some(a => a[2]) && (pose === 'chin' || !!POSE_DEFS[pose]?.right?.front);
}

/** Default stacking of a held item and its hand: true = the item is drawn above the hand.
 *  Items tucked under the arm go below the arm; an open laptop goes below hands that rest on its keyboard */
export function heldOverHandAuto(view: View, pose: string, item: string): boolean {
  const def = ITEMS[item];
  if (!def) return true;
  if (!rightHandInFront(view, pose)) return !def.tucked;
  return pose === 'chin' || !def.handsOver;
}

/** Whether the item can be drawn in this view */
export const itemShows = (name: string, view: View) => {
  const d = ITEMS[name];
  return !!d && (!d.views || d.views.includes(view));
};

/** Group for one item (applies the moved offset; the center depends on the category) */
export function itemGroup(name: string, svg: string, o?: ItemOffset) {
  const id = `acc:${name}`;
  const tf = o ? moveTransform(o, CAT_ANCHOR[ITEMS[name].cat]).trim() : '';
  return tf ? `<g data-layer="${id}" transform="${tf}">${svg}</g>` : `<g data-layer="${id}">${svg}</g>`;
}

/**
 * The Gopher as separate pieces in the default stacking order (back → front), plus the shared defs.
 * Every piece is self-contained (it carries its own pose, lift and flip transforms), so the pieces can be stacked in any order
 */
export function gopherPieces(o: GopherOpts): { defs: string; pieces: Piece[] } {
  const prev = ctx.flip;
  ctx.flip = o.flip;
  try {
    const r = draw(o);
    if (o.flip) r.pieces.forEach(p => { p.svg = `<g transform="translate(400,0) scale(-1,1)">${p.svg}</g>`; });
    return r;
  } finally {
    ctx.flip = prev;
  }
}

const idCache = new Map<string, string[]>();
/** Piece IDs in the default stacking order (back → front) for this view, pose and set of items */
export function pieceIds(view: View, pose: string, items: string[]): string[] {
  const key = `${view}|${pose}|${items.join(',')}`;
  let ids = idCache.get(key);
  if (!ids) {
    ids = draw({ expr: 'normal', view, pose, items, flip: false, cheek: 'off', cheekColor: '' }).pieces.map(p => p.id);
    if (idCache.size > 200) idCache.clear();
    idCache.set(key, ids);
  }
  return ids;
}

function draw(o: GopherOpts): { defs: string; pieces: Piece[] } {
  const { expr, view, pose } = o;
  const L = viewLayout(view);
  const P = new Pose(pose);
  const clip = uid('body');
  const run = pose === 'run', sit = pose === 'sit';
  const q34 = view === 'three-quarter';
  const body = sit ? BODY_SIT : P.path(L.body);
  const dy = sit ? 52 : 0; // sitting lowers the head
  const headTf = sit ? `translate(0,${dy})` : P.head();
  armBody = view === 'back' || view === 'front' || L.side || q34 ? (sit ? BODY_SIT : L.body) : null;

  // Collect each item's drawing by depth (behind the body / on the body / on the head / in the hand), in the default order (sortItems).
  // An item drawn at two depths (a cape: behind and on the body) becomes two pieces; the one further back is acc:<name>:back
  const neckTf = sit ? `translate(0,${dy})` : P.local(L.cx, 240); // when sitting, the neck line moves down with the head
  const faceDy = P.faceUp ? `translate(0,${-P.faceUp})` : '';
  type Depth = 'back' | 'body' | 'head' | 'hand';
  const parts = new Map<string, Record<Depth, string[]>>();
  const items = sortItems(o.items).filter(n => itemShows(n, view));
  // Held item: no arm is added; the held item is moved to the pose's right-hand position. palm0 = hand position the held item assumes
  let palm0: [number, number] | null = null;
  for (const name of items) {
    const def = ITEMS[name];
    const d: Record<Depth, string[]> = { back: [], body: [], head: [], hand: [] };
    for (const [slot, svg] of def.draw(L)) {
      const w = o.wrapItem ? o.wrapItem(name, svg) : itemGroup(name, svg);
      // Clothes are clipped by the bent body shape, so they never stick out of the outline in any pose.
      // In the back view the front of the body (clothes / chest) can't be seen
      if (slot === 'clothes') { if (view !== 'back') d.body.push(`<g clip-path="url(#${clip})">${g_(neckTf, w)}</g>`); }
      else if (slot === 'chest') { if (view !== 'back') d.body.push(g_(neckTf, w)); }
      else if (slot === 'face') d.head.push(g_(faceDy, w));
      else if (slot === 'hat') d.head.push(w);
      else if (slot === 'back') d.back.push(g_(neckTf, w));
      else d.hand.push(w);
    }
    parts.set(name, d);
    if (def.hand) {
      const [hx, hy, rot] = def.hand(L);
      palm0 = palmAt(hx, hy, true, rot);
    }
  }
  const out: Piece[] = [];
  const part = (id: Part, svg: string) => { if (svg) out.push({ id: `part:${id}`, svg }); };
  /** Push every item's pieces at one depth. An item's frontmost depth is acc:<name>; a depth behind it is acc:<name>:back */
  const itemsAt = (depth: Depth, wrap = (svg: string) => svg) => {
    let n = 0;
    for (const [name, d] of parts) {
      if (!d[depth].length) continue;
      const behind = depth === 'back' && (d.body.length > 0 || d.head.length > 0);
      out.push({ id: `acc:${name}${behind ? ':back' : ''}`, svg: wrap(d[depth].join('')) });
      n++;
    }
    return n;
  };
  if (view !== 'back') itemsAt('back');

  // Ears (move with the head)
  part('ears', g_(headTf, L.ears.map(([x, y, r, k]) => ear(x, y, r, k, run)).join('')));

  // Arms (behind the body). Repositioned to follow the bend at the root height
  const arms: string[] = [];
  const frontHands: string[] = []; // hands brought in front of the body (drawn over the clothes)
  const def = POSE_DEFS[pose] ?? {};
  // Right (held-item side) hand: tf = transform that repositions that arm, front = hand in front of the body
  let right: { tf: string; palm: [number, number]; front: boolean } | null = null;
  const put = (mirror: boolean, tf: string, ax: number, ay: number, rot: number, sc: number) => {
    arms.push(g_(tf, arm(ax, ay, mirror, rot, sc)));
    if (mirror) right = { tf, palm: palmAt(ax, ay, true, rot, sc), front: false };
  };
  // Hand of the arm resting on the chin (in front of the body)
  const chin = pose === 'chin' ? P.apply(240, 214) : null;
  for (const [x, y, mirror, sc0] of L.arms) {
    let rot = ARM_REST, sc = sc0;
    const spec = mirror ? def.right : def.left;
    if (spec) {
      if (spec.front) {
        // Shift the position decided for the front shape to fit the body width of this view
        const [hx, hy, hr] = spec.front;
        const kx = L.chest[1], cx = L.chest[0];
        const fx = cx + (hx - 200) * kx;
        frontHands.push(g_(P.local(fx, hy), nearNub(fx, hy, hr)));
        if (mirror) right = { tf: P.local(fx, hy), palm: [fx, hy], front: true };
        continue;
      }
      const ax = x + (spec.dx ?? 0) * (mirror ? 1 : -1), ay = y + (spec.dy ?? 0); // dx: outward is +
      put(mirror, P.local(ax, ay), ax, ay, spec.rot ?? ARM_REST, sc * (spec.sc ?? 1));
      continue;
    }
    if (chin && mirror) { right = { tf: '', palm: chin, front: true }; continue; } // the arm on the chin is drawn in front of the body
    if ((pose === 'wave' && mirror) || pose === 'banzai' || pose === 'jump') {
      if (L.side) put(mirror, '', x, y, ARM_REST, sc); // in side view, the near arm waves
      else {
        // Comes out diagonally upward from behind the body at shoulder height (the root is hidden by the body)
        const ax = x + (mirror ? -8 : 8), ay = y - 30;
        put(mirror, P.local(ax, ay), ax, ay, pose === 'jump' ? 62 : 55, sc * 1.35);
      }
      continue;
    }
    if (run) { rot = 34; sc = 1.05; } // the far arm swings far forward and up
    if (pose === 'gaze') rot = -34; // when looking up, the arm relaxes and drops
    if (pose === 'tilt' && !mirror) rot = -24;
    put(mirror, P.local(x, y + dy * 0.6), x, y + dy * 0.6, rot, sc);
  }
  // Held item: no arm is added; it is held in the pose's right hand (the hand position palm0 the held item assumes is moved to the right hand).
  // For a hand behind the body, the held item is also behind the body but in front of the hand (only items tucked under the arm go below the arm). For a hand in front of the body, it goes on top of the hand
  const heldPieces: Piece[] = [];
  for (const [name, d] of parts) {
    if (!d.hand.length) continue;
    const r = right as { tf: string; palm: [number, number]; front: boolean } | null;
    const p0 = palm0 ?? r?.palm ?? [0, 0];
    const tf = r ? r.tf : P.local(328, 278);
    const [px, py] = r ? r.palm : p0;
    heldPieces.push({ id: `acc:${name}`, svg: g_(tf, g_(`translate(${f1(px - p0[0])},${f1(py - p0[1])})`, d.hand.join(''))) });
  }
  const held = heldPieces.length > 0;
  const pushHeld = () => out.push(...heldPieces);
  const heldFront = !!(right as { front: boolean } | null)?.front;
  // Is the held item drawn above its hand by default? (the user can restack it freely afterwards)
  const heldName = items.find(n => ITEMS[n].cat === 'hand');
  const overHand = heldName ? heldOverHandAuto(view, pose, heldName) : true;
  if (held && !heldFront && !overHand) pushHeld();
  part('arms', arms.join(''));
  if (held && !heldFront && overHand) pushHeld();

  // Feet (ground contact is redrawn for each pose)
  const feet: string[] = [];
  if (sit) {
    for (const fx of [146, 254]) {
      feet.push(`<ellipse class="skin line" cx="${fx}" cy="462" rx="28" ry="22"/>`
        + `<path class="thin" d="M${fx - 10},446 l0,10 M${fx},444 l0,12 M${fx + 10},446 l0,10"/>`);
    }
  } else if (run) {
    // The back foot kicks up showing its sole; the front foot lands heel first
    feet.push(foot(84, 430, 38, 1), foot(318, 468, -12, 1));
  } else if (pose === 'jump') {
    // Feet in the air relax, with the toes pointing down
    feet.push(foot(148, 466, -62, -1), foot(252, 466, 62, 1));
  } else {
    for (let [i, [fx, fy, rot]] of L.feet.entries()) {
      const off = def.feet?.[i];
      if (off) { fx += off[0]; fy += off[1]; rot += off[2]; }
      let tip = L.side || rot > 0 ? 1 : -1;
      if (view === 'back') tip = 0; // the back view shows the heel side, so no line
      const b = POSE_DEFS[pose]?.bend;
      if (['tilt', 'gaze', 'chin', 'wave'].includes(pose) && b !== undefined && (b < 0) === (fx > 200)) {
        // The weight shifts to the side the upper body leans toward, and the opposite foot opens slightly
        fx += fx > 200 ? 8 : -8;
        rot *= 1.25;
      }
      feet.push(foot(fx, fy, rot, tip));
    }
  }
  if (!sit) part('feet', feet.join(''));

  // Tail
  let tail = '';
  if (L.tail) {
    const [tx, ty] = L.tail;
    const t = view === 'side'
      ? `<ellipse class="skin line" cx="${tx}" cy="${ty}" rx="15" ry="10" transform="rotate(25 ${tx} ${ty})"/>`
      : `<ellipse class="skin line" cx="${tx}" cy="${ty}" rx="13" ry="10"/>`;
    tail = g_(P.local(tx, ty), t);
  }

  // Torso (when sitting, with the belly crease)
  const torso = `<path class="body line" data-body="" d="${body}"/>` + (sit ? '<path class="thin" d="M100,392 Q200,428 300,392"/>' : '');
  if (view === 'back') { part('body', torso); part('tail', tail); } // in the back view the tail goes in front
  else { part('tail', tail); part('body', torso); }
  if (sit) part('feet', feet.join(''));

  const onBody = itemsAt(view === 'back' ? 'back' : 'body');
  // Clothes cover the inner half of the outline stroke, so redraw just the outline to even out its thickness
  if (onBody) part('outline', `<path class="line" fill="none" d="${body}"/>`);

  // Held items that put the in-front hand in front of the item (a laptop with hands on the keyboard) are drawn before the near arm and hand
  const heldUnder = held && heldFront && !chin && !overHand;
  if (heldUnder) pushHeld();
  // Near arm: a small ellipse on the body (side / three-quarter)
  if (L.nearArm) {
    let [nx, ny] = L.nearArm;
    let rot = q34 ? 22 : 25;
    if (pose === 'wave' || pose === 'banzai') { nx += 10; ny -= 34; rot = -55; }
    if (run) { nx -= 6; ny += 6; rot = 58; } // the near arm swings backward
    if (pose === 'gaze') { ny += 8; rot = 62; }
    if (def.near) { nx += def.near[0]; ny += def.near[1]; rot = def.near[2]; }
    part('near-arm', g_(P.local(nx, ny), nearNub(nx, ny, rot)));
  }
  part('front-hands', frontHands.join(''));
  if (held && heldFront && !chin && !heldUnder) pushHeld();

  // Face (moves with the head)
  // The far eye is drawn before the near eye (on the face, near the front edge)
  const [tNear, tFar] = L.tilt ?? [0, 0];
  const tilted = (t: number, x: number, y: number, svg: string) => t ? `<g transform="rotate(${t} ${f1(x)} ${f1(y)})">${svg}</g>` : svg;
  let face = '';
  if (L.farEye) {
    const [x0, y0, x1, y1] = L.farEye.box;
    face += tilted(tFar, (x0 + x1) / 2, (y0 + y1) / 2, farEye(L.farEye, expr));
  }
  // Front / three-quarter pupils look outward (per the model sheet); side looks forward
  face += L.eyes.map(e => tilted(tNear, e[0], e[1], eye(...e, expr, view !== 'side'))).join('')
    + muzzleParts(L, P.faceUp ? 0.82 : 1);
  const cheek = o.cheek === 'on' || (o.cheek === 'auto' && AUTO_CHEEK.includes(expr));
  if (cheek && L.eyes.length && L.muzzle) {
    const [mx, , ms] = L.muzzle;
    const spots: [number, number][] = L.cheeks ?? L.eyes.map(([ex, ey, , , side]) => {
      // The cheek blush does not overlap the muzzle
      const edge = mx + side * (46 * ms + 20);
      const bx = side < 0 ? Math.min(ex + side * 16, edge) : Math.max(ex + side * 16, edge);
      return [bx, ey + 58];
    });
    for (const [bx, by] of spots) face += `<ellipse fill="${o.cheekColor}" opacity=".75" cx="${bx}" cy="${by}" rx="17" ry="9"/>`;
  }
  part('face', g_(headTf, g_(faceDy, face)));
  itemsAt('head', svg => g_(headTf, svg));

  if (pose === 'chin' && held && !overHand) pushHeld(); // held item behind the hand on the chin
  if (pose === 'chin') {
    // Fold the arm in front of the body and rest the hand at the lower right of the muzzle
    const [hx, hy] = P.apply(240, 214);
    const ux = 0.64, uy = 0.77, length = 58;
    const bx = hx + ux * length, by = hy + uy * length;
    const ang = (Math.atan2(hy - by, hx - bx) * 180) / Math.PI;
    const cx = (bx + hx) / 2, cy = (by + hy) / 2;
    part('chin-arm', `<g transform="rotate(${f1(ang + 180)} ${f1(cx)} ${f1(cy)})">`
      + `<ellipse class="skin line" cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(length / 2 + 4)}" ry="15"/>`
      + `<path class="thin" d="M${f1(cx - length / 2 + 8)},${f1(cy - 9)} Q${f1(cx - length / 2 + 2)},${f1(cy)} ${f1(cx - length / 2 + 8)},${f1(cy + 9)}"/></g>`);
    if (held && overHand) pushHeld();
  }

  if (P.lift) out.forEach(p => { p.svg = `<g transform="translate(0,${-P.lift})">${p.svg}</g>`; });
  return { defs: `<defs><clipPath id="${clip}"><path d="${body}"/></clipPath></defs>`, pieces: out };
}
