import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '../app/persist';
import { DEFAULT_STATE } from '../state';
import { makeZip, safeName } from '../zip';

describe('makeZip', () => {
  it('builds a ZIP with the right file count and names, adding (2) to duplicates', async () => {
    const zip = await makeZip([
      { name: 'a.png', blob: new Blob(['hello']) },
      { name: 'a.png', blob: new Blob(['world']) },
    ]);
    const b = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(b.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50); // first local file header
    const end = b.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50); // end of central directory record
    expect(view.getUint16(end + 10, true)).toBe(2);
    const text = new TextDecoder().decode(b);
    expect(text).toContain('a.png');
    expect(text).toContain('a (2).png');
  });
});

it('safeName replaces path separators and invalid characters with _', () => {
  expect(safeName('../a:b*.png')).toBe('.._a_b_.png');
  expect(safeName('   ')).toBe('file');
});

it('share link string round-trips to the original state (including Japanese text)', () => {
  const s = structuredClone(DEFAULT_STATE);
  s.scene.texts[0].text = 'こんにちは Gopher';
  expect(decodeState(encodeState(s))).toEqual(s);
  expect(decodeState('%%%')).toBeNull();
});
