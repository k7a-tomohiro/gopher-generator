import { describe, expect, it } from 'vitest';
import { applyPose, randomize, removable, removeLayer, removeWornItems, setView, toggleEffect, toggleItem } from '../actions';
import { EFFECTS } from '../effects';
import { layout, toCanvas } from '../figure';
import { ITEMS } from '../items';
import { DEFAULT_STATE, normalize, type State } from '../state';

const fresh = (): State => structuredClone(DEFAULT_STATE);
const firstOf = (cat: string, skip = 0) => Object.keys(ITEMS).filter(k => ITEMS[k].cat === cat)[skip];

describe('toggleItem', () => {
  it('single-choice category (hat) swaps the item and clears the color and offset of the removed item', () => {
    const s = fresh();
    const [a, b] = [firstOf('hat', 0), firstOf('hat', 1)];
    toggleItem(s, a);
    s.colors[`acc:${a}`] = '#123456';
    s.offsets[`acc:${a}`] = { x: 1, y: 2, s: 1, r: 0, f: false };
    toggleItem(s, b);
    expect(s.acc).toEqual([b]);
    expect(s.colors).toEqual({});
    expect(s.offsets).toEqual({});
  });

  it('multi-choice category (face) adds items, and selecting again removes them', () => {
    const s = fresh();
    const [a, b] = [firstOf('face', 0), firstOf('face', 1)];
    toggleItem(s, a);
    toggleItem(s, b);
    expect(s.acc).toEqual([a, b]);
    toggleItem(s, a);
    expect(s.acc).toEqual([b]);
  });

  it('ignores unknown names', () => {
    const s = fresh();
    toggleItem(s, 'no-such-item');
    expect(s.acc).toEqual([]);
  });
});

it('removeWornItems keeps held items', () => {
  const s = fresh();
  s.acc = [firstOf('hat'), firstOf('hand'), firstOf('clothes')];
  removeWornItems(s);
  expect(s.acc).toEqual([firstOf('hand')]);
});

it('toggleEffect', () => {
  const s = fresh();
  const fx = Object.keys(EFFECTS)[0];
  toggleEffect(s, fx);
  expect(s.effects).toEqual([fx]);
  s.colors[`fx:${fx}`] = '#ff0000';
  toggleEffect(s, fx);
  expect(s.effects).toEqual([]);
  expect(s.colors).toEqual({});
});

describe('a new effect stays on the canvas', () => {
  const fx = 'sparkle' in EFFECTS ? 'sparkle' : Object.keys(EFFECTS)[0];
  const centerOnCanvas = (s: State) => {
    const L = layout(s), o = s.offsets[`fx:${fx}`] ?? { x: 0, y: 0 };
    const [ax, ay] = EFFECTS[fx].anchor;
    const [x, y] = toCanvas(L, ax + o.x, ay + o.y);
    return x > 0 && x < L.w && y > 0 && y < L.h;
  };
  it('with the gopher in its default place, the effect is not moved', () => {
    const s = fresh();
    toggleEffect(s, fx);
    expect(s.offsets[`fx:${fx}`]).toBeUndefined();
  });
  it.each([[0, -60], [45, 0], [-45, 0], [0, 40]])('with the gopher moved to x=%d%%, y=%d%%, the effect is pulled inside', (x, y) => {
    const s = fresh();
    s.scene.x = x;
    s.scene.y = y;
    toggleEffect(s, fx);
    expect(centerOnCanvas(s)).toBe(true);
  });
  it('also when zoomed in', () => {
    const s = fresh();
    s.scene.zoom = 2.5;
    toggleEffect(s, fx);
    expect(centerOnCanvas(s)).toBe(true);
  });
});

describe('removeLayer (delete from the selection bar)', () => {
  it('removes a worn item, also when its back piece is selected, and forgets its color and offset', () => {
    const s = fresh();
    const hat = firstOf('hat');
    toggleItem(s, hat);
    s.colors[`acc:${hat}`] = '#123456';
    s.offsets[`acc:${hat}`] = { x: 1, y: 2, s: 1, r: 0, f: false };
    removeLayer(s, `acc:${hat}:back`);
    expect(s.acc).toEqual([]);
    expect(s.colors).toEqual({});
    expect(s.offsets).toEqual({});
  });
  it('removes an effect, a text and an image', () => {
    const s = fresh();
    const fx = Object.keys(EFFECTS)[0];
    toggleEffect(s, fx);
    s.scene.images = [{ id: 3, asset: 'a', name: 'x', w: 10, h: 10 } as State['scene']['images'][number]];
    const textId = s.scene.texts[0].id;
    removeLayer(s, `fx:${fx}`);
    removeLayer(s, `text:${textId}`);
    removeLayer(s, 'img:3');
    expect(s.effects).toEqual([]);
    expect(s.scene.texts).toEqual([]);
    expect(s.scene.images).toEqual([]);
  });
  it('the Gopher\'s own parts can\'t be removed', () => {
    expect(removable('part:body')).toBe(false);
    expect(removable('acc:cap')).toBe(true);
    expect(removable('fx:zzz')).toBe(true);
    const s = fresh();
    const before = structuredClone(s);
    removeLayer(s, 'part:body');
    expect(s).toEqual(before);
  });
});

describe('pose and view', () => {
  it('switching to a view the pose cannot be drawn in resets the pose to standing', () => {
    const s = fresh();
    s.gopher.pose = 'sit';
    setView(s, 'side');
    expect(s.gopher.pose).toBe('stand');
  });
  it('choosing a pose not drawable in the current view switches to a supported view; with matchExpr the expression changes too', () => {
    const s = fresh();
    s.gopher.view = 'back';
    applyPose(s, 'run', true);
    expect(s.gopher.view).toBe('three-quarter');
    expect(s.gopher.expr).toBe('surprised');
  });
  it('matchExpr = false keeps the expression', () => {
    const s = fresh();
    applyPose(s, 'wave', false);
    expect(s.gopher.expr).toBe('normal');
  });
});

it('randomize produces a valid state (unchanged by validation)', () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 200; i++) {
    const s = fresh();
    randomize(s, rand);
    expect(normalize(s)).toEqual(s);
  }
});

it('randomize resets the stacking order', () => {
  const s = fresh();
  s.order = ['part:body', 'part:ears'];
  randomize(s, () => 0.5);
  expect(s.order).toBeNull();
});
