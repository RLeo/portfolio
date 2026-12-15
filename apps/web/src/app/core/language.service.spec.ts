import { TestBed } from '@angular/core/testing';
import { LanguageService, RELOAD_PAGE } from './language.service';

describe('LanguageService', () => {
  const clearCookie = () => (document.cookie = 'language=; path=/; max-age=0');

  beforeEach(clearCookie);
  afterEach(clearCookie);

  it('stores the choice and reloads the page', () => {
    const reload = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: RELOAD_PAGE, useValue: reload }] });
    const service = TestBed.inject(LanguageService);
    const other = service.language === 'de' ? 'en' : 'de';

    service.select(other);

    expect(document.cookie).toContain(`language=${other}`);
    expect(reload).toHaveBeenCalled();
  });
});