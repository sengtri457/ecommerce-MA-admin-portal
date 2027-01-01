import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { PagedResponse } from '../../models/pagination';
import {
  ApiError,
  BackendErrorResponse,
  BackendPaginationResponse,
  BackendSuccessResponse,
  isApiError,
} from './api-response.model';

export interface UnwrapOptions {
  allowMockPassthrough?: boolean;
  useMockData?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Strict type guard for Spring Boot `PaginationResponse<List<T>>`.
 * Requires full pagination envelope metadata rather than checking `payload` alone.
 */
export function isBackendPaginationResponse<T>(
  value: unknown,
): value is BackendPaginationResponse<T> {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value['statusCode'] === 'number' &&
    typeof value['message'] === 'string' &&
    typeof value['timestamp'] === 'string' &&
    typeof value['page'] === 'number' &&
    typeof value['size'] === 'number' &&
    typeof value['totalElements'] === 'number' &&
    typeof value['totalPages'] === 'number' &&
    typeof value['first'] === 'boolean' &&
    typeof value['last'] === 'boolean' &&
    typeof value['empty'] === 'boolean' &&
    typeof value['hasNext'] === 'boolean' &&
    typeof value['hasPrevious'] === 'boolean' &&
    Array.isArray(value['payload'])
  );
}

/**
 * Strict type guard for Spring Boot `SuccessResponse<T>`.
 * Rejects plain objects that happen to contain a `payload` key without envelope metadata.
 */
export function isBackendSuccessResponse<T>(
  value: unknown,
): value is BackendSuccessResponse<T> {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value['statusCode'] !== 'number' ||
    typeof value['message'] !== 'string' ||
    typeof value['timestamp'] !== 'string'
  ) {
    return false;
  }

  if ('totalElements' in value || 'totalPages' in value) {
    return false;
  }

  return 'payload' in value || value['statusCode'] === 200 || value['statusCode'] === 201;
}

export function isPagedResponse<T>(value: unknown): value is PagedResponse<T> {
  if (!isRecord(value)) {
    return false;
  }

  return (
    Array.isArray(value['content']) &&
    typeof value['totalElements'] === 'number' &&
    typeof value['totalPages'] === 'number' &&
    typeof value['size'] === 'number' &&
    typeof value['number'] === 'number'
  );
}

/**
 * Unwraps a required `SuccessResponse<T>` payload.
 * In mock mode, allows raw mock responses through unless `allowMockPassthrough` is false.
 * In live mode (`useMockData === false`), strictly enforces the backend envelope contract.
 */
export function unwrapSuccessResponse<T>(
  response: BackendSuccessResponse<T> | T,
  options?: UnwrapOptions,
): T {
  const allowMockPassthrough = options?.allowMockPassthrough ?? true;
  const mockMode = options?.useMockData ?? environment.useMockData;

  if (isBackendSuccessResponse<T>(response)) {
    if (response.payload === undefined) {
      throw new ApiError({
        status: response.statusCode,
        code: 'INVALID_RESPONSE_CONTRACT',
        message: 'Backend success response is missing expected payload.',
      });
    }
    return response.payload;
  }

  if (mockMode && allowMockPassthrough) {
    return response as T;
  }

  throw new ApiError({
    status: 0,
    code: 'INVALID_RESPONSE_CONTRACT',
    message: 'Response does not conform to backend SuccessResponse envelope.',
  });
}

/**
 * Unwraps an optional `SuccessResponse<T>` or `204 No Content` (`null`/`undefined`) body.
 */
export function unwrapOptionalSuccessResponse<T>(
  response: BackendSuccessResponse<T> | T | null | undefined,
  options?: UnwrapOptions,
): T | null {
  if (response === null || response === undefined) {
    return null;
  }

  const allowMockPassthrough = options?.allowMockPassthrough ?? true;
  const mockMode = options?.useMockData ?? environment.useMockData;

  if (isBackendSuccessResponse<T>(response)) {
    return response.payload ?? null;
  }

  if (mockMode && allowMockPassthrough) {
    return response as T;
  }

  throw new ApiError({
    status: 0,
    code: 'INVALID_RESPONSE_CONTRACT',
    message: 'Response does not conform to backend SuccessResponse envelope.',
  });
}

/**
 * Normalizes Spring Boot `PaginationResponse<List<T>>` (1-based `page`, `payload[]`)
 * into frontend `PagedResponse<R>` (0-based `number`, `content[]`).
 */
export function normalizePaginationResponse<T, R = T>(
  response: BackendPaginationResponse<T> | PagedResponse<T>,
  mapper?: (item: T) => R,
  options?: UnwrapOptions,
): PagedResponse<R> {
  const allowMockPassthrough = options?.allowMockPassthrough ?? true;
  const mockMode = options?.useMockData ?? environment.useMockData;

  if (isBackendPaginationResponse<T>(response)) {
    const content = mapper
      ? response.payload.map(mapper)
      : (response.payload as unknown as R[]);

    return {
      content,
      totalElements: response.totalElements,
      totalPages: response.totalPages,
      size: response.size,
      number: Math.max(0, response.page - 1),
      first: response.first,
      last: response.last,
      empty: response.empty,
      hasNext: response.hasNext,
      hasPrevious: response.hasPrevious,
    };
  }

  if (mockMode && allowMockPassthrough && isPagedResponse<T>(response)) {
    const content = mapper
      ? response.content.map(mapper)
      : (response.content as unknown as R[]);

    return {
      ...response,
      content,
    };
  }

  throw new ApiError({
    status: 0,
    code: 'INVALID_RESPONSE_CONTRACT',
    message: 'Response does not conform to backend PaginationResponse envelope.',
  });
}

