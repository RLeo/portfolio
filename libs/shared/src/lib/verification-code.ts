/** The code in the confirmation email: easy to read, to copy and to type. */
export const VERIFICATION_CODE_LENGTH = 12;

// 32 characters, so every character carries 5 bits. No 0, 1, I and O: they look alike.
export const VERIFICATION_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const GROUP_SIZE = 4;

/** Shows a code in groups, e.g. ABCDE-FGHJK. */
export const formatVerificationCode = (code: string) =>
  code.match(new RegExp(`.{1,${GROUP_SIZE}}`, 'g'))?.join('-') ?? code;

/** Cleans up what a person typed or pasted: no spaces and dashes, upper case. */
export const normalizeVerificationCode = (input: string) =>
  input.replace(/[\s-]/g, '').toUpperCase();

/** True if the text (after normalizing) has the length and characters of a code. */
export const isVerificationCode = (code: string) =>
  code.length === VERIFICATION_CODE_LENGTH &&
  [...code].every((character) => VERIFICATION_CODE_ALPHABET.includes(character));