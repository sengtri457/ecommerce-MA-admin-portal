import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PromotionsApi } from './promotions.api';
import { environment } from '../../environments/environment';

describe('PromotionsApi', () => {
  let api: PromotionsApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        PromotionsApi,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    api = TestBed.inject(PromotionsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET /admin/promotions', async () => {
    const promise = api.list();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    await promise;
  });

  it('calls POST /admin/promotions', async () => {
    const payload = {
      code: 'VIP10',
      description: '10% VIP discount',
      discountType: 'PERCENTAGE' as const,
      discountValue: 10,
      minOrderAmount: 50,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      isActive: true,
    };
    const promise = api.create(payload);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 'promo-10', ...payload, usageCount: 0 });
    await promise;
  });

  it('calls PATCH /admin/promotions/:id/toggle', async () => {
    const promise = api.toggleActive('promo-1');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions/promo-1/toggle`);
    expect(req.request.method).toBe('PATCH');
    req.flush({ id: 'promo-1', isActive: false });
    await promise;
  });

  it('calls DELETE /admin/promotions/:id', async () => {
    const promise = api.delete('promo-1');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/promotions/promo-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;
  });
});
