import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { adminGuard } from './admin.guard';
import { AuthService } from './auth.service';

describe('adminGuard', () => {
  let router: Router;
  let authServiceMock: {
    ready: Promise<void>;
    session: () => unknown;
    isAdmin: () => boolean;
  };

  beforeEach(() => {
    authServiceMock = {
      ready: Promise.resolve(),
      session: () => null,
      isAdmin: () => false,
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authServiceMock },
      ],
    });

    router = TestBed.inject(Router);
  });

  it('redirects unauthenticated users to /login', async () => {
    authServiceMock.session = () => null;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login');
  });

  it('redirects authenticated non-admins to /unauthorized', async () => {
    authServiceMock.session = () => ({ user: { id: 'u1' } });
    authServiceMock.isAdmin = () => false;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/unauthorized');
  });

  it('allows access for authenticated admins', async () => {
    authServiceMock.session = () => ({ user: { id: 'admin-1' } });
    authServiceMock.isAdmin = () => true;

    const result = await TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result).toBe(true);
  });
});
