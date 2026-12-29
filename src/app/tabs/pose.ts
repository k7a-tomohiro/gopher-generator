// Pose tab: view, mirroring, pose
import { applyPose, setView } from '../../actions';
import { t } from '../../i18n';
import { POSES, VIEWS, poseFits, type State } from '../../state';
import { S, set, ui, refresh } from '../context';
import { thumb, thumbState } from '../thumbs';
import { chips, group, note, tabPanel, toggle } from '../ui';

type View = State['gopher']['view'];

export function poseTab() {
  const viewPicker = chips(null, VIEWS.map(v => ({
    value: v.value,
    label: v.label,
    thumb: () => thumb(thumbState(s => { s.gopher.view = v.value; s.gopher.flip = S().gopher.flip; s.gopher.expr = S().gopher.expr; }), 'body', 'view'),
  })), v => S().gopher.view === v, v => set(s => setView(s, v as View)), 'grid-views');

  const posePicker = chips(null, POSES.map(p => ({
    value: p.value,
    label: p.label,
    // Poses that can't be drawn in the current view are shown in a view they support
    thumb: () => {
      const view = poseFits(p.value, S().gopher.view) ? S().gopher.view : p.views[0];
      return thumb(thumbState(s => { s.gopher.pose = p.value; s.gopher.view = view; s.gopher.flip = S().gopher.flip; s.gopher.expr = p.expr ?? 'normal'; }), 'body');
    },
  })), v => S().gopher.pose === v, v => set(s => applyPose(s, v, ui.matchExpr)), 'grid-poses', v => !poseFits(v, S().gopher.view));

  return tabPanel('pose', [
    group(t('Direction'), [
      viewPicker,
      toggle(t('Face left (flip horizontally)'), () => S().gopher.flip, v => set(s => { s.gopher.flip = v; })),
    ]),
    group(t('Pose'), [
      posePicker,
      toggle(t('Change expression to match pose'), () => ui.matchExpr, v => { ui.matchExpr = v; refresh(); }),
      note(() => t('Faded poses can\'t be drawn in the current direction (picking one switches to a direction that works).')),
    ]),
  ]);
}
