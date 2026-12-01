import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../testing/api-testing';
import { AuthService } from './auth.service';
import { clearToken, readToken, writeToken } from './token-storage';

describe('AuthService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    clearToken();
    TestBed.configureTestingModule({ providers: [...provideApiTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('registers a member without opening a session', async () => {
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(
      auth.register({
        fullName: 'Nouveau Membre',
        email: 'membre@example.com',
        password: 'motdepasse123',
      })
    );

    const request = http.expectOne(`${API_URL}/auth/register`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      fullName: 'Nouveau Membre',
      email: 'membre@example.com',
      password: 'motdepasse123',
    });
    request.flush({ user: TEST_USER });

    await expect(result).resolves.toEqual(TEST_USER);
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('stores the JWT and the user after login', async () => {
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(
      auth.login({ email: 'anas@example.com', password: 'motdepasse123' })
    );

    const request = http.expectOne(`${API_URL}/auth/login`);
    expect(request.request.body).toEqual({
      email: 'anas@example.com',
      password: 'motdepasse123',
    });
    request.flush({ token: 'jwt-token', user: TEST_USER });

    await expect(result).resolves.toEqual(TEST_USER);
    expect(readToken()).toBe('jwt-token');
    expect(auth.currentUser()).toEqual(TEST_USER);
    expect(auth.isLoggedIn()).toBe(true);
  });

  it('restores a session from a stored token through /auth/me', async () => {
    writeToken('stored-token');
    const auth = TestBed.inject(AuthService);
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.currentUser()).toBeNull();

    const result = firstValueFrom(auth.restoreSession());
    const request = http.expectOne(`${API_URL}/auth/me`);
    expect(request.request.method).toBe('GET');
    request.flush({ user: TEST_USER });

    await expect(result).resolves.toEqual(TEST_USER);
    expect(auth.currentUser()).toEqual(TEST_USER);
    expect(auth.isLoggedIn()).toBe(true);
    expect(readToken()).toBe('stored-token');
  });

  it('clears an invalid or expired token during restoration', async () => {
    writeToken('expired-token');
    const auth = TestBed.inject(AuthService);

    const result = firstValueFrom(auth.restoreSession());
    http.expectOne(`${API_URL}/auth/me`).flush(
      {
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
      },
      { status: 401, statusText: 'Unauthorized' }
    );

    await expect(result).resolves.toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
    expect(readToken()).toBeNull();
  });

  it('discards the token after a successful logout', async () => {
    writeToken('jwt-token');
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(auth.logout());

    const request = http.expectOne(`${API_URL}/auth/logout`);
    expect(request.request.method).toBe('POST');
    request.flush({ message: 'Logged out' });

    await expect(result).resolves.toEqual({ message: 'Logged out' });
    expect(readToken()).toBeNull();
    expect(auth.currentUser()).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('still clears the local session when the logout call fails', async () => {
    writeToken('expired-token');
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(auth.logout());

    http.expectOne(`${API_URL}/auth/logout`).flush(
      { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } },
      { status: 401, statusText: 'Unauthorized' }
    );

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(readToken()).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
  });
});
