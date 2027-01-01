import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

/** Messages for `/login?error=...`, set by the admin guard and the Google callback. */
const LOGIN_ERRORS: Record<string, string> = {
  api: 'Cannot reach the API. Please try again.',
  google: 'Google sign-in was cancelled or failed. Please try again.',
  role: 'Admin access required. Ask an administrator to promote your account.',
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex items-center justify-center bg-neutral-100 p-4">
      <div class="w-full max-w-md bg-white border border-neutral-200 rounded-xl shadow-sm p-8">
        <div class="mb-6 text-center">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-neutral-900 text-white font-bold text-xl mb-3">
            CD
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Admin Portal</h1>
          <p class="text-sm text-neutral-500 mt-1">Sign in with your administrator credentials</p>
        </div>

        @if (displayedError()) {
          <div class="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg" data-testid="login-error-msg">
            {{ displayedError() }}
          </div>
        }

        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="space-y-4">
          <div>
            <label for="email" class="block text-sm font-medium text-neutral-700 mb-1">Email</label>
            <input
              id="email"
              type="email"
              formControlName="email"
              placeholder="admin@example.com"
              class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
              data-testid="login-email-input"
            />
          </div>

          <div>
            <label for="password" class="block text-sm font-medium text-neutral-700 mb-1">Password</label>
            <input
              id="password"
              type="password"
              formControlName="password"
              placeholder="••••••••"
              class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
              data-testid="login-password-input"
            />
          </div>

          <button
            type="submit"
            [disabled]="loading() || loginForm.invalid"
            class="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-medium rounded-lg text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            data-testid="submit-login-btn"
          >
            @if (loading()) {
              Signing in...
            } @else {
              Sign In
            }
          </button>
        </form>

        <!-- Mock mode has no Supabase project to redirect to. -->
        @if (!isMockMode) {
          <button
            type="button"
            (click)="onGoogleLogin()"
            [disabled]="loading()"
            class="w-full mt-3 py-2.5 px-4 bg-white hover:bg-neutral-50 border border-neutral-300 disabled:opacity-50 text-neutral-900 font-medium rounded-lg text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            data-testid="google-login-btn"
          >
            Continue with Google
          </button>
        }

        @if (isMockMode) {
          <div class="mt-6 pt-5 border-t border-neutral-200 space-y-4">
            <div class="text-center space-y-2">
              <button
                type="button"
                (click)="onDemoLogin()"
                [disabled]="loading()"
                class="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-lg text-sm transition-colors cursor-pointer shadow-xs"
                data-testid="demo-login-btn"
              >
                One-Click Demo Admin Login &rarr;
              </button>
              <p class="text-xs text-neutral-500">
                Mock mode active: uses local in-memory store.
              </p>
            </div>

            <!-- Dev-only live backend token tester (never rendered in production) -->
            <div class="pt-4 border-t border-dashed border-neutral-200 space-y-2.5">
              <label
                for="dev-bearer-token"
                class="block text-xs font-semibold text-neutral-700"
              >
                Live Backend Test Token (Dev Only)
              </label>
              <textarea
                id="dev-bearer-token"
                rows="3"
                [ngModel]="devToken()"
                (ngModelChange)="devToken.set($event)"
                [ngModelOptions]="{ standalone: true }"
                placeholder="Paste your Supabase Bearer JWT here to load real backend data on Dashboard & Categories..."
                class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#944434]"
                data-testid="dev-bearer-token-input"
              ></textarea>
              <button
                type="button"
                (click)="onDevTokenLogin()"
                [disabled]="loading() || !devToken().trim()"
                class="w-full py-2 px-4 bg-[#944434] hover:bg-[#7E3729] disabled:bg-neutral-300 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer disabled:cursor-not-allowed shadow-xs"
                data-testid="dev-token-login-btn"
              >
                @if (loading()) {
                  Verifying token with backend...
                } @else {
                  Connect Live Backend with Token &rarr;
                }
              </button>
              <p class="text-[11px] text-neutral-400 leading-relaxed">
                Stored only in browser sessionStorage (cleared on sign-out or tab close). Calls real backend for Auth, Dashboard, Recent Orders &amp; Categories.
              </p>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly isMockMode = environment.useMockData && !environment.production;
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly devToken = signal('');
  protected readonly displayedError = computed(
    () =>
      this.errorMessage() ??
      LOGIN_ERRORS[this.queryParams()?.get('error') ?? ''] ??
      this.auth.profileError()?.message ??
      null,
  );

  protected readonly loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)],
    }),
  });

  async onDemoLogin(): Promise<void> {
    if (!this.isMockMode || this.loading()) return;
    this.auth.signInAsDemoAdmin();
    await this.router.navigate(['/dashboard']);
  }

  async onGoogleLogin(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      await this.auth.signInWithGoogle();
      // Stay disabled: the browser is leaving for Google.
    } catch {
      this.errorMessage.set(LOGIN_ERRORS['google']);
      this.loading.set(false);
    }
  }

  async onDevTokenLogin(): Promise<void> {
    if (!this.isMockMode || this.loading() || !this.devToken().trim()) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      const profile = await this.auth.signInWithDevToken(this.devToken());
      if (this.auth.isAdmin()) {
        await this.router.navigate(['/dashboard']);
      } else if (profile) {
        await this.router.navigate(['/unauthorized']);
      } else {
        this.errorMessage.set(
          this.auth.profileError()?.message ??
            'Token verification failed. Check that the JWT is valid, not expired, and your backend is running.',
        );
      }
    } catch (err: unknown) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Token verification failed.');
    } finally {
      this.loading.set(false);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.loading() || this.loginForm.invalid) return;

    if (this.isMockMode && this.devToken().trim()) {
      await this.onDevTokenLogin();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.getRawValue();

    try {
      if (this.isMockMode) {
        this.auth.signInAsDemoAdmin();
        await this.router.navigate(['/dashboard']);
        return;
      }

      const { data, error } = await this.auth.signInWithPassword(email, password);
      if (error) {
        this.errorMessage.set(error.message);
        return;
      }

      if (!data.session) {
        this.errorMessage.set('Authentication succeeded without an active session.');
        return;
      }

      // The admin guard loads the backend role and decides.
      await this.router.navigate(['/dashboard']);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      this.errorMessage.set(msg);
    } finally {
      this.loading.set(false);
    }
  }
}
