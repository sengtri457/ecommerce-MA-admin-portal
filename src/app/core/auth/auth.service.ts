import { Injectable, computed, signal } from '@angular/core';
import type { AuthTokenResponsePassword, Session } from '@supabase/supabase-js';
import { supabase } from '../supabase.client';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _session = signal<Session | null>(null);
  readonly session = this._session.asReadonly();
  readonly currentUser = computed(() => this._session()?.user ?? null);
  readonly isAdmin = computed(() => {
    const role = this._session()?.user.app_metadata?.['role'];
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  });

  /** Resolves once the initial session is loaded. Guards await this. */
  readonly ready: Promise<void>;

  constructor() {
    this.ready = supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        this._session.set(data.session);
      } else if (environment.useMockData && typeof localStorage !== 'undefined' && localStorage.getItem('ma_mock_session') === 'true') {
        this.signInAsDemoAdmin();
      }
    }).catch(() => {
      if (environment.useMockData && typeof localStorage !== 'undefined' && localStorage.getItem('ma_mock_session') === 'true') {
        this.signInAsDemoAdmin();
      }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        this._session.set(session);
      }
    });
  }

  signInAsDemoAdmin(): void {
    const mockSession = {
      access_token: 'mock-admin-token-xyz',
      token_type: 'bearer',
      user: {
        id: 'mock-admin-001',
        email: 'admin@ma-store.com.kh',
        app_metadata: { role: 'ADMIN' },
        user_metadata: { full_name: 'Lead Admin' },
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      },
    } as unknown as Session;

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ma_mock_session', 'true');
    }
    this._session.set(mockSession);
  }

  async getAccessToken(): Promise<string | null> {
    if (this._session()?.access_token) {
      return this._session()!.access_token;
    }
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async signInWithPassword(email: string, password: string): Promise<AuthTokenResponsePassword> {
    return supabase.auth.signInWithPassword({ email, password });
  }

  async signOut(): Promise<unknown> {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('ma_mock_session');
    }
    this._session.set(null);
    return supabase.auth.signOut();
  }
}
