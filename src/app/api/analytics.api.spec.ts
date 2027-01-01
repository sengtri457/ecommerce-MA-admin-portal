import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  AnalyticsApi,
  DEFAULT_ANALYTICS_TIMEZONE,
  fillMissingDailySales,
  resolveAnalyticsDateRange,
} from './analytics.api';
import { environment } from '../../environments/environment';
import {
  AdminCommerceSummary,
  AdminSalesAnalytics,
  TopProductSales,
} from '../models/analytics';

describe('AnalyticsApi', () => {
  let service: AnalyticsApi;
  let httpMock: HttpTestingController;

  const mockSummary: AdminCommerceSummary = {
    totalOrders: 312,
    paymentPendingOrders: 14,
    paidOrders: 240,
    cancelledOrders: 18,
    refundedOrders: 6,
    grossPaidRevenue: 12540.5,
    completedRefundAmount: 210.0,
    pendingRefundRequests: 2,
    approvedRefundRequests: 1,
    lowStockVariantCount: 3,
    lowStockThreshold: 5,
    totalUsers: 488,
  };

  const mockAnalytics: AdminSalesAnalytics = {
    from: '2026-12-01',
    to: '2026-12-03',
    timezone: DEFAULT_ANALYTICS_TIMEZONE,
    grossSales: 1370.0,
    completedRefundAmount: 50.0,
    netSales: 1320.0,
    totalOrders: 38,
    paidOrders: 35,
    cancelledOrders: 2,
    refundedOrders: 1,
    averageOrderValue: 39.14,
    orderStatusCounts: { PAID: 35, CANCELLED: 2, REFUNDED: 1 },
    dailySales: [
      { date: '2026-12-01', paidOrderCount: 16, grossSales: 650.0 },
      { date: '2026-12-03', paidOrderCount: 19, grossSales: 720.0 },
    ],
  };

  const wrapSuccess = <T>(payload: T) => ({
    statusCode: 200,
    message: 'OK',
    timestamp: '2026-12-29T09:00:00.000',
    payload,
  });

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

  it('getSummary() calls GET /admin/dashboard/summary with lowStockThreshold and unwraps SuccessResponse', async () => {
    const promise = service.getSummary(5);

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/dashboard/summary` &&
        r.params.get('lowStockThreshold') === '5',
    );
    expect(req.request.method).toBe('GET');
    req.flush(wrapSuccess(mockSummary));

    const res = await promise;
    expect(res).toEqual(mockSummary);
  });

  it('getSalesAnalytics() calls GET /admin/dashboard/analytics with from, to, timezone and zero-fills sparse dailySales', async () => {
    const promise = service.getSalesAnalytics('7d');

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/dashboard/analytics` &&
        r.params.get('timezone') === DEFAULT_ANALYTICS_TIMEZONE &&
        !!r.params.get('from') &&
        !!r.params.get('to'),
    );
    expect(req.request.method).toBe('GET');
    req.flush(wrapSuccess(mockAnalytics));

    const res = await promise;
    expect(res.grossSales).toBe(1370.0);
    expect(res.netSales).toBe(1320.0);
    expect(res.dailySales).toEqual([
      { date: '2026-12-01', paidOrderCount: 16, grossSales: 650.0 },
      { date: '2026-12-02', paidOrderCount: 0, grossSales: 0 },
      { date: '2026-12-03', paidOrderCount: 19, grossSales: 720.0 },
    ]);
  });

  it('getTopProducts() calls GET /admin/dashboard/top-products and unwraps payload', async () => {
    const topProducts: TopProductSales[] = [
      {
        productId: 10,
        title: 'Silk Resort Shirt',
        brand: 'MA Atelier',
        unitsSold: 42,
        grossRevenue: 2520.0,
        orderCount: 31,
      },
    ];

    const promise = service.getTopProducts({ limit: 5 });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/dashboard/top-products` &&
        r.params.get('limit') === '5' &&
        r.params.get('timezone') === DEFAULT_ANALYTICS_TIMEZONE,
    );
    expect(req.request.method).toBe('GET');
    req.flush(wrapSuccess(topProducts));

    expect(await promise).toEqual(topProducts);
  });

  it('resolveAnalyticsDateRange calculates inclusive 7d, 30d, and 90d windows', () => {
    const ref = new Date('2026-12-29T05:00:00Z');
    expect(resolveAnalyticsDateRange('7d', ref, 'UTC')).toEqual({
      from: '2026-12-23',
      to: '2026-12-29',
    });
    expect(resolveAnalyticsDateRange('30d', ref, 'UTC')).toEqual({
      from: '2026-11-30',
      to: '2026-12-29',
    });
    expect(resolveAnalyticsDateRange('90d', ref, 'UTC')).toEqual({
      from: '2026-10-01',
      to: '2026-12-29',
    });
  });

  it('a 7d range always gives exactly 7 points', () => {
    const { from, to } = resolveAnalyticsDateRange('7d');
    expect(fillMissingDailySales(from, to, [])).toHaveLength(7);
  });

  it('fillMissingDailySales fills gaps without mutating sparse input', () => {
    const filled = fillMissingDailySales('2026-12-10', '2026-12-12', [
      { date: '2026-12-11', paidOrderCount: 3, grossSales: 180 },
    ]);

    expect(filled).toEqual([
      { date: '2026-12-10', paidOrderCount: 0, grossSales: 0 },
      { date: '2026-12-11', paidOrderCount: 3, grossSales: 180 },
      { date: '2026-12-12', paidOrderCount: 0, grossSales: 0 },
    ]);
  });
});
