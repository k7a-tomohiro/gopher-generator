// Layers tab: the layer order list, plus position, size and rotation of the selection
import { t } from '../../i18n';
import { isFigure, layerLabel, layerOrder } from '../../layers';
import { NO_OFFSET } from '../../state';
import { S, set, ui, select } from '../context';
import { dropStaleSelection, flipBtn, offsetControls, offsetOf, orderBtns, reorder, reordered, resetBtn } from '../selection';
import { button, h, resetGrid, row, tabPanel, type Control } from '../ui';

export function layersTab() {
  const list = h('ol', { class: 'layer-list', 'aria-label': t('Layers (top is front)') });
  const sliders = offsetControls(true); // [x, y, size, rotation]
  const editorTitle = h('h3', {});
  const grid = resetGrid([
    { sliders: [sliders[0], sliders[1]], btn: resetBtn('pos', t('Reset position')) },
    { sliders: [sliders[2]], btn: resetBtn('s', t('Reset size')) },
    { sliders: [sliders[3]], btn: resetBtn('r', t('Reset rotation')) },
  ]);
  const order = orderBtns();
  const flip = flipBtn();
  const editor = h('div', { class: 'layer-editor' }, editorTitle, h('div', { class: 'row' }, order.el, flip.el), grid.el);
  const figNote = h('p', { class: 'hint' }, t('For the Gopher, only the stacking order can be changed. Change size and position in the Body tab, or drag it in the picture.'));

  /** One row of the list */
  const layerRow = (id: string) => {
    const name = layerLabel(id, S());
    const moved = !isFigure(id) && JSON.stringify(offsetOf(id)) !== JSON.stringify(NO_OFFSET);
    return h('li', { class: 'layer-row' + (id === ui.selected ? ' on' : '') + (isFigure(id) ? ' fig' : '') },
      h('button', { type: 'button', class: 'layer-name', 'aria-pressed': String(id === ui.selected), onclick: () => select(ui.selected === id ? null : id) },
        isFigure(id) ? '🐹 ' : '', name, moved ? h('span', { class: 'moved', title: t('Moved') }, ' ✥') : ''),
      h('button', { type: 'button', class: 'btn icon', title: t('Bring forward'), 'aria-label': t('Bring {0} forward', name), disabled: !reordered(S(), id, 1), onclick: () => reorder(id, 1) }, '↑'),
      h('button', { type: 'button', class: 'btn icon', title: t('Send backward'), 'aria-label': t('Send {0} backward', name), disabled: !reordered(S(), id, -1), onclick: () => reorder(id, -1) }, '↓'),
    );
  };

  const listCtrl: Control = {
    el: list,
    sync: () => {
      dropStaleSelection();
      // Top of the list is frontmost, so list the drawing order (back → front) reversed
      list.replaceChildren(...[...layerOrder(S())].reverse().map(layerRow));
      const id = ui.selected;
      editor.hidden = !id;
      figNote.hidden = !id || !isFigure(id);
      if (!id) return;
      editorTitle.textContent = t('Selected: {0}', layerLabel(id, S()));
      order.sync();
      flip.sync();
      grid.el.hidden = isFigure(id);
      if (!isFigure(id)) sliders.forEach(c => c.sync());
    },
  };

  return tabPanel('layers', [
    h('h3', {}, t('Layers (top is frontmost)')),
    h('p', { class: 'hint' }, t('Click a name to select it, and use ↑↓ to change the stacking order. You can also drag the selected item in the picture.')),
    h('p', { class: 'hint' }, t('The Gopher\'s body parts, items, effects, text and images all stack the same way, so anything can go in front of or behind anything else. If the picture looks wrong, use "Reset stacking order".')),
    listCtrl,
    editor,
    figNote,
    row(
      button(t('Reset stacking order'), () => set(s => { s.order = null; })),
      button(t('Move everything back to its original position'), () => set(s => { s.offsets = {}; })),
    ),
  ]);
}
