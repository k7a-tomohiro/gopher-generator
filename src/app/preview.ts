// The preview (the large picture) and interactions on it.
//   Drag the Gopher's body → move the whole Gopher (scene.x / scene.y)
//   Click an item, held item, effect, text or image → select it; drag to move it (offsets)
import { layerUnit, render, type Layout } from '../figure';
import { t } from '../i18n';
import { isFigure } from '../layers';
import { NO_OFFSET, OFFSET_LIMITS, type Offset } from '../state';
import { NS, el, type Pt } from '../svg';
import { h } from './ui';
import { S, set, ui, refresh } from './context';
import { clampOff, clampPos, xSign } from './selection';

export const preview = document.createElementNS(NS, 'svg') as SVGSVGElement;
preview.classList.add('preview');
preview.setAttribute('role', 'img');
preview.setAttribute('aria-label', t('Gopher preview'));

let lastLayout: Layout | null = null;
/** Layout from the last render (null if not rendered yet) */
export const currentLayout = () => lastLayout;

/** Redraw the preview (including the box around the selection) */
export function renderPreview() {
  lastLayout = render(preview, S());
  preview.removeAttribute('width');
  preview.removeAttribute('height');
  preview.style.aspectRatio = `${lastLayout.w} / ${lastLayout.h}`;
  preview.style.setProperty('--ar', String(lastLayout.w / lastLayout.h));
  drawSelection();
}

/* ---------- Circular-crop guide (only overlaid on the preview; not part of the saved picture) ---------- */
export const circleOverlay = h('div', { class: 'circle-guide', 'aria-hidden': 'true', hidden: true });
export function syncCircleOverlay() {
  circleOverlay.hidden = !ui.circleGuide;
  if (!ui.circleGuide) return;
  const r = preview.getBoundingClientRect(), p = (preview.parentElement as HTMLElement).getBoundingClientRect();
  const d = Math.min(r.width, r.height);
  Object.assign(circleOverlay.style, { left: `${r.left - p.left + (r.width - d) / 2}px`, top: `${r.top - p.top + (r.height - d) / 2}px`, width: `${d}px`, height: `${d}px` });
}

/* ---------- Coordinates and bounds ---------- */

/** Elements of the layer. An item's ID covers all of its pieces (a cape in front of and behind the body); acc:<name>:back only the back piece */
export const layerNodes = (id: string) => {
  const q = CSS.escape(id);
  return [...preview.querySelectorAll(`[data-layer="${q}"], [data-piece="${q}"]`)] as SVGGraphicsElement[];
};

/** Screen coordinates → preview coordinates */
function svgPoint(e: { clientX: number; clientY: number }): Pt {
  const m = preview.getScreenCTM();
  if (!m) return [0, 0];
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return [p.x, p.y];
}

export type Rect = { left: number; top: number; right: number; bottom: number };

/** Bounds of the visible part (screen coordinates). For clothes clipped to the body shape, only the part within the body counts */
export function visibleRect(nodes: Element[]): Rect | null {
  let l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity;
  const body = preview.querySelector('[data-body]')?.getBoundingClientRect();
  nodes.forEach(node => node.querySelectorAll('path, circle, ellipse, rect, line, polyline, polygon, text').forEach(e => {
    if (e.closest('clipPath, defs')) return;
    let q: Rect = e.getBoundingClientRect();
    if ((q.right - q.left) === 0 && (q.bottom - q.top) === 0) return;
    const clipped = e.parentElement?.closest('[clip-path]');
    if (clipped && node.contains(clipped) && body) {
      q = { left: Math.max(q.left, body.left), top: Math.max(q.top, body.top), right: Math.min(q.right, body.right), bottom: Math.min(q.bottom, body.bottom) };
      if (q.right <= q.left || q.bottom <= q.top) return;
    }
    l = Math.min(l, q.left); tp = Math.min(tp, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  }));
  return l === Infinity ? null : { left: l, top: tp, right: r, bottom: b };
}

/** Draw a box around the selection */
function drawSelection() {
  if (!ui.selected) return;
  const r = visibleRect(layerNodes(ui.selected));
  if (!r) return;
  const [x1, y1] = svgPoint({ clientX: r.left, clientY: r.top });
  const [x2, y2] = svgPoint({ clientX: r.right, clientY: r.bottom });
  const pad = 4;
  el('rect', { x: x1 - pad, y: y1 - pad, width: x2 - x1 + pad * 2, height: y2 - y1 + pad * 2, rx: 4, class: 'sel-box' }, preview);
}

/* ---------- Dragging ---------- */
type Drag =
  | { kind: 'figure'; pointer: number; start: Pt; x0: number; y0: number; started: boolean }
  | { kind: 'layer'; id: string; pointer: number; start: Pt; o0: Offset; started: boolean };
let drag: Drag | null = null;

/** Movement (preview coordinates) before it counts as a drag, so a plain click doesn't add to the undo history */
const DRAG_THRESHOLD = 2;

preview.addEventListener('pointerdown', e => {
  if (!lastLayout) return;
  const lid = (e.target as Element).closest?.('[data-layer]')?.getAttribute('data-layer') ?? null;
  const start = svgPoint(e);
  if (!lid) { // empty area → deselect
    ui.selected = null;
    refresh();
    return;
  }
  ui.selected = lid;
  drag = isFigure(lid)
    ? { kind: 'figure', pointer: e.pointerId, start, x0: S().scene.x, y0: S().scene.y, started: false }
    : { kind: 'layer', id: lid, pointer: e.pointerId, start, o0: { ...(S().offsets[lid] ?? NO_OFFSET) }, started: false };
  e.preventDefault();
  preview.setPointerCapture(e.pointerId);
  preview.classList.add('dragging');
  refresh();
});

preview.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer || !lastLayout) return;
  const L = lastLayout, cp = svgPoint(e), d = drag;
  if (!d.started && Math.hypot(cp[0] - d.start[0], cp[1] - d.start[1]) < DRAG_THRESHOLD) return;
  // Start a new undo step when the drag begins, and merge the following moves into it
  const merge = d.started ? true : 'start';
  d.started = true;
  if (d.kind === 'figure') {
    set(s => {
      s.scene.x = clampPos(d.x0 + ((cp[0] - d.start[0]) / L.w) * 100);
      s.scene.y = clampPos(d.y0 + ((cp[1] - d.start[1]) / L.h) * 100);
    }, merge);
    return;
  }
  const unit = layerUnit(L, d.id);
  set(s => {
    s.offsets[d.id] = {
      ...d.o0,
      x: clampOff(d.o0.x + (xSign(d.id) * (cp[0] - d.start[0])) / unit, OFFSET_LIMITS.x),
      y: clampOff(d.o0.y + (cp[1] - d.start[1]) / unit, OFFSET_LIMITS.y),
    };
  }, merge);
});

const endDrag = (e: PointerEvent) => {
  if (!drag || e.pointerId !== drag.pointer) return;
  drag = null;
  preview.classList.remove('dragging');
};
preview.addEventListener('pointerup', endDrag);
preview.addEventListener('pointercancel', endDrag);
