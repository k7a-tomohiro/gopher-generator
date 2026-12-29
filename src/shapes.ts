// Small shape helpers.
// All of them return SVG strings. Coordinates are gopher coordinates (viewBox 0 0 400 500, docs/gopher-design.md).
// Parts with fixed colors are written with classes (body / skin / ink / white / line / thin / thick),
// and paint() replaces them with actual color attributes at the end.

/** Settings while drawing. When flipped, the flip is undone for text only */
export const ctx = { flip: false };

// IDs such as clipPath must not collide within the document (thumbnails etc. put many SVGs on the same page)
const seed = Math.random().toString(36).slice(2, 6);
let seq = 0;
export const uid = (prefix: string) => `${prefix}${seed}${(seq++).toString(36)}`;

export const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

export const TEAR = '#8FD3F4';

/** Four-pointed sparkle */
export function sparkle(x: number, y: number, s: number, fill = '#F5C542') {
  const k = s * 0.22;
  return `<path class="line" stroke-width="2.5" fill="${fill}" d="M${x},${y - s} `
    + `Q${x + k},${y - k} ${x + s},${y} Q${x + k},${y + k} ${x},${y + s} `
    + `Q${x - k},${y + k} ${x - s},${y} Q${x - k},${y - k} ${x},${y - s} Z"/>`;
}

export function star(x: number, y: number, r: number, fill = '#F5C542') {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon class="line" stroke-width="3" fill="${fill}" points="${pts.join(' ')}"/>`;
}

export function heart(x: number, y: number, s: number) {
  return `M${x},${y + s * 0.85} C${x - s * 1.5},${y - s * 0.05} ${x - s * 0.7},${y - s * 1.05} ${x},${y - s * 0.35} `
    + `C${x + s * 0.7},${y - s * 1.05} ${x + s * 1.5},${y - s * 0.05} ${x},${y + s * 0.85} Z`;
}

/* ---------- Color ---------- */
export interface Palette {
  body: string;
  skin: string;
  line: string;
}

/** Replaces classes with actual color attributes.
 *  Attributes written on the element (e.g. stroke-width="3") take precedence (so the author's intent is kept) */
export function paint(svg: string, p: Palette): string {
  const LINE = { stroke: p.line, 'stroke-width': '5', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  const CLASSES: Record<string, Record<string, string>> = {
    body: { fill: p.body },
    skin: { fill: p.skin },
    ink: { fill: p.line },
    white: { fill: '#fff' },
    line: LINE,
    thin: { stroke: p.line, 'stroke-width': '3', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    thick: { stroke: p.line, 'stroke-width': '7', fill: 'none', 'stroke-linecap': 'round' },
  };
  return svg.replace(/<([a-zA-Z]+)(\s[^>]*?)?(\/?)>/g, (m, tag: string, attrs: string | undefined, close: string) => {
    if (!attrs) return m;
    const cm = attrs.match(/\sclass="([^"]*)"/);
    if (!cm) return m;
    const has = new Set([...attrs.matchAll(/\s([\w:-]+)="/g)].map(x => x[1]));
    const add: string[] = [];
    for (const cls of cm[1].split(/\s+/)) {
      for (const [k, v] of Object.entries(CLASSES[cls] ?? {})) {
        if (has.has(k)) continue;
        has.add(k);
        add.push(`${k}="${v}"`);
      }
    }
    return `<${tag}${attrs.replace(cm[0], '')}${add.length ? ' ' + add.join(' ') : ''}${close}>`;
  });
}

/* ---------- Recolor everything ----------
   Items are drawn in fixed colors, so colors of the same family are replaced together to match the chosen color.
   tint[0] is the base color. The other colors move while keeping their hue/saturation/lightness offsets from the base (so shadow colors stay shadows) */
type HSL = [number, number, number];
function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function rgbToHsl([r, g, b]: [number, number, number]): HSL {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToHex([h, s, l]: HSL): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function retint(svg: string, tint: string[] | undefined, color: string | undefined): string {
  if (!tint?.length || !color || color.toLowerCase() === normHex(tint[0])) return svg;
  const base = rgbToHsl(hexToRgb(tint[0]));
  const to = rgbToHsl(hexToRgb(color));
  const map = new Map<string, string>();
  tint.forEach((t, i) => {
    if (i === 0) { map.set(normHex(t), color); return; }
    const c = rgbToHsl(hexToRgb(t));
    // Color offsets: the hue offset is not used when the base is achromatic (black/gray)
    const dh = base[1] < 0.05 || c[1] < 0.05 ? 0 : c[0] - base[0];
    map.set(normHex(t), hslToHex([to[0] + dh, clamp01(to[1] + (c[1] - base[1])), clamp01(to[2] + (c[2] - base[2]))]));
  });
  return svg.replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g, m => map.get(normHex(m)) ?? m);
}
export function normHex(hex: string) {
  let h = hex.replace('#', '').toLowerCase();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return '#' + h;
}
