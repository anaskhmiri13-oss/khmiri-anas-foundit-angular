import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { clearToken, readToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../../../../testing/api-testing';
import { Login } from './login';

describe('Login', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('shows an error for an invalid email without calling the API', async () => {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      email: 'pas-un-email',
      password: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'adresse e-mail valide'
    );
  });

  it('stores the JWT and navigates home after a successful login', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      email: 'anas@example.com',
      password: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API_URL}/auth/login`);
    expect(request.request.method).toBe('POST');
    request.flush({ token: 'jwt-token', user: TEST_USER });
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBe(true);
    expect(readToken()).toBe('jwt-token');
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('displays the API error when credentials are rejected', async () => {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      email: 'anas@example.com',
      password: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();

    http.expectOne(`${API_URL}/auth/login`).flush(
      {
        error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
      },
      { status: 401, statusText: 'Unauthorized' }
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBe('Invalid email or password');
    expect(readToken()).toBeNull();
  });
});
