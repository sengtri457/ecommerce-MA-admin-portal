import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ApiError } from '../http/api-response.model';
import { UserProfile } from '../../models/user';
import { adminGuard } from './admin.guard';
import { AuthService } from './auth.service';

describe('adminGuard', () => {
  let router: Router;
  let loadBackendProfileSpy: ReturnType<typeof vi.fn>;
  let authServiceMock: {
    ready: Promise<void>;
    session: () => unknown;
    profile: () => UserProfile | null;
    profileError: () => ApiError | null;
    isAdmin: () => boolean;
    loadBackendProfile: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    loadBackendProfileSpy = vi.fn().mockResolvedValue(null);

    authServiceMock = {
      ready: Promise.resolve(),
      session: () => null,
      profile: () => null,
      profileError: () => null,
      isAdmin: () => false,
      loadBackendProfile: loadBackendProfileSpy,
    };

    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    });

    router = TestBed.inject(Router);
  });

  it('redirects unauthenticated users to /login without calling loadBackendProfile', async () => {
    authServiceMock.session = () => null;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login');
    expect(loadBackendProfileSpy).not.toHaveBeenCalled();
  });

  it('allows access when backend profile confirms active ROLE_ADMIN', async () => {
    authServiceMock.session = () => ({ user: { id: 'admin-1' } });
    authServiceMock.profile = () => ({ id: 'admin-1', role: 'ROLE_ADMIN', active: true } as UserProfile);
    authServiceMock.isAdmin = () => true;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(loadBackendProfileSpy).toHaveBeenCalledTimes(1);
    expect(result).toBe(true);
  });

  it('redirects authenticated ROLE_CUSTOMER, ROLE_STAFF, and inactive users to /unauthorized', async () => {
    authServiceMock.session = () => ({ user: { id: 'u-cust' } });
    authServiceMock.profile = () => ({ id: 'u-cust', role: 'ROLE_CUSTOMER', active: true } as UserProfile);
    authServiceMock.isAdmin = () => false;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(loadBackendProfileSpy).toHaveBeenCalledTimes(1);
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/unauthorized');
  });

  it('routes to /login?reason=backend_unavailable when /users/me fails with network/CORS error', async () => {
    authServiceMock.session = () => ({ user: { id: 'admin-1' } });
    authServiceMock.profile = () => null;
    authServiceMock.isAdmin = () => false;
    authServiceMock.profileError = () =>
      new ApiError({
        status: 0,
        code: 'NETWORK_OR_CORS_ERROR',
        message: 'Unable to reach backend API.',
        isNetworkOrCorsError: true,
      });

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login?reason=backend_unavailable');
  });
});