/**
 * Builds `HttpParams` while omitting `null`, `undefined`, `''`, and `'ALL'`,
 * preserving `0` and `false`, and appending repeated keys for array values.
 */
export function buildHttpParams(params: Record<string, unknown>): HttpParams {
  let httpParams = new HttpParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '' || value === 'ALL') {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === null || item === undefined || item === '' || item === 'ALL') {
          continue;
        }
        httpParams = httpParams.append(key, formatParamValue(item));
      }
      continue;
    }

    httpParams = httpParams.set(key, formatParamValue(value));
  }

  return httpParams;
}

function formatParamValue(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

function isBackendErrorBody(value: unknown): value is Partial<BackendErrorResponse> {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value['statusCode'] === 'number' ||
    typeof value['error'] === 'string' ||
    typeof value['message'] === 'string'
  );
}

function extractFieldErrors(details: unknown): Record<string, string> {
  if (!isRecord(details)) {
    return {};
  }

  const fieldErrors: Record<string, string> = {};
  for (const [field, message] of Object.entries(details)) {
    if (typeof message === 'string' && message.trim().length > 0) {
      fieldErrors[field] = message;
    }
  }
  return fieldErrors;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }

  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }

  const targetDateMs = Date.parse(trimmed);
  if (!Number.isNaN(targetDateMs)) {
    const deltaSeconds = Math.ceil((targetDateMs - Date.now()) / 1000);
    return Math.max(0, deltaSeconds);
  }

  return undefined;
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'ACCESS_DENIED';
    case 404:
      return 'NOT_FOUND';
    case 405:
      return 'METHOD_NOT_ALLOWED';
    case 409:
      return 'CONFLICT';
    case 413:
      return 'PAYLOAD_TOO_LARGE';
    case 415:
      return 'UNSUPPORTED_MEDIA_TYPE';
    case 429:
      return 'TOO_MANY_REQUESTS';
    case 503:
      return 'SERVICE_UNAVAILABLE';
    default:
      return status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'HTTP_ERROR';
  }
}

/**
 * Normalizes Angular `HttpErrorResponse` (or unknown thrown errors) into a structured `ApiError`.
 */
export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    const requestId = error.headers?.get('X-Request-ID') ?? undefined;
    const retryAfterSeconds = parseRetryAfterSeconds(
      error.headers?.get('Retry-After') ?? null,
    );

    if (error.status === 0) {
      return new ApiError({
        status: 0,
        code: 'NETWORK_OR_CORS_ERROR',
        message:
          'Unable to reach the backend API. Check server availability, network connectivity, and CORS configuration.',
        requestId,
        retryAfterSeconds,
        isNetworkOrCorsError: true,
        cause: error,
      });
    }

    const body = error.error;
    if (isBackendErrorBody(body)) {
      const status =
        typeof body.statusCode === 'number' && body.statusCode > 0
          ? body.statusCode
          : error.status;
      const code =
        typeof body.error === 'string' && body.error.trim().length > 0
          ? body.error.trim()
          : defaultCodeForStatus(status);
      const baseMessage =
        typeof body.message === 'string' && body.message.trim().length > 0
          ? body.message.trim()
          : error.message || `Request failed with status ${status}.`;
      const fieldErrors = extractFieldErrors(body.details);
      const details = Object.values(fieldErrors ?? {}).join('; ');
      const message = details ? `${baseMessage}: ${details}` : baseMessage;
      const path = typeof body.path === 'string' ? body.path : error.url ?? undefined;

      return new ApiError({
        status,
        code,
        message,
        fieldErrors,
        path,
        requestId,
        retryAfterSeconds,
        isNetworkOrCorsError: false,
        cause: error,
      });
    }

    const fallbackMessage =
      typeof body === 'string' && body.trim().length > 0
        ? body.trim()
        : error.statusText || error.message || `Request failed with status ${error.status}.`;

    return new ApiError({
      status: error.status,
      code: defaultCodeForStatus(error.status),
      message: fallbackMessage,
      path: error.url ?? undefined,
      requestId,
      retryAfterSeconds,
      isNetworkOrCorsError: false,
      cause: error,
    });
  }

  if (error instanceof Error) {
    return new ApiError({
      status: 0,
      code: 'UNKNOWN_ERROR',
      message: error.message || 'An unexpected error occurred.',
      cause: error,
    });
  }

  return new ApiError({
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: 'An unexpected error occurred.',
    cause: error,
  });
}

/**
 * Applies backend field-level validation errors (`ErrorResponse.details`) to matching Angular `FormControl`s.
 * Supports dot paths and bracket notation (e.g. `variants[0].sku` -> `variants.0.sku`).
 * Returns `true` if at least one control received a server error.
 */
export function applyFieldErrorsToForm(form: FormGroup, error: ApiError): boolean {
  let applied = false;

  for (const [fieldPath, message] of Object.entries(error.fieldErrors)) {
    const normalizedPath = fieldPath.replace(/\[(\d+)\]/g, '.$1');
    const control: AbstractControl | null =
      form.get(fieldPath) ?? form.get(normalizedPath);

    if (!control) {
      continue;
    }

    const nextErrors = { ...(control.errors ?? {}), server: message };
    control.setErrors(nextErrors);
    control.markAsTouched();
    applied = true;
  }

  return applied;
}
