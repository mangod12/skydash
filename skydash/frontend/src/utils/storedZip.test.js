import { describe, it, expect } from 'vitest';
import { storedZipBytes } from './storedZip';

const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

describe('storedZipBytes', () => {
  it('writes local header, data, central directory and end record', () => {
    const zip = storedZipBytes([['a.txt', 'hello'], ['dir/b.bin', new Uint8Array([1, 2, 3])]]);
    const v = view(zip);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint16(8, true)).toBe(0); // stored
    expect(v.getUint32(18, true)).toBe(5);
    expect(new TextDecoder().decode(zip.slice(30, 35))).toBe('a.txt');
    expect(new TextDecoder().decode(zip.slice(35, 40))).toBe('hello');
    const end = zip.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 8, true)).toBe(2);
    expect(v.getUint16(end + 10, true)).toBe(2);
    expect(v.getUint32(v.getUint32(end + 16, true), true)).toBe(0x02014b50);
  });

  it('computes the standard CRC-32', () => {
    const zip = storedZipBytes([['c.txt', '123456789']]);
    expect(view(zip).getUint32(14, true)).toBe(0xcbf43926);
  });

  it('is deterministic', () => {
    const a = storedZipBytes([['x', 'y']]);
    const b = storedZipBytes([['x', 'y']]);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it.each([
    [[]], [null], [[['', 'x']]], [[['/abs', 'x']]], [[['../up', 'x']]], [[['a\\b', 'x']]],
    [[['a/./b', 'x']]], [[['trail.', 'x']]], [[['CON', 'x']]], [[['nul.txt', 'x']]],
    [[['a:b', 'x']]], [[['ctl\u0001', 'x']]], [[[5, 'x']]],
  ])('rejects unsafe input %j', (entries) => {
    expect(() => storedZipBytes(entries)).toThrow();
  });

  it('rejects case-insensitive duplicates and file/folder conflicts', () => {
    expect(() => storedZipBytes([['A.txt', '1'], ['a.TXT', '2']])).toThrow(/unique/);
    expect(() => storedZipBytes([['a', '1'], ['a/b', '2']])).toThrow(/conflict/);
    expect(() => storedZipBytes([['a/b', '1'], ['a', '2']])).toThrow(/conflict/);
  });

  it('rejects non-byte contents', () => {
    expect(() => storedZipBytes([['n', 42]])).toThrow();
  });
});
