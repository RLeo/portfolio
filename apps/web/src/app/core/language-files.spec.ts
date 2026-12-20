import de from '../../../public/i18n/de.json';
import en from '../../../public/i18n/en.json';

// The placeholders of a text, e.g. {$INTERPOLATION}. A translation has to keep all of them.
const placeholdersOf = (text: string) => (text.match(/\{\$[A-Za-z0-9_]+\}/g) ?? []).sort();

describe('language files', () => {
  const english = en.translations as Record<string, string>;
  const german = de.translations as Record<string, string>;

  it('have the same texts in both languages', () => {
    expect(Object.keys(german).sort()).toEqual(Object.keys(english).sort());
  });

  it('keep the placeholders of every text', () => {
    for (const id of Object.keys(english)) {
      expect(placeholdersOf(german[id] ?? ''), `placeholders of "${id}"`).toEqual(
        placeholdersOf(english[id]),
      );
    }
  });

  it('have no empty texts', () => {
    for (const [id, text] of [...Object.entries(english), ...Object.entries(german)]) {
      expect(text.trim(), `text "${id}"`).not.toBe('');
    }
  });
});