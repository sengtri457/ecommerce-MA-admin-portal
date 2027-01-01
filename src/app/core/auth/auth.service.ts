import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  AuthChangeEvent,
  AuthTokenResponsePassword,
  Session,
} from '@supabase/supabase-js';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserProfile } from '../../models/user';
import { normalizeApiError, unwrapSuccessResponse } from '../http/api-adapter';
import { ApiError, BackendSuccessResponse } from '../http/api-response.model';
import { supabase } from '../supabase.client';
import { AuthTokenProvider } from './auth-token.provider';

const MOCK_ADMIN_TOKEN = 'mock-admin-token-xyz';
const MOCK_ADMIN_USER_ID = 'mock-admin-001';

interface InFlightProfileRequest {
  readonly userId: string;
  readonly seq: number;
  readonly promise: Promise<UserProfile | null>;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenProvider = inject(AuthTokenProvider);
  private readonly queryClient = inject(QueryClient, { optional: true });

  private readonly _session = signal<Session | null>(null);
  private readonly _profile = signal<UserProfile | null>(null);
  private readonly _profileError = signal<ApiError | null>(null);
  private readonly _loadingProfile = signal<boolean>(false);

  private activeUserId: string | null = null;
  private profileRequestSeq = 0;
  private inFlightProfile: InFlightProfileRequest | null = null;

  readonly session = this._session.asReadonly();
  readonly profile = this._profile.asReadonly();
  readonly profileError = this._profileError.asReadonly();
  readonly loadingProfile = this._loadingProfile.asReadonly();
  readonly currentUser = computed(() => this._session()?.user ?? null);

  /**
   * Authoritative admin privilege check backed strictly by Spring Boot `GET /api/v1/users/me`
   * (`public.users.role === 'ROLE_ADMIN'` and `active === true`). Never trusts JWT `app_metadata.role`.
   */
  readonly isAdmin = computed(() => {
    const p = this._profile();
    return p !== null && p.role === 'ROLE_ADMIN' && p.active === true;
  });

  /** Resolves once the initial session (and backend profile, if signed in) is loaded. */
  readonly ready: Promise<void>;

  constructor() {
    this.tokenProvider.registerSignOutHandler(() => this.signOut());

    this.ready = this.initializeSession();

    supabase.auth.onAuthStateChange((event, session) => {
      this.handleAuthStateChange(event, session);
    });
  }

