// Text tab: up to TEXT_SLOTS texts
import { removeText } from '../../actions';
import { t } from '../../i18n';
import { BLANK_TEXT, TEXT_SIZE_RANGE, TEXT_SLOTS, freeTextId, type TextItem } from '../../state';
import { S, set } from '../context';
import { button, color, field, h, row, segmented, slider, tabPanel, type Control } from '../ui';

/** Input controls for one text */
function textBox(id: number): Control {
  const area = h('textarea', { rows: 2, placeholder: t('e.g. Hello, Gopher! (line breaks OK)'), maxlength: 60 });
  const T = () => S().scene.texts.find(x => x.id === id);
  const edit = (fn: (x: TextItem) => void, merge = false) =>
    set(s => { const x = s.scene.texts.find(y => y.id === id); if (x) fn(x); }, merge);
  area.addEventListener('input', () => edit(x => { x.text = area.value; }, true));
  const title = h('h3', {});
  const del = h('button', { type: 'button', class: 'btn ghost text-del', onclick: () => set(s => removeText(s, id)) }, t('Delete'));
  const ctrls: Control[] = [
    { el: field(t('Your text'), area), sync: () => { const v = T()?.text ?? ''; if (area.value !== v) area.value = v; } },
    segmented(t('Alignment'), [
      { value: 'left', label: t('Left') },
      { value: 'center', label: t('Center') },
      { value: 'right', label: t('Right') },
    ], () => T()?.align ?? 'center', v => edit(x => { x.align = v; })),
    segmented(t('Style'), [
      { value: 'outline', label: t('White outline') },
      { value: 'plain', label: t('No outline') },
      { value: 'bubble', label: t('Speech bubble') },
      { value: 'label', label: t('Label band') },
    ], () => T()?.style ?? 'outline', v => edit(x => { x.style = v; })),
    segmented(t('Typeface'), [
      { value: 'round', label: t('Rounded') },
      { value: 'mono', label: t('Monospace (code)') },
      { value: 'serif', label: t('Serif') },
    ], () => T()?.font ?? 'round', v => edit(x => { x.font = v; })),
    slider(t('Size'), TEXT_SIZE_RANGE[0], TEXT_SIZE_RANGE[1], 1, () => T()?.size ?? BLANK_TEXT.size, v => edit(x => { x.size = v; }, true), 'px'),
    color(t('Color'), () => T()?.color ?? BLANK_TEXT.color, v => edit(x => { x.color = v; }, true)),
  ];
  return {
    el: h('div', { class: 'opt-group' }, h('div', { class: 'text-head' }, title, del), ...ctrls.map(c => c.el)),
    sync: () => {
      title.textContent = t('Text {0}', S().scene.texts.findIndex(x => x.id === id) + 1);
      ctrls.forEach(c => c.sync());
    },
  };
}

export function textTab() {
  const boxes = new Map<number, Control>();
  const list = h('div', { class: 'text-list' });
  const fullNote = h('p', { class: 'fine-note' });
  const addBtn = button(t('+ Add text'), () => {
    const id = freeTextId(S().scene.texts);
    if (id === null) return;
    set(s => { s.scene.texts.push({ id, ...BLANK_TEXT }); });
    // Scroll the new input into view and focus it so the user can type right away
    requestAnimationFrame(() => {
      const box = boxes.get(id)?.el;
      box?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      box?.querySelector('textarea')?.focus({ preventScroll: true });
    });
  });
  let key: string | null = null;
  const listCtrl: Control = {
    el: list,
    sync: () => {
      const ids = S().scene.texts.map(x => x.id);
      const k = ids.join(',');
      if (k !== key) { // rebuild only when texts are added or removed (don't recreate the field being edited)
        key = k;
        [...boxes.keys()].forEach(id => { if (!ids.includes(id)) boxes.delete(id); });
        ids.forEach(id => { if (!boxes.has(id)) boxes.set(id, textBox(id)); });
        list.replaceChildren(...ids.map(id => boxes.get(id)!.el));
      }
      ids.forEach(id => boxes.get(id)!.sync());
      const full = ids.length >= TEXT_SLOTS;
      addBtn.toggleAttribute('disabled', full);
      fullNote.textContent = full ? t('You can add up to {0}.', TEXT_SLOTS) : '';
    },
  };
  return tabPanel('text', [
    h('p', { class: 'tab-lead' }, t('You can add up to {0} texts. Drag them in the picture to move them (overlapping the Gopher is fine).', TEXT_SLOTS)),
    listCtrl,
    row(addBtn, fullNote),
  ]);
}
