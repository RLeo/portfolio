import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { RELOAD_PAGE } from '../core/language.service';
import { Header } from './header';

describe('Header', () => {
  const clearCookies = () => {
    document.cookie = 'language=; path=/; max-age=0';
    document.cookie = 'theme=; path=/; max-age=0';
  };
  const reload = vi.fn();
  const user = signal<{ displayName: string; role?: 'USER' | 'ADMIN' } | null>(null);
  
  beforeEach(() => {
    clearCookies();
    user.set(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: RELOAD_PAGE, useValue: reload },
        { provide: AuthService, useValue: { user } },
        provideRouter([]),
      ],
    });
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

  it('shows the navigation only to logged-in users', async () => {
    const { element } = await render();
    expect(element.querySelector('nav')).toBeNull();

    user.set({ displayName: 'Ada' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(element.querySelector('a[href="/profile"]')).not.toBeNull();
  });

  it('shows the link to the user administration only to admins', async () => {
    user.set({ displayName: 'Ada', role: 'USER' });
    const { element } = await render();
    expect(element.querySelector('a[href="/admin/users"]')).toBeNull();

    user.set({ displayName: 'Ada', role: 'ADMIN' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(element.querySelector('a[href="/admin/users"]')).not.toBeNull();
  });

  it('labels both selects', async () => {
    const { element } = await render();

    const selects = element.querySelectorAll<HTMLSelectElement>('select');
    expect(selects).toHaveLength(2);
    selects.forEach((select) => expect(select.labels?.length).toBe(1));
  });
});