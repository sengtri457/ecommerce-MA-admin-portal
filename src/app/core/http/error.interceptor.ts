import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthTokenProvider } from '../auth/auth-token.provider';
import { normalizeApiError } from './api-adapter';

/**
 * Coordinates 401/403 navigation side effects so concurrent failing requests
 * trigger at most one sign-out / redirect cycle and never loop on the target route.
 */
@Injectable({ providedIn: 'root' })
export class HttpErrorNavigationCoordinator {
  private readonly tokenProvider = inject(AuthTokenProvider);
  private readonly router = inject(Router);

  private handlingUnauthorized = false;
  private handlingForbidden = false;

  handleUnauthorized(): void {
    if (this.handlingUnauthorized) {
      return;
    }

    this.handlingUnauthorized = true;
    void this.tokenProvider
      .triggerSignOut()
      .then(() => {
        if (!this.router.url.startsWith('/login')) {
          return this.router.navigate(['/login']);
        }
        return false;
      })
      .finally(() => {
        this.handlingUnauthorized = false;
      });
  }

  handleForbidden(): void {
    if (this.handlingForbidden || this.router.url.startsWith('/unauthorized')) {
      return;
    }

    this.handlingForbidden = true;
    void Promise.resolve(this.router.navigate(['/unauthorized'])).finally(() => {
      this.handlingForbidden = false;
    });
  }
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const coordinator = inject(HttpErrorNavigationCoordinator);

  return next(req).pipe(
    catchError((err: unknown) => {
      const apiError = normalizeApiError(err instanceof HttpErrorResponse ? err : err);

      if (apiError.status === 401) {
        coordinator.handleUnauthorized();
      } else if (apiError.status === 403) {
        coordinator.handleForbidden();
      }

      return throwError(() => apiError);
    }),
  );
};
