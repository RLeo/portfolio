import { computed, signal } from '@angular/core';

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * A UI setting with this priority:
 * cookie (choice for this browser) > user account > fallback (browser / OS).
 */
export function createPreference<T extends string>(
  document: Document,
  cookieName: string,
  allowed: readonly T[],
  fallback: T,
) {
  const cookie = signal(readCookie(document, cookieName, allowed));
  const user = signal<T | null>(null);

  return {
    value: computed(() => cookie() ?? user() ?? fallback),

    /** Manual choice for this browser. */
    select(next: T): void {
      document.cookie = `${cookieName}=${next}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`;
      cookie.set(next);
    },

    /** Account default: call after login, and with null after logout. */
    setUserValue(next: T | null): void {
      user.set(next);
    },
  };
}

// Returns null for missing or unexpected values, as users can edit cookies.
function readCookie<T extends string>(
  document: Document,
  name: string,
  allowed: readonly T[],
): T | null {
  const value = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  return allowed.find((item) => item === value) ?? null;
}