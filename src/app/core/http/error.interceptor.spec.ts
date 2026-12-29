import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { errorInterceptor } from './error.interceptor';
import { AuthTokenProvider } from '../auth/auth-token.provider';
import { ApiError } from './api-response.model';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let triggerSignOutSpy: ReturnType<typeof vi.fn>;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    triggerSignOutSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthTokenProvider,
          useValue: {
            triggerSignOut: triggerSignOutSpy,
          },
        },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('normalizes 401 errors into ApiError, signs out once, and navigates to /login', async () => {
    let receivedError: unknown = null;

    http.get('/api/test').subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err) => {
        receivedError = err;
      },
    });

    const req = httpMock.expectOne('/api/test');
    req.flush(
      {
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Authentication is required',
        details: {},
        timestamp: '2026-12-29T09:00:00Z',
        path: '/api/test',
      },
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: new HttpHeaders({ 'X-Request-ID': 'req-401' }),
      },
    );

    await Promise.resolve();
    await Promise.resolve();

    expect(receivedError).toBeInstanceOf(ApiError);
    expect((receivedError as ApiError).status).toBe(401);
    expect((receivedError as ApiError).requestId).toBe('req-401');
    expect(triggerSignOutSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('deduplicates concurrent 401 responses so sign-out and navigation fire only once', async () => {
    let resolveSignOut!: () => void;
    triggerSignOutSpy.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSignOut = resolve;
        }),
    );

    const errors: ApiError[] = [];
    http.get('/api/first').subscribe({ error: (err) => errors.push(err) });
    http.get('/api/second').subscribe({ error: (err) => errors.push(err) });

    httpMock.expectOne('/api/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    resolveSignOut();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(errors).toHaveLength(2);
    expect(triggerSignOutSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('navigates to /unauthorized once on concurrent 403 responses and avoids redirect loop', async () => {
    let resolveNav!: (v: boolean) => void;
    navigateSpy.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveNav = resolve;
        }),
    );

    const errors: ApiError[] = [];
    http.get('/api/admin/a').subscribe({ error: (err) => errors.push(err) });
    http.get('/api/admin/b').subscribe({ error: (err) => errors.push(err) });

    httpMock.expectOne('/api/admin/a').flush('Forbidden', { status: 403, statusText: 'Forbidden' });
    httpMock.expectOne('/api/admin/b').flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    resolveNav(true);
    await Promise.resolve();

    expect(errors).toHaveLength(2);
    expect(errors[0]).toBeInstanceOf(ApiError);
    expect(errors[0].status).toBe(403);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/unauthorized']);
  });

  it('skips redirecting to /unauthorized when already on /unauthorized', () => {
    vi.spyOn(router, 'url', 'get').mockReturnValue('/unauthorized');

    http.get('/api/admin/secret').subscribe({ error: () => {} });
    httpMock
      .expectOne('/api/admin/secret')
      .flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('normalizes 400 validation errors without swallowing or substituting mock data', () => {
    let receivedError: ApiError | null = null;

    http.post('/api/v1/admin/settings', {}).subscribe({
      next: () => {
        throw new Error('Must not succeed with fallback data');
      },
      error: (err) => {
        receivedError = err;
      },
    });

    httpMock.expectOne('/api/v1/admin/settings').flush(
      {
        statusCode: 400,
        error: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: { storeName: 'Store name is required' },
        timestamp: '2026-12-29T09:00:00',
        path: '/api/v1/admin/settings',
      },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(receivedError).toBeInstanceOf(ApiError);
    expect(receivedError!.code).toBe('VALIDATION_ERROR');
    expect(receivedError!.fieldErrors).toEqual({ storeName: 'Store name is required' });
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(triggerSignOutSpy).not.toHaveBeenCalled();
  });
});
