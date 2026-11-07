import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { errorInterceptor } from './error.interceptor';
import { AuthService } from '../auth/auth.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let signOutSpy: ReturnType<typeof vi.fn>;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    signOutSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            signOut: signOutSpy,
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

  it('signs out and navigates to /login on HTTP 401 Unauthorized', async () => {
    let errorReceived = false;

    http.get('/api/test').subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err) => {
        errorReceived = true;
        expect(err.status).toBe(401);
      },
    });

    const req = httpMock.expectOne('/api/test');
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    // Await promise microtasks from signOut().then(...)
    await Promise.resolve();
    await Promise.resolve();

    expect(errorReceived).toBe(true);
    expect(signOutSpy).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('navigates to /unauthorized on HTTP 403 Forbidden', () => {
    let errorReceived = false;

    http.get('/api/test').subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err) => {
        errorReceived = true;
        expect(err.status).toBe(403);
      },
    });

    const req = httpMock.expectOne('/api/test');
    req.flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(errorReceived).toBe(true);
    expect(navigateSpy).toHaveBeenCalledWith(['/unauthorized']);
  });
});
