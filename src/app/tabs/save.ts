// Save tab: use-case presets, canvas shape, background, outline, format, size, download, etc.
import { MAX_PX, MIN_PX, type Format } from '../../export';
import { SHAPES, shapeOf } from '../../figure';
import { t } from '../../i18n';
import { OUTLINE_MAX } from '../../state';
import { el } from '../../svg';
import { S, set, ui, refresh } from '../context';
import { clampPx, doBatch, doCopy, doDownload, doShare, fileName, output, outputSize, storeOutput } from '../output';
import { button, chips, color, field, h, row, segmented, slider, tabPanel, toast, toggle, type Control } from '../ui';

/** Save shape and size presets, chosen by use case */
const PRESETS: { label: string; size: string; long: number; tip?: string }[] = [
  { label: t('Slack / Discord emoji'), size: '1:1', long: 128, tip: t('Emoji are shown small, so try "Face close-up" framing in the "Body" tab and a sticker-style outline') },
  { label: t('Avatar'), size: '1:1', long: 512, tip: t('For avatars cropped into a circle, check with "circle crop preview"') },
  { label: t('Social share image'), size: '1.91:1', long: 1200 },
  { label: t('Slides'), size: '16:9', long: 1920 },
];

const BG_SWATCHES = ['#e3f7fa', '#fff6d8', '#ffe4ec', '#e6f6e9', '#ede7ff', '#ffffff', '#6ad7e5', '#f5c542', '#1a1a1a'];
const OUTLINE_SWATCHES = ['#ffffff', '#1a1a1a', '#6ad7e5', '#f5c542', '#ff7fa3'];

function presetRow(): Control {
  const btns = PRESETS.map(p => h('button', { type: 'button', class: 'btn preset', onclick: () => {
    output.long = p.long;
    storeOutput();
    set(s => { s.scene.size = p.size; });
    if (p.tip) toast(p.tip);
  } }, h('span', {}, p.label), h('small', {}, `${p.long}${p.size === '1:1' ? '×' + p.long : ''}px`)));
  return {
    el: field(t('Choose by use'), h('div', { class: 'preset-row' }, ...btns)),
    sync: () => btns.forEach((b, i) => b.classList.toggle('on', PRESETS[i].size === S().scene.size && PRESETS[i].long === clampPx(output.long))),
  };
}

/** Small icon of a canvas shape */
function shapeIcon(key: string) {
  const { rw, rh } = SHAPES[key];
  const k = 22 / Math.max(rw, rh), w = rw * k, hh = rh * k;
  const svg = el('svg', { viewBox: '0 0 28 28', class: 'thumb', 'aria-hidden': 'true' });
  el('rect', { x: 14 - w / 2, y: 14 - hh / 2, width: w, height: hh, rx: 2, fill: '#fff', stroke: 'currentColor', 'stroke-width': 1.6 }, svg);
  return svg;
}

function shapePicker(): Control {
  const icons = Object.fromEntries(Object.keys(SHAPES).map(k => [k, shapeIcon(k)]));
  return chips(t('Canvas shape'), Object.keys(SHAPES).map(k => ({
    value: k,
    label: SHAPES[k].label,
    thumb: () => icons[k].cloneNode(true) as SVGSVGElement,
  })), v => S().scene.size === v, v => set(s => { s.scene.size = v; }), 'grid-shapes');
}

function backgroundControls(): Control[] {
  return [
    segmented(t('Background'), [
      { value: 'none', label: t('Transparent') },
      { value: 'color', label: t('Solid') },
      { value: 'dots', label: t('Polka dots') },
      { value: 'rays', label: t('Rays') },
    ], () => S().scene.bg, v => set(s => { s.scene.bg = v; })),
    // Picking a color while transparent switches to a solid background
    color(t('Background color'), () => S().scene.bgColor, v => set(s => { if (s.scene.bg === 'none') s.scene.bg = 'color'; s.scene.bgColor = v; }, true), BG_SWATCHES),
    slider(t('Sticker-style outline'), 0, OUTLINE_MAX, 1, () => S().scene.outline, v => set(s => { s.scene.outline = v; }, true), 'px'),
    // Picking a color while there is no outline turns the outline on
    color(t('Outline color'), () => S().scene.outlineColor, v => set(s => { s.scene.outlineColor = v; if (!s.scene.outline) s.scene.outline = 6; }, true), OUTLINE_SWATCHES),
  ];
}

