import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { describe, it, expect } from 'vitest';
import {
  applyFieldErrorsToForm,
  buildHttpParams,
  isBackendPaginationResponse,
  isBackendSuccessResponse,
  normalizeApiError,
  normalizePaginationResponse,
  unwrapOptionalSuccessResponse,
  unwrapSuccessResponse,
} from './api-adapter';
import {
  ApiError,
  BackendPaginationResponse,
  BackendSuccessResponse,
  isApiError,
} from './api-response.model';

describe('api-adapter', () => {
  describe('strict envelope type guards & unwrapSuccessResponse', () => {
    it('unwraps a valid BackendSuccessResponse envelope in live mode', () => {
      const envelope: BackendSuccessResponse<{ id: string }> = {
        statusCode: 200,
        message: 'OK',
        timestamp: '2026-12-29T09:00:00.000',
        payload: { id: 'u-1' },
      };

      expect(isBackendSuccessResponse(envelope)).toBe(true);
      expect(unwrapSuccessResponse(envelope, { useMockData: false })).toEqual({ id: 'u-1' });
    });

    it('rejects a plain object with a payload key (missing envelope metadata) in live mode', () => {
      const misleadingObject = { payload: 'x' };

      expect(isBackendSuccessResponse(misleadingObject)).toBe(false);
      expect(() =>
        unwrapSuccessResponse<unknown>(misleadingObject, { useMockData: false }),
      ).toThrowError(ApiError);

      try {
        unwrapSuccessResponse<unknown>(misleadingObject, { useMockData: false });
      } catch (err) {
        expect(isApiError(err)).toBe(true);
        expect((err as ApiError).code).toBe('INVALID_RESPONSE_CONTRACT');
      }
    });

    it('throws INVALID_RESPONSE_CONTRACT when SuccessResponse is missing required payload', () => {
      const envelope: BackendSuccessResponse<string> = {
        statusCode: 200,
        message: 'OK',
        timestamp: '2026-12-29T09:00:00.000',
      };

      expect(() => unwrapSuccessResponse(envelope, { useMockData: false })).toThrowError(
        ApiError,
      );
    });

    it('passes through raw mock responses only when useMockData is true', () => {
      const rawMock = { id: 'mock-1', name: 'Mock Item' };

      expect(unwrapSuccessResponse(rawMock, { useMockData: true })).toEqual(rawMock);
      expect(() =>
        unwrapSuccessResponse(rawMock, { useMockData: true, allowMockPassthrough: false }),
      ).toThrowError(ApiError);
      expect(() => unwrapSuccessResponse(rawMock, { useMockData: false })).toThrowError(
        ApiError,
      );
    });
  });

  describe('unwrapOptionalSuccessResponse', () => {
    it('returns null cleanly for HTTP 204 (null or undefined body)', () => {
      expect(unwrapOptionalSuccessResponse(null, { useMockData: false })).toBeNull();
      expect(unwrapOptionalSuccessResponse(undefined, { useMockData: false })).toBeNull();
    });

    it('unwraps SuccessResponse with or without payload', () => {
      const withPayload: BackendSuccessResponse<number> = {
        statusCode: 200,
        message: 'Done',
        timestamp: '2026-12-29T09:00:00.000',
        payload: 42,
      };
      const withoutPayload: BackendSuccessResponse<number> = {
        statusCode: 200,
        message: 'Done',
        timestamp: '2026-12-29T09:00:00.000',
      };

      expect(unwrapOptionalSuccessResponse(withPayload, { useMockData: false })).toBe(42);
      expect(unwrapOptionalSuccessResponse(withoutPayload, { useMockData: false })).toBeNull();
    });

    it('rejects plain { payload: "x" } in live mode', () => {
      expect(() =>
        unwrapOptionalSuccessResponse<unknown>({ payload: 'x' }, { useMockData: false }),
      ).toThrowError(ApiError);
    });
  });

  describe('normalizePaginationResponse', () => {
    const samplePage: BackendPaginationResponse<{ id: number; title: string }> = {
      statusCode: 200,
      message: 'Products retrieved successfully',
      page: 1,
      size: 20,
      totalElements: 45,
      totalPages: 3,
      first: true,
      last: false,
      empty: false,
      hasNext: true,
      hasPrevious: false,
      timestamp: '2026-12-29T09:00:00.000',
      payload: [
        { id: 1, title: 'Silk Shirt' },
        { id: 2, title: 'Linen Trouser' },
      ],
    };

    it('converts 1-based backend page to 0-based PagedResponse and maps items', () => {
      expect(isBackendPaginationResponse(samplePage)).toBe(true);
      expect(isBackendSuccessResponse(samplePage)).toBe(false);

      const normalized = normalizePaginationResponse(
        samplePage,
        (item) => ({ ...item, label: item.title.toUpperCase() }),
        { useMockData: false },
      );

      expect(normalized).toEqual({
        content: [
          { id: 1, title: 'Silk Shirt', label: 'SILK SHIRT' },
          { id: 2, title: 'Linen Trouser', label: 'LINEN TROUSER' },
        ],
        totalElements: 45,
        totalPages: 3,
        size: 20,
        number: 0,
        first: true,
        last: false,
        empty: false,
        hasNext: true,
        hasPrevious: false,
      });
    });

    it('converts page 3 to 0-based number 2 and clamps 0 safely', () => {
      const page3 = { ...samplePage, page: 3, first: false, last: true, hasNext: false, hasPrevious: true };
      expect(normalizePaginationResponse(page3, undefined, { useMockData: false }).number).toBe(2);

      const page0 = { ...samplePage, page: 0 };
      expect(normalizePaginationResponse(page0, undefined, { useMockData: false }).number).toBe(0);
    });

    it('rejects raw PagedResponse in live mode but accepts it in mock mode', () => {
      const mockPaged = {
        content: [{ id: 1 }],
        totalElements: 1,
        totalPages: 1,
        size: 10,
        number: 0,
      };

      expect(normalizePaginationResponse(mockPaged, undefined, { useMockData: true })).toEqual(
        mockPaged,
      );
      expect(() =>
        normalizePaginationResponse(mockPaged, undefined, { useMockData: false }),
      ).toThrowError(ApiError);
    });
  });

  describe('buildHttpParams', () => {
    it('omits null, undefined, empty string, and ALL while preserving 0, false, arrays, and Dates', () => {
      const fromDate = new Date('2026-12-01T00:00:00.000Z');
      const params = buildHttpParams({
        page: 0,
        size: 20,
        active: false,
        status: 'ALL',
        searchTerm: '',
        categoryId: null,
        subcategoryId: undefined,
        sizes: ['S', 'M', '', null],
        sort: ['createdAt,desc', 'id,asc'],
        createdFrom: fromDate,
      });

      expect(params.get('page')).toBe('0');
      expect(params.get('size')).toBe('20');
      expect(params.get('active')).toBe('false');
      expect(params.has('status')).toBe(false);
      expect(params.has('searchTerm')).toBe(false);
      expect(params.has('categoryId')).toBe(false);
      expect(params.has('subcategoryId')).toBe(false);
      expect(params.getAll('sizes')).toEqual(['S', 'M']);
      expect(params.getAll('sort')).toEqual(['createdAt,desc', 'id,asc']);
      expect(params.get('createdFrom')).toBe('2026-12-01T00:00:00.000Z');
    });
  });

  describe('normalizeApiError', () => {
    it('parses 400 VALIDATION_ERROR with field details and X-Request-ID', () => {
      const httpErr = new HttpErrorResponse({
        status: 400,
        statusText: 'Bad Request',
        url: 'http://localhost:8080/api/v1/admin/settings',
        headers: new HttpHeaders({ 'X-Request-ID': 'req-abc-123' }),
        error: {
          statusCode: 400,
          message: 'Request validation failed',
          error: 'VALIDATION_ERROR',
          details: {
            exchangeRateKhr: 'Exchange rate (KHR) must be at least 1.00',
            supportEmail: 'Support email must be valid',
          },
          timestamp: '2026-12-29T09:00:00.000',
          path: '/api/v1/admin/settings',
        },
      });

      const normalized = normalizeApiError(httpErr);

      expect(normalized).toBeInstanceOf(ApiError);
      expect(normalized.status).toBe(400);
      expect(normalized.code).toBe('VALIDATION_ERROR');
      expect(normalized.message).toBe(
        'Request validation failed: Exchange rate (KHR) must be at least 1.00; Support email must be valid',
      );
      expect(normalized.fieldErrors).toEqual({
        exchangeRateKhr: 'Exchange rate (KHR) must be at least 1.00',
        supportEmail: 'Support email must be valid',
      });
      expect(normalized.path).toBe('/api/v1/admin/settings');
      expect(normalized.requestId).toBe('req-abc-123');
      expect(normalized.isNetworkOrCorsError).toBe(false);
    });

    it('parses 409, 413, 429, and 503 with Retry-After header', () => {
      const conflict = normalizeApiError(
        new HttpErrorResponse({
          status: 409,
          error: {
            statusCode: 409,
            error: 'CONFLICT',
            message: 'Promotion has existing order usage history.',
            path: '/api/v1/admin/promotions/1',
          },
        }),
      );
      expect(conflict.status).toBe(409);
      expect(conflict.code).toBe('CONFLICT');

      const tooLarge = normalizeApiError(
        new HttpErrorResponse({
          status: 413,
          error: {
            statusCode: 413,
            error: 'PAYLOAD_TOO_LARGE',
            message: 'Uploaded file exceeds maximum allowed size.',
            path: '/api/v1/admin/products',
          },
        }),
      );
      expect(tooLarge.status).toBe(413);
      expect(tooLarge.code).toBe('PAYLOAD_TOO_LARGE');

      const rateLimited = normalizeApiError(
        new HttpErrorResponse({
          status: 429,
          error: {
            statusCode: 429,
            error: 'TOO_MANY_REQUESTS',
            message: 'Too many requests',
            path: '/api/v1/admin/payments/1/reconcile',
          },
        }),
      );
      expect(rateLimited.status).toBe(429);
      expect(rateLimited.code).toBe('TOO_MANY_REQUESTS');

      const providerUnavailable = normalizeApiError(
        new HttpErrorResponse({
          status: 503,
          headers: new HttpHeaders({ 'Retry-After': '30', 'X-Request-ID': 'req-503' }),
          error: {
            statusCode: 503,
            error: 'PAYMENT_PROVIDER_ERROR',
            message: 'Payment provider verification is temporarily unavailable.',
            path: '/api/v1/admin/payments/1/reconcile',
          },
        }),
      );
      expect(providerUnavailable.status).toBe(503);
      expect(providerUnavailable.code).toBe('PAYMENT_PROVIDER_ERROR');
      expect(providerUnavailable.retryAfterSeconds).toBe(30);
      expect(providerUnavailable.requestId).toBe('req-503');
    });

    it('detects network or CORS failure when status is 0', () => {
      const netErr = normalizeApiError(
        new HttpErrorResponse({
          status: 0,
          statusText: 'Unknown Error',
          url: 'http://localhost:8080/api/v1/users/me',
        }),
      );

      expect(netErr.status).toBe(0);
      expect(netErr.code).toBe('NETWORK_OR_CORS_ERROR');
      expect(netErr.isNetworkOrCorsError).toBe(true);
    });
  });

  describe('applyFieldErrorsToForm', () => {
    it('binds top-level and bracket-indexed field errors onto Angular FormControls', () => {
      const form = new FormGroup({
        title: new FormControl('', { validators: [Validators.required] }),
        variants: new FormArray([
          new FormGroup({
            sku: new FormControl('DUP-SKU'),
          }),
        ]),
      });

      const error = new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: {
          title: 'Product title is required.',
          'variants[0].sku': 'Variant SKU already exists.',
          nonExistentField: 'Ignored safely',
        },
      });

      const applied = applyFieldErrorsToForm(form, error);

      expect(applied).toBe(true);
      expect(form.get('title')?.errors?.['server']).toBe('Product title is required.');
      expect(form.get('title')?.touched).toBe(true);
      expect(form.get('variants.0.sku')?.errors?.['server']).toBe('Variant SKU already exists.');
      expect(form.get('variants.0.sku')?.touched).toBe(true);
    });

    it('returns false when no field errors match any control', () => {
      const form = new FormGroup({ name: new FormControl('Valid') });
      const error = new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: { unknown: 'Bad field' },
      });

      expect(applyFieldErrorsToForm(form, error)).toBe(false);
    });
  });
});
