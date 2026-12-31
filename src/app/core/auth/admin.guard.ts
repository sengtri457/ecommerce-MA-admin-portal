import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ready;

  if (!auth.session()) {
    return router.createUrlTree(['/login']);
  }

  await auth.loadBackendProfile();

  if (auth.isAdmin()) {
    return true;
  }

  if (!auth.session()) {
    return router.createUrlTree(['/login']);
  }

  const profileError = auth.profileError();
  if (!auth.profile() && profileError && (profileError.isNetworkOrCorsError || profileError.status >= 500 || profileError.status === 0)) {
    return router.createUrlTree(['/login'], {
      queryParams: { reason: 'backend_unavailable' },
    });
  }

  return router.createUrlTree(['/unauthorized']);
};
