import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { Profile } from './profile';

describe('Profile', () => {
  const changePassword = vi.fn();
  const user = signal({ displayName: 'Ada', email: 'ada@example.com' });

  beforeEach(() => {
    changePassword.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user, changePassword } }],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(Profile);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const find = <T extends HTMLElement>(selector: string) => {
      const found = element.querySelector<T>(selector);
      if (!found) throw new Error(`"${selector}" not found`);
      return found;
    };
    const fill = async (current: string, next: string, repeat: string) => {
      const values = { current, new: next, repeat };
      for (const [name, value] of Object.entries(values)) {
        const input = find<HTMLInputElement>(`#${name}-password`);
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      find('button').click();
      await fixture.whenStable();
    };

    return { find, fill };
  }

  it('changes the password and clears the form', async () => {
    const { find, fill } = await render();

    await fill('old-password-123', 'new-password-123', 'new-password-123');

    expect(changePassword).toHaveBeenCalledWith('old-password-123', 'new-password-123');
    expect(find('[role=status]').textContent).toContain('has been changed');
    expect(find<HTMLInputElement>('#new-password').value).toBe('');
  });

  it.each([
    ['too short', 'short', 'short', '#new-password'],
    ['different', 'new-password-123', 'new-password-124', '#repeat-password'],
  ])('does not send a new password that is %s', async (_name, next, repeat, field) => {
    const { find, fill } = await render();

    await fill('old-password-123', next, repeat);

    expect(changePassword).not.toHaveBeenCalled();
    expect(find(field).getAttribute('aria-invalid')).toBe('true');
  });

  it('announces a wrong current password', async () => {
    changePassword.mockRejectedValue(
      new HttpErrorResponse({ status: 400, error: { code: 'auth.wrong_password' } }),
    );
    const { find, fill } = await render();

    await fill('wrong-password-1', 'new-password-123', 'new-password-123');

    expect(find('[role=alert]').textContent).toContain('current password is wrong');
  });
});