  private async initializeSession(): Promise<void> {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        this.applySession(data.session);
        await this.loadBackendProfile();
        return;
      }
    } catch {
      // Fall through to optional mock-session restore below when in mock mode.
    }

    if (environment.useMockData && !environment.production) {
      const storedDevToken = this.tokenProvider.getStoredDevLiveToken();
      if (storedDevToken) {
        await this.signInWithDevToken(storedDevToken);
        return;
      }

      if (
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('ma_mock_session') === 'true'
      ) {
        this.signInAsDemoAdmin();
      }
    }
  }

  private handleAuthStateChange(event: AuthChangeEvent, session: Session | null): void {
    if (!session) {
      // Supabase emits INITIAL_SESSION(null) when no cloud session exists; preserve active or stored
      // demo/dev-token sessions during cold boot so page reloads never wipe sessionStorage.
      if (
        event === 'INITIAL_SESSION' &&
        environment.useMockData &&
        (this.isMockDemoSession() ||
          this.tokenProvider.isDevLiveMode() ||
          this.tokenProvider.getStoredDevLiveToken() !== null)
      ) {
        return;
      }
      this.clearLocalAuthState();
      return;
    }

    const previousUserId = this.activeUserId;
    const isAccountSwitch = previousUserId !== null && previousUserId !== session.user.id;
    this.applySession(session);

    if (isAccountSwitch || this._profile()?.id !== session.user.id) {
      void this.loadBackendProfile(isAccountSwitch);
    }
  }

  private applySession(session: Session): void {
    const incomingUserId = session.user.id;
    const isAccountSwitch = this.activeUserId !== null && this.activeUserId !== incomingUserId;

    if (isAccountSwitch) {
      this.profileRequestSeq++;
      this.inFlightProfile = null;
      this._profile.set(null);
      this._profileError.set(null);
      this._loadingProfile.set(false);
      this.queryClient?.clear();
    }

    this.activeUserId = incomingUserId;
    this._session.set(session);
    this.tokenProvider.setAccessToken(session.access_token ?? null);
  }

  private clearLocalAuthState(): void {
    this.profileRequestSeq++;
    this.inFlightProfile = null;
    this.activeUserId = null;
    this._session.set(null);
    this._profile.set(null);
    this._profileError.set(null);
    this._loadingProfile.set(false);
    this.tokenProvider.clearAccessToken();
    this.queryClient?.clear();
  }

  private isMockDemoSession(): boolean {
    const current = this._session();
    return (
      current !== null &&
      current.access_token === MOCK_ADMIN_TOKEN &&
      current.user?.id === MOCK_ADMIN_USER_ID
    );
  }

  private createMockDemoProfile(): UserProfile {
    const now = new Date().toISOString();
    return {
      id: MOCK_ADMIN_USER_ID,
      email: 'admin@ma-store.com.kh',
      fullName: 'Lead Admin',
      phoneNumber: null,
      avatarUrl: null,
      tier: 'Admin',
      role: 'ROLE_ADMIN',
      active: true,
      ordersCount: 0,
      wishlistCount: 0,
      addressesCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  signInAsDemoAdmin(): void {
    if (!environment.useMockData) {
      return;
    }

    const now = new Date().toISOString();
    const mockSession = {
      access_token: MOCK_ADMIN_TOKEN,
      token_type: 'bearer',
      user: {
        id: MOCK_ADMIN_USER_ID,
        email: 'admin@ma-store.com.kh',
        app_metadata: { role: 'ADMIN' },
        user_metadata: { full_name: 'Lead Admin' },
        aud: 'authenticated',
        created_at: now,
      },
    } as unknown as Session;

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ma_mock_session', 'true');
    }

    this.tokenProvider.clearDevLiveToken();
    this.applySession(mockSession);
    this._profile.set(this.createMockDemoProfile());
    this._profileError.set(null);
  }

  /**
   * Dev-only helper (`!production && useMockData`): accepts a developer-pasted Supabase Bearer JWT
   * (stored only in browser sessionStorage, never in source code) to query real backend endpoints
   * like `/users/me`, `/admin/dashboard/*`, and `/catalog/*` while keeping mock login UX.
   */
  async signInWithDevToken(rawToken: string): Promise<UserProfile | null> {
    if (environment.production || !environment.useMockData) {
      return null;
    }

    const cleaned = rawToken.replace(/^Bearer\s+/i, '').trim();
    if (!cleaned) {
      return null;
    }

    const claims = this.decodeJwtClaims(cleaned);
    const userId =
      typeof claims?.['sub'] === 'string' && claims['sub'].trim().length > 0
        ? claims['sub'].trim()
        : 'dev-token-user';
    const email =
      typeof claims?.['email'] === 'string' && claims['email'].trim().length > 0
        ? claims['email'].trim()
        : 'dev-admin@local';

    const devSession = {
      access_token: cleaned,
      token_type: 'bearer',
      user: {
        id: userId,
        email,
        app_metadata: {},
        user_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      },
    } as unknown as Session;

    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('ma_mock_session');
    }

    this.applySession(devSession);
    this.tokenProvider.setDevLiveToken(cleaned);

    const profile = await this.loadBackendProfile(true);
    if (!profile) {
      const lastError = this._profileError();
      this.clearLocalAuthState();
      if (lastError) {
        this._profileError.set(lastError);
      }
    }
    return profile;
  }

  private decodeJwtClaims(token: string): Record<string, unknown> | null {
    const parts = token.split('.');
    if (parts.length !== 3 || typeof atob !== 'function') {
      return null;
    }
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      return JSON.parse(atob(padded)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  /**
   * Loads the authoritative user profile from `GET /api/v1/users/me`.
   * Deduplicates concurrent in-flight requests for the same user and discards stale
   * responses if sign-out or an account switch occurred while the request was in flight.
   */
  async loadBackendProfile(force = false): Promise<UserProfile | null> {
    const currentSession = this._session();
    if (!currentSession) {
      this._profile.set(null);
      return null;
    }

    if (environment.useMockData && this.isMockDemoSession()) {
      const demo = this._profile() ?? this.createMockDemoProfile();
      this._profile.set(demo);
      this._profileError.set(null);
      return demo;
    }

    const userId = currentSession.user.id;

    if (!force && this._profile()?.id === userId) {
      return this._profile();
    }

    if (!force && this.inFlightProfile && this.inFlightProfile.userId === userId) {
      return this.inFlightProfile.promise;
    }

    const seq = ++this.profileRequestSeq;
    this._loadingProfile.set(true);
    this._profileError.set(null);
    this.tokenProvider.setAccessToken(currentSession.access_token ?? null);

    const promise = firstValueFrom(
      this.http.get<BackendSuccessResponse<UserProfile>>(`${environment.apiBaseUrl}/users/me`),
    )
      .then((response) => {
        const profile = unwrapSuccessResponse<UserProfile>(response, {
          allowMockPassthrough: false,
        });
        if (this.profileRequestSeq === seq && this._session()?.user.id === userId) {
          this._profile.set(profile);
          this._profileError.set(null);
          return profile;
        }
        return null;
      })
      .catch((error: unknown) => {
        const apiError = normalizeApiError(error);
        if (this.profileRequestSeq === seq && this._session()?.user.id === userId) {
          this._profile.set(null);
          this._profileError.set(apiError);
        }
        return null;
      })
      .finally(() => {
        if (this.inFlightProfile?.seq === seq) {
          this.inFlightProfile = null;
        }
        if (this.profileRequestSeq === seq) {
          this._loadingProfile.set(false);
        }
      });

    this.inFlightProfile = { userId, seq, promise };
    return promise;
  }

  async getAccessToken(): Promise<string | null> {
    if (this._session()?.access_token) {
      return this._session()!.access_token;
    }
    return this.tokenProvider.getAccessToken();
  }

  async signInWithPassword(email: string, password: string): Promise<AuthTokenResponsePassword> {
    const result = await supabase.auth.signInWithPassword({ email, password });
    if (!result.error && result.data.session) {
      this.applySession(result.data.session);
    }
    return result;
  }

  /** Leaves the page for Google. Throws if the redirect cannot start. */
  async signInWithGoogle(): Promise<void> {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  }

  async signOut(): Promise<unknown> {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('ma_mock_session');
    }
    this.clearLocalAuthState();
    return supabase.auth.signOut();
  }
}
