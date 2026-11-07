import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex items-center justify-center bg-neutral-100 p-4">
      <div class="w-full max-w-md bg-white border border-neutral-200 rounded-xl shadow-sm p-8">
        <div class="mb-6 text-center">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-neutral-900 text-white font-bold text-xl mb-3">
            MA
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Admin Portal</h1>
          <p class="text-sm text-neutral-500 mt-1">Sign in with your administrator credentials</p>
        </div>

        @if (errorMessage()) {
          <div class="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
            {{ errorMessage() }}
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
            />
          </div>

          <button
            type="submit"
            [disabled]="loading() || loginForm.invalid"
            class="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-medium rounded-lg text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            @if (loading()) {
              Signing in...
            } @else {
              Sign In
            }
          </button>
        </form>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly loginForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
  });

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.getRawValue();

    try {
      const { data, error } = await this.auth.signInWithPassword(email, password);
      if (error) {
        this.errorMessage.set(error.message);
        return;
      }

      if (data.session) {
        const role = data.session.user.app_metadata?.['role'];
        if (role === 'ADMIN' || role === 'ROLE_ADMIN') {
          await this.router.navigate(['/dashboard']);
        } else {
          await this.router.navigate(['/unauthorized']);
        }
      }
    } catch {
      this.errorMessage.set('An unexpected error occurred while signing in.');
    } finally {
      this.loading.set(false);
    }
  }
}
