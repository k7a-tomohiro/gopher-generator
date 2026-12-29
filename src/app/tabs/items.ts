// Items tab (hats, head accessories, face, clothes, neck) and Held items tab
import { removeWornItems, toggleItem } from '../../actions';
import { colorOf, usesColor } from '../../figure';
import { itemShows } from '../../gopher';
import { t } from '../../i18n';
import { CATS, ITEMS } from '../../items';
import { VIEWS } from '../../state';
import { S, set } from '../context';
import { itemThumb } from '../thumbs';
import { button, chips, color, fineNote, group, h, note, row, tabPanel, type Control } from '../ui';

/** Color pickers for each selected item (or effect). Rebuilt when the selection changes. ids are layer IDs (acc:<name> / fx:<name>) */
export function itemColorList(ids: () => string[], label: (id: string) => string, empty = ''): Control {
  const box = h('div', { class: 'item-colors' });
  let key: string | null = null;
  let rows: Control[] = [];
  return {
    el: box,
    sync: () => {
      const list = ids();
      const k = list.join('|');
      if (k !== key) {
        key = k;
        const colorable = list.filter(usesColor);
        const fixed = list.filter(id => !usesColor(id));
        rows = colorable.map(id => color(t('{0} color', label(id)), () => colorOf(S(), id), v => set(s => { s.colors[id] = v; }, true)));
        box.replaceChildren(
          ...rows.map(r => r.el),
          ...(fixed.length ? [fineNote(t('Fixed color: {0}', fixed.map(label).join(t(', '))))] : []),
          ...(!list.length && empty ? [fineNote(empty)] : []),
        );
        box.hidden = !box.childElementCount;
      }
      rows.forEach(r => r.sync());
    },
  };
}

const accLabel = (id: string) => ITEMS[id.slice('acc:'.length)]?.label ?? id;

/** Options, colors and notes for one category */
function catGroup(cat: (typeof CATS)[number]): Control {
  const names = Object.keys(ITEMS).filter(k => ITEMS[k].cat === cat.id);
  const picker = chips(null, names.map(name => ({
    value: name,
    label: ITEMS[name].label,
    thumb: () => itemThumb(name),
  })), v => S().acc.includes(v), v => set(s => toggleItem(s, v)), 'grid-items');
  const selected = () => S().acc.filter(a => ITEMS[a]?.cat === cat.id);
  return group(cat.label + (cat.single ? t(' (one only)') : ''), [
    picker,
    itemColorList(() => selected().map(a => `acc:${a}`), accLabel),
    note(() => {
      const hidden = selected().filter(a => !itemShows(a, S().gopher.view));
      return hidden.length ? t('Not shown in the current direction ({1}): {0}.', hidden.map(a => ITEMS[a].label).join(t(', ')), VIEWS.find(v => v.value === S().gopher.view)?.label) : '';
    }),
  ]);
}

export function itemsTab() {
  return tabPanel('acc', [
    ...CATS.filter(c => c.id !== 'hand').map(catGroup),
    row(button(t('Remove all items'), () => set(removeWornItems))),
  ]);
}

export function handsTab() {
  return tabPanel('hands', [
    catGroup(CATS.find(c => c.id === 'hand')!),
    fineNote(t('Held items go in the pose\'s right hand (no extra arms are added; books and laptops are tucked under the arm). They\'re shown in the front, three-quarter and side views. To change position or size, select and drag in the picture, or use the bar below.')),
  ]);
}
