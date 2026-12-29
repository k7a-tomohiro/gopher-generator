// Builds the UI. Loaded by boot.ts after the language setup.
//
// UI updates flow one way:
//   user action → set(s => …) (change the state) → refresh() → on the next frame,
//   redraw the preview and call sync() on the always-visible controls and the open tab's controls
import { localizeLabels, LANGS, lang, setLang, t, type Lang } from '../i18n';
import '../style.css';
import { randomize } from '../actions';
import { imageType, saveAssets } from '../assets';
import { EFFECTS } from '../effects';
import { layout } from '../figure';
import { CATS, ITEMS } from '../items';
import { APP_ID } from '../settings';
import { DEFAULT_STATE, POSES, VIEWS } from '../state';
import { S, set, setRenderer, store, ui, refresh } from './context';
import { importFile, doDownload, doExportSettings, settingsInput } from './output';
import { saveState, loadTab, saveTab as storeTab } from './persist';
import { circleOverlay, preview, renderPreview, syncCircleOverlay } from './preview';
import { nudge } from './selection';
import { deleteSelected, selectionBar } from './selection-bar';
import { h, toast, type Control, type Sync } from './ui';
import { bodyTab } from './tabs/body';
import { effectsTab } from './tabs/effects';
import { faceTab } from './tabs/face';
import { handsTab, itemsTab } from './tabs/items';
import { addImages, imagesTab } from './tabs/images';
import { layersTab } from './tabs/layers';
import { poseTab } from './tabs/pose';
import { saveTab } from './tabs/save';
import { textTab } from './tabs/text';

// Translate the list names into the selected language (the label is the translation key). Must run before building controls
localizeLabels(ITEMS, CATS, EFFECTS, POSES, VIEWS);
document.title = 'Gopher Generator';

/* ---------- Tabs ---------- */
// Three groups: 0 = the Gopher itself / 1 = worn items, held items and surrounding decorations / 2 = finishing and saving
const TABS: { id: string; label: string; panel: Control; group: number }[] = [
  { id: 'pose', label: t('Pose'), panel: poseTab(), group: 0 },
  { id: 'face', label: t('Expression'), panel: faceTab(), group: 0 },
  { id: 'body', label: t('Body'), panel: bodyTab(), group: 0 },
  { id: 'acc', label: t('Items'), panel: itemsTab(), group: 1 },
  { id: 'hands', label: t('Held items'), panel: handsTab(), group: 1 },
  { id: 'fx', label: t('Effects'), panel: effectsTab(), group: 1 },
  { id: 'text', label: t('Text'), panel: textTab(), group: 2 },
  { id: 'img', label: t('Images'), panel: imagesTab(), group: 2 },
  { id: 'layers', label: t('Layers'), panel: layersTab(), group: 2 },
  { id: 'save', label: t('Save'), panel: saveTab(), group: 2 },
];
const DEFAULT_TAB = 'pose';
let activeTab = loadTab(DEFAULT_TAB);

const tabBtns = TABS.map(tab => h('button', { type: 'button', role: 'tab', class: 'tab', id: `tabbtn-${tab.id}`, 'aria-controls': `tab-${tab.id}`, onclick: () => showTab(tab.id) }, tab.label));
const tabGroups = [...new Set(TABS.map(tab => tab.group))].map(g =>
  h('div', { class: 'tab-group', role: 'presentation' }, ...tabBtns.filter((_, i) => TABS[i].group === g)));
const tabNav = h('nav', { class: 'tabs', role: 'tablist' }, ...tabGroups);

// When the tabs wrap, mark the first group on each line (so no divider is shown there; style.css)
new ResizeObserver(() => {
  let prevTop = NaN;
  tabGroups.forEach(e => {
    e.classList.toggle('line-start', e.offsetTop !== prevTop);
    prevTop = e.offsetTop;
  });
}).observe(tabNav);

const activePanel = () => TABS.find(tab => tab.id === activeTab)?.panel;

function showTab(id: string) {
  if (!TABS.some(tab => tab.id === id)) id = DEFAULT_TAB;
  activeTab = id;
  storeTab(id);
  TABS.forEach((tab, i) => {
    tab.panel.el.hidden = tab.id !== id;
    tabBtns[i].classList.toggle('on', tab.id === id);
    tabBtns[i].setAttribute('aria-selected', String(tab.id === id));
  });
  activePanel()?.sync();
}

/* ---------- Toolbar ---------- */
const undoBtn = h('button', { type: 'button', class: 'btn icon', title: t('Undo (⌘Z / Ctrl+Z)'), 'aria-label': t('Undo'), onclick: () => store.undo() }, h('span', { 'aria-hidden': 'true' }, '↶'), h('span', { class: 'lbl' }, t('Undo')));
const redoBtn = h('button', { type: 'button', class: 'btn icon', title: t('Redo (⇧⌘Z / Ctrl+Y)'), 'aria-label': t('Redo'), onclick: () => store.redo() }, h('span', { 'aria-hidden': 'true' }, '↷'), h('span', { class: 'lbl' }, t('Redo')));

/** Button with an icon and text (the text is hidden on narrow screens; .lbl in style.css) */
const iconBtn = (icon: string, label: string, props: Record<string, unknown>) =>
  h('button', { type: 'button', class: 'btn', 'aria-label': label, ...props }, h('span', { 'aria-hidden': 'true' }, icon), h('span', { class: 'lbl' }, label));

