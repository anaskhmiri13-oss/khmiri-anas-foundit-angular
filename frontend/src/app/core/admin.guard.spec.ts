import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { adminGuard } from './admin.guard';
import { clearToken, writeToken } from './token-storage';

describe('adminGuard', () => {
  beforeEach(() => {
    clearToken();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => clearToken());

  function run(): unknown {
    return TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
  }

  it('redirects anonymous visitors to login', () => {
    const result = run() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login');
  });

  it('redirects authenticated members to the home page', () => {
    writeToken('member-token');
    TestBed.inject(AuthService).currentUser.set({
      id: 'member-1', fullName: 'Member', email: 'member@example.com',
      phone: null, role: 'MEMBER', accountStatus: 'ACTIVE', createdAt: '',
    });
    const result = run() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/');
  });

  it('allows administrators', () => {
    writeToken('admin-token');
    TestBed.inject(AuthService).currentUser.set({
      id: 'admin-1', fullName: 'Admin', email: 'admin@example.com',
      phone: null, role: 'ADMIN', accountStatus: 'ACTIVE', createdAt: '',
    });
    expect(run()).toBe(true);
  });
});
