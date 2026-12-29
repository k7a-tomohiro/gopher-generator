// Images tab: logos, photos and illustrations added by the user, plus "add the current Gopher as an image"
import { removeImage } from '../../actions';
import { ImageError, addSvgAsset, assetUrl, loadImageFile } from '../../assets';
import { gopherMarkup, imageBox, layout, toCanvas } from '../../figure';
import { t } from '../../i18n';
import { layerOrder, moveLayer } from '../../layers';
import { IMAGE_SLOTS, OFFSET_LIMITS, POS_LIMIT, freeImageId } from '../../state';
import { NS } from '../../svg';
import { S, set, ui, select } from '../context';
import { measureMarkup } from '../thumbs';
import { button, fineNote, h, row, tabPanel, toast, type Control } from '../ui';

const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg';
const fullMessage = () => t('You can add up to {0} images', IMAGE_SLOTS);

/** Add image files (from the file picker or drag and drop) */
export async function addImages(files: File[]) {
  for (const file of files) {
    const id = freeImageId(S().scene.images);
    if (id === null) { toast(fullMessage(), 'err'); return; }
    try {
      const m = await loadImageFile(file);
      set(s => { s.scene.images.push({ id, ...m }); });
      select(`img:${id}`);
      toast(t('Added "{0}". Drag it in the picture to move it', file.name));
    } catch (e) {
      toast(e instanceof ImageError ? e.message : t('Couldn\'t read this as an image'), 'err');
    }
  }
}

/** Turn the current Gopher (including worn and held items) into one SVG image placed at the same spot. The Gopher itself shifts a little sideways */
function stampGopher() {
  const id = freeImageId(S().scene.images);
  if (id === null) { toast(fullMessage(), 'err'); return; }
  const markup = gopherMarkup(S());
  // Measure the visible bounds. Clothes etc. clipped to the body shape stay inside the body, so leave them out when measuring
  const bb = measureMarkup(markup, root => root.querySelectorAll('[clip-path]').forEach(e => e.remove()));
  const pad = 8, bx = bb.x - pad, by = bb.y - pad, bw = bb.width + pad * 2, bh = bb.height + pad * 2;
  const svg = `<svg xmlns="${NS}" viewBox="${bx} ${by} ${bw} ${bh}" width="${Math.round(bw)}" height="${Math.round(bh)}">${markup}</svg>`;
  let m;
  try { m = addSvgAsset(svg, 'Gopher', bw, bh); } catch (e) { toast(e instanceof ImageError ? e.message : t('Couldn\'t read this as an image'), 'err'); return; }
  set(s => {
    s.scene.images.push({ id, ...m });
    // Position the new image so it exactly overlaps the current Gopher
    const L = layout(s), b = imageBox(L, { id, ...m });
    const [cx, cy] = toCanvas(L, bx + bw / 2, by + bh / 2);
    s.offsets[`img:${id}`] = { x: cx - (b.x + b.w / 2), y: cy - (b.y + b.h / 2), s: (bw * L.k) / b.w, r: 0, f: false };
    s.order = moveLayer(layerOrder(s), `img:${id}`, 'back');
    s.scene.x = Math.max(-POS_LIMIT, Math.min(POS_LIMIT, s.scene.x + 24));
  });
  toast(t('Saved the Gopher as an image. Change the pose or expression to make a second one'));
}

/** Stretch the image to fill the canvas and move it to the very back */
function makeBackground(lid: string, m: Parameters<typeof imageBox>[1]) {
  set(s => {
    const L = layout(s), b = imageBox(L, m), k = Math.max(L.w / b.w, L.h / b.h);
    s.offsets[lid] = { x: L.w / 2 - (b.x + b.w / 2), y: L.h / 2 - (b.y + b.h / 2), s: Math.min(OFFSET_LIMITS.s[1], Math.round(k * 1000) / 1000), r: 0, f: false };
    s.order = moveLayer(layerOrder(s), lid, 'back');
  });
}

export function imagesTab() {
  const input = h('input', { type: 'file', multiple: true, hidden: true, accept: IMAGE_ACCEPT });
  input.addEventListener('change', () => {
    const fs = [...(input.files ?? [])];
    input.value = '';
    if (fs.length) addImages(fs);
  });
  const addBtn = button(t('+ Add image'), () => input.click());
  const fullNote = h('p', { class: 'fine-note' });
  const list = h('div', { class: 'image-list' });
  let key: string | null = null;
  const listCtrl: Control = {
    el: list,
    sync: () => {
      const ims = S().scene.images;
      const k = ims.map(m => `${m.id}:${m.asset}:${m.name}`).join(',') + '|' + ui.selected;
      if (k !== key) {
        key = k;
        list.replaceChildren(...ims.map((m, i) => {
          const lid = `img:${m.id}`;
          const src = assetUrl(m.asset);
          return h('div', { class: 'image-row' + (ui.selected === lid ? ' on' : '') },
            src ? h('img', { class: 'image-thumb', src, alt: '' }) : h('span', { class: 'image-thumb missing', title: t('Image data not found') }, '?'),
            h('button', { type: 'button', class: 'image-name', title: t('Select to change size and rotation'), onclick: () => select(lid) },
              h('strong', {}, t('Image {0}', i + 1)), ' ', m.name),
            h('button', { type: 'button', class: 'btn ghost', title: t('Stretch to fill the canvas and send to the very back'), onclick: () => makeBackground(lid, m) }, t('Make background')),
            h('button', { type: 'button', class: 'btn ghost', onclick: () => {
              if (ui.selected === lid) ui.selected = null;
              set(s => removeImage(s, m.id));
            } }, t('Delete')));
        }));
      }
      const full = ims.length >= IMAGE_SLOTS;
      addBtn.toggleAttribute('disabled', full);
      fullNote.textContent = full ? fullMessage() : '';
    },
  };
  return tabPanel('img', [
    h('p', { class: 'tab-lead' }, t('Add up to {0} images such as logos, photos or illustrations (PNG, JPG, WebP, GIF, SVG). You can also drag and drop them onto the page.', IMAGE_SLOTS)),
    listCtrl,
    row(addBtn, button(t('Add current Gopher as image'), stampGopher), fullNote, input),
    fineNote(t('Use "Add current Gopher as image" to keep the current Gopher in place. Then change the pose or expression to line up as many as you like.')),
    fineNote(t('Change the size and rotation of the selected image with the bar below the preview. To put it behind the Gopher, change the order in the Layers tab.')),
    fineNote(t('Images are saved in this browser and in the settings file. They aren\'t included in share links. If you use someone else\'s image, make sure you have permission.')),
  ]);
}
