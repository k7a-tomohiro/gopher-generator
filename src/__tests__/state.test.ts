import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE, OFFSET_LIMITS, POS_LIMIT, Store, TEXT_SLOTS, ZOOM_RANGE, normalize } from '../state';

describe('normalize', () => {
  it('defaults pass through unchanged', () => {
    expect(normalize(structuredClone(DEFAULT_STATE))).toEqual(DEFAULT_STATE);
  });

  it('broken input falls back to defaults', () => {
    for (const bad of [null, undefined, 42, 'x', [], { gopher: 'x', scene: [] }]) {
      const s = normalize(bad);
      expect(s.gopher).toEqual(DEFAULT_STATE.gopher);
      expect(s.scene.size).toBe(DEFAULT_STATE.scene.size);
    }
  });

  it('clamps out-of-range numbers', () => {
    const s = normalize({ scene: { zoom: 99, x: -9999, y: 9999, outline: -3 } });
    expect(s.scene.zoom).toBe(ZOOM_RANGE[1]);
    expect(s.scene.x).toBe(-POS_LIMIT);
    expect(s.scene.y).toBe(POS_LIMIT);
    expect(s.scene.outline).toBe(0);
  });

  it('accepts only #rrggbb colors and lowercases them', () => {
    const s = normalize({ gopher: { body: '#ABCDEF', skin: 'red', line: 'javascript:1' } });
    expect(s.gopher.body).toBe('#abcdef');
    expect(s.gopher.skin).toBe(DEFAULT_STATE.gopher.skin);
    expect(s.gopher.line).toBe(DEFAULT_STATE.gopher.line);
  });

  it('resets a pose not drawable in the view to standing', () => {
    const s = normalize({ gopher: { view: 'back', pose: 'sit' } });
    expect(s.gopher.view).toBe('back');
    expect(s.gopher.pose).toBe('stand');
  });

  it('reassigns duplicate text slots to free ones and caps them at TEXT_SLOTS', () => {
    const texts = Array.from({ length: TEXT_SLOTS + 3 }, () => ({ id: 0, text: 'a' }));
    const s = normalize({ scene: { texts } });
    expect(s.scene.texts).toHaveLength(TEXT_SLOTS);
    expect(new Set(s.scene.texts.map(t => t.id)).size).toBe(TEXT_SLOTS);
  });

  it('keeps only acc: / fx: keys in item colors', () => {
    const s = normalize({ colors: { 'acc:cap': '#112233', 'evil': '#112233', 'fx:heart': 'nope' } });
    expect(s.colors).toEqual({ 'acc:cap': '#112233' });
  });

  it('clamps offsets', () => {
    const s = normalize({ offsets: { 'acc:cap': { x: 1e9, y: -1e9, s: 100, r: 999 } } });
    expect(s.offsets['acc:cap']).toEqual({ x: OFFSET_LIMITS.x, y: -OFFSET_LIMITS.y, s: OFFSET_LIMITS.s[1], r: OFFSET_LIMITS.r, f: false });
  });
});

describe('Store', () => {
  const make = () => new Store(structuredClone(DEFAULT_STATE));

  it('undo / redo', () => {
    const st = make();
    st.update(s => { s.gopher.expr = 'happy'; });
    st.update(s => { s.gopher.expr = 'sad'; });
    st.undo();
    expect(st.state.gopher.expr).toBe('happy');
    st.undo();
    expect(st.state.gopher.expr).toBe('normal');
    expect(st.canUndo).toBe(false);
    st.redo();
    expect(st.state.gopher.expr).toBe('happy');
  });

  it('consecutive changes with merge = true collapse into one undo step', () => {
    const st = make();
    st.update(s => { s.scene.zoom = 1.1; }, 'start');
    st.update(s => { s.scene.zoom = 1.2; }, true);
    st.update(s => { s.scene.zoom = 1.3; }, true);
    st.undo();
    expect(st.state.scene.zoom).toBe(1);
  });

  it('notifies on every change', () => {
    const st = make();
    let n = 0;
    st.subscribe(() => n++);
    st.update(() => {});
    st.undo();
    st.redo();
    expect(n).toBe(3);
  });
});

describe('stacking order', () => {
  it('keeps the saved order (layer IDs) and defaults to null', () => {
    expect(normalize({ order: ['part:body', 'acc:cape:back', 'part:body', 3] }).order).toEqual(['part:body', 'acc:cape:back']);
    expect(normalize({}).order).toBeNull();
  });
});

describe('mirroring a layer', () => {
  it('normalize keeps f and defaults it to false for old data', () => {
    const s = normalize({ offsets: { 'acc:cap': { x: 0, y: 0, s: 1, r: 0, f: true }, 'fx:hearts': { x: 3, y: 0, s: 1, r: 0 } } });
    expect(s.offsets['acc:cap'].f).toBe(true);
    expect(s.offsets['fx:hearts'].f).toBe(false);
  });
});
