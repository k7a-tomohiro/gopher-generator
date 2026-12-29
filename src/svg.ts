export const NS = 'http://www.w3.org/2000/svg';

export type Attrs = Record<string, string | number | undefined>;
export type Pt = [number, number];

/** A move applied to a layer: shift x / y, scale s, rotation r (degrees), mirrored f */
export interface Move { x: number; y: number; s: number; r: number; f?: boolean }

/** SVG transform for a move around the center (ax, ay). '' when it changes nothing.
 *  Starts with a space so it can be appended to another transform */
export function moveTransform(o: Move, [ax, ay]: Pt): string {
  if (o.x === 0 && o.y === 0 && o.s === 1 && o.r === 0 && !o.f) return '';
  return ` translate(${o.x},${o.y}) translate(${ax},${ay}) rotate(${o.r}) scale(${o.f ? -o.s : o.s},${o.s}) translate(${-ax},${-ay})`;
}

/** Creates an SVG element and appends it to the parent */
export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v !== undefined) e.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(e);
  return e;
}

/** Lightens (amt > 0) / darkens (amt < 0) a color */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255];
  return '#' + ch.map(v => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)).toString(16).padStart(2, '0')).join('');
}
