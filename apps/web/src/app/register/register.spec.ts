import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { Register } from './register';

describe('Register', () => {
  const register = vi.fn();

  beforeEach(() => {
    register.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { register } }],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(Register);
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
    const fill = (repeat = 'a-long-password') => {
      type('#display-name', 'Ada');
      type('#email', 'ada@example.com');
      type('#password', 'a-long-password');
      type('#repeat-password', repeat);
    };

    return { element, find, fill, send, navigate };
  }

  it('labels all fields', async () => {
    const { element } = await render();

    const inputs = element.querySelectorAll('input');
    expect(inputs).toHaveLength(4);
    inputs.forEach((input) => expect(input.labels?.length).toBe(1));
  });

  it('shows the field errors and focuses the first one', async () => {
    const { find, send } = await render();

    await send();

    expect(register).not.toHaveBeenCalled();
    expect(find('#display-name').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(find('#display-name'));
  });

  it('rejects two different passwords', async () => {
    const { find, fill, send } = await render();

    fill('another-password');
    await send();

    expect(register).not.toHaveBeenCalled();
    expect(find('#repeat-password').getAttribute('aria-invalid')).toBe('true');
  });

  it('sends the registration with the language and opens the page for the code', async () => {
    const { fill, send, navigate } = await render();

    fill();
    await send();

    expect(register).toHaveBeenCalledWith('ada@example.com', 'Ada', 'a-long-password', 'en');
    expect(navigate).toHaveBeenCalledWith(['/verify-email'], {
      queryParams: { email: 'ada@example.com' },
    });
  });

  it('keeps the form and shows the error when the registration fails', async () => {
    register.mockRejectedValue(
      new HttpErrorResponse({ status: 429, error: { code: 'auth.too_many_requests' } }),
    );
    const { find, fill, send, navigate } = await render();

    fill();
    await send();

    expect(find('[role=alert]').textContent).toContain('Too many attempts');
    expect(navigate).not.toHaveBeenCalled();
  });
});