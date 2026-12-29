// Held items (right hand).
//
// The right arm is drawn by arm() in gopher.ts with "root L.hand, rotation rot, mirrored left-right, scaled 1.2x" (rest = -15; raising the arm increases it).
// The center of the hand (paddle) is computed by palm(), and items are drawn in coordinates with that point as the origin (0,0).
// The arm is drawn over the item, so running a shaft or handle through (0,0) makes it look gripped by the hand.
// The hand covers about +/-14 around the origin (make that the shaft or handle; put the faces you want to show to the right of / above the origin).
import type { ItemDef, View } from '../items';
import type { ViewLayout } from '../gopher';
import { one, unflip } from './kit';
import { f1, sparkle, uid } from '../shapes';

const INK = '#1A1A1A';
const HOLD_VIEWS: View[] = ['front', 'three-quarter', 'side'];

/** Center of the hand (the rounded ARM tip (-31,4) of arm(), mirrored, scaled 1.2x and rotated into place) */
function palm(L: ViewLayout, rot: number): [number, number] {
  const [bx, by] = L.hand;
  const r = (rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const a = -31, b = 4;
  return [bx - 1.2 * (a * c - b * s), by + 1.2 * (a * s + b * c)];
}

/**
 * Shaded shape: fill with the base color, a shade at the lower right (what remains of the same shape shifted up-left), inner = details kept inside the shape, then the outline last.
 * evenodd = shape with a hole (donut)
 */
function solid(d: string, base: string, shade: string, inner = '', o: [number, number] = [6, 6], evenodd = false, sw = 5) {
  const id = uid('hd');
  const rule = evenodd ? ' fill-rule="evenodd" clip-rule="evenodd"' : '';
  return `<clipPath id="${id}"><path d="${d}"${rule}/></clipPath>`
    + `<g clip-path="url(#${id})"><path fill="${shade}" d="${d}"${rule}/>`
    + `<path fill="${base}" d="${d}"${rule} transform="translate(${-o[0]},${-o[1]})"/>${inner}</g>`
    + `<path class="line" fill="none" stroke-width="${sw}" d="${d}"/>`;
}
/** Outlined rod (shaft, string, stem) */
const rod = (d: string, w: number, fill: string) =>
  `<path fill="none" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`
  + `<path fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/** Highlight (white round-capped line) */
const hl = (d: string, w = 4, op = 0.7) =>
  `<path fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${op}" d="${d}"/>`;
const circ = (cx: number, cy: number, r: number) =>
  `M${f1(cx - r)},${f1(cy)} A${r},${r} 0 1 0 ${f1(cx + r)},${f1(cy)} A${r},${r} 0 1 0 ${f1(cx - r)},${f1(cy)} Z`;
/** n round petals */
function flower(x: number, y: number, r: number, n = 5, a0 = -90) {
  const p = (rad: number, deg: number) => `${f1(x + rad * Math.cos((deg * Math.PI) / 180))},${f1(y + rad * Math.sin((deg * Math.PI) / 180))}`;
  const step = 360 / n;
  let d = `M${p(r * 0.42, a0 - step / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * step;
    d += ` C${p(r * 1.28, a - step * 0.42)} ${p(r * 1.28, a + step * 0.42)} ${p(r * 0.42, a + step / 2)}`;
  }
  return d + ' Z';
}
/** Star (rounded points) */
function starD(x: number, y: number, r: number, k = 0.47) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * k : r;
    pts.push(`${f1(x + rr * Math.cos(a))},${f1(y + rr * Math.sin(a))}`);
  }
  return `M${pts.join(' L')} Z`;
}

/**
 * Hand-held item: rot = arm rotation. art is drawn in coordinates with the hand at the origin. k = size.
 * * In the side view the nose and muzzle are just above the hand, so the arm is lowered (rot - 12, at most -6) and upright items are tilted forward by lean degrees to keep them off the face
 */
const held = (label: string, tint: string[], rot: number, art: (L: ViewLayout) => string, k = 1, lean = 12, views = HOLD_VIEWS): ItemDef => {
  const r = (L: ViewLayout) => (L.side && lean ? Math.min(rot - 12, -6) : rot);
  return {
    label, cat: 'hand', tint, views,
    hand: L => [L.hand[0], L.hand[1], r(L)],
    draw: L => {
      const [x, y] = palm(L, r(L));
      const tf = `translate(${f1(x)},${f1(y)})${L.side && lean ? ` rotate(${lean})` : ''}${k === 1 ? '' : ` scale(${k})`}`;
      return one('hand', `<g transform="${tf}">${art(L)}</g>`);
    },
  };
};

/* ---------- Artwork ---------- */

// Book: tucked under the arm (the arm presses on the middle of the cover)
const BOOK = () => {
  const cover = 'M-30,-46 L26,-46 Q31,-46 31,-41 L31,37 Q31,42 26,42 L-30,42 Q-35,42 -35,37 L-35,-41 Q-35,-46 -30,-46 Z';
  return '<g transform="translate(-8,-6) rotate(-9)">'
    // Fore edge (stack of pages): visible to the right of and below the cover
    + '<path class="line" fill="#FFF7E6" d="M-28,-42 L32,-42 Q37,-42 37,-37 L37,42 Q37,47 32,47 L-28,47 Z"/>'
    + '<path class="thin" stroke-width="2" stroke="#D9CBB0" d="M34,-34 L34,40 M-20,44 L30,44"/>'
    // Bookmark ribbon
    + '<path fill="none" stroke="#E5484D" stroke-width="4" stroke-linecap="round" d="M10,44 Q12,56 6,64"/>'
    + solid(cover, '#E07A6F', '#C45C52',
      '<rect fill="#B4524A" x="-40" y="-50" width="15" height="100"/>'
      + '<path stroke="#1A1A1A" stroke-width="3" d="M-25,-48 L-25,46"/>'
      + '<rect fill="#C45C52" x="-34" y="-30" width="9" height="5"/><rect fill="#C45C52" x="-34" y="22" width="9" height="5"/>', [5, 5])
    // Title label
    + '<rect class="thin" fill="#FFF4E8" x="-14" y="-34" width="36" height="22" rx="3"/>'
    + '<path class="thin" stroke-width="2.5" d="M-8,-26 L16,-26 M-8,-19 L10,-19"/>'
    + hl('M-19,-38 L4,-38', 3.5, 0.55)
    + '</g>';
};

// Laptop: closed and tucked under the arm
const LAPTOP = () => {
  const lid = 'M-30,-52 L26,-52 Q34,-52 34,-44 L34,40 Q34,48 26,48 L-30,48 Q-38,48 -38,40 L-38,-44 Q-38,-52 -30,-52 Z';
  return '<g transform="translate(-6,-4) rotate(-8)">'
    // Base (thickness of the closed lower half)
    + '<path class="line" fill="#9CA3AE" d="M-30,-48 L30,-48 Q39,-48 39,-39 L39,44 Q39,53 30,53 L-30,53 Z"/>'
    + '<path class="thin" stroke-width="2" d="M36,-20 L36,-10 M36,0 L36,6"/>'
    + solid(lid, '#C9CED6', '#AAB1BC',
      '<path fill="#fff" opacity=".35" d="M-38,10 L18,-52 L30,-52 L-38,24 Z"/>', [5, 5])
    // Logo
    + '<circle fill="#6AD7E5" stroke="#1A1A1A" stroke-width="3" cx="-2" cy="-36" r="14"/>'
    + unflip(-2, '<text x="-2" y="-31" text-anchor="middle" font-family="Arial Black, Arial" font-size="15" font-weight="900" fill="#1A1A1A">Go</text>')
    + '</g>';
};

const FLAG = () => {
  const cloth = 'M3,-150 C26,-160 50,-138 84,-148 C80,-132 80,-114 85,-98 C52,-88 28,-110 3,-100 Z';
  return solid(cloth, '#6AD7E5', '#45B5C6',
    '<path fill="#45B5C6" opacity=".7" d="M40,-160 C46,-140 46,-118 42,-92 L56,-92 C60,-118 60,-140 54,-160 Z"/>', [5, 6])
    + unflip(26, '<text x="26" y="-118" text-anchor="middle" font-family="Arial Black, Arial" font-size="20" font-weight="900" fill="#fff" stroke="#1A1A1A" stroke-width="2" paint-order="stroke">Go</text>')
    + rod('M0,44 L0,-150', 6, '#A8743F')
    + '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6" d="M-1.5,-30 L-1.5,-140"/>'
    + '<circle class="line" stroke-width="3" fill="#F5C542" cx="0" cy="-157" r="7"/>'
    + '<circle fill="#fff" opacity=".7" cx="-2" cy="-159.5" r="2"/>';
};

const BALLOON = () => {
  const b = 'M12,-190 C40,-190 57,-168 57,-142 C57,-118 36,-98 12,-98 C-12,-98 -33,-118 -33,-142 C-33,-168 -16,-190 12,-190 Z';
  return '<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M1,30 C-4,14 4,0 1,-14 C-2,-42 16,-64 12,-92"/>'
    + '<path class="line" stroke-width="3" fill="#C23439" d="M5,-91 L19,-91 L12,-100 Z"/>'
    + solid(b, '#E5484D', '#C23439', '', [8, 9])
    + hl('M-18,-152 Q-14,-172 4,-178', 6, 0.75)
    + '<circle fill="#fff" opacity=".75" cx="-21" cy="-136" r="3.2"/>';
};

const ICECREAM = () => {
  const cone = 'M-23,-42 L23,-42 L3,30 Q0,35 -3,30 Z';
  const waffle = [-30, -15, 0, 15, 30].map(o => `M${o - 30},-50 L${o + 30},40 M${o + 30},-50 L${o - 30},40`).join(' ');
  const pink = 'M-27,-48 C-31,-72 -15,-86 0,-86 C15,-86 31,-72 27,-48 C24,-41 19,-47 15,-43 C11,-37 6,-42 2,-45 C-3,-38 -9,-46 -14,-42 C-19,-39 -24,-42 -27,-48 Z';
  const mint = 'M-21,-86 C-23,-104 -11,-116 2,-116 C15,-116 26,-104 24,-86 C20,-80 15,-84 11,-80 C7,-76 1,-81 -3,-78 C-9,-75 -16,-80 -21,-86 Z';
  return solid(cone, '#E9B064', '#CC8E40', `<path fill="none" stroke="#B57B35" stroke-width="2.5" d="${waffle}"/>`, [5, 4])
    + solid(pink, '#F4A0BC', '#DE7C9E', '', [5, 5])
    + solid(mint, '#A8E6CF', '#83CBB0', '', [5, 5])
    + '<g fill="#5A3A2A"><ellipse cx="-8" cy="-100" rx="2.6" ry="1.8" transform="rotate(30 -8 -100)"/><ellipse cx="10" cy="-104" rx="2.6" ry="1.8"/>'
    + '<ellipse cx="14" cy="-90" rx="2.6" ry="1.8" transform="rotate(-40 14 -90)"/><ellipse cx="-2" cy="-90" rx="2.6" ry="1.8"/></g>'
    + hl('M-18,-62 Q-16,-74 -6,-78', 4, 0.7) + hl('M-12,-98 Q-10,-107 -2,-109', 3.5, 0.7)
    // Cherry
    + '<path class="thin" stroke-width="2.5" d="M4,-124 Q6,-136 14,-140"/>'
    + '<circle class="line" stroke-width="3.5" fill="#D93A45" cx="3" cy="-121" r="7"/><circle fill="#fff" opacity=".75" cx="1" cy="-123" r="2"/>';
};

const COFFEE = () => {
  const cup = 'M-9,-38 L37,-38 L31,32 Q30,37 25,37 L3,37 Q-2,37 -3,32 Z';
  return '<path fill="none" stroke="#B8C2CC" stroke-width="3.5" stroke-linecap="round" d="M8,-62 q-7,-9 0,-18 q7,-9 0,-18 M22,-64 q-7,-9 0,-18 q7,-9 0,-18"/>'
    + solid(cup, '#F6F1E7', '#DCD3C3',
      '<path fill="#2BB673" d="M-20,-16 L50,-16 L50,14 L-20,14 Z"/><path fill="#1E9259" d="M27,-16 L50,-16 L50,14 L25,14 Z"/>'
      + '<path stroke="#1A1A1A" stroke-width="3" d="M-20,-16 L50,-16 M-20,14 L50,14"/>'
      + '<circle fill="#fff" stroke="#1A1A1A" stroke-width="2.5" cx="18" cy="-1" r="7"/>', [5, 0])
    // Lid
    + '<path class="line" stroke-width="4" fill="#EAE4DA" d="M-4,-46 Q14,-58 32,-46 Z"/>'
    + '<rect class="line" stroke-width="4" fill="#F6F1E7" x="-13" y="-47" width="54" height="10" rx="5"/>'
    + '<ellipse fill="#1A1A1A" cx="22" cy="-51" rx="4" ry="1.6"/>'
    + hl('M0,-26 L-1,-20', 3.5, 0.8);
};

const JUICE = () => {
  const front = 'M0,-40 L36,-40 L36,36 L0,36 Z';
  return rod('M28,-44 L28,-66 L40,-78', 4, '#F4F4F4')
    + '<path fill="none" stroke="#E5484D" stroke-width="4" stroke-dasharray="4 6" d="M28,-48 L28,-66 L40,-78"/>'
    + '<path class="line" fill="#FBB866" d="M0,-40 L10,-47 L46,-47 L36,-40 Z"/>'
    + '<path class="line" fill="#D9822A" d="M36,-40 L46,-47 L46,29 L36,36 Z"/>'
    + solid(front, '#F59E3A', '#DF8726',
      '<path fill="#fff" d="M0,-30 L36,-30 L36,-22 L0,-22 Z"/>', [4, 4], false)
    // Label (orange slice)
    + '<circle class="thin" fill="#fff" cx="22" cy="2" r="11"/>'
    + '<circle fill="#F7C04A" stroke="#E08A1E" stroke-width="2" cx="22" cy="2" r="7.5"/>'
    + '<path stroke="#fff" stroke-width="1.6" d="M22,-4 L22,8 M16.8,-1 L27.2,5 M16.8,5 L27.2,-1"/>'
    + '<path class="thin" stroke-width="2.5" fill="#7CC46A" d="M24,-9 Q30,-14 33,-9 Q28,-6 24,-9 Z"/>'
    + hl('M5,-14 L5,-2', 3.5, 0.7);
};

const WAND = () => {
  const s = starD(12, -100, 27, 0.48);
  return '<g transform="rotate(8)">'
    + rod('M0,42 L0,-76', 7, '#8E6CCF')
    + '<path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55" d="M-2,24 L-2,-70"/>'
    + '<rect class="line" stroke-width="3" fill="#F5C542" x="-7" y="-80" width="14" height="9" rx="3"/>'
    + '<circle class="line" stroke-width="3" fill="#F5C542" cx="0" cy="45" r="6"/>'
    + '</g>'
    + solid(s, '#F5C542', '#E0A526', '', [5, 6])
    + hl('M-2,-108 L6,-116', 4, 0.8)
    + sparkle(-28, -118, 9, '#F5C542') + sparkle(48, -132, 7, '#F5C542') + sparkle(50, -72, 6, '#fff');
};

const UMBRELLA = (L: ViewLayout) => {
  const xs = [-112, -56, 0, 56, 112];
  const rib = (x: number) => `M0,0 Q${x * 0.86},${x === 0 ? 0 : 4} ${x},58`;
  const dome = 'M-112,58 C-106,12 -60,0 0,0 C60,0 106,12 112,58 Q84,47 56,58 Q28,47 0,58 Q-28,47 -56,58 Q-84,47 -112,58 Z';
  // Colored panels (every other one white)
  const panel = (i: number) => `M0,0 Q${xs[i] * 0.86},${xs[i] === 0 ? 0 : 4} ${xs[i]},58 Q${(xs[i] + xs[i + 1]) / 2},47 ${xs[i + 1]},58 `
    + `Q${xs[i + 1] * 0.86},${xs[i + 1] === 0 ? 0 : 4} 0,0 Z`;
  // In the front view it is held over the head. In three-quarter and side views the face is near the hand, so it is held straight up to keep it off the face
  return `<g transform="rotate(${L.q34 ? 3 : L.side ? -6 : -20})">`
    + rod('M0,0 L0,-252', 5, '#7D828C')
    // Handle (J shape)
    + rod('M0,6 L0,30 Q0,46 13,46 Q24,46 24,34', 9, '#8A5A34')
    + '<g transform="translate(0,-310)">'
    + `<path fill="#E5605A" d="${dome}"/>`
    + `<path fill="#FFF3EE" d="${panel(1)} ${panel(3)}"/>`
    + `<path fill="#C94943" opacity=".9" d="M112,58 Q84,47 56,58 Q${56 * 0.86},4 0,0 C60,0 106,12 112,58 Z"/>`
    + `<path class="thin" d="${[xs[1], xs[2], xs[3]].map(rib).join(' ')}"/>`
    + `<path class="line" fill="none" d="${dome}"/>`
    + hl('M-92,36 Q-80,14 -50,8', 5, 0.7)
    + rod('M0,-2 L0,-16', 4, '#7D828C')
    + '<g fill="#7D828C" stroke="#1A1A1A" stroke-width="2.5">' + xs.map(x => `<circle cx="${x}" cy="58" r="3"/>`).join('') + '</g>'
    + '</g></g>';
};

const MIC = (L: ViewLayout) => {
  const grill = circ(0, -50, 20);
  const mesh = [-24, -16, -8, 0, 8, 16, 24].map(o => `M${o},-74 L${o},-26 M-24,${-50 + o} L24,${-50 + o}`).join(' ');
  return '<path fill="none" stroke="#1A1A1A" stroke-width="3.5" stroke-linecap="round" d="M2,34 C4,60 26,62 22,82 C18,100 -4,96 0,116"/>'
    + `<g transform="rotate(${L.q34 ? -4 : L.side ? 8 : -22})">`
    + solid('M-10,-26 L10,-26 L6,34 Q0,39 -6,34 Z', '#3B3F4A', '#262930', '', [4, 3])
    + '<path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45" d="M-5,-18 L-3,26"/>'
    + '<rect class="line" stroke-width="3.5" fill="#E5484D" x="-12" y="-33" width="24" height="9" rx="3"/>'
    + solid(grill, '#C9CED6', '#A3AAB5', `<path fill="none" stroke="#7F8792" stroke-width="2" d="${mesh}"/>`, [5, 5])
    + hl('M-12,-58 Q-8,-66 -1,-68', 4, 0.85)
    + '</g>';
};

const BOUQUET = () => {
  const leaves = '<path class="line" stroke-width="3.5" fill="#6CC070" d="M-8,-40 C-34,-50 -44,-70 -42,-84 C-28,-76 -16,-62 -8,-40 Z"/>'
    + '<path class="line" stroke-width="3.5" fill="#57A85C" d="M18,-42 C40,-48 54,-66 54,-82 C40,-76 26,-62 18,-42 Z"/>';
  const fl = (x: number, y: number, r: number, fill: string, shade: string, a0 = -90) =>
    solid(flower(x, y, r, 5, a0), fill, shade, '', [2.5, 3], false, 3.5)
    + `<circle class="thin" stroke-width="2.5" fill="#F5C542" cx="${x}" cy="${y}" r="${f1(r * 0.3)}"/>`;
  return '<path class="line" fill="#D8B98C" d="M-40,-46 L-30,-72 L-12,-60 L6,-80 L24,-62 L44,-74 L46,-46 L4,24 Z"/>'
    + leaves
    + '<g fill="#fff" stroke="#1A1A1A" stroke-width="2.5"><circle cx="-30" cy="-58" r="4.5"/><circle cx="-22" cy="-82" r="4"/><circle cx="40" cy="-58" r="4.5"/><circle cx="30" cy="-92" r="4"/></g>'
    + fl(-14, -66, 17, '#F28DB2', '#DB6E96', -80)
    + fl(22, -70, 16, '#F7B0C8', '#E58FAD', -100)
    + fl(4, -94, 15, '#F28DB2', '#DB6E96', -90)
    + solid('M-38,-44 Q4,-30 46,-48 L6,26 Q2,31 -2,26 Z', '#E9D3B0', '#CFB287',
      '<path class="thin" stroke="#B8976A" stroke-width="2.5" d="M4,-36 L6,22"/>', [5, 4])
    // Ribbon (tied above the hand)
    + '<path class="line" stroke-width="3.5" fill="#E5484D" d="M2,-20 C-12,-32 -22,-22 -16,-14 C-12,-10 -4,-14 2,-20 Z M2,-20 C16,-32 26,-22 20,-14 C16,-10 8,-14 2,-20 Z"/>'
    + '<circle class="line" stroke-width="3.5" fill="#C23439" cx="2" cy="-19" r="4.5"/>';
};

const PHONE = () => {
  const body = 'M-12,-72 L18,-72 Q26,-72 26,-64 L26,12 Q26,20 18,20 L-12,20 Q-20,20 -20,12 L-20,-64 Q-20,-72 -12,-72 Z';
  const icons = [[-12, -54, '#F5C542'], [0, -54, '#E5484D'], [12, -54, '#2BB673'], [-12, -42, '#fff'], [0, -42, '#F28DB2'], [12, -42, '#8E6CCF']] as const;
  return '<g transform="translate(6,-8) rotate(-6)">'
    + solid(body, '#4F5D75', '#3C475C', '', [4, 4])
    + '<rect fill="#8FD3F4" stroke="#1A1A1A" stroke-width="2.5" x="-15" y="-64" width="36" height="76" rx="4"/>'
    + '<path fill="#6AD7E5" d="M-15,-6 Q3,-18 21,-10 L21,8 Q21,12 17,12 L-11,12 Q-15,12 -15,8 Z"/>'
    + icons.map(([x, y, c]) => `<rect fill="${c}" stroke="#1A1A1A" stroke-width="1.5" x="${x - 4}" y="${y - 4}" width="8" height="8" rx="2.5"/>`).join('')
    + '<rect fill="#1A1A1A" x="-1" y="-69" width="8" height="2.5" rx="1.2"/>'
    + '<path fill="#fff" opacity=".35" d="M8,-64 L21,-64 L21,-50 L-6,-22 L-15,-22 Z"/>'
    + '</g>';
};

const DONUT = () => {
  const [cx, cy] = [14, -24];
  const ring = `${circ(cx, cy, 28)} ${circ(cx, cy, 9)}`;
  let icing = '';
  for (let i = 0; i <= 56; i++) {
    const t = (i / 56) * Math.PI * 2, r = 23 + 2.6 * Math.sin(t * 7);
    icing += `${i ? 'L' : 'M'}${f1(cx + r * Math.cos(t))},${f1(cy + r * Math.sin(t))} `;
  }
  icing += `Z ${circ(cx, cy, 13)}`;
  const spr: [number, number, number, string][] = [[-4, -32, 30, '#fff'], [6, -44, -20, '#F5C542'], [24, -42, 50, '#6AD7E5'], [32, -26, -10, '#fff'],
    [30, -12, 40, '#8FD18F'], [14, -5, -30, '#F5C542'], [-2, -16, 70, '#6AD7E5'], [16, -40, 80, '#fff']];
  return solid(ring, '#E2A55A', '#C8873B', '', [5, 6], true)
    + solid(icing, '#F28DB2', '#D96E96',
      spr.map(([x, y, a, c]) => `<rect fill="${c}" stroke="#1A1A1A" stroke-width="1.2" x="${x - 4}" y="${y - 1.5}" width="8" height="3" rx="1.5" transform="rotate(${a} ${x} ${y})"/>`).join(''),
      [3, 4], true, 3.5)
    + hl('M-4,-38 Q2,-46 12,-47', 3.5, 0.75);
};

const MAGNIFIER = () => {
  return '<g transform="rotate(14)">'
    + rod('M0,36 L0,-26', 10, '#6B4A2B')
    + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".45" d="M-2.5,24 L-2.5,-20"/>'
    + '<rect class="line" stroke-width="3.5" fill="#D9A441" x="-6" y="-38" width="12" height="12" rx="2"/>'
    + '<circle class="line" fill="#D9A441" cx="0" cy="-68" r="31"/>'
    + '<circle fill="#B9852A" cx="3" cy="-65" r="27"/>'
    + '<circle fill="#E4F6FC" stroke="#1A1A1A" stroke-width="3" cx="0" cy="-68" r="22"/>'
    + '<path fill="#BFE6F3" d="M18,-80 A22,22 0 0 1 -12,-50 A26,26 0 0 0 18,-80 Z"/>'
    + hl('M-13,-74 Q-10,-84 -1,-87', 4.5, 0.9)
    + '</g>';
};

const GUITAR = () => {
  const body = 'M0,40 C19,40 29,50 29,64 C29,74 23,79 25,86 C42,92 44,136 0,138 C-44,136 -42,92 -25,86 C-23,79 -29,74 -29,64 C-29,50 -19,40 0,40 Z';
  const frets = [-62, -46, -30, -16, -2, 12, 26].map(y => `M-6,${y} L6,${y}`).join(' ');
  return '<g transform="rotate(-10)">'
    + solid(body, '#E08A3C', '#C26C26',
      '<path fill="#F0A85C" opacity=".8" d="M0,48 C12,48 20,56 20,66 C20,76 10,82 0,82 C-10,82 -20,76 -20,66 C-20,56 -12,48 0,48 Z"/>', [7, 6])
    + '<circle fill="#3A2A1E" stroke="#1A1A1A" stroke-width="3" cx="0" cy="92" r="11"/>'
    + '<circle fill="none" stroke="#F6E2C0" stroke-width="2" cx="0" cy="92" r="14.5"/>'
    + '<rect class="thin" fill="#5A3B22" x="-13" y="114" width="26" height="7" rx="3"/>'
    // Neck and tuning pegs
    + '<path class="line" stroke-width="4" fill="#5A3B22" d="M-8,-76 L-11,-100 Q0,-107 11,-100 L8,-76 Z"/>'
    + '<g fill="#E8E2D6" stroke="#1A1A1A" stroke-width="2"><circle cx="-14" cy="-94" r="3.5"/><circle cx="-13" cy="-84" r="3.5"/><circle cx="14" cy="-94" r="3.5"/><circle cx="13" cy="-84" r="3.5"/></g>'
    + '<path class="line" stroke-width="4" fill="#7A5230" d="M-7,-78 L7,-78 L7,84 L-7,84 Z"/>'
    + `<path fill="none" stroke="#C9B48E" stroke-width="2" d="${frets}"/>`
    + '<path fill="none" stroke="#F4EEE2" stroke-width="1.2" d="M-3.5,-78 L-3.5,118 M0,-78 L0,118 M3.5,-78 L3.5,118"/>'
    + hl('M-30,96 Q-30,118 -14,128', 4, 0.6)
    + '</g>';
};

const SWORD = () => {
  const blade = 'M-9,-24 L-9,-118 Q0,-138 9,-118 L9,-24 Z';
  return '<g transform="rotate(8)">'
    + solid(blade, '#E4EBF2', '#C1CCD8', '<path fill="none" stroke="#A7B4C2" stroke-width="2.5" stroke-linecap="round" d="M0,-30 L0,-118"/>', [5, 0])
    + hl('M-5,-34 L-5,-110', 2.5, 0.9)
    + rod('M0,-14 L0,24', 9, '#8A4B2E')
    + '<path fill="none" stroke="#5E301C" stroke-width="2" d="M-4.5,-8 L4.5,-4 M-4.5,2 L4.5,6 M-4.5,12 L4.5,16"/>'
    + '<circle class="line" stroke-width="3.5" fill="#F5C542" cx="0" cy="31" r="7"/>'
    + solid('M-24,-29 L24,-29 Q30,-29 30,-23 Q30,-17 24,-17 L-24,-17 Q-30,-17 -30,-23 Q-30,-29 -24,-29 Z', '#F5C542', '#DDA425', '', [3, 3], false, 4)
    + '<circle fill="#4C8BF5" stroke="#1A1A1A" stroke-width="2.5" cx="0" cy="-23" r="4.5"/>'
    + '</g>';
};

const BURGER = () => {
  return solid('M-18,-14 L46,-14 Q46,4 32,4 L-4,4 Q-18,4 -18,-14 Z', '#E8A54E', '#CC8635', '', [3, 4])
    + solid('M-16,-27 L44,-27 Q50,-27 50,-21 Q50,-15 44,-15 L-16,-15 Q-22,-15 -22,-21 Q-22,-27 -16,-27 Z', '#7A4A2A', '#5E3620', '', [3, 3], false, 4)
    + '<path class="line" stroke-width="3.5" fill="#F5C542" d="M-20,-31 L48,-31 L46,-25 L38,-15 L32,-25 L12,-25 L6,-16 L0,-25 L-20,-25 Z"/>'
    + '<path class="line" stroke-width="3.5" fill="#7CC46A" d="M-22,-34 Q-16,-27 -9,-33 Q-2,-27 5,-33 Q12,-27 19,-33 Q26,-27 33,-33 Q40,-27 50,-34 L48,-38 L-20,-38 Z"/>'
    + solid('M-20,-36 C-20,-66 48,-66 48,-36 Q48,-32 44,-32 L-16,-32 Q-20,-32 -20,-36 Z', '#E8A54E', '#CC8635', '', [5, 5])
    + '<g fill="#FFF7E6" stroke="#1A1A1A" stroke-width="1.2"><ellipse cx="2" cy="-50" rx="3" ry="1.8" transform="rotate(-20 2 -50)"/><ellipse cx="16" cy="-55" rx="3" ry="1.8"/>'
    + '<ellipse cx="30" cy="-49" rx="3" ry="1.8" transform="rotate(25 30 -49)"/><ellipse cx="12" cy="-43" rx="3" ry="1.8" transform="rotate(10 12 -43)"/><ellipse cx="-8" cy="-42" rx="3" ry="1.8" transform="rotate(-35 -8 -42)"/></g>'
    + hl('M-10,-46 Q-6,-55 4,-58', 3.5, 0.7);
};

/* ---------- Go-themed held items ---------- */

const MONO = 'Menlo, Consolas, DejaVu Sans Mono, monospace';
/** Text (readable even when flipped) */
const txt = (x: number, y: number, size: number, s: string, fill = '#fff', extra = '') =>
  unflip(x, `<text x="${x}" y="${y}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${fill}"${extra}>${s}</text>`);

// Rubber duck: resting on the palm (a debugging buddy)
const DUCK = () => {
  const body = 'M-26,-44 Q-14,-30 -2,-34 C10,-40 38,-40 40,-20 C42,-4 28,4 8,4 C-10,4 -24,-6 -26,-22 Z';
  return '<g transform="translate(10,2)">' + solid(body, '#F5C542', '#E0A526',
    '<path fill="none" stroke="#C98F1C" stroke-width="3" stroke-linecap="round" d="M0,-20 Q12,-8 26,-18"/>', [6, 6])
    + solid(circ(16, -56, 18), '#F5C542', '#E0A526', '', [5, 5])
    + '<path class="line" stroke-width="3.5" fill="#F08A3C" d="M30,-60 Q46,-63 49,-54 Q44,-46 31,-48 Z"/>'
    + '<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M32,-53 L46,-54"/>'
    + '<circle fill="#1A1A1A" cx="22" cy="-61" r="3.6"/><circle fill="#fff" cx="23.2" cy="-62.4" r="1.2"/>'
    + hl('M2,-62 Q4,-70 12,-72', 3.5, 0.75) + hl('M-18,-30 Q-14,-26 -8,-26', 3, 0.6) + '</g>';
};

// Go-colored mug (":="): gripped by the handle
const GOMUG = () => {
  const cup = 'M10,-36 L56,-36 L54,14 Q54,21 47,21 L19,21 Q12,21 12,14 Z';
  return '<path fill="none" stroke="#B8C2CC" stroke-width="3.5" stroke-linecap="round" d="M26,-50 q-7,-9 0,-18 q7,-9 0,-18 M40,-52 q-7,-9 0,-18 q7,-9 0,-18"/>'
    + rod('M13,-26 C-8,-26 -8,8 13,8', 7, '#00ADD8')
    + solid(cup, '#00ADD8', '#0089AD',
      hl('M17,-26 L18,8', 4, 0.55), [6, 0])
    + '<ellipse class="line" stroke-width="4" fill="#5DC9E2" cx="33" cy="-36" rx="23" ry="5.5"/>'
    + '<ellipse fill="#6B4226" cx="33" cy="-35.5" rx="18" ry="3.2"/>'
    // ":=" (drawn as shapes, not text; the arrangement does not look the same when mirrored, so it is unflipped)
    + unflip(34, '<g fill="#fff" stroke="#1A1A1A" stroke-width="1.5"><circle cx="24" cy="-14" r="3.2"/><circle cx="24" cy="-2" r="3.2"/>'
      + '<rect x="31" y="-15" width="16" height="5" rx="2"/><rect x="31" y="-6" width="16" height="5" rx="2"/></g>');
};

// Keyboard: held upright by the left edge (rows of keys visible)
const KEYBOARD = () => {
  const base = 'M-24,-84 L22,-84 Q30,-84 30,-76 L30,66 Q30,74 22,74 L-24,74 Q-32,74 -32,66 L-32,-76 Q-32,-84 -24,-84 Z';
  let keys = '';
  for (let r = 0; r < 12; r++) {
    const y = -76 + r * 12;
    for (const x of [-26, -14]) {
      const c = r === 0 && x === -26 ? '#CE3262' : r === 11 && x === -14 ? '#00ADD8' : '#EEF1F5';
      keys += `<rect fill="${c}" stroke="#1A1A1A" stroke-width="2" x="${x}" y="${y}" width="10" height="9.5" rx="2.5"/>`;
    }
    if (r < 3 || r > 8) keys += `<rect fill="#EEF1F5" stroke="#1A1A1A" stroke-width="2" x="-2" y="${y}" width="10" height="9.5" rx="2.5"/>`;
  }
  // Space bar (tall and narrow)
  keys += '<rect fill="#EEF1F5" stroke="#1A1A1A" stroke-width="2" x="-2" y="-40" width="10" height="69.5" rx="3"/>';
  for (let r = 0; r < 12; r++) keys += `<rect fill="#EEF1F5" stroke="#1A1A1A" stroke-width="2" x="12" y="${-76 + r * 12}" width="10" height="9.5" rx="2.5"/>`;
  return '<g transform="translate(26,-44) rotate(-8) scale(.9)">'
    + '<path class="line" fill="#2B2F38" d="M-24,-80 L26,-80 Q35,-80 35,-71 L35,70 Q35,79 26,79 L-24,79 Z"/>'
    + solid(base, '#4A505C', '#363B45', keys + '<path fill="#fff" opacity=".22" d="M-32,-84 L-12,-84 L-32,-40 Z"/>', [4, 4])
    + '</g>';
};

// Tablet: terminal on the screen ($ go run .)
const TABLET = () => {
  const body = 'M-12,-96 L46,-96 Q56,-96 56,-86 L56,6 Q56,16 46,16 L-12,16 Q-22,16 -22,6 L-22,-86 Q-22,-96 -12,-96 Z';
  return '<g transform="translate(10,-6) rotate(-6)">'
    + solid(body, '#5A6377', '#434B5C', '', [4, 4])
    + '<rect fill="#1E2430" stroke="#1A1A1A" stroke-width="2.5" x="-15" y="-88" width="64" height="96" rx="4"/>'
    // Title bar
    + '<path fill="#3A4252" d="M-13.8,-86.8 L47.8,-86.8 L47.8,-78 L-13.8,-78 Z"/>'
    + '<circle fill="#E5605A" cx="-8" cy="-82.4" r="2"/><circle fill="#F5C542" cx="-1.5" cy="-82.4" r="2"/><circle fill="#5BC06C" cx="5" cy="-82.4" r="2"/>'
    + unflip(17, '<text x="-10" y="-64" font-family="' + MONO + '" font-size="10" font-weight="700" fill="#5DC9E2">$ go run .</text>')
    + '<g stroke-linecap="round" stroke-width="4" fill="none">'
    + '<path stroke="#7F8AA0" d="M-9,-52 L28,-52 M-9,-42 L14,-42"/>'
    + '<path stroke="#00A29C" d="M-9,-32 L34,-32"/>'
    + '<path stroke="#7F8AA0" d="M-9,-22 L20,-22"/>'
    + '</g>'
    + unflip(17, '<text x="-10" y="-4" font-family="' + MONO + '" font-size="10" font-weight="700" fill="#5BC06C">ok ✓</text>')
    + '<rect fill="#5DC9E2" x="18" y="-12" width="6" height="9"/>'
    + '<path fill="#fff" opacity=".16" d="M24,-88 L49,-88 L49,-70 L-6,8 L-15,8 L-15,-6 Z"/>'
    + '</g>';
};

// Cardboard box (go.mod label): carried on the palm
const GOPACKAGE = () => {
  const front = 'M-12,-48 L40,-48 L40,8 L-12,8 Z';
  return '<g transform="translate(4,-4)">'
    + '<path class="line" fill="#E8BE84" d="M-12,-48 L4,-62 L56,-62 L40,-48 Z"/>'
    + '<path fill="#C99556" d="M14,-62 L26,-62 L10,-48 L-2,-48 Z" opacity=".85"/>'
    + '<path class="line" fill="#B9844B" d="M40,-48 L56,-62 L56,-6 L40,8 Z"/>'
    + solid(front, '#D6A46A', '#BE8A4F',
      '<path fill="#C99556" d="M-2,-50 L10,-50 L10,-34 L-2,-34 Z"/>', [4, 4])
    + '<rect class="thin" fill="#fff" x="-2" y="-30" width="38" height="20" rx="2"/>'
    + txt(17, -16, 10.5, 'go.mod', '#1A1A1A')
    + '<path fill="none" stroke="#8C6234" stroke-width="2.5" stroke-linecap="round" d="M47,-40 L47,-20 M50,-44 L50,-24"/>'
    + '</g>';
};

// Stopwatch (benchmark): gripped by the bottom edge
const STOPWATCH = () => {
  const [cx, cy] = [12, -34];
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6, r0 = i % 3 ? 16 : 13.5;
    return `M${f1(cx + r0 * Math.sin(a))},${f1(cy - r0 * Math.cos(a))} L${f1(cx + 19 * Math.sin(a))},${f1(cy - 19 * Math.cos(a))}`;
  }).join(' ');
  return rod(`M${cx},${cy - 30} L${cx},${cy - 38}`, 7, '#C9CED6')
    + `<rect class="line" stroke-width="3.5" fill="#CE3262" x="${cx - 8}" y="${cy - 46}" width="16" height="8" rx="3"/>`
    + `<path class="line" stroke-width="3.5" fill="#C9CED6" d="M${cx + 20},${cy - 24} L${cx + 26},${cy - 30} L${cx + 31},${cy - 25} L${cx + 25},${cy - 19} Z"/>`
    + solid(circ(cx, cy, 30), '#00ADD8', '#0089AD', '', [5, 5])
    + `<circle fill="#fff" stroke="#1A1A1A" stroke-width="3" cx="${cx}" cy="${cy}" r="23"/>`
    + `<path fill="#BFE6F3" d="M${cx + 14},${cy + 18} A23,23 0 0 0 ${cx + 20},${cy - 11} A26,26 0 0 1 ${cx - 6},${cy + 22} Z" opacity=".8"/>`
    + `<path fill="none" stroke="#1A1A1A" stroke-width="2" stroke-linecap="round" d="${ticks}"/>`
    + txt(cx, cy + 13, 8, 'ns/op', '#0089AD')
    + `<path fill="none" stroke="#CE3262" stroke-width="3" stroke-linecap="round" d="M${cx},${cy} L${cx + 9},${cy - 13}"/>`
    + `<circle fill="#1A1A1A" cx="${cx}" cy="${cy}" r="3"/>`
    + hl(`M${cx - 22},${cy - 8} Q${cx - 20},${cy - 22} ${cx - 8},${cy - 28}`, 3.5, 0.7);
};

// Channel pipe (<-): a value (ball) pops out
const CHANPIPE = () => '<g transform="translate(12,0)">' + CHANPIPE_ART() + '</g>';
const CHANPIPE_ART = () => {
  const body = 'M-14,-70 L16,-70 L16,22 Q16,28 10,28 L-8,28 Q-14,28 -14,22 Z';
  const rim = 'M-22,-90 L24,-90 Q28,-90 28,-86 L28,-72 Q28,-68 24,-68 L-22,-68 Q-26,-68 -26,-72 L-26,-86 Q-26,-90 -22,-90 Z';
  return solid(body, '#00A29C', '#00807B', hl('M-8,-62 L-8,14', 4, 0.5), [6, 0])
    + txt(1, -32, 19, '&lt;-', '#fff', ' stroke="#1A1A1A" stroke-width="1.2" paint-order="stroke"')
    + solid(rim, '#00A29C', '#00807B', hl('M-18,-84 L-8,-84', 3.5, 0.6), [6, 4])
    + '<ellipse fill="#0B3B39" stroke="#1A1A1A" stroke-width="3" cx="1" cy="-90" rx="22" ry="5"/>'
    // Value (ball) popping out, with motion lines
    + solid(circ(6, -118, 12), '#FDDD00', '#E3C200', '', [3, 3], false, 4)
    + '<circle fill="#fff" opacity=".8" cx="2" cy="-122" r="3"/>'
    + '<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M-14,-108 L-18,-100 M26,-108 L30,-100 M6,-98 L6,-96"/>';
};

// Wrench (go vet / tools)
const WRENCH = () => {
  const head = 'M-9,-52 C-24,-58 -28,-86 -14,-98 L-7,-84 L7,-84 L14,-98 C28,-86 24,-58 9,-52 Z';
  return '<g transform="rotate(12)">'
    + rod('M0,-50 L0,30', 10, '#C9CED6')
    + '<path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6" d="M-2.5,-44 L-2.5,-20"/>'
    // Rubber grip (Go color)
    + rod('M0,-12 L0,30', 12, '#00ADD8')
    + '<path fill="none" stroke="#0089AD" stroke-width="2" d="M-6,20 L6,20 M-6,26 L6,26"/>'
    + solid(head, '#C9CED6', '#A3AAB5', '', [5, 4])
    + '<circle class="thin" stroke-width="2.5" fill="#A3AAB5" cx="0" cy="-66" r="4"/>'
    + hl('M-16,-84 Q-19,-72 -12,-62', 3.5, 0.8)
    + '</g>';
};

// Bug net (bug catching): one bug inside the net
const BUGNET = () => {
  const [hx, hy] = [8, -174];
  const bag = `M${hx - 30},${hy} C${hx - 32},${hy + 34} ${hx + 6},${hy + 62} ${hx + 34},${hy + 52} C${hx + 50},${hy + 44} ${hx + 36},${hy + 20} ${hx + 30},${hy} Z`;
  const mesh = [-20, -2, 16, 34].map(o => `M${hx + o - 30},${hy} L${hx + o + 20},${hy + 60} M${hx + o + 30},${hy} L${hx + o - 20},${hy + 60}`).join(' ');
  const bug = (x: number, y: number) =>
    `<path fill="none" stroke="#1A1A1A" stroke-width="2" stroke-linecap="round" d="M${x - 8},${y - 3} l-6,-3 M${x - 8},${y + 3} l-6,3 M${x + 8},${y - 3} l6,-3 M${x + 8},${y + 3} l6,3 M${x - 3},${y - 9} l-3,-6 M${x + 3},${y - 9} l3,-6"/>`
    + `<ellipse class="line" stroke-width="3" fill="#E5484D" cx="${x}" cy="${y}" rx="9" ry="10"/>`
    + `<path fill="#1A1A1A" d="M${x - 9},${y - 3} A9,10 0 0 1 ${x + 9},${y - 3} Z"/>`
    + `<path stroke="#1A1A1A" stroke-width="2" d="M${x},${y - 3} L${x},${y + 10}"/>`
    + `<circle fill="#1A1A1A" cx="${x - 4}" cy="${y + 4}" r="1.8"/><circle fill="#1A1A1A" cx="${x + 4}" cy="${y + 4}" r="1.8"/>`;
  const id = uid('hd');
  return '<g transform="rotate(6)">'
    + rod(`M0,40 L0,${hy + 24} L${hx - 4},${hy + 2}`, 6, '#C08A50')
    + '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55" d="M-1.5,24 L-1.5,-130"/>'
    + `<clipPath id="${id}"><path d="${bag}"/></clipPath>`
    + `<path fill="#fff" opacity=".55" d="${bag}"/>`
    + bug(hx + 16, hy + 34)
    + `<path clip-path="url(#${id})" fill="none" stroke="#8A97A8" stroke-width="1.6" opacity=".75" d="${mesh}"/>`
    + `<path class="thin" stroke-width="3" fill="none" d="${bag}"/>`
    + `<ellipse fill="none" stroke="#1A1A1A" stroke-width="9" cx="${hx}" cy="${hy}" rx="31" ry="9"/>`
    + `<ellipse fill="none" stroke="#5DC9E2" stroke-width="4" cx="${hx}" cy="${hy}" rx="31" ry="9"/>`
    + '</g>';
};

// Placard "go build ✓": raised and tilted slightly outward, away from the body
const PLACARD = () => {
  const board = 'M-40,-156 L40,-156 Q46,-156 46,-150 L46,-90 Q46,-84 40,-84 L-40,-84 Q-46,-84 -46,-90 L-46,-150 Q-46,-156 -40,-156 Z';
  return '<g transform="rotate(14)">'
    + rod('M0,44 L0,-90', 7, '#C08A50')
    + '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55" d="M-2,30 L-2,-80"/>'
    + solid(board, '#FFFDF6', '#E7E0CF',
      '<path fill="#00ADD8" d="M-50,-160 L50,-160 L50,-144 L-50,-144 Z"/><path fill="#0089AD" d="M14,-160 L50,-160 L50,-144 L12,-144 Z"/>'
      + '<path stroke="#1A1A1A" stroke-width="3" d="M-50,-144 L50,-144"/>', [5, 5])
    + txt(0, -118, 15, 'go build', '#1A1A1A')
    + '<circle class="thin" stroke-width="3" fill="#2BB673" cx="-14" cy="-100" r="9"/>'
    + '<path fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M-18.5,-100 L-15,-96.5 L-9,-103.5"/>'
    + txt(10, -95, 13, 'ok', '#2BB673')
    + '</g>';
};

// Game controller: gripped by the left grip (buttons in Go colors)
const GAMEPAD = () => {
  const body = 'M-6,-30 L58,-30 C72,-30 78,-18 78,-6 C78,10 72,20 64,20 C56,20 54,8 46,4 L6,4 C-2,8 -4,20 -12,20 C-20,20 -26,10 -26,-6 C-26,-18 -20,-30 -6,-30 Z';
  const dpad = 'M-10,-20 L-4,-20 L-4,-14 L2,-14 L2,-8 L-4,-8 L-4,-2 L-10,-2 L-10,-8 L-16,-8 L-16,-14 L-10,-14 Z';
  const btn = (x: number, y: number, c: string) => `<circle fill="${c}" stroke="#1A1A1A" stroke-width="2.5" cx="${x}" cy="${y}" r="4.6"/>`;
  return '<g transform="translate(8,-14) rotate(-6)">'
    + solid(body, '#5A6377', '#434B5C', '', [5, 5])
    + `<path fill="#2B2F38" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round" d="${dpad}"/>`
    + btn(60, -20, '#00ADD8') + btn(70, -11, '#CE3262') + btn(50, -11, '#FDDD00') + btn(60, -2, '#00A29C')
    + '<rect fill="#2B2F38" x="18" y="-16" width="8" height="3.5" rx="1.75"/><rect fill="#2B2F38" x="30" y="-16" width="8" height="3.5" rx="1.75"/>'
    + '<circle fill="#2B2F38" stroke="#1A1A1A" stroke-width="2" cx="20" cy="-3" r="5"/><circle fill="#2B2F38" stroke="#1A1A1A" stroke-width="2" cx="38" cy="-3" r="5"/>'
    + hl('M-18,-14 Q-14,-26 -2,-26', 3.5, 0.6)
    + '</g>';
};

/* ---------- Held items for meetups, conferences and releases ---------- */

// Megaphone: gripped by the pistol-style handle, mouth facing outward (right)
const MEGAPHONE = () => {
  const horn = 'M-14,-46 L50,-66 Q56,-68 56,-62 L56,-6 Q56,0 50,-2 L-14,-22 Z';
  return '<g transform="translate(4,0) rotate(-6)">'
    // Handle and trigger
    + rod('M0,-26 L-2,16', 10, '#3B3F4A')
    + '<path class="thin" stroke-width="3" fill="#C9CED6" d="M8,-22 Q14,-12 8,-4"/>'
    // Rear cap
    + '<rect class="line" stroke-width="4" fill="#C9CED6" x="-28" y="-46" width="16" height="24" rx="5"/>'
    + '<path fill="none" stroke="#A3AAB5" stroke-width="2.5" stroke-linecap="round" d="M-22,-40 L-22,-28"/>'
    + solid(horn, '#E5605A', '#C94943',
      '<path fill="#fff" d="M14,-60 L24,-62 L24,-6 L14,-10 Z"/>', [5, 6])
    + hl('M-8,-42 L34,-58', 3.5, 0.6)
    // Mouth (white rim and the dark inside)
    + '<ellipse class="line" fill="#F4F4F4" cx="56" cy="-34" rx="10" ry="33"/>'
    + '<ellipse fill="#3B3F4A" stroke="#1A1A1A" stroke-width="2.5" cx="57" cy="-34" rx="5.5" ry="25"/>'
    + '</g>';
};

// Telescoping pointer: from the grip toward the upper right in progressively thinner segments, with a small ball at the tip
const POINTER = () => {
  return '<g transform="rotate(38)">'
    + rod('M0,-150 L0,-112', 2.5, '#D5DAE1')
    + rod('M0,-114 L0,-72', 3.5, '#C9CED6')
    + rod('M0,-74 L0,-30', 4.5, '#BCC3CC')
    + '<g fill="#BCC3CC" stroke="#1A1A1A" stroke-width="2"><rect x="-4.5" y="-117" width="9" height="5" rx="2"/><rect x="-5.5" y="-77" width="11" height="5" rx="2"/></g>'
    + hl('M-1.2,-68 L-1.2,-36', 1.6, 0.8)
    // Grip
    + rod('M0,-30 L0,26', 9, '#00ADD8')
    + '<path fill="none" stroke="#0089AD" stroke-width="2" d="M-4.5,-22 L4.5,-22 M-4.5,-16 L4.5,-16 M-4.5,16 L4.5,16"/>'
    + '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55" d="M-2,-26 L-2,-20"/>'
    // Ball at the tip
    + solid(circ(0, -156, 7), '#CE3262', '#A82750', '', [2, 2], false, 3.5)
    + '<circle fill="#fff" opacity=".8" cx="-2" cy="-158" r="1.8"/>'
    + '</g>';
};

// Party popper: gripping the pointed cone, with streamers and confetti from the mouth
const POPPER = () => {
  const cone = 'M-4,26 L-26,-48 Q4,-60 26,-44 Z';
  const stripes = '<path fill="#FDDD00" d="M-30,-30 L30,-40 L30,-28 L-26,-18 Z M-22,0 L22,-10 L22,0 L-18,10 Z"/>';
  return '<g transform="translate(6,0) rotate(18)">'
    // Pull string
    + '<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M-4,26 C-6,36 2,40 -2,50"/>'
    + '<circle class="thin" stroke-width="2.5" fill="#F4F4F4" cx="-2" cy="53" r="4"/>'
    // Streamers (coming out of the mouth)
    + '<path fill="none" stroke="#1A1A1A" stroke-width="7" stroke-linecap="round" d="M-10,-54 C-20,-74 -4,-84 -14,-102 M4,-56 C10,-78 26,-74 22,-100 M14,-50 C30,-60 40,-50 50,-70"/>'
    + '<path fill="none" stroke="#5DC9E2" stroke-width="3.5" stroke-linecap="round" d="M-10,-54 C-20,-74 -4,-84 -14,-102"/>'
    + '<path fill="none" stroke="#FDDD00" stroke-width="3.5" stroke-linecap="round" d="M4,-56 C10,-78 26,-74 22,-100"/>'
    + '<path fill="none" stroke="#8FD18F" stroke-width="3.5" stroke-linecap="round" d="M14,-50 C30,-60 40,-50 50,-70"/>'
    + solid(cone, '#E0577F', '#C23F66', stripes, [5, 4])
    + hl('M-16,-36 L-6,0', 3.5, 0.6)
    // Mouth
    + '<path class="line" stroke-width="4" fill="#3B2A30" d="M-26,-48 Q4,-60 26,-44 Q2,-40 -26,-48 Z"/>'
    + '</g>'
    // Confetti
    + '<g stroke="#1A1A1A" stroke-width="1.5">'
    + '<rect fill="#FDDD00" x="-26" y="-104" width="8" height="5" rx="1.5" transform="rotate(-30 -22 -101)"/>'
    + '<rect fill="#5DC9E2" x="48" y="-104" width="8" height="5" rx="1.5" transform="rotate(25 52 -101)"/>'
    + '<rect fill="#CE3262" x="18" y="-122" width="8" height="5" rx="1.5" transform="rotate(60 22 -119)"/>'
    + '<circle fill="#8FD18F" cx="-2" cy="-118" r="3.2"/><circle fill="#FDDD00" cx="64" cy="-78" r="3.2"/>'
    + '</g>';
};

// Trophy cup: gripped by the stem. Gold, two handles, a base
const TROPHY = () => {
  const cup = 'M-26,-92 L34,-92 Q34,-52 4,-44 Q-26,-52 -26,-92 Z';
  return '<g transform="translate(10,-6)">'
    // Handles (behind the cup)
    + rod('M-24,-84 C-44,-86 -42,-58 -16,-58', 5, '#F5C542')
    + rod('M32,-84 C52,-86 50,-58 24,-58', 5, '#F5C542')
    // Stem
    + solid('M-2,-46 L10,-46 L12,8 L-4,8 Z', '#F5C542', '#DDA425', '', [3, 0], false, 4)
    + '<rect class="line" stroke-width="4" fill="#F5C542" x="-10" y="-50" width="28" height="8" rx="4"/>'
    // Base
    + solid('M-16,8 L24,8 L28,28 L-20,28 Z', '#5A3B22', '#43301C', '', [4, 3], false, 4)
    + '<rect fill="#F5C542" stroke="#1A1A1A" stroke-width="2" x="-6" y="14" width="16" height="8" rx="2"/>'
    + solid(cup, '#F5C542', '#DDA425',
      '<path fill="#FBE08A" opacity=".9" d="M-14,-92 L-6,-92 L-6,-56 L-14,-62 Z"/>', [7, 5])
    + '<rect class="line" stroke-width="4" fill="#F5C542" x="-30" y="-98" width="68" height="9" rx="4.5"/>'
    // Star
    + solid(starD(4, -72, 11, 0.48), '#fff', '#F4EEDA', '', [2, 2], false, 3)
    + hl('M-20,-84 Q-20,-68 -12,-60', 3.5, 0.75)
    + '</g>';
};

// Clipboard: gripped by the left edge. Roster lines and check marks
const CLIPBOARD = () => {
  const board = 'M-12,-100 L46,-100 Q54,-100 54,-92 L54,12 Q54,20 46,20 L-12,20 Q-20,20 -20,12 L-20,-92 Q-20,-100 -12,-100 Z';
  const row = (y: number, done: boolean) =>
    `<rect fill="#fff" stroke="#1A1A1A" stroke-width="2" x="-8" y="${y - 4}" width="8" height="8" rx="1.5"/>`
    + (done ? `<path fill="none" stroke="#2BB673" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M-7,${y - 1} L-4,${y + 2.5} L2,${y - 5}"/>` : '')
    + `<path fill="none" stroke="#9AA4B2" stroke-width="3" stroke-linecap="round" d="M6,${y} L${done ? 38 : 32},${y}"/>`;
  return '<g transform="translate(10,-4) rotate(-6)">'
    + solid(board, '#C08A50', '#A0703C', '', [4, 4])
    // Paper
    + '<path fill="#E7E0CF" d="M-12,-86 L48,-86 L48,12 L-12,12 Z"/>'
    + '<path fill="#FFFDF6" stroke="#1A1A1A" stroke-width="2.5" stroke-linejoin="round" d="M-14,-88 L46,-88 L46,10 L-14,10 Z"/>'
    + row(-66, true) + row(-50, true) + row(-34, true) + row(-18, false) + row(-2, false)
    // Clip
    + solid('M2,-106 L30,-106 Q34,-106 34,-102 L34,-86 L-2,-86 L-2,-102 Q-2,-106 2,-106 Z', '#C9CED6', '#A3AAB5', '', [3, 3], false, 3.5)
    + '<rect class="thin" stroke-width="2.5" fill="#A3AAB5" x="10" y="-112" width="12" height="8" rx="3"/>'
    + hl('M3,-100 L14,-100', 2.5, 0.8)
    + '</g>';
};

// Toy rocket: gripped by the body and pointed to the upper right (release / deploy)
const ROCKET = () => {
  const body = 'M-15,22 L-15,-58 C-15,-82 -6,-98 0,-108 C6,-98 15,-82 15,-58 L15,22 Z';
  return '<g transform="translate(16,-14) rotate(30)">'
    // Flame
    + '<path class="line" stroke-width="3.5" fill="#F59E3A" d="M-10,30 Q-12,48 0,66 Q12,48 10,30 Z"/>'
    + '<path fill="#FDDD00" d="M-5,32 Q-5,44 0,54 Q5,44 5,32 Z"/>'
    // Fins (back)
    + solid('M-14,-6 L-32,16 L-32,30 L-14,22 Z', '#00ADD8', '#0089AD', '', [3, 3], false, 4)
    + solid('M14,-6 L32,16 L32,30 L14,22 Z', '#00ADD8', '#0089AD', '', [3, 3], false, 4)
    + solid(body, '#F4F6F8', '#D5DBE2',
      '<path fill="#00ADD8" d="M-20,-70 L20,-70 L20,-120 L-20,-120 Z"/><path fill="#0089AD" d="M8,-70 L20,-70 L20,-120 L4,-120 Z"/>'
      + '<path stroke="#1A1A1A" stroke-width="3" d="M-20,-70 L20,-70"/>', [5, 0])
    // Window
    + '<circle fill="#C9CED6" stroke="#1A1A1A" stroke-width="3" cx="0" cy="-48" r="9"/>'
    + '<circle fill="#5DC9E2" stroke="#1A1A1A" stroke-width="2" cx="0" cy="-48" r="5.5"/>'
    + '<circle fill="#fff" opacity=".85" cx="-2" cy="-50" r="1.8"/>'
    // Bottom band and center fin
    + '<rect class="line" stroke-width="3.5" fill="#00ADD8" x="-17" y="18" width="34" height="9" rx="3"/>'
    + '<path class="line" stroke-width="3.5" fill="#0089AD" d="M-3,0 L3,0 L3,24 L-3,24 Z"/>'
    + hl('M-9,-68 L-9,-28', 3, 0.7)
    + '</g>';
};

// Name tag (a card held in the hand): HELLO band and name lines
const NAMEBADGE = () => {
  const card = 'M-12,-74 L56,-74 Q64,-74 64,-66 L64,-6 Q64,2 56,2 L-12,2 Q-20,2 -20,-6 L-20,-66 Q-20,-74 -12,-74 Z';
  return '<g transform="translate(8,-6) rotate(-8)">'
    + solid(card, '#CE3262', '#A82750',
      '<path fill="#FFFDF6" d="M-16,-50 L60,-50 L60,-10 L-16,-10 Z"/>'
      + '<path fill="#E7E0CF" d="M44,-50 L60,-50 L60,-10 L40,-10 Z"/>'
      + '<path stroke="#1A1A1A" stroke-width="2.5" d="M-20,-50 L64,-50 M-20,-10 L64,-10"/>', [4, 4])
    + txt(22, -56, 13, 'HELLO', '#fff')
    + '<path fill="none" stroke="#1A1A1A" stroke-width="4" stroke-linecap="round" d="M-6,-32 Q6,-40 14,-30 T34,-30 Q42,-34 48,-28"/>'
    + '<path fill="none" stroke="#9AA4B2" stroke-width="2.5" stroke-linecap="round" d="M-6,-18 L44,-18"/>'
    + hl('M-12,-68 L4,-68', 3, 0.6)
    + '</g>';
};

/* ---------- Seasonal, event and PC-work held items ---------- */

/**
 * Open laptop: drawn assuming the hand (origin) is on the right side of the keyboard (in the typing pose both hands are in front of the body; right hand = origin, left hand = 64 left of the origin and farther back).
 * In the front and three-quarter views the back of the lid (GO mark) faces the viewer and the Gopher peeks over the screen. In the side view the lid is seen from the side.
 * In poses with the hands in front of the body, the hands are drawn in front of this laptop (handsOver), so they appear to rest on the keyboard
 */
const OPENLAPTOP = (L: ViewLayout) => {
  const logo = (x: number, y: number, rx: number, ry: number) =>
    `<ellipse fill="#00ADD8" stroke="#1A1A1A" stroke-width="3" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`
    + `<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6" d="M${f1(x - rx * 0.62)},${f1(y - ry * 0.25)} Q${f1(x - rx * 0.5)},${f1(y - ry * 0.62)} ${f1(x - rx * 0.12)},${f1(y - ry * 0.72)}"/>`
    + unflip(x, `<text x="${x}" y="${f1(y + ry * 0.36)}" text-anchor="middle" font-family="Arial Black, Arial" font-size="${f1(ry * 1.02)}" font-weight="900" fill="#fff"${rx < ry * 0.95 ? ` transform="translate(${x},0) scale(${f1(rx / ry)},1) translate(${-x},0)"` : ''}>GO</text>`);
  let art: string;
  if (L.side) {
    // Side: the keyboard (base) is horizontal under the hand; the lid stands from the hinge on the far side (in front of the face), tilted slightly back. Screen light along the edge
    const base = 'M-50,4 L44,4 Q50,4 50,9 Q50,14 44,14 L-50,14 Q-56,14 -56,9 Q-56,4 -50,4 Z';
    const lid = 'M40,8 L52,-50 Q53.5,-56 59,-55 Q63,-54 62,-48 L50,10 Q48,14 44,13 Q39,12 40,8 Z';
    art = solid(base, '#C9CED6', '#AAB1BC', hl('M-46,7.5 L-20,7.5', 2.5, 0.7), [3, 3], false, 4)
      + '<path fill="none" stroke="#7F8792" stroke-width="2" stroke-linecap="round" d="M-40,11 L36,11"/>'
      + '<path fill="none" stroke="#8FE3F2" stroke-width="3" stroke-linecap="round" opacity=".9" d="M43,4 L53,-46"/>'
      + solid(lid, '#C9CED6', '#AAB1BC', '', [3, 2], false, 4);
  } else if (L.q34) {
    // Three-quarter: the lid gets slightly lower and narrower toward the right (far side). Lid thickness on the left edge
    const base = 'M-84,-6 L22,-5 Q30,-5 31,1 Q31,8 24,9 L-86,11 Q-93,11 -93,4 Q-93,-6 -84,-6 Z';
    const lid = 'M-74,-58 L16,-52 Q24,-51 24,-44 L24,-10 Q24,-4 17,-4 L-74,-2 Q-82,-2 -82,-10 L-82,-50 Q-82,-58 -74,-58 Z';
    art = solid(base, '#9CA3AE', '#848C99', '', [3, 3], false, 4)
      + '<path class="line" stroke-width="3.5" fill="#AAB1BC" d="M-74,-58 Q-86,-58 -88,-48 L-88,-10 Q-88,-1 -80,-2 L-74,-2 Q-82,-2 -82,-10 L-82,-50 Q-82,-58 -74,-58 Z"/>'
      + solid(lid, '#C9CED6', '#AAB1BC', '<path fill="#fff" opacity=".35" d="M-84,-18 L-40,-62 L-28,-62 L-84,-4 Z"/>', [5, 5])
      + logo(-28, -30, 12.5, 15);
  } else {
    // Front: the near edge of the base shows thinly below the lid (back side)
    const base = 'M-96,-6 L32,-6 Q40,-6 41,1 Q42,10 33,10 L-97,10 Q-106,10 -105,1 Q-104,-6 -96,-6 Z';
    const lid = 'M-86,-55 L22,-55 Q30,-55 30,-47 L30,-10 Q30,-3 22,-3 L-86,-3 Q-94,-3 -94,-10 L-94,-47 Q-94,-55 -86,-55 Z';
    art = solid(base, '#9CA3AE', '#848C99', '', [3, 3], false, 4)
      + '<path fill="none" stroke="#6B7280" stroke-width="2.5" stroke-linecap="round" d="M-44,7 L-20,7"/>'
      + solid(lid, '#C9CED6', '#AAB1BC', '<path fill="#fff" opacity=".35" d="M-94,-16 L-50,-58 L-36,-58 L-94,-2 Z"/>', [5, 5])
      + logo(-32, -29, 15, 15);
  }
  return art;
};

// Birthday cake: resting on the palm, plate and all. White cream, strawberries, candles
const CAKE = () => {
  const [cx, rx, ry, top, bot] = [16, 32, 9, -52, -16];
  const side = `M${cx - rx},${top} L${cx - rx},${bot} A${rx},${ry} 0 0 0 ${cx + rx},${bot} L${cx + rx},${top} Z`;
  // Top cream (dripping over the edge)
  let drip = `M${cx - rx},${top} A${rx},${ry} 0 0 1 ${cx + rx},${top}`;
  const n = 8;
  for (let i = n; i > 0; i--) {
    const x0 = cx - rx + (2 * rx * i) / n, x1 = cx - rx + (2 * rx * (i - 1)) / n;
    const e = (x: number) => top + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    const len = i % 2 ? 9 : 4;
    const xm = (x0 + x1) / 2;
    drip += ` L${f1(x0)},${f1(e(x0) + 2)} C${f1(x0)},${f1(e(xm) + len + 4)} ${f1(x1)},${f1(e(xm) + len + 4)} ${f1(x1)},${f1(e(x1) + 2)}`;
  }
  drip += ' Z';
  const berry = (x: number, y: number) =>
    `<path class="line" stroke-width="3" fill="#E5484D" d="M${x},${y + 8} C${x - 9},${y + 2} ${x - 8},${y - 6} ${x},${y - 5} C${x + 8},${y - 6} ${x + 9},${y + 2} ${x},${y + 8} Z"/>`
    + `<path fill="#7CC46A" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round" d="M${x - 5},${y - 5} L${x},${y - 9} L${x + 5},${y - 5} L${x},${y - 3} Z"/>`
    + `<g fill="#FFE9A8"><circle cx="${x - 3}" cy="${y}" r="1"/><circle cx="${x + 3}" cy="${y + 1}" r="1"/><circle cx="${x}" cy="${y + 4}" r="1"/></g>`;
  return solid(`M-28,-4 A44,9 0 0 0 60,-4 A44,9 0 0 0 -28,-4 Z`, '#5DC9E2', '#3FAFC9', '', [0, -4], false, 4)
    + '<ellipse fill="none" stroke="#fff" stroke-width="2.5" opacity=".55" cx="16" cy="-5" rx="34" ry="5"/>'
    + solid(side, '#F2C98A', '#D9A863',
      `<path fill="#F28DB2" d="M${cx - rx - 4},-34 Q${cx},-24 ${cx + rx + 4},-34 L${cx + rx + 4},-28 Q${cx},-18 ${cx - rx - 4},-28 Z"/>`, [6, 0])
    + solid(drip, '#FFFDF6', '#E9E2D2', '', [0, 3], false, 4)
    + hl(`M${cx - rx + 6},-40 L${cx - rx + 6},-28`, 3.5, 0.6)
    + berry(-2, -53) + berry(34, -53)
    // Candles and flames
    + `<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M16,-86 L16,-91"/>`
    + solid('M11,-86 L21,-86 L21,-54 Q16,-51 11,-54 Z', '#00ADD8', '#0089AD',
      '<path fill="#fff" d="M10,-78 L22,-84 L22,-79 L10,-73 Z M10,-66 L22,-72 L22,-67 L10,-61 Z"/>', [3, 0], false, 3.5)
    + '<ellipse fill="#FDDD00" opacity=".35" cx="16" cy="-100" rx="13" ry="15"/>'
    + '<path class="line" stroke-width="3" fill="#F59E3A" d="M16,-112 C22,-104 24,-96 16,-91 C8,-96 10,-104 16,-112 Z"/>'
    + '<path fill="#FDDD00" d="M16,-104 C19,-100 19,-96 16,-94 C13,-96 13,-100 16,-104 Z"/>';
};

// Pumpkin bucket (jack-o'-lantern): carried hanging by the handle. Candy inside
const PUMPKIN = () => {
  const body = 'M4,22 C10,18 16,20 20,22 C38,20 48,36 48,54 C48,74 32,86 4,86 C-24,86 -40,74 -40,54 C-40,36 -30,20 -12,22 C-8,20 -2,18 4,22 Z';
  const cid = uid('hd');
  const candy = `<clipPath id="${cid}"><path d="M-60,-60 L70,-60 L70,28 L28,28 A24,6 0 0 1 -20,28 L-60,28 Z"/></clipPath>`
    + `<g clip-path="url(#${cid})">`
    // Lollipop
    + rod('M16,30 L20,4', 2.5, '#F4F4F4')
    + '<circle class="line" stroke-width="3" fill="#F28DB2" cx="21" cy="0" r="8"/>'
    + '<path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" d="M21,0 m-4,0 a4,4 0 1 1 4,4"/>'
    // Wrapped candy
    + '<path class="line" stroke-width="3" fill="#FDDD00" d="M-18,16 L-24,10 L-24,22 Z M2,16 L8,10 L8,22 Z"/>'
    + '<ellipse class="line" stroke-width="3" fill="#FDDD00" cx="-8" cy="16" rx="10" ry="7"/>'
    + '<path fill="none" stroke="#E0A526" stroke-width="2" stroke-linecap="round" d="M-12,12 L-5,20"/>'
    + '<rect class="line" stroke-width="3" fill="#6AD7E5" x="-1" y="18" width="12" height="12" rx="3" transform="rotate(-14 5 24)"/>'
    + '</g>';
  return '<g transform="translate(12,0)">' + rod('M-34,44 C-40,-14 34,-14 42,44', 3, '#3B3F4A')
    + solid(body, '#F28C28', '#D96F12',
      '<path fill="none" stroke="#C25E0E" stroke-width="2.5" stroke-linecap="round" d="M-18,26 Q-30,54 -18,82 M26,26 Q38,54 26,82"/>'
      // Face (eyes, nose, jagged mouth)
      + '<g fill="#3B2A1E" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round">'
      + '<path d="M-20,50 L-6,50 L-13,38 Z"/><path d="M14,50 L28,50 L21,38 Z"/><path d="M1,54 L7,54 L4,49 Z"/>'
      + '<path d="M-24,60 Q4,70 32,60 Q30,72 18,76 L14,70 L10,77 L-2,77 L-6,70 L-10,76 Q-22,72 -24,60 Z"/></g>'
      + '<path fill="#FDDD00" opacity=".5" d="M-17,49 L-9,49 L-13,42 Z M17,49 L25,49 L21,42 Z"/>', [6, 5])
    + '<ellipse fill="#3B2A1E" stroke="#1A1A1A" stroke-width="3.5" cx="4" cy="28" rx="24" ry="6"/>'
    + candy
    + '<path fill="none" stroke="#1A1A1A" stroke-width="3.5" stroke-linecap="round" d="M-20,28 A24,6 0 0 0 28,28"/>'
    + '<g fill="#7D828C" stroke="#1A1A1A" stroke-width="2"><circle cx="-36" cy="42" r="3"/><circle cx="44" cy="42" r="3"/></g>'
    + hl('M-32,46 Q-32,36 -24,30', 4, 0.6) + '</g>';
};

// Present: resting on the palm. Go-blue wrapping paper, yellow ribbon
const GIFTBOX = () => {
  const box = 'M-12,-46 L42,-46 L42,-2 Q42,2 38,2 L-8,2 Q-12,2 -12,-2 Z';
  const lid = 'M-16,-58 L46,-58 Q50,-58 50,-54 L50,-46 Q50,-42 46,-42 L-16,-42 Q-20,-42 -20,-46 L-20,-54 Q-20,-58 -16,-58 Z';
  const dots = [[-4, -34], [8, -14], [32, -36], [34, -10], [-4, -8], [24, -24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('');
  return '<g transform="translate(2,-2)">'
    + solid(box, '#00ADD8', '#0089AD',
      `<g fill="#5DC9E2">${dots}</g><path fill="#FDDD00" d="M10,-50 L20,-50 L20,6 L10,6 Z"/><path fill="#E3C200" d="M17,-50 L20,-50 L20,6 L17,6 Z"/>`
      + '<path stroke="#1A1A1A" stroke-width="2.5" d="M10,-46 L10,2 M20,-46 L20,2"/>', [5, 4])
    + solid(lid, '#00ADD8', '#0089AD',
      '<path fill="#FDDD00" d="M8,-62 L22,-62 L22,-38 L8,-38 Z"/><path stroke="#1A1A1A" stroke-width="2.5" d="M9,-58 L9,-42 M21,-58 L21,-42"/>', [3, 3], false, 4)
    // Knot and loops
    + '<path class="line" stroke-width="3.5" fill="#FDDD00" d="M15,-60 C2,-80 -16,-72 -8,-62 C-4,-58 6,-58 15,-60 Z M15,-60 C28,-80 46,-72 38,-62 C34,-58 24,-58 15,-60 Z"/>'
    + '<path fill="none" stroke="#E3C200" stroke-width="2.5" stroke-linecap="round" d="M4,-66 Q8,-63 12,-61 M26,-66 Q22,-63 18,-61"/>'
    + '<circle class="line" stroke-width="3.5" fill="#E3C200" cx="15" cy="-60" r="5"/>'
    + hl('M-14,-53 L-2,-53', 3, 0.7) + hl('M-6,-38 L-6,-24', 3, 0.5)
    + '</g>';
};

// Bug (insect): a small bug caught while debugging, pinched and shown off. Legs wiggling
const BUG = () => {
  const [x, y] = [8, -34];
  const shell = `M${x},${y - 14} C${x + 12},${y - 14} ${x + 16},${y - 2} ${x + 15},${y + 6} C${x + 14},${y + 15} ${x + 7},${y + 19} ${x},${y + 19} C${x - 7},${y + 19} ${x - 14},${y + 15} ${x - 15},${y + 6} C${x - 16},${y - 2} ${x - 12},${y - 14} ${x},${y - 14} Z`;
  return '<g transform="rotate(-8)">'
    // Legs (6) and motion lines
    + `<path fill="none" stroke="#1A1A1A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="`
    + `M${x - 13},${y - 4} l-8,-5 l-3,-6 M${x - 14},${y + 4} l-10,1 l-4,-4 M${x - 12},${y + 12} l-8,6 l0,6 `
    + `M${x + 13},${y - 4} l8,-5 l3,-6 M${x + 14},${y + 4} l10,1 l4,-4 M${x + 12},${y + 12} l8,6 l0,6"/>`
    + `<path fill="none" stroke="#1A1A1A" stroke-width="2" stroke-linecap="round" d="M${x - 30},${y - 12} q-3,5 0,10 M${x + 30},${y - 12} q3,5 0,10"/>`
    // Antennae
    + `<path fill="none" stroke="#1A1A1A" stroke-width="2.5" stroke-linecap="round" d="M${x - 4},${y - 22} Q${x - 8},${y - 34} ${x - 15},${y - 35} M${x + 4},${y - 22} Q${x + 8},${y - 34} ${x + 15},${y - 35}"/>`
    + `<circle fill="#CE3262" stroke="#1A1A1A" stroke-width="2" cx="${x - 16}" cy="${y - 35}" r="3"/><circle fill="#CE3262" stroke="#1A1A1A" stroke-width="2" cx="${x + 16}" cy="${y - 35}" r="3"/>`
    // Head
    + `<circle class="line" stroke-width="3.5" fill="#3B3F4A" cx="${x}" cy="${y - 17}" r="9"/>`
    + `<circle fill="#fff" stroke="#1A1A1A" stroke-width="1.5" cx="${x - 4}" cy="${y - 18}" r="3.6"/><circle fill="#fff" stroke="#1A1A1A" stroke-width="1.5" cx="${x + 4}" cy="${y - 18}" r="3.6"/>`
    + `<circle fill="#1A1A1A" cx="${x - 3.4}" cy="${y - 17}" r="1.7"/><circle fill="#1A1A1A" cx="${x + 4.6}" cy="${y - 17}" r="1.7"/>`
    // Back (wing seam and spots)
    + solid(shell, '#7BC47F', '#5DA862',
      `<path stroke="#1A1A1A" stroke-width="2.5" d="M${x},${y - 12} L${x},${y + 19}"/>`
      + `<g fill="#3E8A47"><circle cx="${x - 7}" cy="${y}" r="3"/><circle cx="${x + 7}" cy="${y}" r="3"/><circle cx="${x - 6}" cy="${y + 11}" r="2.4"/><circle cx="${x + 6}" cy="${y + 11}" r="2.4"/></g>`, [4, 4], false, 3.5)
    + hl(`M${x - 10},${y - 3} Q${x - 9},${y - 10} ${x - 4},${y - 12}`, 3, 0.75)
    + '</g>';
};

/* ---------- Held items (right hand) ---------- */
export const HAND: Record<string, ItemDef> = {
  book: { ...held('Book', ['#E07A6F', '#C45C52', '#B4524A'], -12, BOOK, 1, 0), tucked: true },
  flag: held('Flag', ['#6AD7E5', '#45B5C6'], 26, FLAG),
  coffee: held('Coffee', ['#2BB673', '#1E9259'], 20, COFFEE, 1.1),
  icecream: held('Ice cream', ['#F4A0BC', '#DE7C9E'], 26, ICECREAM),
  balloon: held('Balloon', ['#E5484D', '#C23439'], 30, BALLOON),
  wand: held('Magic wand', ['#F5C542', '#E0A526'], 30, WAND, 1, 28),
  laptop: { ...held('Laptop', ['#C9CED6', '#AAB1BC', '#9CA3AE'], -12, LAPTOP, 1, 0), tucked: true },
  umbrella: held('Umbrella', ['#E5605A', '#C94943'], 30, UMBRELLA),
  mic: held('Microphone', ['#E5484D'], 30, MIC, 1.1),
  bouquet: held('Bouquet', ['#F28DB2', '#DB6E96', '#F7B0C8', '#E58FAD'], 24, BOUQUET, 1.15),
  juice: held('Juice', ['#F59E3A', '#DF8726', '#FBB866', '#D9822A'], 20, JUICE, 1.15),
  phone: held('Smartphone', ['#4F5D75', '#3C475C'], 30, PHONE, 1.15),
  donut: held('Donut', ['#F28DB2', '#D96E96'], 26, DONUT, 1.2),
  magnifier: held('Magnifying glass', ['#D9A441', '#B9852A'], 28, MAGNIFIER),
  guitar: held('Guitar', ['#E08A3C', '#C26C26', '#F0A85C'], -20, GUITAR, 1, 0),
  sword: held('Toy sword', ['#F5C542', '#DDA425'], 28, SWORD),
  burger: held('Burger', ['#E8A54E', '#CC8635'], 26, BURGER, 1.2),
  duck: held('Rubber duck', ['#F5C542', '#E0A526', '#C98F1C'], 24, DUCK, 1.15),
  gomug: held('Go mug', ['#00ADD8', '#0089AD', '#5DC9E2'], 18, GOMUG, 1.1),
  keyboard: held('Keyboard', ['#4A505C', '#363B45', '#2B2F38'], 22, KEYBOARD, 1, 6),
  tablet: held('Terminal tablet', ['#5A6377', '#434B5C'], 28, TABLET, 1.1),
  gopackage: held('go.mod package box', ['#D6A46A', '#BE8A4F', '#E8BE84', '#B9844B', '#C99556'], 14, GOPACKAGE, 1.1),
  stopwatch: held('Stopwatch', ['#00ADD8', '#0089AD'], 26, STOPWATCH, 1.1),
  chanpipe: held('Channel pipe', ['#00A29C', '#00807B'], 26, CHANPIPE),
  wrench: held('Wrench', ['#00ADD8', '#0089AD'], 28, WRENCH),
  bugnet: held('Bug net', ['#5DC9E2'], 28, BUGNET),
  placard: held('Placard', ['#00ADD8', '#0089AD'], 26, PLACARD, 1, -8),
  gamepad: held('Game controller', ['#5A6377', '#434B5C'], 16, GAMEPAD, 1.05),
  megaphone: held('Megaphone', ['#E5605A', '#C94943'], 14, MEGAPHONE, 1.25, 0),
  pointer: held('Pointer stick', ['#00ADD8', '#0089AD'], 30, POINTER, 1.1, 0),
  popper: held('Party popper', ['#E0577F', '#C23F66'], 26, POPPER, 1.3),
  trophy: held('Trophy', ['#F5C542', '#DDA425', '#FBE08A'], 22, TROPHY, 1.2),
  clipboard: held('Clipboard', ['#C08A50', '#A0703C'], 24, CLIPBOARD, 1.15),
  rocket: held('Toy rocket', ['#00ADD8', '#0089AD'], 28, ROCKET, 1.2),
  namebadge: held('Name badge', ['#CE3262', '#A82750'], 24, NAMEBADGE, 1.2),
  openlaptop: { ...held('Open laptop', ['#C9CED6', '#AAB1BC', '#9CA3AE', '#848C99'], 10, OPENLAPTOP, 1, 0), handsOver: true },
  cake: held('Birthday cake', ['#F2C98A', '#D9A863'], 18, CAKE, 1.15),
  pumpkin: held('Pumpkin bucket', ['#F28C28', '#D96F12', '#C25E0E'], -10, PUMPKIN, 1.05, 0),
  giftbox: held('Gift box', ['#00ADD8', '#0089AD', '#5DC9E2'], 16, GIFTBOX, 1.15),
  bug: held('Bug (insect)', ['#7BC47F', '#5DA862', '#3E8A47'], 26, BUG, 1.35),
};
