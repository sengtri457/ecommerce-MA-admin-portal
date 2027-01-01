import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import { AdminPromotion, PromotionRequest } from '../models/promotion';
import { PromotionsApi } from './promotions.api';

describe('PromotionsApi', () => {
  let api: PromotionsApi;
  let httpMock: HttpTestingController;

  const mockPromo: AdminPromotion = {
    id: 'promo-uuid-1',
    code: 'SPRING20',
    discountType: 'PERCENTAGE',
    discountValue: 20,
    minOrderAmount: 50,
    maxDiscountAmount: 25,
    maxUsage: 200,
    maxUsagePerUser: 2,
    timesUsed: 12,
    startsAt: '2026-03-01T00:00:00Z',
    expiresAt: '2026-06-01T00:00:00Z',
    isActive: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PromotionsApi, provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(PromotionsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends filter params and normalizes PaginationResponse<AdminPromotion>', async () => {
    const promise = api.list({
      code: 'SPRING',
      isActive: true,
      discountType: 'PERCENTAGE',
      page: 0,
      size: 20,
      sort: 'code,asc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/promotions` &&
        r.params.get('code') === 'SPRING' &&
        r.params.get('isActive') === 'true' &&
        r.params.get('discountType') === 'PERCENTAGE' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Promotions retrieved successfully',
      timestamp: '2026-11-05T10:00:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [{ ...mockPromo, isActive: undefined, active: true }],
    });

    const res = await promise;
    expect(res.content).toEqual([mockPromo]);
    expect(res.number).toBe(0);
  });

  it('create() and update() unwrap SuccessResponse<AdminPromotion>', async () => {
    const payload: PromotionRequest = {
      code: 'SPRING20',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      minOrderAmount: 50,
      maxDiscountAmount: 25,
      maxUsage: 200,
      maxUsagePerUser: 2,
      startsAt: '2026-03-01T00:00:00Z',
      expiresAt: '2026-06-01T00:00:00Z',
      isActive: true,
    };

    const createPromise = api.create(payload);
    const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(payload);
    createReq.flush({
      statusCode: 201,
      message: 'Created',
      timestamp: '2026-11-05T10:00:00Z',
      payload: mockPromo,
    });
    expect((await createPromise).code).toBe('SPRING20');

    const updatePromise = api.update('promo-uuid-1', { ...payload, discountValue: 25 });
    const updateReq = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/promotions/promo-uuid-1`,
    );
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush({
      statusCode: 200,
      message: 'Updated',
      timestamp: '2026-11-05T10:00:00Z',
      payload: { ...mockPromo, discountValue: 25 },
    });
    expect((await updatePromise).discountValue).toBe(25);
  });

  it('updateStatus() sends PATCH /{id}/status?isActive= and handles 204', async () => {
    const promise = api.updateStatus('promo-uuid-1', false);

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/promotions/promo-uuid-1/status` &&
        r.params.get('isActive') === 'false',
    );
    expect(req.request.method).toBe('PATCH');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });

  it('delete() sends DELETE /{id} and handles 204', async () => {
    const promise = api.delete('promo-uuid-1');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions/promo-uuid-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });
});
