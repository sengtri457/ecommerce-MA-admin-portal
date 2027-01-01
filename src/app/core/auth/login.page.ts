import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Messages for `/login?error=...`, set by the admin guard and the Google callback. */
const LOGIN_ERRORS: Record<string, string> = {
  api: 'Cannot reach the API. Please try again.',
  google: 'Google sign-in was cancelled or failed. Please try again.',
  role: 'Admin access required. Ask an administrator to promote your account.',
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex items-center justify-center bg-neutral-100 p-4">
      <div class="w-full max-w-md bg-white border border-neutral-200 rounded-xl shadow-sm p-8">
        <div class="mb-6 text-center">
          <img src="images/logo_mark.png" alt="ClothesDev" class="h-16 w-auto mx-auto mb-4" />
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

        <button
          type="button"
          (click)="onGoogleLogin()"
          [disabled]="loading()"
          class="w-full mt-3 py-2.5 px-4 bg-white hover:bg-neutral-50 border border-neutral-300 disabled:opacity-50 text-neutral-900 font-medium rounded-lg text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          data-testid="google-login-btn"
        >
          Continue with Google
        </button>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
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

  async onSubmit(): Promise<void> {
    if (this.loading() || this.loginForm.invalid) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.getRawValue();

    try {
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
