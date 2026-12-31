import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ApiError } from '../http/api-response.model';
import { AuthService } from './auth.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let component: LoginPage;
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  let profileErrorSignal = signal<ApiError | null>(null);
  let isAdminSignal = signal(false);
  let authMock: {
    profileError: ReturnType<typeof profileErrorSignal.asReadonly>;
    isAdmin: ReturnType<typeof isAdminSignal.asReadonly>;
    signInAsDemoAdmin: ReturnType<typeof vi.fn>;
    signInWithDevToken: ReturnType<typeof vi.fn>;
    signInWithPassword: ReturnType<typeof vi.fn>;
    loadBackendProfile: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    profileErrorSignal = signal<ApiError | null>(null);
    isAdminSignal = signal(false);

    authMock = {
      profileError: profileErrorSignal.asReadonly(),
      isAdmin: isAdminSignal.asReadonly(),
      signInAsDemoAdmin: vi.fn(),
      signInWithDevToken: vi.fn().mockResolvedValue(null),
      signInWithPassword: vi.fn(),
      loadBackendProfile: vi.fn().mockResolvedValue(null),
    };

    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), { provide: AuthService, useValue: authMock }],
    });

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('displays backend connectivity error surfaced via AuthService.profileError()', () => {
    profileErrorSignal.set(
      new ApiError({
        status: 0,
        code: 'NETWORK_OR_CORS_ERROR',
        message: 'Unable to reach the backend API.',
        isNetworkOrCorsError: true,
      }),
    );
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('[data-testid="login-error-msg"]');
    expect(banner?.textContent).toContain('Unable to reach the backend API.');
  });

  it('navigates to /dashboard in live mode only when backend profile confirms ROLE_ADMIN', async () => {
    (component as any).isMockMode = false;
    (component as any).loginForm.setValue({
      email: 'admin@ma-atelier.com',
      password: 'secret-password',
    });

    authMock.signInWithPassword.mockResolvedValue({
      data: { session: { user: { id: 'admin-1', app_metadata: {} } } },
      error: null,
    });
    authMock.loadBackendProfile.mockImplementation(async () => {
      isAdminSignal.set(true);
      return { id: 'admin-1', role: 'ROLE_ADMIN', active: true };
    });

    await component.onSubmit();

    expect(authMock.signInWithPassword).toHaveBeenCalledWith(
      'admin@ma-atelier.com',
      'secret-password',
    );
    expect(authMock.loadBackendProfile).toHaveBeenCalledWith(true);
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('navigates to /unauthorized when signed-in user is not ROLE_ADMIN on backend', async () => {
    (component as any).isMockMode = false;
    (component as any).loginForm.setValue({
      email: 'customer@ma-atelier.com',
      password: 'secret-password',
    });

    authMock.signInWithPassword.mockResolvedValue({
      data: { session: { user: { id: 'cust-1', app_metadata: { role: 'ADMIN' } } } },
      error: null,
    });
    authMock.loadBackendProfile.mockImplementation(async () => {
      isAdminSignal.set(false);
      profileErrorSignal.set(null);
      return { id: 'cust-1', role: 'ROLE_CUSTOMER', active: true };
    });

    await component.onSubmit();

    expect(navigateSpy).toHaveBeenCalledWith(['/unauthorized']);
  });

  it('shows error banner instead of navigating to /unauthorized if /users/me fails with network error', async () => {
    (component as any).isMockMode = false;
    (component as any).loginForm.setValue({
      email: 'admin@ma-atelier.com',
      password: 'secret-password',
    });

    authMock.signInWithPassword.mockResolvedValue({
      data: { session: { user: { id: 'admin-1' } } },
      error: null,
    });
    authMock.loadBackendProfile.mockImplementation(async () => {
      isAdminSignal.set(false);
      profileErrorSignal.set(
        new ApiError({
          status: 0,
          code: 'NETWORK_OR_CORS_ERROR',
          message: 'Backend unreachable',
          isNetworkOrCorsError: true,
        }),
      );
      return null;
    });

    await component.onSubmit();
    fixture.detectChanges();

    expect(navigateSpy).not.toHaveBeenCalled();
    const banner = fixture.nativeElement.querySelector('[data-testid="login-error-msg"]');
    expect(banner?.textContent).toContain('Backend unreachable');
  });

  it('connects to live backend in dev mock mode when user pastes a Bearer JWT', async () => {
    (component as any).isMockMode = true;
    (component as any).devToken.set('eyJ.test.jwt');

    authMock.signInWithDevToken.mockImplementation(async () => {
      isAdminSignal.set(true);
      return { id: 'admin-uuid', role: 'ROLE_ADMIN', active: true };
    });

    await component.onDevTokenLogin();

    expect(authMock.signInWithDevToken).toHaveBeenCalledWith('eyJ.test.jwt');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });
});
