import { detectLanguage } from './languages';

describe('detectLanguage', () => {
  it('uses the first supported browser language', () => {
    expect(detectLanguage(['fr-FR', 'de-AT', 'en'])).toBe('de');
  });

  it('falls back to English', () => {
    expect(detectLanguage(['fr'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });
});