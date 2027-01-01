import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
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

  let queryParams$: BehaviorSubject<ParamMap>;

  beforeEach(() => {
    queryParams$ = new BehaviorSubject(convertToParamMap({}));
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
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$ } },
      ],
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

  it('starts empty, and after sign-in lets the guard decide', async () => {
    expect((component as any).loginForm.getRawValue()).toEqual({ email: '', password: '' });

    (component as any).isMockMode = false;
    (component as any).loginForm.setValue({ email: 'admin@example.com', password: 'secret-password' });
    authMock.signInWithPassword.mockResolvedValue({
      data: { session: { user: { id: 'admin-1' } } },
      error: null,
    });

    await component.onSubmit();

    expect(authMock.signInWithPassword).toHaveBeenCalledWith('admin@example.com', 'secret-password');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('explains /login?error=api', async () => {
    navigateSpy.mockRestore();
    queryParams$.next(convertToParamMap({ error: 'api' }));
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="login-error-msg"]')?.textContent,
    ).toContain('Cannot reach the API. Please try again.');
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
