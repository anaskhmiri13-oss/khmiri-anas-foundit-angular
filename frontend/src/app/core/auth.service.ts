import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuthResponse,
  LoginPayload,
  PublicUser,
  RegisterPayload,
  RegisterResponse,
} from '../shared/models/auth.model';
import { clearToken, readToken, writeToken } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  readonly token = signal<string | null>(readToken());
  readonly currentUser = signal<PublicUser | null>(null);
  readonly isLoggedIn = computed(() => Boolean(this.token()));

  register(payload: RegisterPayload): Observable<PublicUser> {
    return this.http
      .post<RegisterResponse>(`${this.baseUrl}/register`, payload)
      .pipe(map((response) => response.user));
  }

  login(payload: LoginPayload): Observable<PublicUser> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, payload).pipe(
      tap((response) => {
        writeToken(response.token);
        this.token.set(response.token);
        this.currentUser.set(response.user);
      }),
      map((response) => response.user)
    );
  }

  me(): Observable<PublicUser> {
    return this.http.get<{ user: PublicUser }>(`${this.baseUrl}/me`).pipe(
      tap((response) => this.currentUser.set(response.user)),
      map((response) => response.user)
    );
  }

  updateProfile(payload: { fullName?: string; phone?: string | null }): Observable<PublicUser> {
    return this.http.patch<{ user: PublicUser }>(`${this.baseUrl}/me`, payload).pipe(
      tap(response => this.currentUser.set(response.user)),
      map(response => response.user)
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/logout`, {}).pipe(
      tap(() => this.clear()),
      catchError((error: unknown) => {
        this.clear();
        return throwError(() => error);
      })
    );
  }

  /**
   * Reuse an existing session token on a fresh page load. The returned
   * observable is used by the app initializer so the UI never renders with
   * a stale/invalid token before it has been verified by /auth/me.
   */
  restoreSession(): Observable<PublicUser | null> {
    if (!this.token()) return of(null);

    return this.me().pipe(
      catchError(() => {
        this.clear();
        return of(null);
      })
    );
  }

  clear(): void {
    clearToken();
    this.token.set(null);
    this.currentUser.set(null);
  }
}
