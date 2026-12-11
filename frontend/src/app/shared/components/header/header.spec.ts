import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../../../testing/api-testing';
import { AuthService } from '../../../core/auth.service';
import { clearToken, readToken, writeToken } from '../../../core/token-storage';
import { Header } from './header';

describe('Header', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('shows the anonymous actions when no token is stored', async () => {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Connexion');
    expect(fixture.nativeElement.textContent).toContain("S'inscrire");
    expect(fixture.nativeElement.textContent).not.toContain('Mes annonces');
    expect(fixture.nativeElement.textContent).not.toContain('Mes messages');
    expect(fixture.nativeElement.textContent).not.toContain('DÃ©connexion');
  });

  it('shows member navigation including Mes demandes and clears the session on logout', async () => {
    writeToken('jwt-token');
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Bonjour, Anas Khmiri');
    expect(fixture.nativeElement.textContent).toContain('Mes annonces');
    expect(fixture.nativeElement.textContent).toContain('Mon profil');
    expect(fixture.nativeElement.textContent).toContain('Mes messages');
    expect(fixture.nativeElement.textContent).toContain('Mes demandes');
    expect(fixture.nativeElement.querySelector('.header__nav a[href="/claims"]')).not.toBeNull();

    const button = fixture.nativeElement.querySelector(
      'button.header__logout'
    ) as HTMLButtonElement;
    button.click();

    const request = http.expectOne(`${API_URL}/auth/logout`);
    expect(request.request.method).toBe('POST');
    request.flush({ message: 'Logged out' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(readToken()).toBeNull();
    expect(auth.currentUser()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Connexion');
  });

  it('still returns to the home page when the token is expired', async () => {
    writeToken('expired-token');
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector(
      'button.header__logout'
    ) as HTMLButtonElement;
    button.click();

    http.expectOne(`${API_URL}/auth/logout`).flush(
      { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } },
      { status: 401, statusText: 'Unauthorized' }
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(readToken()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('DÃ©connexion');
  });
});
