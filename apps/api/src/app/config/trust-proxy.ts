/**
 * Number of reverse proxies between the internet and the API (env TRUST_PROXY).
 * Express needs it to find the real client address in X-Forwarded-For.
 * Without a proxy the header could be forged, so the default is 0 (do not trust it).
 */
export function readTrustProxy(value: string | undefined): number {
  if (value === undefined || value.trim() === '') return 0;

  const proxies = Number(value);
  if (!Number.isInteger(proxies) || proxies < 0) {
    throw new Error(`TRUST_PROXY must be a whole number of 0 or more, but is "${value}"`);
  }
  return proxies;
}