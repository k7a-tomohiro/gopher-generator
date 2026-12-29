// Body shape (gopher coordinates) and helpers for measuring the outline width.
// Items are placed to fit this outline (edges gives the left/right edges at any height).

// Front: widest at the head (y150) and hips (y374), slightly narrower at the arm roots (y280)
export const BODY_FRONT = 'M200,36 C282,36 332,78 334,150 C335,204 328,238 328,280 '
  + 'C328,322 335,342 334,374 C332,430 282,462 200,462 '
  + 'C118,462 68,430 66,374 C65,342 72,322 72,280 '
  + 'C72,238 65,204 66,150 C68,78 118,36 200,36 Z';
// Sitting: the head drops by 52 and the hips spread sideways
export const BODY_SIT = 'M200,88 C282,88 332,130 334,202 C335,250 328,276 330,312 '
  + 'C332,348 350,372 348,404 C346,446 284,466 200,466 '
  + 'C116,466 54,446 52,404 C50,372 68,348 70,312 '
  + 'C72,276 65,250 66,202 C68,130 118,88 200,88 Z';
// Three-quarter (facing right): the back side is round, the front (face side) is nearly flat at head height, and the belly bulges forward
export const BODY_34 = 'M198,38 C278,36 328,84 330,152 C332,206 320,240 322,282 '
  + 'C324,326 342,354 338,392 C334,440 284,464 202,464 '
  + 'C122,464 70,442 64,386 C58,338 72,312 72,280 '
  + 'C72,242 62,206 64,150 C66,84 118,40 198,38 Z';
// Side (facing right): a bean shape with more depth than the front view. The back and hips are large and round; the front dips slightly at the chest and the belly sticks out
export const BODY_SIDE = 'M222,40 C296,40 334,92 332,164 C330,214 314,246 316,292 '
  + 'C318,338 338,372 330,410 C320,448 272,464 200,464 '
  + 'C128,464 74,444 64,396 C56,352 78,322 82,286 '
  + 'C86,248 82,208 90,160 C100,94 150,40 222,40 Z';

type Pt = [number, number];
const cache = new Map<string, Pt[]>();

/** Turns an absolute-coordinate path made only of M / C / Z into polyline points (40 points per segment) */
export function polyline(d: string): Pt[] {
  const hit = cache.get(d);
  if (hit) return hit;
  const nums = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  const pts: Pt[] = [];
  let [x0, y0] = [nums[0], nums[1]];
  pts.push([x0, y0]);
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6);
    for (let k = 1; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      pts.push([
        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      ]);
    }
    [x0, y0] = [x3, y3];
  }
  cache.set(d, pts);
  return pts;
}

/** Left and right edges [left, right] of the outline at height y (null if outside the body) */
export function edges(d: string, y: number): [number, number] | null {
  const pts = polyline(d);
  const xs: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    if ((ay - y) * (by - y) <= 0 && ay !== by) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
  }
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}

/** Top of the head (the topmost point) */
export function top(d: string): Pt {
  return polyline(d).reduce((a, b) => (b[1] < a[1] ? b : a));
}
