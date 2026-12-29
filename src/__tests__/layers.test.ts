import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../effects';
import { baseLayer, gopherLayers, layerLabel, layerOrder, moveLayer } from '../layers';
import { DEFAULT_STATE, type State } from '../state';

const [FX1, FX2] = Object.keys(EFFECTS);

const state = (mut: (s: State) => void) => {
  const s = structuredClone(DEFAULT_STATE);
  s.scene.texts = [];
  mut(s);
  return s;
};

describe('layerOrder', () => {
  it('default order is Gopher pieces -> images -> effects -> text', () => {
    const s = state(s => {
      s.effects = [FX1];
      s.scene.texts = [{ id: 0, text: 'hi', color: '#000000', size: 40, align: 'center', style: 'outline', font: 'round' }];
    });
    const g = gopherLayers(s);
    expect(g).toEqual(['part:ears', 'part:arms', 'part:feet', 'part:body', 'part:face']);
    expect(layerOrder(s)).toEqual([...g, `fx:${FX1}`, 'text:0']);
  });

  it('keeps the custom order, drops removed layers, and inserts new layers right after their predecessor in the default order', () => {
    const s = state(s => {
      s.effects = [FX1, FX2];
      s.order = [`fx:${FX1}`, ...gopherLayers(s), 'fx:gone'];
    });
    // FX2 follows FX1 in the default order -> it goes right after FX1 in the custom order too
    expect(layerOrder(s)).toEqual([`fx:${FX1}`, `fx:${FX2}`, ...gopherLayers(s)]);
  });

  it('an item put on later is inserted after the piece before it in the default order', () => {
    const s = state(s => { s.order = [...gopherLayers(s)].reverse(); });
    s.acc = ['cap'];
    const o = layerOrder(s);
    expect(o.indexOf('acc:cap')).toBe(o.indexOf('part:face') + 1);
  });
});

describe('labels and base layers', () => {
  it('names Gopher parts and back pieces', () => {
    const s = state(() => {});
    expect(layerLabel('part:body', s)).toBe('Gopher: Body');
    expect(layerLabel('acc:cape:back', s)).toMatch(/\(back part\)$/);
  });
  it('the back piece of an item shares the item\'s offsets and colors', () => {
    expect(baseLayer('acc:cape:back')).toBe('acc:cape');
    expect(baseLayer('acc:cape')).toBe('acc:cape');
    expect(baseLayer('part:body')).toBe('part:body');
  });
});

describe('moveLayer', () => {
  it('move one step forward / to the end', () => {
    expect(moveLayer(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
    expect(moveLayer(['a', 'b', 'c'], 'a', 'front')).toEqual(['b', 'c', 'a']);
    expect(moveLayer(['a', 'b', 'c'], 'c', 'back')).toEqual(['c', 'a', 'b']);
  });
  it('does not move layers that do not exist', () => {
    expect(moveLayer(['a', 'b'], 'x', 1)).toEqual(['a', 'b']);
  });
});
