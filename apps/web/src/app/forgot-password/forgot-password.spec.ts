import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { ForgotPassword } from './forgot-password';

describe('ForgotPassword', () => {
  const forgotPassword = vi.fn();

  beforeEach(() => {
    forgotPassword.mockReset();
  });

  async function render(query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { forgotPassword } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(ForgotPassword);
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element); // focus() needs an attached element
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const find = <T extends HTMLElement>(selector: string) => {
      const found = element.querySelector<T>(selector);
      if (!found) throw new Error(`"${selector}" not found`);
      return found;
    };
    const type = (selector: string, value: string) => {
      const input = find<HTMLInputElement>(selector);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const send = async () => {
      find('button').click();
      await fixture.whenStable();
    };

    return { element, find, type, send, navigate };
  }

  it('labels the field and puts the focus on the heading', async () => {
    const { element } = await render();

    const input = element.querySelector('input');
    expect(input?.labels?.length).toBe(1);
    expect(document.activeElement).toBe(element.querySelector('h1'));
  });

  it('starts with the address typed on the login page', async () => {
    const { find } = await render({ email: 'ada@example.com' });

    expect(find<HTMLInputElement>('#email').value).toBe('ada@example.com');
  });

  it('does not send an invalid address and focuses the field', async () => {
    const { find, type, send } = await render();

    type('#email', 'ada');
    await send();

    expect(forgotPassword).not.toHaveBeenCalled();
    expect(find('#email').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(find('#email'));
  });

  it('sends the address with the language and goes on to the page for the code', async () => {
    forgotPassword.mockResolvedValue(undefined);
    const { type, send, navigate } = await render();

    type('#email', 'ada@example.com');
    await send();

    expect(forgotPassword).toHaveBeenCalledWith('ada@example.com', 'en');
    expect(navigate).toHaveBeenCalledWith(['/reset-password'], {
      queryParams: { email: 'ada@example.com' },
    });
  });

  it('stays on the page and shows the error when the request fails', async () => {
    forgotPassword.mockRejectedValue(
      new HttpErrorResponse({ status: 429, error: { code: 'auth.too_many_requests' } }),
    );
    const { find, type, send, navigate } = await render();

    type('#email', 'ada@example.com');
    await send();

    expect(find('[role=alert]').textContent).toContain('Too many attempts');
    expect(navigate).not.toHaveBeenCalled();
  });
});