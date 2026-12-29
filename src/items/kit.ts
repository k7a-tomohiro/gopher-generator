// Shared helpers for drawing items.
// Coordinates are gopher coordinates (viewBox 0 0 400 500). Per-view anchor points are in ViewLayout (gopher.ts):
// head, neck (neck line), chest (front of the chest), drape (back), hand (right-arm root);
// the outline width is given by edges(L.body, y) (body.ts).
import { edges } from '../body';
import type { Slot, View } from '../items';
import { ctx } from '../shapes';

export { edges };

export const NOT_BACK: View[] = ['front', 'three-quarter', 'side'];

/** Keep text readable even when flipped left-right */
export const unflip = (x: number, svg: string) => (ctx.flip ? `<g transform="translate(${2 * x},0) scale(-1,1)">${svg}</g>` : svg);
export const one = (slot: Slot, svg: string): [Slot, string][] => [[slot, svg]];
