import { describe, expect, it } from 'vitest';
import { edges } from '../body';
import { BODY_FRONT } from '../body';
import { normHex, paint, retint } from '../shapes';

const P = { body: '#6ad7e5', skin: '#f6d2a2', line: '#1a1a1a' };

describe('paint', () => {
  it('replaces classes with color attributes', () => {
    expect(paint('<path class="body" d="M0,0"/>', P)).toBe('<path d="M0,0" fill="#6ad7e5"/>');
  });
  it('attributes set on the element take precedence', () => {
    const out = paint('<path class="line" stroke-width="3" d="M0,0"/>', P);
    expect(out).toContain('stroke-width="3"');
    expect(out).not.toContain('stroke-width="5"');
    expect(out).toContain('stroke="#1a1a1a"');
  });
  it('leaves elements without a class unchanged', () => {
    expect(paint('<g><rect width="1"/></g>', P)).toBe('<g><rect width="1"/></g>');
  });
});

describe('retint', () => {
  it('replaces the base color with the chosen color, along with related shades', () => {
    const out = retint('<a fill="#FF0000"/><b fill="#800000"/>', ['#ff0000', '#800000'], '#0000ff');
    expect(out).toContain('fill="#0000ff"');
    expect(out).not.toContain('#800000');
  });
  it('does nothing when no color is chosen or it equals the base color', () => {
    const svg = '<a fill="#ff0000"/>';
    expect(retint(svg, ['#ff0000'], undefined)).toBe(svg);
    expect(retint(svg, ['#F00'], '#ff0000')).toBe(svg);
  });
});

it('normHex', () => {
  expect(normHex('#ABC')).toBe('#aabbcc');
  expect(normHex('#A1B2C3')).toBe('#a1b2c3');
});

it('edges: front body waist width at y=280 is 256 (docs/gopher-design.md)', () => {
  const [l, r] = edges(BODY_FRONT, 280)!;
  expect(Math.round(r - l)).toBe(256);
  expect(edges(BODY_FRONT, 0)).toBeNull();
});
