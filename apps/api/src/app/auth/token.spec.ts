import { isVerificationCode } from '@portfolio/shared';
import { createToken, createVerificationCode, hashToken } from './token';

describe('token', () => {
  it('creates a different long random token each time', () => {
    const [first, second] = [createToken(), createToken()];

    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes, URL-safe
  });

  it('hashes to a fixed sha256 value that does not show the token', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('creates a verification code with the right length and characters, each time a new one', () => {
    const codes = Array.from({ length: 50 }, createVerificationCode);

    codes.forEach((code) => expect(isVerificationCode(code)).toBe(true));
    expect(new Set(codes).size).toBe(50);
  });
});