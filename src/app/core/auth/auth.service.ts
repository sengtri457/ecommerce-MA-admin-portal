import { Injectable, computed, signal } from '@angular/core';
import type { AuthTokenResponsePassword, Session } from '@supabase/supabase-js';
import { supabase } from '../supabase.client';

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
      this._session.set(data.session);
    });
    supabase.auth.onAuthStateChange((_event, session) => {
      this._session.set(session);
    });
  }

  async getAccessToken(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async signInWithPassword(email: string, password: string): Promise<AuthTokenResponsePassword> {
    return supabase.auth.signInWithPassword({ email, password });
  }

  signOut(): Promise<unknown> {
    return supabase.auth.signOut();
  }
}
