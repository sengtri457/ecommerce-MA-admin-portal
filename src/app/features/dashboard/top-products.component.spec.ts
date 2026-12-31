import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsApi, DEFAULT_ANALYTICS_TIMEZONE } from '../../api/analytics.api';
import { TopProductSales } from '../../models/analytics';
import { TopProductsComponent } from './top-products.component';

describe('TopProductsComponent', () => {
  let fixture: ComponentFixture<TopProductsComponent>;
  let mockAnalyticsApi: {
    getTopProducts: ReturnType<typeof vi.fn>;
  };

  const mockTopProducts: TopProductSales[] = [
    {
      productId: 101,
      title: 'Silk Resort Shirt',
      brand: 'MA Atelier',
      unitsSold: 42,
      grossRevenue: 2520,
      orderCount: 31,
    },
    {
      productId: 102,
      title: 'Tailored Linen Trouser',
      brand: 'MA Atelier',
      unitsSold: 20,
      grossRevenue: 1400,
      orderCount: 18,
    },
  ];

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 40));
    fixture.detectChanges();
  }

  beforeEach(() => {
    mockAnalyticsApi = {
      getTopProducts: vi.fn().mockResolvedValue(mockTopProducts),
    };

    TestBed.configureTestingModule({
      imports: [TopProductsComponent],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
      ],
    });

    fixture = TestBed.createComponent(TopProductsComponent);
    fixture.detectChanges();
  });

  it('fetches and renders ranked top-selling products with real units, orders, and revenue', async () => {
    await flush();

    expect(mockAnalyticsApi.getTopProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        timezone: DEFAULT_ANALYTICS_TIMEZONE,
        limit: 5,
      }),
    );

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Silk Resort Shirt');
    expect(el.textContent).toContain('$2,520.00');
    expect(el.textContent).toContain('42');
    expect(el.textContent).toContain('Tailored Linen Trouser');
  });

  it('switches timeframe range pills (7D / 30D / 90D) and re-queries backend', async () => {
    await flush();

    const btn7d = fixture.nativeElement.querySelector(
      '[data-testid="top-products-range-7d"]',
    ) as HTMLButtonElement;
    btn7d.click();
    await flush();

    expect(mockAnalyticsApi.getTopProducts).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('last 7 days');
  });

  it('renders error state with Retry and empty state cleanly', async () => {
    mockAnalyticsApi.getTopProducts.mockRejectedValueOnce(new Error('Top products unavailable'));

    const btn90d = fixture.nativeElement.querySelector(
      '[data-testid="top-products-range-90d"]',
    ) as HTMLButtonElement;
    btn90d.click();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="top-products-error"]')?.textContent).toContain(
      'Top products unavailable',
    );

    mockAnalyticsApi.getTopProducts.mockResolvedValueOnce([]);
    const retryBtn = fixture.nativeElement.querySelector(
      '[data-testid="top-products-retry-btn"]',
    ) as HTMLButtonElement;
    retryBtn.click();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="top-products-empty"]')).not.toBeNull();
  });
});
