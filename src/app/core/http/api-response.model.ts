export interface BackendSuccessResponse<T> {
  statusCode: number;
  message: string;
  timestamp: string;
  payload?: T;
}

export interface BackendPaginationResponse<T> {
  statusCode: number;
  message: string;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  empty: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
  timestamp: string;
  payload: T[];
}

export interface BackendErrorResponse {
  statusCode: number;
  message: string;
  error: string;
  details?: Record<string, string>;
  timestamp: string;
  path: string;
}

export interface PageQueryParams {
  page?: number;
  size?: number;
  sort?: string | string[];
}

export interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  path?: string;
  requestId?: string;
  retryAfterSeconds?: number;
  isNetworkOrCorsError?: boolean;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly isApiError = true;
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;
  readonly path?: string;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly isNetworkOrCorsError: boolean;
  override readonly cause?: unknown;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ? { ...init.fieldErrors } : {};
    this.path = init.path;
    this.requestId = init.requestId;
    this.retryAfterSeconds = init.retryAfterSeconds;
    this.isNetworkOrCorsError = init.isNetworkOrCorsError ?? false;
    this.cause = init.cause;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError ||
    (typeof error === 'object' &&
      error !== null &&
      'isApiError' in error &&
      (error as { isApiError?: unknown }).isApiError === true)
  );
}
