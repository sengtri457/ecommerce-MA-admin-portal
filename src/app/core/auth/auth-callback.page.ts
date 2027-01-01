import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Landing page after Google sign-in. supabase-js exchanges the code itself, and only once. */
@Component({
  selector: 'app-auth-callback',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex items-center justify-center bg-neutral-100 text-sm text-neutral-600" role="status">
      Signing you in...
    </div>
  `,
})
export class AuthCallbackPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  async ngOnInit(): Promise<void> {
    if (this.route.snapshot.queryParamMap.has('error')) {
      return this.backToLogin('google');
    }

    await this.auth.ready;
    if (!this.auth.session()) {
      return this.backToLogin('google');
    }

    await this.auth.loadBackendProfile();
    if (this.auth.isAdmin()) {
      await this.router.navigateByUrl('/dashboard', { replaceUrl: true });
      return;
    }

    const error = this.auth.profileError();
    if (error && error.status !== 403) {
      return this.backToLogin('api');
    }
    await this.auth.signOut();
    return this.backToLogin('role');
  }

  private async backToLogin(error: 'google' | 'api' | 'role'): Promise<void> {
    await this.router.navigate(['/login'], { queryParams: { error }, replaceUrl: true });
  }
}
