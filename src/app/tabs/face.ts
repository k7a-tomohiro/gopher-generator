// Expression tab: cheeks and expressions
import { EXPR_GROUPS } from '../../expressions';
import { t } from '../../i18n';
import { S, set } from '../context';
import { thumb, thumbState } from '../thumbs';
import { block, chips, color, fineNote, h, note, segmented, tabPanel } from '../ui';

const CHEEK_COLORS = ['#ff7fa3', '#ff9fb8', '#ffb38a', '#e5484d', '#f0a0ff'];

export function faceTab() {
  const faceChips = (items: [string, string][]) => chips(null, items.map(([value, label]) => ({
    value,
    label,
    thumb: () => thumb(thumbState(s => {
      s.gopher.expr = value;
      s.gopher.cheek = S().gopher.cheek;
    }), 'face'),
  })), v => S().gopher.expr === v, v => set(s => { s.gopher.expr = v; }), 'grid-faces');

  return tabPanel('face', [
    block('div', { class: 'cheek-row' }, [
      h('strong', { class: 'cheek-cap', 'aria-hidden': 'true' }, t('Cheeks')),
      segmented(t('Cheeks'), [
        { value: 'auto', label: t('Match expression') },
        { value: 'on', label: t('Always') },
        { value: 'off', label: t('None') },
      ], () => S().gopher.cheek, v => set(s => { s.gopher.cheek = v; })),
      color(t('Cheek color'), () => S().gopher.cheekColor, v => set(s => { s.gopher.cheekColor = v; }, true), CHEEK_COLORS),
    ]),
    note(() => (S().gopher.view === 'back' ? t('The face isn\'t visible from the back (change direction in the Pose tab).') : '')),
    fineNote(t('Gophers have no eyebrows or mouth drawn — feelings are shown by eye shape alone.')),
    ...EXPR_GROUPS.flatMap(g => [h('h3', {}, g.label), faceChips(g.items)]),
  ]);
}
