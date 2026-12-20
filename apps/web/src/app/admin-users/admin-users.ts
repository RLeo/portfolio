import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import type { AdminUser, UserRole } from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorCode, errorMessage } from '../auth/error-message';
import { AdminUsersService } from './admin-users.service';

@Component({
  selector: 'app-admin-users',
  imports: [DatePipe],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsers {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AdminUsersService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly users = signal<AdminUser[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  // One request at a time, so that fast double clicks cannot send an action twice.
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  // The user whose "delete" button was pressed and who has to be confirmed yet.
  protected readonly confirmingId = signal<string | null>(null);

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set('');
    try {
      this.users.set(await this.api.list());
    } catch (error) {
      this.loadFailed.set(true);
      await this.handleError(error);
    } finally {
      this.loading.set(false);
    }
  }

  /** The own account cannot be changed here. The API refuses it too. */
  protected isOwnAccount(user: AdminUser): boolean {
    return user.id === this.auth.user()?.id;
  }

  protected isExpired(isoDate: string): boolean {
    return new Date(isoDate).getTime() < Date.now();
  }

  protected async toggleRole(user: AdminUser): Promise<void> {
    if (this.busy()) return;
    const role: UserRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN';

    await this.run(async () => {
      const updated = await this.api.changeRole(user.id, role);
      this.users.update((all) => all.map((item) => (item.id === updated.id ? updated : item)));
      this.message.set(
        role === 'ADMIN'
          ? $localize`:@@userMadeAdmin:${user.email}:EMAIL: is now an admin.`
          : $localize`:@@userMadeUser:${user.email}:EMAIL: is now a normal user.`,
      );
    });
  }

  protected askToDelete(user: AdminUser): void {
    this.confirmingId.set(user.id);
    // Focus starts on the safe choice, so that a stray Enter key does not delete anything.
    afterNextRender(() => this.focus('[data-cancel]'), { injector: this.injector });
  }

  protected cancelDelete(userId: string): void {
    this.confirmingId.set(null);
    afterNextRender(() => this.focus(`#delete-${userId}`), { injector: this.injector });
  }

  protected async confirmDelete(user: AdminUser): Promise<void> {
    if (this.busy()) return;

    await this.run(async () => {
      await this.api.remove(user.id);
      this.users.update((all) => all.filter((item) => item.id !== user.id));
      this.confirmingId.set(null);
      this.message.set($localize`:@@userDeleted:${user.email}:EMAIL: was deleted.`);
      // The row with the focused button is gone, so focus goes back to the heading.
      this.heading().nativeElement.focus();
    });
  }

  // Runs one action: blocks further actions meanwhile and shows what went wrong.
  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await action();
    } catch (error) {
      await this.handleError(error);
      // Another admin was faster, so the list on screen is out of date.
      if (errorCode(error) === 'admin.user_not_found') await this.refreshQuietly();
    } finally {
      this.busy.set(false);
    }
  }

  private async handleError(error: unknown): Promise<void> {
    this.error.set(errorMessage(error));
    // The session has expired: forget the user and ask for a new login.
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.auth.markLoggedOut();
      await this.router.navigateByUrl('/login');
    }
  }

  private async refreshQuietly(): Promise<void> {
    try {
      this.users.set(await this.api.list());
    } catch {
      // The error message of the failed action is already on screen.
    }
  }

  private focus(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }
}