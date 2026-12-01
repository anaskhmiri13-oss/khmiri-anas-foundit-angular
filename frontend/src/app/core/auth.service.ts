import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, tap, throwError } from 'rxjs';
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

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/logout`, {}).pipe(
      tap(() => this.clear()),
      catchError((error: unknown) => {
        this.clear();
        return throwError(() => error);
      })
    );
  }

  /** Reuse an existing session token on a fresh page load. */
  restoreSession(): void {
    if (!this.token()) return;
    this.me().subscribe({
      error: () => this.clear(),
    });
  }

  clear(): void {
    clearToken();
    this.token.set(null);
    this.currentUser.set(null);
  }
}
