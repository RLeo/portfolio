import { clearTranslations } from '@angular/localize';
import { loadLanguage } from './load-language';

describe('loadLanguage', () => {
  const text = () => $localize`:@@themeLabel:Theme`;

  const stubFetch = (response: Response) =>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

  afterEach(() => {
    clearTranslations();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads the German texts', async () => {
    stubFetch(new Response(JSON.stringify({ translations: { themeLabel: 'Design' } })));

    await loadLanguage(document, 'de');

    expect(text()).toBe('Design');
    expect(document.documentElement.lang).toBe('de');
  });

  it('loads the English texts from the file, not from the code', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ translations: { themeLabel: 'Look' } })));
    vi.stubGlobal('fetch', fetchSpy);

    await loadLanguage(document, 'en');

    expect(fetchSpy).toHaveBeenCalledWith('i18n/en.json');
    expect(text()).toBe('Look');
    expect(document.documentElement.lang).toBe('en');
  });

  it('uses the text from the code if the file lacks it', async () => {
    stubFetch(new Response(JSON.stringify({ translations: { otherText: 'Anderer Text' } })));

    await loadLanguage(document, 'de');

    expect(text()).toBe('Theme');
    expect(document.documentElement.lang).toBe('de');
  });

  it('stays English if the file cannot be loaded', async () => {
    stubFetch(new Response(null, { status: 404 }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await loadLanguage(document, 'de');

    expect(text()).toBe('Theme');
    expect(document.documentElement.lang).toBe('en');
  });

  it('works with the texts from the code if the English file cannot be loaded', async () => {
    stubFetch(new Response(null, { status: 404 }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await loadLanguage(document, 'en');

    expect(text()).toBe('Theme');
    expect(document.documentElement.lang).toBe('en');
  });
});