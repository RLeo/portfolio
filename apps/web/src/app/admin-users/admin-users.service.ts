import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AdminUser, UserRole } from '@portfolio/shared';
import { firstValueFrom } from 'rxjs';

/** Talks to the admin endpoints of the API. */
@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private readonly http = inject(HttpClient);

  list(): Promise<AdminUser[]> {
    return firstValueFrom(this.http.get<AdminUser[]>('/api/admin/users'));
  }

  changeRole(id: string, role: UserRole): Promise<AdminUser> {
    return firstValueFrom(this.http.patch<AdminUser>(`/api/admin/users/${id}/role`, { role }));
  }

  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/users/${id}`));
  }
}