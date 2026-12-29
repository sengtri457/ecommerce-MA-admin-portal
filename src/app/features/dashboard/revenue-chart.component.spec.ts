import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { provideEchartsCore } from 'ngx-echarts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RevenueChartComponent } from './revenue-chart.component';
import { AnalyticsApi } from '../../api/analytics.api';
import { AdminSalesAnalytics } from '../../models/analytics';

if (typeof (globalThis as any).ResizeObserver === 'undefined') {
  (globalThis as any).ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('RevenueChartComponent', () => {
  let fixture: ComponentFixture<RevenueChartComponent>;
  let component: RevenueChartComponent;
  let mockAnalyticsApi: { getSalesAnalytics: ReturnType<typeof vi.fn> };

  const mockAnalytics30d: AdminSalesAnalytics = {
    from: '2026-11-01',
    to: '2026-11-02',
    timezone: 'Asia/Phnom_Penh',
    grossSales: 1250.0,
    completedRefundAmount: 50.0,
    netSales: 1200.0,
    totalOrders: 28,
    paidOrders: 25,
    cancelledOrders: 2,
    refundedOrders: 1,
    averageOrderValue: 50.0,
    orderStatusCounts: { PAID: 25 },
    dailySales: [
      { date: '2026-11-01', paidOrderCount: 10, grossSales: 500.0 },
      { date: '2026-11-02', paidOrderCount: 15, grossSales: 750.0 },
    ],
  };

  const mockAnalytics7d: AdminSalesAnalytics = {
    ...mockAnalytics30d,
    from: '2026-11-06',
    to: '2026-11-07',
    grossSales: 700.0,
    netSales: 700.0,
    paidOrders: 14,
    averageOrderValue: 50.0,
    dailySales: [
      { date: '2026-11-06', paidOrderCount: 6, grossSales: 300.0 },
      { date: '2026-11-07', paidOrderCount: 8, grossSales: 400.0 },
    ],
  };

  const mockAnalytics90d: AdminSalesAnalytics = {
    ...mockAnalytics30d,
    from: '2026-09-01',
    to: '2026-11-29',
    grossSales: 0,
    netSales: 0,
    paidOrders: 0,
    averageOrderValue: 0,
    dailySales: [
      { date: '2026-09-01', paidOrderCount: 0, grossSales: 0 },
    ],
  };

  beforeEach(async () => {
    mockAnalyticsApi = {
      getSalesAnalytics: vi.fn().mockImplementation((range: string) => {
        if (range === '7d') return Promise.resolve(mockAnalytics7d);
        if (range === '90d') return Promise.resolve(mockAnalytics90d);
        return Promise.resolve(mockAnalytics30d);
      }),
    };

    await TestBed.configureTestingModule({
      imports: [RevenueChartComponent],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        provideEchartsCore({
          echarts: () => import('echarts'),
        }),
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RevenueChartComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('fetches 30d sales analytics on initial load', () => {
    expect(mockAnalyticsApi.getSalesAnalytics).toHaveBeenCalledWith('30d');
  });

  it('displays backend grossSales, netSales, paidOrders, and averageOrderValue', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="period-revenue"]')?.textContent?.trim()).toBe('$1,250.00');
    expect(el.querySelector('[data-testid="period-net-sales"]')?.textContent?.trim()).toBe('$1,200.00');
    expect(el.querySelector('[data-testid="period-orders"]')?.textContent?.trim()).toBe('25');
    expect(el.querySelector('[data-testid="avg-order-value"]')?.textContent?.trim()).toBe('$50.00');
    expect(el.textContent).not.toContain('Leather Goods');
  });

  it('switches ranges cleanly between 7d, 30d, and 90d and shows empty state when period has no sales', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const btn7d: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="range-7d-btn"]');
    btn7d.click();
    fixture.detectChanges();
    expect(component.range()).toBe('7d');
    expect(mockAnalyticsApi.getSalesAnalytics).toHaveBeenCalledWith('7d');

    const btn90d: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="range-90d-btn"]');
    btn90d.click();
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 30));
    fixture.detectChanges();
    expect(component.range()).toBe('90d');
    expect(mockAnalyticsApi.getSalesAnalytics).toHaveBeenCalledWith('90d');
    expect(fixture.nativeElement.querySelector('[data-testid="chart-empty"]')).toBeTruthy();
  });

  it('renders only the single real grossSales series without synthetic secondary line', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const opts = component.chartOptions();
    const series = opts.series as Array<{ data: number[] }>;
    expect(series).toHaveLength(1);
    expect(series[0].data).toEqual([500.0, 750.0]);
  });

  it('renders error state when analytics request fails', async () => {
    mockAnalyticsApi.getSalesAnalytics.mockRejectedValueOnce(new Error('503 Service Unavailable'));
    await component.revenueQuery.refetch();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const errEl = fixture.nativeElement.querySelector('[data-testid="chart-error"]');
    expect(errEl?.textContent).toContain('503 Service Unavailable');
  });
});
