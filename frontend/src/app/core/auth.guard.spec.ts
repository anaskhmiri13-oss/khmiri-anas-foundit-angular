import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { authGuard } from './auth.guard';
import { clearToken, writeToken } from './token-storage';

describe('authGuard', () => {
  beforeEach(() => {
    clearToken();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => clearToken());

  function run(path = '/reports/create'): unknown {
    const route = {} as ActivatedRouteSnapshot;
    const state = { url: path } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => authGuard(route, state));
  }

  it('redirects an anonymous visitor to login with the return URL', () => {
    const result = run() as UrlTree;
    const router = TestBed.inject(Router);

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result)).toBe(
      '/login?returnUrl=%2Freports%2Fcreate'
    );
  });

  it('allows an authenticated visitor', () => {
    writeToken('jwt-token');

    expect(run()).toBe(true);
  });
});
