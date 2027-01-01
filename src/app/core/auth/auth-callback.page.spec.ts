import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthCallbackPage } from './auth-callback.page';
import { AuthService } from './auth.service';

async function open(auth: object, params: Record<string, string> = { code: 'abc' }) {
  const router = { navigate: vi.fn(), navigateByUrl: vi.fn() };
  const signOut = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      {
        provide: AuthService,
        useValue: {
          ready: Promise.resolve(),
          session: () => ({}),
          isAdmin: () => false,
          profileError: () => null,
          loadBackendProfile: vi.fn(),
          signOut,
          ...auth,
        },
      },
    ],
  });
  await TestBed.createComponent(AuthCallbackPage).componentInstance.ngOnInit();
  return { router, signOut, error: router.navigate.mock.calls[0]?.[1]?.queryParams?.error };
}

describe('AuthCallbackPage', () => {
  it('sends an admin to the dashboard', async () => {
    const { router } = await open({ isAdmin: () => true });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard', { replaceUrl: true });
  });

  it('signs out any other role and explains why', async () => {
    const { signOut, error } = await open({});
    expect(signOut).toHaveBeenCalled();
    expect(error).toBe('role');
  });

  it('returns to login when Google is cancelled', async () => {
    expect((await open({}, { error: 'access_denied' })).error).toBe('google');
  });

  it('returns to login when the code is invalid', async () => {
    expect((await open({ session: () => null })).error).toBe('google');
  });

  it('returns to login when the API cannot be reached', async () => {
    const { signOut, error } = await open({ profileError: () => ({ status: 0 }) });
    expect(error).toBe('api');
    expect(signOut).not.toHaveBeenCalled();
  });
});
