import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { VerifyEmail } from './verify-email';

describe('VerifyEmail', () => {
  const verifyEmail = vi.fn();

  beforeEach(() => {
    verifyEmail.mockReset(); // in braces: a returned function would be run after each test
  });

  async function render(query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { verifyEmail } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(VerifyEmail);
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

    return { element, find, type, send };
  }

  it('labels both fields and puts the focus on the heading', async () => {
    const { element } = await render();

    const inputs = element.querySelectorAll('input');
    expect(inputs).toHaveLength(2);
    inputs.forEach((input) => expect(input.labels?.length).toBe(1));
    expect(document.activeElement).toBe(element.querySelector('h1'));
  });

  it('fills in the fields from the link but does not confirm by itself', async () => {
    const { find } = await render({ email: 'ada@example.com', code: 'ABCDEFGHJK' });

    expect(find<HTMLInputElement>('#email').value).toBe('ada@example.com');
    expect(find<HTMLInputElement>('#code').value).toBe('ABCDEFGHJK');
    expect(verifyEmail).not.toHaveBeenCalled(); // only the button sends the code
  });

  it('fills in only the email address after the registration', async () => {
    const { find } = await render({ email: 'ada@example.com' });

    expect(find<HTMLInputElement>('#email').value).toBe('ada@example.com');
    expect(find<HTMLInputElement>('#code').value).toBe('');
  });

  it('does not send anything without a valid code and focuses the first problem', async () => {
    const { find, type, send } = await render({ email: 'ada@example.com' });

    type('#code', 'ABC-DEF');
    await send();

    expect(verifyEmail).not.toHaveBeenCalled();
    expect(find('#code').getAttribute('aria-invalid')).toBe('true');
    expect(find('#code').getAttribute('aria-describedby')).toBe('code-hint code-error');
    expect(document.activeElement).toBe(find('#code'));
  });

  it('sends the code as it is typed, cleaned up, and announces the confirmation', async () => {
    verifyEmail.mockResolvedValue(undefined);
    const { element, find, type, send } = await render({ email: 'ada@example.com' });

    type('#code', ' abcd-efgh-jklm ');
    await send();

    expect(verifyEmail).toHaveBeenCalledWith('ada@example.com', 'ABCDEFGHJKLM');
    expect(element.querySelector('form')).toBeNull();
    expect(find('#done-heading').textContent).toContain('confirmed');
    expect(find('a').getAttribute('href')).toBe('/login');
    expect(document.activeElement).toBe(find('#done-heading')); // the focus does not get lost
  });

  it('announces a wrong code and keeps the form', async () => {
    verifyEmail.mockRejectedValue(
      new HttpErrorResponse({ status: 400, error: { code: 'auth.invalid_token' } }),
    );
    const { element, find, type, send } = await render({ email: 'ada@example.com' });

    type('#code', 'ZZZZ-ZZZZ-ZZZZ');
    await send();

    expect(find('[role=alert]').textContent).toContain('The code is wrong');
    expect(element.querySelector('form')).not.toBeNull();
    expect(find<HTMLInputElement>('#code').value).toBe('ZZZZ-ZZZZ-ZZZZ'); // nothing typed is lost
  });

  it('offers a new registration for those who got no code', async () => {
    const { find } = await render();

    expect(find('a[href="/register"]')).toBeTruthy();
  });
});