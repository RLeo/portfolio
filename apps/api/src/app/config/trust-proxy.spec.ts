import { readTrustProxy } from './trust-proxy';

describe('readTrustProxy', () => {
  it.each([
    [undefined, 0],
    ['', 0],
    ['0', 0],
    ['2', 2],
    [' 1 ', 1],
  ])('reads %j as %d', (value, expected) => {
    expect(readTrustProxy(value)).toBe(expected);
  });

  it.each(['-1', '1.5', 'two', 'true'])('rejects %j', (value) => {
    expect(() => readTrustProxy(value)).toThrow('TRUST_PROXY');
  });
});