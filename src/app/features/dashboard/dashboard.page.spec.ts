import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { provideEchartsCore } from 'ngx-echarts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DashboardPage } from './dashboard.page';
import { AnalyticsApi } from '../../api/analytics.api';
import { OrdersApi } from '../../api/orders.api';
import { AdminCommerceSummary, AdminSalesAnalytics } from '../../models/analytics';

if (typeof (globalThis as any).ResizeObserver === 'undefined') {
  (globalThis as any).ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('DashboardPage', () => {
  let fixture: ComponentFixture<DashboardPage>;
  let component: DashboardPage;
  let queryClient: QueryClient;
  let mockAnalyticsApi: {
    getSummary: ReturnType<typeof vi.fn>;
    getSalesAnalytics: ReturnType<typeof vi.fn>;
    getTopProducts: ReturnType<typeof vi.fn>;
  };
  let mockOrdersApi: { list: ReturnType<typeof vi.fn> };

  const mockSummary: AdminCommerceSummary = {
    totalOrders: 540,
    paymentPendingOrders: 12,
    paidOrders: 495,
    cancelledOrders: 24,
    refundedOrders: 9,
    grossPaidRevenue: 24680.75,
    completedRefundAmount: 420.5,
    pendingRefundRequests: 3,
    approvedRefundRequests: 1,
    lowStockVariantCount: 4,
    lowStockThreshold: 5,
    totalUsers: 812,
  };

  const mockAnalytics: AdminSalesAnalytics = {
    from: '2026-11-30',
    to: '2026-12-29',
    timezone: 'Asia/Phnom_Penh',
    grossSales: 8500,
    completedRefundAmount: 100,
    netSales: 8400,
    totalOrders: 90,
    paidOrders: 82,
    cancelledOrders: 6,
    refundedOrders: 2,
    averageOrderValue: 103.66,
    orderStatusCounts: {},
    dailySales: [],
  };

  beforeEach(async () => {
    mockAnalyticsApi = {
      getSummary: vi.fn().mockResolvedValue(mockSummary),
      getSalesAnalytics: vi.fn().mockResolvedValue(mockAnalytics),
      getTopProducts: vi.fn().mockResolvedValue([
        {
          productId: 101,
          title: 'Silk Resort Shirt',
          brand: 'MA Atelier',
          unitsSold: 42,
          grossRevenue: 2520,
          orderCount: 31,
        },
      ]),
    };

    mockOrdersApi = {
      list: vi.fn().mockResolvedValue({
        content: [],
        number: 0,
        size: 5,
        totalElements: 0,
        totalPages: 0,
      }),
    };

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(queryClient),
        provideEchartsCore({
          echarts: () => import('echarts'),
        }),
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
        { provide: OrdersApi, useValue: mockOrdersApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and calls getSummary(5)', () => {
    expect(fixture.nativeElement.textContent).toContain('Dashboard');
    expect(mockAnalyticsApi.getSummary).toHaveBeenCalledWith(5);
  });

  it('renders real backend KPI metrics with zero fabricated subtexts or percentages', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('$24,680.75');
    expect(el.textContent).toContain('540');
    expect(el.textContent).toContain('Awaiting Payment');
    expect(el.textContent).not.toContain('Total Users');
    expect(el.textContent).toContain('4 Variants');
    expect(el.querySelector('[data-testid="top-products-widget"]')?.textContent).toContain(
      'Silk Resort Shirt',
    );
    expect(el.textContent).not.toContain('91.8%');
    expect(el.textContent).not.toContain('28 packaging');
    expect(el.textContent).not.toContain('92% Busy');
    expect(el.textContent).not.toContain('24.5 min');
  });

  it('renders error banner when summary API fails', async () => {
    mockAnalyticsApi.getSummary.mockRejectedValueOnce(new Error('Backend down'));
    await component.summaryQuery.refetch();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const errBanner = fixture.nativeElement.querySelector('[data-testid="dashboard-summary-error"]');
    expect(errBanner?.textContent).toContain('Backend down');
  });

  it('invalidates summary, analytics, and recent orders queries when refreshAll is clicked', () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const refreshBtn: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[data-testid="refresh-dashboard-btn"]',
    );
    refreshBtn.click();

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'analytics'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'orders', 'recent'] });
  });
});
