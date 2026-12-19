import { HttpErrorResponse } from '@angular/common/http';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { Login } from './login';


describe('Login', () => {
  const login = vi.fn();

  beforeEach(() => {
    login.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(Login);
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element); // focus() needs an attached element
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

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

  it('labels both fields', async () => {
    const { element } = await render();

    const inputs = element.querySelectorAll('input');
    expect(inputs).toHaveLength(2);
    inputs.forEach((input) => expect(input.labels?.length).toBe(1));
  });

  it('shows the field errors and focuses the first one', async () => {
    const { find, send } = await render();

    await send();

    expect(login).not.toHaveBeenCalled();
    expect(find('#email').getAttribute('aria-invalid')).toBe('true');
    expect(find('#email').getAttribute('aria-describedby')).toBe('email-error');
    expect(document.activeElement).toBe(find('#email'));
  });

  it('logs in and opens the start page', async () => {
    const { type, send, navigate } = await render();

    type('#email', 'ada@example.com');
    type('#password', 'secret');
    await send();

    expect(login).toHaveBeenCalledWith('ada@example.com', 'secret');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('announces a failed login', async () => {
    login.mockRejectedValue(
      new HttpErrorResponse({ status: 401, error: { code: 'auth.invalid_credentials' } }),
    );
    const { element, find, type, send, navigate } = await render();

    type('#email', 'ada@example.com');
    type('#password', 'wrong');
    await send();

    expect(find('[role=alert]').textContent).toContain('Invalid email or password.');
    expect(navigate).not.toHaveBeenCalled();
    expect(element.querySelector('a[href^="/verify-email"]')).toBeNull();
  });

  it('leads to the confirmation page when the email address is not confirmed yet', async () => {
    login.mockRejectedValue(
      new HttpErrorResponse({ status: 403, error: { code: 'auth.email_not_verified' } }),
    );
    const { element, find, type, send } = await render();

    type('#email', 'ada@example.com');
    type('#password', 'secret');
    await send();

    expect(find('[role=alert]').textContent).toContain('not confirmed yet');
    expect(element.querySelector('a[href^="/verify-email"]')?.getAttribute('href')).toBe(
      '/verify-email?email=ada@example.com',
    );
  });
  
  it('links to the page for a forgotten password and takes the typed address along', async () => {
    const { find, type } = await render();
    expect(find('a[href^="/forgot-password"]').getAttribute('href')).toBe('/forgot-password');

    type('#email', ' ada@example.com ');
    await TestBed.inject(ApplicationRef).whenStable();

    expect(find('a[href^="/forgot-password"]').getAttribute('href')).toBe(
      '/forgot-password?email=ada@example.com',
    );
  });
});