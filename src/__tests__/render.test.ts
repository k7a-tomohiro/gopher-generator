// Checks that every view x pose / expression / item / effect renders without errors (appearance is not checked;
// check the appearance at /gallery.html under npm run dev)
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../effects';
import { ALL_EXPRS } from '../expressions';
import { gopherMarkup } from '../figure';
import { heldOverHandAuto, itemShows } from '../gopher';
import { ITEMS } from '../items';
import { gopherLayers, layerOrder, moveLayer } from '../layers';
import { DEFAULT_STATE, POSES, VIEWS, type State } from '../state';

const state = (mut: (s: State) => void) => {
  const s = structuredClone(DEFAULT_STATE);
  mut(s);
  return s;
};

/** Whether opening and closing tag counts match (catches broken SVG strings) */
function balanced(svg: string) {
  const open = (svg.match(/<[a-zA-Z][^>]*[^/]>/g) ?? []).length + (svg.match(/<[a-zA-Z]>/g) ?? []).length;
  const close = (svg.match(/<\/[a-zA-Z]+>/g) ?? []).length;
  return open === close;
}

const VIEW_IDS = VIEWS.map(v => v.value);

describe('render the gopher', () => {
  it.each(POSES.flatMap(p => p.views.flatMap(view => [false, true].map(flip => [p.value, view, flip] as const))))('pose %s, %s, flip %s', (pose, view, flip) => {
    const svg = gopherMarkup(state(s => { s.gopher.pose = pose; s.gopher.view = view; s.gopher.flip = flip; }));
    expect(svg.length).toBeGreaterThan(100);
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(balanced(svg)).toBe(true);
  });

  it.each(ALL_EXPRS.flatMap(e => VIEW_IDS.map(view => [e, view] as const)))('expression %s, %s', (expr, view) => {
    const svg = gopherMarkup(state(s => { s.gopher.expr = expr; s.gopher.view = view; }));
    expect(svg).not.toMatch(/NaN|undefined/);
  });

  it.each(Object.keys(ITEMS).flatMap(name => VIEW_IDS.filter(v => itemShows(name, v)).map(view => [name, view] as const)))('item %s, %s', (name, view) => {
    const svg = gopherMarkup(state(s => { s.acc = [name]; s.gopher.view = view; }));
    expect(svg).toContain(`data-layer="acc:${name}"`);
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(balanced(svg)).toBe(true);
  });
});

it.each(Object.keys(EFFECTS))('effect %s', name => {
  const svg = EFFECTS[name].draw();
  expect(svg).not.toMatch(/NaN|undefined/);
  expect(balanced(svg)).toBe(true);
});

describe('mirroring a layer', () => {
  it('a mirrored worn item gets a negative x scale', () => {
    const svg = gopherMarkup(state(s => { s.acc = ['cap']; s.offsets['acc:cap'] = { x: 0, y: 0, s: 1, r: 0, f: true }; }));
    expect(svg).toMatch(/data-layer="acc:cap" transform="[^"]*scale\(-1,1\)/);
  });
  it('an item that is not moved or mirrored gets no transform', () => {
    const svg = gopherMarkup(state(s => { s.acc = ['cap']; }));
    expect(svg).toContain('<g data-layer="acc:cap">');
  });
});

describe('Gopher pieces', () => {
  const look = (pose: string, view: State['gopher']['view'], acc: string[]) =>
    state(s => { s.acc = acc; s.gopher.pose = pose; s.gopher.view = view; });

  it('every piece ID is unique and each item is drawn as acc:<name> (plus acc:<name>:back at most)', () => {
    const outfits = [[], ...Object.keys(ITEMS).map(n => [n]), ['cape', 'hoodie', 'beanie', 'glasses', 'coffee'], ['backpack', 'astronaut', 'crown', 'openlaptop']];
    for (const p of POSES) for (const view of p.views) for (const acc of outfits) {
      const ids = gopherLayers(look(p.value, view, acc.filter(n => ITEMS[n])));
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toContain('part:body');
      for (const id of ids) expect(id).toMatch(/^(part:[a-z-]+|acc:[a-z0-9-]+(:back)?)$/);
      for (const n of acc) if (ITEMS[n] && itemShows(n, view)) expect(ids).toContain(`acc:${n}`);
    }
  }, 60_000);

  it('the default held-item stacking follows heldOverHandAuto (the laptop goes under the typing hands)', () => {
    const ids = gopherLayers(look('pray', 'front', ['openlaptop']));
    expect(heldOverHandAuto('front', 'pray', 'openlaptop')).toBe(false);
    expect(ids.indexOf('acc:openlaptop')).toBeLessThan(ids.indexOf('part:front-hands'));
  });

  it('a cape becomes a back piece (behind the ears) and a front piece (on the body)', () => {
    const ids = gopherLayers(look('stand', 'front', ['cape']));
    expect(ids.indexOf('acc:cape:back')).toBeLessThan(ids.indexOf('part:ears'));
    expect(ids.indexOf('acc:cape')).toBeGreaterThan(ids.indexOf('part:body'));
  });

  it('a saved order restacks the drawing, Gopher parts and items alike', () => {
    const s = look('pray', 'front', ['openlaptop']);
    const at = (x: State) => gopherMarkup(x).indexOf('data-layer="acc:openlaptop"');
    const before = at(s);
    s.order = moveLayer(layerOrder(s), 'acc:openlaptop', 'front');
    expect(at(s)).toBeGreaterThan(before);
    s.order = moveLayer(layerOrder(s), 'part:face', 'back');
    expect(gopherMarkup(s).split('data-layer="acc:openlaptop"').length - 1).toBe(1);
    expect(layerOrder(s)[0]).toBe('part:face');
  });
});
