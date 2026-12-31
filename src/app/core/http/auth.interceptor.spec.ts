import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthTokenProvider } from '../auth/auth-token.provider';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokenProviderMock: {
    getAccessToken: () => Promise<string | null>;
  };

  beforeEach(() => {
    tokenProviderMock = {
      getAccessToken: () => Promise.resolve('mock-jwt-token'),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthTokenProvider, useValue: tokenProviderMock },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('attaches Authorization and valid X-Request-ID headers to requests targeting apiBaseUrl', async () => {
    const targetUrl = `${environment.apiBaseUrl}/admin/orders`;

    http.get(targetUrl).subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(targetUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer mock-jwt-token');
    const requestId = req.request.headers.get('X-Request-ID');
    expect(requestId).toBeTruthy();
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/);
    req.flush([]);
  });

  it('attaches X-Request-ID without Authorization when unauthenticated', async () => {
    tokenProviderMock.getAccessToken = () => Promise.resolve(null);
    const targetUrl = `${environment.apiBaseUrl}/catalog/departments`;

    http.get(targetUrl).subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(targetUrl);
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.headers.get('X-Request-ID')).toMatch(/^[A-Za-z0-9._-]{1,64}$/);
    req.flush([]);
  });

  it('preserves caller-provided X-Request-ID header', async () => {
    const targetUrl = `${environment.apiBaseUrl}/users/me`;

    http
      .get(targetUrl, { headers: new HttpHeaders({ 'X-Request-ID': 'custom-trace-01' }) })
      .subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(targetUrl);
    expect(req.request.headers.get('X-Request-ID')).toBe('custom-trace-01');
    req.flush({});
  });

  it('never attaches Authorization or X-Request-ID headers to external third-party requests', async () => {
    const externalUrl = 'https://api.mapbox.com/styles/v1/mapbox/dark-v11';

    http.get(externalUrl).subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(externalUrl);
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.headers.has('X-Request-ID')).toBe(false);
    req.flush({});
  });
});
