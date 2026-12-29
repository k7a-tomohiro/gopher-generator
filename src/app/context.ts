// Shared state and the redraw entry point, used from anywhere in the UI.
//
//   store  … the dress-up state (what gets saved, undone and shared; state.ts)
//   ui     … UI-only state (not saved)
//   refresh() … request a redraw (the actual renderer is registered by app/main.ts via setRenderer)
//
// Change the state with set(s => …); refresh() is then called automatically.
// After changing ui (changes that are not undoable), call refresh() yourself.
import { Store, type State } from '../state';
import { loadInitialState } from './persist';

export const store = new Store(loadInitialState());

/** The current state (read-only; use set to change it) */
export const S = () => store.state;

/** Change the state. For merge, see Store.update (coalesces slider drags into one undo step) */
export const set = (fn: (s: State) => void, merge: boolean | 'start' = false) => store.update(fn, merge);

/** UI-only state (not saved) */
export const ui = {
  /** Selected layer ID (layers.ts). null = nothing selected */
  selected: null as string | null,
  /** "Also change the expression to match the pose" */
  matchExpr: true,
  /** Overlay a circular-crop guide on the preview */
  circleGuide: false,
};

let renderer: () => void = () => {};
/** Request a redraw (draws only once no matter how many times it's called in the same frame) */
export const refresh = () => renderer();
export const setRenderer = (fn: () => void) => { renderer = fn; };

/** Change the selection and redraw */
export function select(id: string | null) {
  ui.selected = id;
  refresh();
}
