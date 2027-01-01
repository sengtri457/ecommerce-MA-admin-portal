import { Injectable, signal } from '@angular/core';
import { supabase } from '../supabase.client';

export type SignOutHandler = () => Promise<unknown>;

/**
 * Lightweight token & session-expiry bridge with zero HttpClient dependency.
 * Prevents circular DI (NG0200) between HTTP interceptors and AuthService.
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenProvider {
  private readonly _accessToken = signal<string | null>(null);
  private signOutHandler: SignOutHandler | null = null;

  readonly accessToken = this._accessToken.asReadonly();

  setAccessToken(token: string | null): void {
    const normalized = token && token.trim().length > 0 ? token.trim() : null;
    this._accessToken.set(normalized);
  }

  clearAccessToken(): void {
    this._accessToken.set(null);
  }

  async getAccessToken(): Promise<string | null> {
    const inMemory = this._accessToken();
    if (inMemory) {
      return inMemory;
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
