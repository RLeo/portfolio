import {
  VERIFICATION_CODE_ALPHABET,
  formatVerificationCode,
  isVerificationCode,
  normalizeVerificationCode,
} from './verification-code';

describe('verification code', () => {
  it('has 32 different characters, none that look alike', () => {
    expect(new Set(VERIFICATION_CODE_ALPHABET).size).toBe(32);
    expect(VERIFICATION_CODE_ALPHABET).not.toMatch(/[01IO]/);
  });

  it('is shown in three groups', () => {
    expect(formatVerificationCode('ABCDEFGHJKLM')).toBe('ABCD-EFGH-JKLM');
  });

  it.each([
    ['ABCD-EFGH-JKLM', 'ABCDEFGHJKLM'],
    [' abcd efgh jklm\n', 'ABCDEFGHJKLM'],
    ['abcd-\tefgh-\tjklm', 'ABCDEFGHJKLM'],
  ])('cleans up the pasted text %j', (input, expected) => {
    expect(normalizeVerificationCode(input)).toBe(expected);
  });

  it('knows a code by length and characters', () => {
    expect(isVerificationCode('ABCDEFGHJKLM')).toBe(true);
    expect(isVerificationCode('ABCDEFGHJKL')).toBe(false); // too short
    expect(isVerificationCode('ABCDEFGHJKLMN')).toBe(false); // too long
    expect(isVerificationCode('ABCDEFGHJ0L')).toBe(false); // 0 is not used
    expect(isVerificationCode('abcdefghjkln')).toBe(false); // not normalized
  });
});