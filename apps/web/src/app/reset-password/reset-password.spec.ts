import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { ResetPassword } from './reset-password';

describe('ResetPassword', () => {
  const resetPassword = vi.fn();

  beforeEach(() => {
    resetPassword.mockReset(); // in braces: a returned function would be run after each test
  });

  async function render(query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { resetPassword } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(ResetPassword);
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element); // focus() needs an attached element
    await fixture.whenStable();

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
    /** Everything except what the page before already filled in. */
    const fillPasswords = (repeat = 'a-new-long-password') => {
      type('#new-password', 'a-new-long-password');
      type('#repeat-password', repeat);
    };

    return { element, find, type, send, fillPasswords };
  }

  const FROM_LINK = { email: 'ada@example.com', code: 'ABCDEFGHJKLM' };

  it('labels all four fields and puts the focus on the heading', async () => {
    const { element } = await render();

    const inputs = element.querySelectorAll('input');
    expect(inputs).toHaveLength(4);
    inputs.forEach((input) => expect(input.labels?.length).toBe(1));
    expect(document.activeElement).toBe(element.querySelector('h1'));
  });

  it('fills in the fields from the link but does not send anything by itself', async () => {
    const { find } = await render(FROM_LINK);

    expect(find<HTMLInputElement>('#email').value).toBe('ada@example.com');
    expect(find<HTMLInputElement>('#code').value).toBe('ABCDEFGHJKLM');
    expect(resetPassword).not.toHaveBeenCalled(); // only the button sends it
  });

  it('does not send anything with a bad code, a short password or two different passwords', async () => {
    const { find, type, send, fillPasswords } = await render({ email: 'ada@example.com' });

    type('#code', 'ABC-DEF');
    fillPasswords('another-long-password');
    type('#new-password', 'short');
    await send();

    expect(resetPassword).not.toHaveBeenCalled();
    expect(find('#code').getAttribute('aria-invalid')).toBe('true');
    expect(find('#new-password').getAttribute('aria-invalid')).toBe('true');
    expect(find('#repeat-password').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(find('#code')); // the first problem in the form
  });

  it('sends the cleaned-up code with the new password and the language', async () => {
    resetPassword.mockResolvedValue({ emailVerified: true });
    const { find, type, send, fillPasswords } = await render({ email: 'ada@example.com' });

    type('#code', ' abcd-efgh-jklm ');
    fillPasswords();
    await send();

    expect(resetPassword).toHaveBeenCalledWith(
      'ada@example.com',
      'ABCDEFGHJKLM',
      'a-new-long-password',
      'en',
    );
    expect(find('#done-heading').textContent).toContain('Password changed');
  });

  it('leads to the sign-in after the password of a confirmed account was changed', async () => {
    resetPassword.mockResolvedValue({ emailVerified: true });
    const { element, find, send, fillPasswords } = await render(FROM_LINK);

    fillPasswords();
    await send();

    expect(element.querySelector('form')).toBeNull();
    expect(element.textContent).toContain('signed out on all devices');
    expect(find('section a').getAttribute('href')).toBe('/login');
    expect(document.activeElement).toBe(find('#done-heading')); // the focus does not get lost
  });

  it('leads to the confirmation when the address was never confirmed', async () => {
    resetPassword.mockResolvedValue({ emailVerified: false });
    const { element, find, send, fillPasswords } = await render(FROM_LINK);

    fillPasswords();
    await send();

    expect(element.textContent).toContain('not confirmed yet');
    expect(element.textContent).toContain('new confirmation code');
    expect(find('section a').getAttribute('href')).toBe('/verify-email?email=ada@example.com');
    expect(document.activeElement).toBe(find('#done-heading'));
  });

  it('says that a new code is needed when the code is wrong, and keeps what was typed', async () => {
    resetPassword.mockRejectedValue(
      new HttpErrorResponse({ status: 400, error: { code: 'auth.invalid_token' } }),
    );
    const { element, find, send, fillPasswords } = await render(FROM_LINK);

    fillPasswords();
    await send();

    expect(find('[role=alert]').textContent).toContain('Request a new code');
    expect(find('[role=alert]').textContent).not.toContain('Register again');
    expect(element.querySelector('form')).not.toBeNull();
    expect(find<HTMLInputElement>('#new-password').value).toBe('a-new-long-password');
  });

  it('shows the general text for other errors', async () => {
    resetPassword.mockRejectedValue(
      new HttpErrorResponse({ status: 429, error: { code: 'auth.too_many_requests' } }),
    );
    const { find, send, fillPasswords } = await render(FROM_LINK);

    fillPasswords();
    await send();

    expect(find('[role=alert]').textContent).toContain('Too many attempts');
  });

  it('offers a new code and takes the address along', async () => {
    const { find } = await render({ email: 'ada@example.com' });

    expect(find('a[href^="/forgot-password"]').getAttribute('href')).toBe(
      '/forgot-password?email=ada@example.com',
    );
  });
});