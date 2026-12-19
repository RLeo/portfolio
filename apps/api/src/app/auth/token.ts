import { VERIFICATION_CODE_ALPHABET, VERIFICATION_CODE_LENGTH } from '@portfolio/shared';
import { createHash, randomBytes, randomInt } from 'node:crypto';

/** A random token for a cookie or a link. Only its hash is stored in the database. */
export const createToken = () => randomBytes(32).toString('base64url');

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A random code for the confirmation email, e.g. ABCDEFGHJKLM. */
export const createVerificationCode = () =>
  Array.from(
    { length: VERIFICATION_CODE_LENGTH },
    // randomInt picks without a bias towards some characters
    () => VERIFICATION_CODE_ALPHABET[randomInt(VERIFICATION_CODE_ALPHABET.length)],
  ).join('');