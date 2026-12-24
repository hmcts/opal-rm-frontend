import { describe, expect, it } from 'vitest';
import { casesAccountFormSnapshot as snapshot } from './cases-account-form-snapshot';

describe('account form snapshots', () => {
  it('equates null, undefined and empty text without dropping keys or array entries', () => {
    const empty = snapshot({ name: '', rows: [{ value: '' }] });
    expect(snapshot({ name: null, rows: [{ value: undefined }] })).toBe(empty);
    expect(snapshot({ name: undefined, rows: [{ value: null }] })).toBe(empty);
    expect(snapshot({ rows: [{ value: '' }] })).not.toBe(empty);
    expect(snapshot({ name: '', rows: [] })).not.toBe(empty);
  });

  it.each([
    [false, null],
    [0, ''],
    [false, 0],
    [1, '1'],
    [' ', null],
    ['Entry', 'Entry '],
    ['Entry', 'ENTRY'],
    ['12-34-56', '123456'],
  ])('distinguishes %j and %j', (before, after) => {
    expect(snapshot({ value: before })).not.toBe(snapshot({ value: after }));
  });

  it('accepts only the exact string spelling of a numeric third-party country', () => {
    const country = (thirdParty: number | string, main: number | string = 1) =>
      snapshot({ main, thirdParty }, 'thirdParty');
    expect(country('1')).toBe(country(1));
    expect(country('1', '1')).not.toBe(country(1));
    for (const other of ['01', '1.0', ' 1', '1 ', '2']) expect(country(other)).not.toBe(country(1));
  });

  it('preserves alias names, identity, sequence, order and blank rows in an immutable snapshot', () => {
    const names = { firstNames: 'First', lastName: 'EXAMPLE' };
    const first = { ...names, aliasId: 1, sequence: 3 };
    const second = { ...names, aliasId: 2, sequence: 4 };
    const aliases = [first, second];
    const original = snapshot({ aliases });
    expect(snapshot({ aliases: [{ ...first }, { ...second }] })).toBe(original);
    for (const replacement of [
      names,
      { ...first, aliasId: 3 },
      { ...first, sequence: 1 },
      { ...first, lastName: 'NEW' },
    ]) {
      expect(snapshot({ aliases: [replacement, second] })).not.toBe(original);
    }
    expect(snapshot({ aliases: [second, first] })).not.toBe(original);
    expect(snapshot({ aliases: [...aliases, { firstNames: '', lastName: null }] })).not.toBe(original);
    first.firstNames = 'Edited';
    expect(snapshot({ aliases })).not.toBe(original);
  });
});
