import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { supabase } from '../supabase.client';

export type SignOutHandler = () => Promise<unknown>;

export const DEV_LIVE_TOKEN_STORAGE_KEY = 'ma_dev_live_token';

/**
 * Lightweight token & session-expiry bridge with zero HttpClient dependency.
 * Prevents circular DI (NG0200) between HTTP interceptors and AuthService.
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenProvider {
  private readonly _accessToken = signal<string | null>(null);
  private readonly _isDevLiveMode = signal<boolean>(false);
  private signOutHandler: SignOutHandler | null = null;

  readonly accessToken = this._accessToken.asReadonly();

  /**
   * True only in non-production mock mode when the developer explicitly pasted a live
   * Bearer JWT for testing migrated endpoints against the local backend.
   */
  readonly isDevLiveMode = this._isDevLiveMode.asReadonly();

  setAccessToken(token: string | null): void {
    const normalized = token && token.trim().length > 0 ? token.trim() : null;
    this._accessToken.set(normalized);
  }

  setDevLiveToken(rawToken: string | null): void {
    if (environment.production || !environment.useMockData) {
      this._isDevLiveMode.set(false);
      return;
    }

    const cleaned = rawToken ? rawToken.replace(/^Bearer\s+/i, '').trim() : '';
    if (!cleaned) {
      this.clearDevLiveToken();
      return;
    }

    this._accessToken.set(cleaned);
    this._isDevLiveMode.set(true);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(DEV_LIVE_TOKEN_STORAGE_KEY, cleaned);
    }
  }

  getStoredDevLiveToken(): string | null {
    if (environment.production || !environment.useMockData) {
      return null;
    }
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    const stored = sessionStorage.getItem(DEV_LIVE_TOKEN_STORAGE_KEY)?.trim();
    return stored && stored.length > 0 ? stored : null;
  }

  clearDevLiveToken(): void {
    this._isDevLiveMode.set(false);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(DEV_LIVE_TOKEN_STORAGE_KEY);
    }
  }

  clearAccessToken(): void {
    this._accessToken.set(null);
    this.clearDevLiveToken();
  }

  async getAccessToken(): Promise<string | null> {
    const inMemory = this._accessToken();
    if (inMemory) {
      return inMemory;
    }

    const storedDevToken = this.getStoredDevLiveToken();
    if (storedDevToken) {
      this._accessToken.set(storedDevToken);
      this._isDevLiveMode.set(true);
      return storedDevToken;
    }

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token ?? null;
      if (token) {
        this._accessToken.set(token);
      }
      return token;
    } catch {
      return null;
    }
  }

  registerSignOutHandler(handler: SignOutHandler): void {
    this.signOutHandler = handler;
  }

  async triggerSignOut(): Promise<void> {
    this.clearAccessToken();

    try {
      if (this.signOutHandler) {
        await this.signOutHandler();
      } else {
        await supabase.auth.signOut();
      }
    } catch {
      // Never block redirect to /login if remote sign-out fails.
    }
  }
}
