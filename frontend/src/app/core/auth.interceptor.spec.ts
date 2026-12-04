import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { clearToken, writeToken } from './token-storage';
import { API_URL } from '../../testing/api-testing';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('adds the Bearer token to API requests', () => {
    writeToken('jwt-token');

    client.get(`${API_URL}/auth/me`).subscribe();

    const request = http.expectOne(`${API_URL}/auth/me`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    request.flush({ user: {} });
  });

  it('does not touch requests sent to another origin', () => {
    writeToken('jwt-token');

    client.get('https://example.com/public').subscribe();

    const request = http.expectOne('https://example.com/public');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });
});
