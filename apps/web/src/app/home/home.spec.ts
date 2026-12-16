import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { Home } from './home';

describe('Home', () => {
  it('greets the user and signs out', async () => {
    const logout = vi.fn();
    const user = signal({ displayName: 'Ada' });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user, logout } }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toContain('Ada');

    element.querySelector('button')?.click();
    await fixture.whenStable();

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});