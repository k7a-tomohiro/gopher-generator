// The selection bar under the preview: thumbnail, name, layer order, size and rotation of the selection.
import { removable, removeLayer } from '../actions';
import { t } from '../i18n';
import { isFigure, isItem, layerLabel } from '../layers';
import { NS, el } from '../svg';
import { S, select, set, ui } from './context';
import { currentLayout, layerNodes, preview, visibleRect } from './preview';
import { dropStaleSelection, flipBtn, offsetControls, orderBtns, resetBtn } from './selection';
import { h, type Control } from './ui';

/** Remove the selected layer from the picture and clear the selection (undoable) */
export function deleteSelected() {
  const id = ui.selected;
  if (!id || !removable(id)) return;
  ui.selected = null;
  set(s => removeLayer(s, id));
}

/** Small view of just the selection (copies that layer from the preview and crops around it) */
function selectionThumb(): Control {
  const svg = document.createElementNS(NS, 'svg') as SVGSVGElement;
  svg.setAttribute('class', 'sel-thumb');
  svg.setAttribute('aria-hidden', 'true');
  const sync = () => {
    const id = ui.selected;
    const nodes = id ? layerNodes(id) : [];
    const pr = preview.getBoundingClientRect();
    const r = visibleRect(nodes);
    const root = preview.getScreenCTM();
    const L = currentLayout();
    if (!nodes.length || !r || !pr.width || !L || !root) { svg.style.visibility = 'hidden'; return; }
    const k = L.w / pr.width;
    const x = (r.left - pr.left) * k, y = (r.top - pr.top) * k, w = Math.max(1, (r.right - r.left) * k), hh = Math.max(1, (r.bottom - r.top) * k);
    const side = Math.max(w, hh) * 1.15;
    svg.setAttribute('viewBox', `${x + w / 2 - side / 2} ${y + hh / 2 - side / 2} ${side} ${side}`);
    // Items inside the Gopher are copied together with their parents' transforms (scale, flip, pose)
    const inv = root.inverse();
    svg.replaceChildren(...nodes.map(n => {
      const m = n.getScreenCTM();
      const c = n.cloneNode(true) as SVGGraphicsElement;
      c.removeAttribute('transform');
      if (!m) return c;
      const tm = inv.multiply(m);
      const g = el('g', { transform: `matrix(${tm.a},${tm.b},${tm.c},${tm.d},${tm.e},${tm.f})` });
      g.append(c);
      return g;
    }));
    svg.style.visibility = '';
  };
  return { el: svg as unknown as HTMLElement, sync };
}

export function selectionBar(): Control {
  const label = h('strong', { class: 'sel-label' });
  const hint = h('span', { class: 'sel-hint' }, t('Click an item, held item, effect or text in the picture to select it and drag to move it. Dragging the Gopher\'s body moves the whole Gopher.'));
  const sliders = offsetControls(false); // [size, rotation]
  const resetPos = resetBtn('pos', t('Reset position'));
  const resetS = resetBtn('s', t('Reset size'));
  const resetR = resetBtn('r', t('Reset rotation'));
  const order = orderBtns();
  const flip = flipBtn();
  const thumb = selectionThumb();
  // Remove the selection from the picture (items, effects, text, images; the Gopher's own parts can't be removed)
  const del = h('button', { type: 'button', class: 'btn ghost sel-del', title: t('Delete (Del)'), onclick: deleteSelected }, t('Delete'));
  const body = h('div', { class: 'sel-body' },
    h('div', { class: 'sel-head' },
      thumb.el,
      h('div', { class: 'sel-name' }, h('span', { class: 'sel-cap' }, t('Selected')), label),
      order.el,
      flip.el,
      del,
      h('button', { type: 'button', class: 'btn ghost sel-close', 'aria-label': t('Deselect'), title: t('Deselect (Esc)'), onclick: () => select(null) }, '×')),
    h('div', { class: 'sel-sliders' }, sliders[0].el, resetS, sliders[1].el, resetR, resetPos),
  );
  return {
    el: h('div', { class: 'sel-bar card' }, hint, body),
    sync: () => {
      dropStaleSelection();
      const id = ui.selected;
      hint.hidden = !!id;
      body.hidden = !id;
      if (!id) return;
      const fig = isFigure(id);
      label.textContent = isItem(id) ? t('{0} (worn)', layerLabel(id, S())) : layerLabel(id, S());
      sliders.forEach(c => { c.el.hidden = fig; if (!fig) c.sync(); });
      resetS.hidden = resetR.hidden = fig;
      del.hidden = !removable(id);
      order.sync();
      flip.sync();
      resetPos.textContent = fig ? t('Reset Gopher position') : t('Reset position');
      thumb.sync();
    },
  };
}
