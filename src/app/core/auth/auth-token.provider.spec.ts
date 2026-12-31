import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthTokenProvider } from './auth-token.provider';
import { supabase } from '../supabase.client';

describe('AuthTokenProvider', () => {
  let provider: AuthTokenProvider;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    provider = TestBed.inject(AuthTokenProvider);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores, returns, and clears in-memory access tokens', async () => {
    provider.setAccessToken('  jwt-token-123  ');
    expect(provider.accessToken()).toBe('jwt-token-123');
    expect(await provider.getAccessToken()).toBe('jwt-token-123');

    provider.clearAccessToken();
    expect(provider.accessToken()).toBeNull();
  });

  it('falls back to supabase.auth.getSession when in-memory token is empty', async () => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: {
        session: { access_token: 'supabase-session-jwt' } as any,
      },
      error: null,
    });

    const token = await provider.getAccessToken();

    expect(token).toBe('supabase-session-jwt');
    expect(provider.accessToken()).toBe('supabase-session-jwt');
  });

  it('clears token and invokes registered sign-out handler on triggerSignOut', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    provider.setAccessToken('active-jwt');
    provider.registerSignOutHandler(handler);

    await provider.triggerSignOut();

    expect(provider.accessToken()).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('swallows handler errors during triggerSignOut so callers can still redirect', async () => {
    provider.setAccessToken('active-jwt');
    provider.registerSignOutHandler(() => Promise.reject(new Error('network error')));

    await expect(provider.triggerSignOut()).resolves.toBeUndefined();
    expect(provider.accessToken()).toBeNull();
  });

  it('stores dev live token in sessionStorage and clears it on clearAccessToken', async () => {
    provider.setDevLiveToken('Bearer dev-jwt-abc');

    expect(provider.isDevLiveMode()).toBe(true);
    expect(provider.accessToken()).toBe('dev-jwt-abc');
    expect(provider.getStoredDevLiveToken()).toBe('dev-jwt-abc');
    expect(await provider.getAccessToken()).toBe('dev-jwt-abc');

    provider.clearAccessToken();

    expect(provider.isDevLiveMode()).toBe(false);
    expect(provider.accessToken()).toBeNull();
    expect(provider.getStoredDevLiveToken()).toBeNull();
  });
});
