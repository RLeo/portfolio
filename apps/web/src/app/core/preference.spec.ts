import { createPreference } from './preference';

const create = () => createPreference(document, 'test', ['a', 'b', 'c'] as const, 'a');

describe('createPreference', () => {
  afterEach(() => (document.cookie = 'test=; path=/; max-age=0'));

  it('uses the fallback without cookie and user setting', () => {
    expect(create().value()).toBe('a');
  });

  it('keeps a manual choice in the cookie', () => {
    create().select('b');

    expect(create().value()).toBe('b');
  });

  it('ignores unknown cookie values', () => {
    document.cookie = 'test=hacked; path=/';

    expect(create().value()).toBe('a');
  });

  it('uses the user setting without a cookie until logout', () => {
    const preference = create();

    preference.setUserValue('c');
    expect(preference.value()).toBe('c');

    preference.setUserValue(null);
    expect(preference.value()).toBe('a');
  });

  it('prefers the cookie over the user setting', () => {
    const preference = create();
    preference.select('b');

    preference.setUserValue('c');

    expect(preference.value()).toBe('b');
  });
});