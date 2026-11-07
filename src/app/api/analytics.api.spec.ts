import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AnalyticsApi } from './analytics.api';
import { environment } from '../../environments/environment';
import { AnalyticsSummary, RevenueSeriesResponse } from '../models/analytics';

describe('AnalyticsApi', () => {
  let service: AnalyticsApi;
  let httpMock: HttpTestingController;

  const mockSummary: AnalyticsSummary = {
    totalRevenue: 12540.5,
    revenueChangePercent: 14.8,
    totalOrders: 312,
    ordersChangePercent: 9.2,
    activeCouriers: 6,
    couriersChangePercent: 0,
    lowStockItems: 3,
    lowStockChangePercent: -4.5,
  };

  const mockSeries: RevenueSeriesResponse = {
    range: '30d',
    currency: 'USD',
    points: [
      { date: '2026-11-01', revenue: 650.0, orderCount: 16 },
      { date: '2026-11-02', revenue: 720.0, orderCount: 19 },
    ],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AnalyticsApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AnalyticsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getSummary() should GET /admin/analytics/summary', async () => {
    const promise = service.getSummary();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/analytics/summary`);
    expect(req.request.method).toBe('GET');
    req.flush(mockSummary);

    const res = await promise;
    expect(res).toEqual(mockSummary);
  });

  it('getRevenueSeries() should GET /admin/analytics/revenue with range param', async () => {
    const promise = service.getRevenueSeries('7d');

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/analytics/revenue` &&
        r.params.get('range') === '7d'
    );
    expect(req.request.method).toBe('GET');
    req.flush(mockSeries);

    const res = await promise;
    expect(res).toEqual(mockSeries);
  });
});
