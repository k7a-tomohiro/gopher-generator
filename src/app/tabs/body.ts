// Body tab: body colors, framing, size and position, shadow under the feet
import { framing, type Framing } from '../../figure';
import { t } from '../../i18n';
import { BODY_COLORS, DEFAULT_STATE, POS_LIMIT, ZOOM_RANGE } from '../../state';
import { S, set } from '../context';
import { button, color, field, fineNote, group, h, resetGrid, row, slider, tabPanel, toggle, type Control } from '../ui';

const BODY_SWATCHES = [...BODY_COLORS.map(c => c.value), '#2bb673', '#f5c542', '#ff8a1f', '#e5484d', '#6e4bc4', '#ffffff', '#2a2a2a'];
const SKIN_SWATCHES = ['#f6d2a2', '#ffe4c4', '#e8b88a', '#c9a98a', '#ffffff', '#f7a8c4', '#d5dae0'];
const LINE_SWATCHES = ['#1a1a1a', '#3a2d1a', '#24407a', '#5a2a2a', '#555555'];

/** Framing (full body, upper body, face close-up). Sets the size and vertical position to suit the canvas shape */
function framingRow(): Control {
  const opts: [Framing, string][] = [['full', t('Full body')], ['bust', t('Upper body')], ['face', t('Face close-up')]];
  const btns = opts.map(([k, label]) => h('button', { type: 'button', class: 'seg-btn', onclick: () => set(s => { Object.assign(s.scene, framing(s, k)); }) }, label));
  return {
    el: field(t('Framing'), h('div', { class: 'seg', role: 'group', 'aria-label': t('Framing') }, ...btns)),
    sync: () => {
      const s = S();
      opts.forEach(([k], i) => {
        // Show the button as pressed if the current size and position nearly match that framing
        const f = framing(s, k);
        const on = Math.abs(s.scene.zoom - f.zoom) < 0.011 && Math.abs(s.scene.y - f.y) < 0.15 && s.scene.x === f.x;
        btns[i].classList.toggle('on', on);
        btns[i].setAttribute('aria-pressed', String(on));
      });
    },
  };
}

export function bodyTab() {
  return tabPanel('body', [
    group(t('Color'), [
      color(t('Body color'), () => S().gopher.body, v => set(s => { s.gopher.body = v; }, true), BODY_SWATCHES),
      fineNote(t('Official colors: {0}', BODY_COLORS.map(c => c.label).join(t(', ')))),
      color(t('Muzzle & limb color'), () => S().gopher.skin, v => set(s => { s.gopher.skin = v; }, true), SKIN_SWATCHES),
      color(t('Line, pupil & nose color'), () => S().gopher.line, v => set(s => { s.gopher.line = v; }, true), LINE_SWATCHES),
      row(button(t('Reset colors'), () => set(s => {
        const d = DEFAULT_STATE.gopher;
        Object.assign(s.gopher, { body: d.body, skin: d.skin, line: d.line });
      }))),
    ]),
    group(t('Size & position'), [
      framingRow(),
      resetGrid([
        { sliders: [slider(t('Size'), ZOOM_RANGE[0], ZOOM_RANGE[1], 0.01, () => S().scene.zoom, v => set(s => { s.scene.zoom = v; }, true), '×')],
          btn: button(t('Reset size'), () => set(s => { s.scene.zoom = 1; })) },
        { sliders: [
            slider(t('Horizontal position'), -POS_LIMIT, POS_LIMIT, 1, () => S().scene.x, v => set(s => { s.scene.x = v; }, true), '%'),
            slider(t('Vertical position'), -POS_LIMIT, POS_LIMIT, 1, () => S().scene.y, v => set(s => { s.scene.y = v; }, true), '%'),
          ],
          btn: button(t('Reset position'), () => set(s => { s.scene.x = 0; s.scene.y = 0; })) },
      ]),
      toggle(t('Shadow under feet'), () => S().scene.shadow, v => set(s => { s.scene.shadow = v; })),
      fineNote(t('You can also drag the Gopher\'s body in the picture to move it.')),
    ]),
  ]);
}
