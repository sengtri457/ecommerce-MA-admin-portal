import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { provideEchartsCore } from 'ngx-echarts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DashboardPage } from './dashboard.page';
import { AnalyticsApi } from '../../api/analytics.api';
import { OrdersApi } from '../../api/orders.api';
import { AnalyticsSummary } from '../../models/analytics';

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
  let mockAnalyticsApi: { getSummary: ReturnType<typeof vi.fn>; getRevenueSeries: ReturnType<typeof vi.fn> };
  let mockOrdersApi: { list: ReturnType<typeof vi.fn> };

  const mockSummary: AnalyticsSummary = {
    totalRevenue: 24680.75,
    revenueChangePercent: 12.4,
    totalOrders: 540,
    ordersChangePercent: 8.5,
    activeCouriers: 7,
    couriersChangePercent: 0,
    lowStockItems: 4,
    lowStockChangePercent: -2.1,
  };

  beforeEach(async () => {
    mockAnalyticsApi = {
      getSummary: vi.fn().mockResolvedValue(mockSummary),
      getRevenueSeries: vi.fn().mockResolvedValue({
        range: '30d',
        currency: 'USD',
        points: [],
      }),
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

    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
        ),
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

  it('renders page header and calls getSummary', () => {
    expect(fixture.nativeElement.textContent).toContain('Dashboard');
    expect(mockAnalyticsApi.getSummary).toHaveBeenCalled();
  });

  it('renders stat cards with summary data', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('$24,680.75');
    expect(el.textContent).toContain('540');
    expect(el.textContent).toContain('7');
    expect(el.textContent).toContain('4');
  });

  it('renders quick operational links', () => {
    const el: HTMLElement = fixture.nativeElement;
    const dispatchBtn = el.querySelector('[data-testid="open-dispatch-btn"]');
    expect(dispatchBtn).toBeTruthy();
    expect(dispatchBtn?.getAttribute('href')).toBe('/dispatch');
  });

  it('calls refetch when refresh button is clicked', async () => {
    const spy = vi.spyOn(component.summaryQuery, 'refetch');
    const refreshBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="refresh-dashboard-btn"]');
    refreshBtn.click();

    expect(spy).toHaveBeenCalled();
  });
});
