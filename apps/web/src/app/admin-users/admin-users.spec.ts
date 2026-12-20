import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { AdminUser } from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { AdminUsers } from './admin-users';
import { AdminUsersService } from './admin-users.service';

const FAR_PAST = '2000-01-01T10:00:00.000Z';
const FAR_FUTURE = '2999-01-01T10:00:00.000Z';

const makeUser = (overrides: Partial<AdminUser>): AdminUser => ({
  id: 'id',
  email: 'user@example.com',
  displayName: 'User',
  role: 'USER',
  createdAt: FAR_PAST,
  emailVerifiedAt: FAR_PAST,
  verificationCodeExpiresAt: null,
  ...overrides,
});

const me = makeUser({ id: 'me', email: 'me@example.com', displayName: 'Me', role: 'ADMIN' });
const ada = makeUser({ id: 'ada', email: 'ada@example.com', displayName: 'Ada' });

describe('AdminUsers', () => {
  const api = { list: vi.fn(), changeRole: vi.fn(), remove: vi.fn() };
  const auth = { user: signal({ id: 'me' }), markLoggedOut: vi.fn() };
  const navigateByUrl = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    api.list.mockResolvedValue([me, ada]);
    TestBed.configureTestingModule({
      providers: [
        { provide: AdminUsersService, useValue: api },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(AdminUsers);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const rowOf = (email: string) => {
      const row = Array.from(element.querySelectorAll('tbody tr')).find((item) =>
        item.textContent?.includes(email),
      );
      if (!row) throw new Error(`row of "${email}" not found`);
      return row as HTMLElement;
    };
    const buttonIn = (email: string, text: string) => {
      const button = Array.from(rowOf(email).querySelectorAll('button')).find(
        (item) => item.textContent?.trim() === text,
      );
      if (!button) throw new Error(`button "${text}" not found in the row of "${email}"`);
      return button;
    };
    const click = async (email: string, text: string) => {
      buttonIn(email, text).click();
      await fixture.whenStable();
    };
    const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();
    const settle = () => fixture.whenStable();

    return { element, rowOf, buttonIn, click, text, settle };
  }

  it('lists all users with their role', async () => {
    const { element, rowOf } = await render();

    expect(element.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(rowOf('me@example.com').textContent).toContain('Admin');
    expect(rowOf('ada@example.com').textContent).toContain('User');
  });

  it('gives the table a name and a header for every column', async () => {
    const { element } = await render();

    expect(element.querySelector('table')?.getAttribute('aria-labelledby')).toBe('users-heading');
    expect(element.querySelectorAll('thead th[scope=col]')).toHaveLength(5);
  });

  describe('email confirmation', () => {
    it.each([
      ['a confirmed user', {}, 'Confirmed on', FAR_PAST],
      [
        'an unconfirmed user with a valid code',
        { emailVerifiedAt: null, verificationCodeExpiresAt: FAR_FUTURE },
        'code valid until',
        FAR_FUTURE,
      ],
      [
        'an unconfirmed user with an expired code',
        { emailVerifiedAt: null, verificationCodeExpiresAt: FAR_PAST },
        'code expired on',
        FAR_PAST,
      ],
    ])('is written out for %s', async (_name, overrides, label, date) => {
      api.list.mockResolvedValue([me, makeUser({ ...ada, ...overrides })]);
      const { rowOf } = await render();

      const row = rowOf('ada@example.com');
      expect(row.textContent).toContain(label);
      expect(row.querySelector('time')?.getAttribute('datetime')).toBe(date);
    });

    it('says so if an unconfirmed user has no code', async () => {
      api.list.mockResolvedValue([me, makeUser({ ...ada, emailVerifiedAt: null })]);
      const { rowOf } = await render();

      const row = rowOf('ada@example.com');
      expect(row.textContent).toContain('no code open');
      expect(row.querySelector('time')).toBeNull();
    });
  });

  it('offers no actions for the own account', async () => {
    const { rowOf } = await render();

    expect(rowOf('me@example.com').querySelector('button')).toBeNull();
    expect(rowOf('me@example.com').textContent).toContain('Your account');
  });

  it('lets screen readers know which user a button belongs to', async () => {
    const { buttonIn, rowOf } = await render();

    const emailCellId = rowOf('ada@example.com').querySelector('td')?.id;
    expect(buttonIn('ada@example.com', 'Delete').getAttribute('aria-describedby')).toBe(emailCellId);
    expect(buttonIn('ada@example.com', 'Make admin').getAttribute('aria-describedby')).toBe(
      emailCellId,
    );
  });

  describe('role change', () => {
    it('makes a user an admin and announces it', async () => {
      api.changeRole.mockResolvedValue({ ...ada, role: 'ADMIN' });
      const { click, rowOf, text } = await render();

      await click('ada@example.com', 'Make admin');

      expect(api.changeRole).toHaveBeenCalledWith('ada', 'ADMIN');
      expect(rowOf('ada@example.com').textContent).toContain('Make user');
      expect(text('[role=status]')).toBe('ada@example.com is now an admin.');
    });

    it('makes an admin a normal user', async () => {
      const otherAdmin = makeUser({ id: 'bob', email: 'bob@example.com', role: 'ADMIN' });
      api.list.mockResolvedValue([me, otherAdmin]);
      api.changeRole.mockResolvedValue({ ...otherAdmin, role: 'USER' });
      const { click, text } = await render();

      await click('bob@example.com', 'Make user');

      expect(api.changeRole).toHaveBeenCalledWith('bob', 'USER');
      expect(text('[role=status]')).toBe('bob@example.com is now a normal user.');
    });

    it('announces an error and keeps the role', async () => {
      api.changeRole.mockRejectedValue(
        new HttpErrorResponse({ status: 403, error: { code: 'admin.last_admin' } }),
      );
      const { click, rowOf, text } = await render();

      await click('ada@example.com', 'Make admin');

      expect(text('[role=alert]')).toContain('last remaining admin');
      expect(rowOf('ada@example.com').textContent).toContain('Make admin');
    });
  });

  describe('delete', () => {
    it('asks first and moves the focus to "Cancel"', async () => {
      const { click, buttonIn, element } = await render();

      await click('ada@example.com', 'Delete');

      expect(api.remove).not.toHaveBeenCalled();
      expect(element.textContent).toContain('Delete this user permanently?');
      expect(document.activeElement).toBe(buttonIn('ada@example.com', 'Cancel'));
    });

    it('keeps the user if the question is cancelled', async () => {
      const { click, buttonIn, rowOf } = await render();
      await click('ada@example.com', 'Delete');

      await click('ada@example.com', 'Cancel');

      expect(api.remove).not.toHaveBeenCalled();
      expect(rowOf('ada@example.com')).toBeTruthy();
      expect(document.activeElement).toBe(buttonIn('ada@example.com', 'Delete'));
    });

    it('cancels with the Escape key', async () => {
      const { click, element, settle } = await render();
      await click('ada@example.com', 'Delete');

      element
        .querySelector('[data-cancel]')
        ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(api.remove).not.toHaveBeenCalled();
      expect(element.textContent).not.toContain('Delete this user permanently?');
    });

    it('deletes the user after the confirmation and announces it', async () => {
      api.remove.mockResolvedValue(undefined);
      const { click, element, text } = await render();
      await click('ada@example.com', 'Delete');

      await click('ada@example.com', 'Yes, delete');

      expect(api.remove).toHaveBeenCalledWith('ada');
      expect(element.querySelectorAll('tbody tr')).toHaveLength(1);
      expect(text('[role=status]')).toBe('ada@example.com was deleted.');
    });

    it('announces an error and keeps the user', async () => {
      api.remove.mockRejectedValue(new HttpErrorResponse({ status: 500 }));
      const { click, element, text } = await render();
      await click('ada@example.com', 'Delete');

      await click('ada@example.com', 'Yes, delete');

      expect(text('[role=alert]')).toContain('Something went wrong');
      expect(element.querySelectorAll('tbody tr')).toHaveLength(2);
    });

    it('reloads the list if another admin was faster', async () => {
      api.remove.mockRejectedValue(
        new HttpErrorResponse({ status: 404, error: { code: 'admin.user_not_found' } }),
      );
      const { click, element, text } = await render();
      await click('ada@example.com', 'Delete');
      api.list.mockResolvedValue([me]);

      await click('ada@example.com', 'Yes, delete');

      expect(text('[role=alert]')).toContain('does not exist any more');
      expect(element.querySelectorAll('tbody tr')).toHaveLength(1);
    });
  });

  describe('loading', () => {
    it('offers to try again if the list cannot be loaded', async () => {
      api.list.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
      const { element, text, settle } = await render();

      expect(text('[role=alert]')).toContain('cannot be reached');
      expect(element.querySelector('table')).toBeNull();

      element.querySelector<HTMLButtonElement>('button')?.click();
      await settle();

      expect(element.querySelectorAll('tbody tr')).toHaveLength(2);
      expect(text('[role=alert]')).toBe('');
    });

    it('sends the user to the login page if the session has expired', async () => {
      api.list.mockRejectedValue(
        new HttpErrorResponse({ status: 401, error: { code: 'auth.not_authenticated' } }),
      );

      await render();

      expect(auth.markLoggedOut).toHaveBeenCalled();
      expect(navigateByUrl).toHaveBeenCalledWith('/login');
    });
  });
});