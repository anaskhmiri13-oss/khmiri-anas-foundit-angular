import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { clearToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../../../../testing/api-testing';
import { Register } from './register';

describe('Register', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('rejects mismatched passwords without calling the API', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
      confirmPassword: 'autrechose123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBeNull();
    expect(fixture.componentInstance.form.hasError('passwordsMatch')).toBe(
      true
    );
    expect(fixture.nativeElement.textContent).toContain(
      'ne correspondent pas'
    );
  });

  it('creates the account through the API and normalizes the email', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: '  Anas@Example.COM  ',
      password: 'motdepasse123',
      confirmPassword: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API_URL}/auth/register`);
    expect(request.request.body).toMatchObject({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
    });
    request.flush({ user: TEST_USER });
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toEqual({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
    });
    expect(fixture.nativeElement.textContent).toContain('rôle MEMBER');
  });

  it('shows the API error when the email is already taken', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
      confirmPassword: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();

    http.expectOne(`${API_URL}/auth/register`).flush(
      { error: { code: 'EMAIL_TAKEN', message: 'Email already registered' } },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBe('Email already registered');
    expect(fixture.componentInstance.submitted()).toBeNull();
  });

  it('rejects an invalid email and a short password locally', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: 'pas-un-email',
      password: 'court',
      confirmPassword: 'court',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.email.errors).toHaveProperty(
      'email'
    );
    expect(
      fixture.componentInstance.form.controls.password.errors
    ).toHaveProperty('minlength');
    expect(fixture.componentInstance.submitted()).toBeNull();
    http.expectNone(`${API_URL}/auth/register`);
    expect(fixture.nativeElement.textContent).toContain('adresse e-mail valide');
    expect(fixture.nativeElement.textContent).toContain('8 caractères');
  });

  it('rejects a blank name locally', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: '   ',
      email: 'anas@example.com',
      password: 'motdepasse123',
      confirmPassword: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(
      fixture.componentInstance.form.controls.fullName.errors
    ).toHaveProperty('meaningfulName');
    expect(fixture.nativeElement.textContent).toContain(
      'au moins 2 caractères'
    );
    http.expectNone(`${API_URL}/auth/register`);
  });

  it('shows a clear message when the API is unreachable', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
      confirmPassword: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();

    http
      .expectOne(`${API_URL}/auth/register`)
      .error(new ProgressEvent('error'), {
        status: 0,
        statusText: 'Unknown Error',
      });
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBe(
      "L'API est injoignable. Vérifiez qu'elle est démarrée."
    );
    expect(fixture.componentInstance.loading()).toBe(false);
  });
});
