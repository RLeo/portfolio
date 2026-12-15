import { TestBed } from '@angular/core/testing';
import { RELOAD_PAGE } from '../core/language.service';
import { Header } from './header';

describe('Header', () => {
  const clearCookies = () => {
    document.cookie = 'language=; path=/; max-age=0';
    document.cookie = 'theme=; path=/; max-age=0';
  };
  const reload = vi.fn();

  beforeEach(() => {
    clearCookies();
    TestBed.configureTestingModule({ providers: [{ provide: RELOAD_PAGE, useValue: reload }] });
  });

  afterEach(() => {
    clearCookies();
    document.documentElement.removeAttribute('data-theme');
    reload.mockClear();
  });

  async function render() {
    const fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    async function choose(name: 'language' | 'theme', value: string) {
      const select = element.querySelector<HTMLSelectElement>(`select[name=${name}]`);
      if (!select) throw new Error(`select "${name}" not found`);
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    }

    return { element, choose };
  }

  it('stores another language and reloads the page', async () => {
    const { choose } = await render();
    const current = document.documentElement.lang === 'de' ? 'en' : 'de';

    await choose('language', current);

    expect(document.cookie).toContain(`language=${current}`);
    expect(reload).toHaveBeenCalled();
  });

  it('applies and removes a manual theme', async () => {
    const { choose } = await render();

    await choose('theme', 'dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.cookie).toContain('theme=dark');

    await choose('theme', 'system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('labels both selects', async () => {
    const { element } = await render();

    const selects = element.querySelectorAll<HTMLSelectElement>('select');
    expect(selects).toHaveLength(2);
    selects.forEach((select) => expect(select.labels?.length).toBe(1));
  });
});