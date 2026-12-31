import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { UserProfile } from '../../models/user';
import { authInterceptor } from '../http/auth.interceptor';
import { errorInterceptor } from '../http/error.interceptor';
import { supabase } from '../supabase.client';
import { AuthTokenProvider } from './auth-token.provider';
import { AuthService } from './auth.service';

function makeSession(userId: string, token: string, appRole?: string): Session {
  return {
    access_token: token,
    token_type: 'bearer',
    user: {
      id: userId,
      email: `${userId}@example.com`,
      app_metadata: appRole ? { role: appRole } : {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-01-01T00:00:00Z',
    },
  } as unknown as Session;
}

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user-admin-1',
    email: 'admin@example.com',
    fullName: 'Sokha Admin',
    phoneNumber: '+85512345678',
    avatarUrl: null,
    tier: 'Admin',
    role: 'ROLE_ADMIN',
    active: true,
    ordersCount: 0,
    wishlistCount: 0,
    addressesCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function wrapSuccess<T>(payload: T) {
  return {
    statusCode: 200,
    message: 'User profile retrieved successfully',
    timestamp: '2026-12-29T09:00:00.000',
    payload,
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let tokenProvider: AuthTokenProvider;
  let queryClient: QueryClient;
  let authStateCallback: ((event: AuthChangeEvent, session: Session | null) => void) | null = null;

  beforeEach(() => {
    authStateCallback = null;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('ma_mock_session');
    }

    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: { session: null },
      error: null,
    });
    vi.spyOn(supabase.auth, 'signOut').mockResolvedValue({ error: null });
    vi.spyOn(supabase.auth, 'onAuthStateChange').mockImplementation((cb) => {
      authStateCallback = cb;
      return {
        data: {
          subscription: {
            id: 'sub-1',
            callback: cb,
            unsubscribe: vi.fn(),
          },
        },
      } as any;
    });

    queryClient = new QueryClient();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        // Verifies zero circular DI (NG0200) between HttpClient, interceptors, and AuthService.
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        provideTanStackQuery(queryClient),
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    tokenProvider = TestBed.inject(AuthTokenProvider);
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('grants admin access strictly from /api/v1/users/me and ignores JWT app_metadata.role', async () => {
    await service.ready;

    // 1. User has app_metadata.role = 'ADMIN' in JWT, but backend says ROLE_CUSTOMER
    const spoofedSession = makeSession('user-cust-1', 'jwt-cust', 'ADMIN');
    authStateCallback!('SIGNED_IN', spoofedSession);

    await Promise.resolve();
    const custReq = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    expect(custReq.request.headers.get('Authorization')).toBe('Bearer jwt-cust');
    custReq.flush(
      wrapSuccess(makeProfile({ id: 'user-cust-1', role: 'ROLE_CUSTOMER', active: true })),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(service.profile()?.role).toBe('ROLE_CUSTOMER');
    expect(service.isAdmin()).toBe(false);

    // 2. Inactive ROLE_ADMIN is also denied
    const inactivePromise = service.loadBackendProfile(true);
    await Promise.resolve();
    const inactiveReq = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    inactiveReq.flush(
      wrapSuccess(makeProfile({ id: 'user-cust-1', role: 'ROLE_ADMIN', active: false })),
    );
    await inactivePromise;
    expect(service.isAdmin()).toBe(false);

    // 3. User with NO JWT role claim IS admin when backend returns ROLE_ADMIN + active: true
    const realAdminSession = makeSession('user-admin-1', 'jwt-admin');
    authStateCallback!('SIGNED_IN', realAdminSession);
    await Promise.resolve();
    const adminReq = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    expect(adminReq.request.headers.get('Authorization')).toBe('Bearer jwt-admin');
    adminReq.flush(
      wrapSuccess(makeProfile({ id: 'user-admin-1', role: 'ROLE_ADMIN', active: true })),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(service.profile()?.role).toBe('ROLE_ADMIN');
    expect(service.isAdmin()).toBe(true);
  });

  it('deduplicates concurrent loadBackendProfile() calls into a single GET /api/v1/users/me', async () => {
    await service.ready;

    vi.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValue({
      data: { session: makeSession('user-admin-1', 'jwt-dedup'), user: {} as any },
      error: null,
    } as any);

    await service.signInWithPassword('admin@example.com', 'password123');

    const p1 = service.loadBackendProfile();
    const p2 = service.loadBackendProfile();
    const p3 = service.loadBackendProfile();

    await Promise.resolve();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    const adminProfile = makeProfile({ id: 'user-admin-1' });
    req.flush(wrapSuccess(adminProfile));

    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    expect(r1).toEqual(adminProfile);
    expect(r2).toEqual(adminProfile);
    expect(r3).toEqual(adminProfile);
  });

  it('clears session, profile, token provider, and QueryClient cache on null auth state change', async () => {
    await service.ready;
    const clearSpy = vi.spyOn(queryClient, 'clear');

    authStateCallback!('SIGNED_IN', makeSession('user-admin-1', 'jwt-1'));
    await Promise.resolve();
    httpMock
      .expectOne(`${environment.apiBaseUrl}/users/me`)
      .flush(wrapSuccess(makeProfile({ id: 'user-admin-1' })));
    await Promise.resolve();
    await Promise.resolve();

    expect(service.isAdmin()).toBe(true);
    expect(tokenProvider.accessToken()).toBe('jwt-1');

    authStateCallback!('SIGNED_OUT', null);

    expect(service.session()).toBeNull();
    expect(service.profile()).toBeNull();
    expect(service.isAdmin()).toBe(false);
    expect(tokenProvider.accessToken()).toBeNull();
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('wipes profile and QueryClient cache on account switch and discards stale in-flight responses', async () => {
    await service.ready;
    const clearSpy = vi.spyOn(queryClient, 'clear');

    // Start loading profile for User A
    authStateCallback!('SIGNED_IN', makeSession('user-a', 'jwt-a'));
    await Promise.resolve();
    const reqA = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    expect(reqA.request.headers.get('Authorization')).toBe('Bearer jwt-a');

    // Switch to User B BEFORE User A's /users/me finishes
    authStateCallback!('SIGNED_IN', makeSession('user-b', 'jwt-b'));
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(service.profile()).toBeNull();
    expect(tokenProvider.accessToken()).toBe('jwt-b');

    await Promise.resolve();
    const reqB = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    expect(reqB.request.headers.get('Authorization')).toBe('Bearer jwt-b');

    // Stale User A response arrives late -> must NOT overwrite User B
    reqA.flush(wrapSuccess(makeProfile({ id: 'user-a', fullName: 'User A', role: 'ROLE_ADMIN' })));
    await Promise.resolve();
    expect(service.profile()).toBeNull();

    // User B response arrives -> becomes authoritative profile
    reqB.flush(wrapSuccess(makeProfile({ id: 'user-b', fullName: 'User B', role: 'ROLE_CUSTOMER' })));
    await Promise.resolve();
    await Promise.resolve();

    expect(service.profile()?.id).toBe('user-b');
    expect(service.profile()?.fullName).toBe('User B');
    expect(service.isAdmin()).toBe(false);
  });

  it('records normalized network/CORS ApiError in profileError when /users/me cannot reach backend', async () => {
    await service.ready;

    authStateCallback!('SIGNED_IN', makeSession('user-admin-1', 'jwt-down'));
    await Promise.resolve();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/users/me`);
    req.error(new ProgressEvent('error'));

    await Promise.resolve();
    await Promise.resolve();

    expect(service.profile()).toBeNull();
    expect(service.profileError()?.isNetworkOrCorsError).toBe(true);
    expect(service.profileError()?.status).toBe(0);
    expect(service.session()?.user.id).toBe('user-admin-1');
  });

  it('preserves a stored dev live token when INITIAL_SESSION(null) fires during cold reload', async () => {
    await service.ready;

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('ma_dev_live_token', 'stored-dev-jwt');
    }

    // Simulate Supabase emitting INITIAL_SESSION(null) before initializeSession restores the dev token
    authStateCallback!('INITIAL_SESSION', null);

    expect(tokenProvider.getStoredDevLiveToken()).toBe('stored-dev-jwt');

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('ma_dev_live_token');
    }
  });
});
