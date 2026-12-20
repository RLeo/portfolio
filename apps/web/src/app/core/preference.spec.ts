import { createPreference } from './preference';

const create = () => createPreference(document, 'test', ['a', 'b', 'c'] as const, 'a');

describe('createPreference', () => {
  afterEach(() => (document.cookie = 'test=; path=/; max-age=0'));

  it('uses the fallback without a cookie', () => {
    expect(create().value()).toBe('a');
  });

  it('keeps a manual choice in the cookie', () => {
    create().select('b');

    expect(create().value()).toBe('b');
  });

  it('changes the value at once after a choice', () => {
    const preference = create();

    preference.select('c');

    expect(preference.value()).toBe('c');
  });

  it('ignores unknown cookie values', () => {
    document.cookie = 'test=hacked; path=/';

    expect(create().value()).toBe('a');
  });
});