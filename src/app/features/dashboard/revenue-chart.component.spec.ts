import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { provideEchartsCore } from 'ngx-echarts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RevenueChartComponent } from './revenue-chart.component';
import { AnalyticsApi } from '../../api/analytics.api';
import { RevenueSeriesResponse } from '../../models/analytics';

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
  let mockAnalyticsApi: { getRevenueSeries: ReturnType<typeof vi.fn> };

  const mockSeries30d: RevenueSeriesResponse = {
    range: '30d',
    currency: 'USD',
    points: [
      { date: '2026-11-01', revenue: 500.0, orderCount: 10 },
      { date: '2026-11-02', revenue: 750.0, orderCount: 15 },
    ],
  };

  const mockSeries7d: RevenueSeriesResponse = {
    range: '7d',
    currency: 'USD',
    points: [
      { date: '2026-11-06', revenue: 300.0, orderCount: 6 },
      { date: '2026-11-07', revenue: 400.0, orderCount: 8 },
    ],
  };

  beforeEach(async () => {
    mockAnalyticsApi = {
      getRevenueSeries: vi.fn().mockImplementation((range: string) => {
        if (range === '7d') return Promise.resolve(mockSeries7d);
        return Promise.resolve(mockSeries30d);
      }),
    };

    await TestBed.configureTestingModule({
      imports: [RevenueChartComponent],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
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

  it('fetches 30d revenue series on initial load', () => {
    expect(mockAnalyticsApi.getRevenueSeries).toHaveBeenCalledWith('30d');
  });

  it('calculates period totals and displays them', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    // Total revenue = 500 + 750 = 1,250.00
    expect(el.querySelector('[data-testid="period-revenue"]')?.textContent?.trim()).toBe('$1,250.00');
    // Total orders = 10 + 15 = 25
    expect(el.querySelector('[data-testid="period-orders"]')?.textContent?.trim()).toBe('25');
    // Avg order value = 1250 / 25 = 50.00
    expect(el.querySelector('[data-testid="avg-order-value"]')?.textContent?.trim()).toBe('$50.00');
  });

  it('changes range to 7d when 7 Days button is clicked', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const btn7d: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="range-7d-btn"]');
    btn7d.click();
    fixture.detectChanges();

    expect(component.range()).toBe('7d');
    expect(mockAnalyticsApi.getRevenueSeries).toHaveBeenCalledWith('7d');
  });

  it('computes chartOptions series data properly', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const opts = component.chartOptions();
    expect(opts.xAxis).toBeTruthy();
    expect((opts.series as any[])[0].data).toEqual([500.0, 750.0]);
  });
});
