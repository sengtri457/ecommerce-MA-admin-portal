import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authServiceMock: {
    getAccessToken: () => Promise<string | null>;
  };

  beforeEach(() => {
    authServiceMock = {
      getAccessToken: () => Promise.resolve('mock-jwt-token'),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authServiceMock },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('attaches Authorization header to requests targeting apiBaseUrl', async () => {
    const targetUrl = `${environment.apiBaseUrl}/admin/orders`;

    http.get(targetUrl).subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(targetUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer mock-jwt-token');
    req.flush([]);
  });

  it('never attaches Authorization header to external third-party requests', async () => {
    const externalUrl = 'https://api.mapbox.com/styles/v1/mapbox/dark-v11';

    http.get(externalUrl).subscribe();

    await Promise.resolve();

    const req = httpMock.expectOne(externalUrl);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
