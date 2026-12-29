// Effects tab: manga-style symbols added around the Gopher
import { removeAllEffects, toggleEffect } from '../../actions';
import { EFFECTS } from '../../effects';
import { t } from '../../i18n';
import { S, set } from '../context';
import { fxThumb } from '../thumbs';
import { button, chips, fineNote, group, row, tabPanel } from '../ui';
import { itemColorList } from './items';

export function effectsTab() {
  return tabPanel('fx', [
    group(t('Effects'), [
      chips(null, Object.keys(EFFECTS).map(name => ({
        value: name,
        label: EFFECTS[name].label,
        thumb: () => fxThumb(name),
      })), v => S().effects.includes(v), v => set(s => toggleEffect(s, v)), 'grid-items'),
      itemColorList(() => S().effects.map(e => `fx:${e}`), id => EFFECTS[id.slice('fx:'.length)]?.label ?? id, t('Select one to change its color here')),
      fineNote(t('Expressions and poses don\'t come with effects, so add as many tears, sweat drops, marks and more as you like here. Drag them in the picture to move them.')),
    ]),
    row(button(t('Remove all effects'), () => set(removeAllEffects))),
  ]);
}