/** Display language (choosing one reloads the page; the dress-up state is kept) */
const langSelect = h('select', { class: 'lang-select', 'aria-label': 'Language', title: 'Language',
  onchange: (e: Event) => setLang((e.target as HTMLSelectElement).value as Lang) },
  ...LANGS.map(l => h('option', { value: l.code, selected: l.code === lang }, l.name)));

const selBar = selectionBar();

/* ---------- Whole page ---------- */
document.getElementById('app')!.append(
  h('header', { class: 'top' },
    h('div', { class: 'top-inner' },
      h('h1', {}, h('img', { class: 'logo', src: './favicon.svg', alt: '' }), 'Gopher Generator'),
      h('div', { class: 'top-actions' },
        iconBtn('📂', t('Load settings'), {
          title: t('Loads an exported settings file (JSON) or an SVG saved from this site. You can also drag and drop it onto the page'),
          onclick: () => settingsInput.click(),
        }),
        iconBtn('💾', t('Export settings'), { title: t('Exports your outfit and save settings to a JSON file'), onclick: doExportSettings }),
        settingsInput,
        langSelect,
      ),
    ),
  ),
  h('main', { class: 'layout' },
    h('div', { class: 'stage-col' },
      h('div', { class: 'stage' }, preview, circleOverlay),
      h('div', { class: 'stage-tools' },
        h('div', { class: 'stage-btns' },
          undoBtn, redoBtn,
          h('button', { type: 'button', class: 'btn', onclick: () => set(s => randomize(s)) }, t('🎲 Surprise me')),
          h('button', { type: 'button', class: 'btn', title: t('Flip horizontally'), onclick: () => set(s => { s.gopher.flip = !s.gopher.flip; }) }, h('span', { 'aria-hidden': 'true' }, '⇆'), h('span', { class: 'lbl' }, t('Flip horizontally'))),
          h('button', { type: 'button', class: 'btn ghost', onclick: () => { if (confirm(t('Reset everything to the start?'))) store.replace(DEFAULT_STATE); } }, t('Reset')),
          h('button', { type: 'button', class: 'btn primary', title: t('Saves with the format and size from the Save tab'), onclick: doDownload }, h('span', { 'aria-hidden': 'true' }, '⬇'), h('span', { class: 'lbl' }, t('Download'))),
        ),
        h('span', { class: 'credit' }, 'The Go gopher: Renée French, CC BY 4.0'),
      ),
      selBar.el,
    ),
    h('div', { class: 'side' },
      h('div', { class: 'panel card' }, tabNav, ...TABS.map(tab => tab.panel.el)),
    ),
  ),
);

/* ---------- Redrawing and saving to the browser ---------- */
/** Controls that are always synced, regardless of the tab */
const alwaysSync: Sync[] = [
  selBar.sync,
  syncCircleOverlay,
  () => { undoBtn.disabled = !store.canUndo; redoBtn.disabled = !store.canRedo; },
];

/** Delay before saving (ms), to avoid writing repeatedly while a slider is being dragged */
const SAVE_DELAY = 300;
let frame = 0;
let saveTimer = 0;
let assetWarned = false;

/** Save the contents of the images in use to the browser. If they don't fit, notify only once */
function persistAssets() {
  // Keep images referenced by the history too, so undo can bring them back
  const ok = saveAssets([...S().scene.images.map(m => m.asset), ...store.assetRefs()]);
  if (!ok && !assetWarned) {
    assetWarned = true;
    toast(t('The images are too large to save in this browser. Save them to a file with "Export settings"'), 'err');
  }
}

setRenderer(() => {
  if (!frame) {
    frame = requestAnimationFrame(() => {
      frame = 0;
      renderPreview();
      alwaysSync.forEach(f => f());
      activePanel()?.sync();
    });
  }
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveState(S());
    persistAssets();
  }, SAVE_DELAY);
});
store.subscribe(refresh);
addEventListener('pagehide', () => saveState(S()));

/* ---------- File drag and drop ---------- */
// Text of the drop overlay (shown by body.drop-ready::after in style.css)
document.body.dataset.dropHint = t('Drop files here: settings files are loaded, images are added');
let dragDepth = 0;
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; document.body.classList.add('drop-ready'); } });
addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('drop-ready'); } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('drop-ready');
  dropFiles([...(e.dataTransfer?.files ?? [])]);
});

/** Dropped files: load them if they are this site's settings (JSON or an SVG with embedded settings); add other images as images */
async function dropFiles(files: File[]) {
  const images: File[] = [];
  for (const f of files) {
    const type = imageType(f);
    if (!type) { await importFile(f); continue; }
    if (type === 'image/svg+xml' && f.size < 20 * 1024 * 1024 && (await f.text()).includes(`id="${APP_ID}"`)) { await importFile(f); continue; }
    images.push(f);
  }
  if (images.length) addImages(images);
}

/* ---------- Keyboard ---------- */
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

document.addEventListener('keydown', e => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return; // do nothing while typing
  if (e.key === 'Escape' && ui.selected) { ui.selected = null; refresh(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ui.selected) { e.preventDefault(); deleteSelected(); return; }
  // Arrow keys move the selection (Shift = 10x). Not used while a button has focus
  const arrow = ARROWS[e.key];
  if (arrow && ui.selected && tag !== 'BUTTON') {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    nudge(ui.selected, arrow[0] * step, arrow[1] * step);
    return;
  }
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); }
  else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); store.redo(); }
});

showTab(activeTab);
refresh();

// In development, expose the state to the browser's developer tools
if (import.meta.env.DEV) Object.assign(window, { store, layout });
