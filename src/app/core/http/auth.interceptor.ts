import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { AuthTokenProvider } from '../auth/auth-token.provider';
import { environment } from '../../../environments/environment';

export function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  return `req-${Date.now()}-${randomPart}`;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Never leak admin auth token or internal request IDs to third-party hosts (e.g. Mapbox, CDNs)
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  const tokenProvider = inject(AuthTokenProvider);

  const forwardWithToken = (token: string | null) => {
    const setHeaders: Record<string, string> = {};

    if (!req.headers.has('X-Request-ID')) {
      setHeaders['X-Request-ID'] = generateRequestId();
    }

    if (token && !req.headers.has('Authorization')) {
      setHeaders['Authorization'] = `Bearer ${token}`;
    }

    return next(Object.keys(setHeaders).length > 0 ? req.clone({ setHeaders }) : req);
  };

  // Fast synchronous path when the token is already cached in memory
  const cachedToken =
    typeof tokenProvider.accessToken === 'function' ? tokenProvider.accessToken() : null;
  if (cachedToken) {
    return forwardWithToken(cachedToken);
  }

  return from(tokenProvider.getAccessToken()).pipe(switchMap((token) => forwardWithToken(token)));
};
