import { describe, expect, it } from 'vitest';
import { applyPose, randomize, removeWornItems, setView, toggleEffect, toggleItem } from '../actions';
import { EFFECTS } from '../effects';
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