/** Output size (width × height) inputs and a description of what will be saved (placed in the tab as two separate elements) */
function sizeControls(): [HTMLElement, Control] {
  const pxInput = (label: string) => h('input', { type: 'number', min: MIN_PX, max: MAX_PX, step: 1, inputMode: 'numeric', class: 'px-input', 'aria-label': t('{0} (px)', label) });
  const wInput = pxInput(t('Width')), hInput = pxInput(t('Height'));
  /** Compute the long-side length from the entered width (or height) */
  const longFrom = (v: number, isWidth: boolean) => {
    const { rw, rh } = shapeOf(S().scene.size);
    return v * (isWidth ? Math.max(1, rh / rw) : Math.max(1, rw / rh));
  };
  const listen = (input: HTMLInputElement, isWidth: boolean) => {
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (!Number.isFinite(v) || v <= 0) return;
      output.long = Math.round(longFrom(v, isWidth));
      storeOutput();
      refresh();
    });
    // Clamp to the range once editing is done
    input.addEventListener('change', () => {
      if (output.long !== clampPx(output.long)) toast(t('The long side must be between {0} and {1}px', MIN_PX, MAX_PX), 'err');
      output.long = clampPx(output.long);
      input.value = String(outputSize()[isWidth ? 0 : 1]);
      storeOutput();
      refresh();
    });
  };
  listen(wInput, true);
  listen(hInput, false);
  const sizeNote = h('div', { class: 'size-note' });
  const sizeField = h('div', { class: 'field' },
    h('div', { class: 'field-label' }, t('Output size (width × height)')),
    h('div', { class: 'px-row' }, wInput, h('span', { 'aria-hidden': 'true' }, '×'), hInput, h('span', { class: 'px-unit' }, 'px')));
  return [sizeField, {
    el: sizeNote,
    sync: () => {
      const transparent = S().scene.bg === 'none';
      const [ow, oh] = outputSize();
      // Don't overwrite the field being edited
      if (document.activeElement !== wInput) wInput.value = String(ow);
      if (document.activeElement !== hInput) hInput.value = String(oh);
      const limited = output.long !== clampPx(output.long);
      sizeNote.textContent = t('Saves the whole canvas at {0}×{1}px', ow, oh)
        + (limited ? t(' (long side {0}–{1}px)', MIN_PX, MAX_PX) : '')
        + (output.format === 'svg' ? t(' · SVG stays sharp at any size')
          : output.format === 'jpg' && transparent ? t(' · JPG can\'t be transparent, so the background will be white')
          : transparent ? t(' · Transparent background') : '');
    },
  }];
}

export function saveTab() {
  const nameInput = h('input', { type: 'text', value: fileName.value, 'aria-label': t('File name'), class: 'filename' });
  nameInput.addEventListener('input', () => { fileName.value = nameInput.value; });
  return tabPanel('save', [
    presetRow(),
    shapePicker(),
    ...backgroundControls(),
    segmented<Format>(t('Format'), [
      { value: 'png', label: 'PNG' },
      { value: 'webp', label: 'WebP' },
      { value: 'jpg', label: 'JPG' },
      { value: 'svg', label: 'SVG' },
    ], () => output.format, v => { output.format = v; storeOutput(); refresh(); }),
    ...sizeControls(),
    toggle(t('Show circle crop preview (not included in the saved image)'), () => ui.circleGuide, v => { ui.circleGuide = v; refresh(); }),
    row(nameInput, h('button', { type: 'button', class: 'btn primary', onclick: doDownload }, t('Download'))),
    row(button(t('Copy image'), doCopy), button(t('Copy link'), doShare)),
    row(
      button(t('Save all expressions (ZIP)'), () => doBatch('expr'), { title: t('Saves a set of images with the current outfit, changing only the expression') }),
      button(t('Save all poses (ZIP)'), () => doBatch('pose'), { title: t('Saves a set of images with the current outfit, changing only the pose') }),
    ),
    h('p', { class: 'save-foot' }, t('Your data is stored only in this browser. The Go gopher was designed by Renée French and is licensed under CC BY 4.0. Please include this credit when you publish images.')),
  ], 'save-section');
}
