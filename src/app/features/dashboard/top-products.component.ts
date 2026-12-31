import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import {
  AnalyticsApi,
  DEFAULT_ANALYTICS_TIMEZONE,
  resolveAnalyticsDateRange,
} from '../../api/analytics.api';
import { AnalyticsRange, TopProductSales } from '../../models/analytics';

@Component({
  selector: 'app-top-products',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs overflow-hidden"
      data-testid="top-products-widget"
    >
      <!-- Header -->
      <div class="px-6 py-4 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-neutral-900">Top-Selling Products</h2>
          <p class="text-xs text-neutral-500 mt-0.5">
            Ranked by recognized paid sales over the last {{ rangeDaysLabel() }}.
          </p>
        </div>

        <div class="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50 p-1 self-start sm:self-auto" role="group" aria-label="Top products timeframe">
          @for (opt of rangeOptions; track opt.key) {
            <button
              type="button"
              (click)="selectedRange.set(opt.key)"
              [attr.data-testid]="'top-products-range-' + opt.key"
              [attr.aria-pressed]="selectedRange() === opt.key"
              class="px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer"
              [class.bg-neutral-900]="selectedRange() === opt.key"
              [class.text-white]="selectedRange() === opt.key"
              [class.text-neutral-600]="selectedRange() !== opt.key"
            >
              {{ opt.label }}
            </button>
          }
        </div>
      </div>

      <!-- Content -->
      @if (topProductsQuery.isLoading()) {
        <div class="p-6 space-y-3 animate-pulse" data-testid="top-products-loading">
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <div class="h-12 bg-neutral-100 rounded-xl"></div>
          }
        </div>
      } @else if (topProductsQuery.isError()) {
        <div class="p-8 text-center space-y-3 bg-rose-50/50" data-testid="top-products-error">
          <p class="text-xs font-semibold text-rose-900">Failed to load top-selling products.</p>
          <p class="text-xs text-rose-700">{{ errorMessage() }}</p>
          <button
            type="button"
            (click)="topProductsQuery.refetch()"
            data-testid="top-products-retry-btn"
            class="px-3.5 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      } @else if (products().length === 0) {
        <div class="p-10 text-center text-xs text-neutral-500" data-testid="top-products-empty">
          No paid product sales recorded for this timeframe.
        </div>
      } @else {
        <div class="divide-y divide-neutral-100">
          @for (item of products(); track item.productId; let idx = $index) {
            <div
              class="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70 transition-colors"
              [attr.data-testid]="'top-product-row-' + item.productId"
            >
              <div class="flex items-center gap-3.5 min-w-0 flex-1">
                <span
                  class="w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0"
                  [class.bg-[#944434]]="idx === 0"
                  [class.text-white]="idx === 0"
                  [class.bg-neutral-100]="idx !== 0"
                  [class.text-neutral-700]="idx !== 0"
                >
                  #{{ idx + 1 }}
                </span>

                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <a
                      [routerLink]="['/products', item.productId, 'edit']"
                      class="text-xs font-semibold text-neutral-900 hover:text-[#944434] hover:underline truncate cursor-pointer"
                    >
                      {{ item.title || ('Product #' + item.productId) }}
                    </a>
                    @if (item.brand) {
                      <span class="text-[11px] text-neutral-500 truncate">{{ item.brand }}</span>
                    }
                  </div>
                  <div class="w-full max-w-xs h-1.5 bg-neutral-100 rounded-full overflow-hidden" aria-hidden="true">
                    <div
                      class="h-full bg-[#944434] rounded-full transition-all duration-300"
                      [style.width.%]="revenuePercent(item.grossRevenue)"
                    ></div>
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-5 shrink-0 text-xs">
                <div class="text-right">
                  <p class="font-mono font-semibold text-neutral-900">{{ item.unitsSold }}</p>
                  <p class="text-[10px] text-neutral-500 uppercase">Units</p>
                </div>
                <div class="text-right">
                  <p class="font-mono font-semibold text-neutral-700">{{ item.orderCount }}</p>
                  <p class="text-[10px] text-neutral-500 uppercase">Orders</p>
                </div>
                <div class="text-right min-w-[90px]">
                  <p class="font-mono font-bold text-neutral-900">{{ formatUsd(item.grossRevenue) }}</p>
                  <p class="text-[10px] text-neutral-500 uppercase">Gross Rev</p>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class TopProductsComponent {
  private readonly analyticsApi = inject(AnalyticsApi);

  readonly selectedRange = signal<AnalyticsRange>('30d');
  readonly limit = 5;

  protected readonly rangeOptions: ReadonlyArray<{ key: AnalyticsRange; label: string }> = [
    { key: '7d', label: '7D' },
    { key: '30d', label: '30D' },
    { key: '90d', label: '90D' },
  ];

  protected readonly topProductsQuery = injectQuery(() => {
    const range = this.selectedRange();
    const { from, to } = resolveAnalyticsDateRange(range, new Date(), DEFAULT_ANALYTICS_TIMEZONE);
    return {
      queryKey: ['admin', 'analytics', 'top-products', range, this.limit],
      queryFn: () =>
        this.analyticsApi.getTopProducts({
          from,
          to,
          timezone: DEFAULT_ANALYTICS_TIMEZONE,
          limit: this.limit,
        }),
    };
  });

  protected readonly products = computed<TopProductSales[]>(
    () => this.topProductsQuery.data() ?? [],
  );

  protected readonly maxRevenue = computed<number>(() => {
    const list = this.products();
    if (list.length === 0) return 0;
    return Math.max(...list.map((p) => Number(p.grossRevenue ?? 0)), 0);
  });

  protected readonly rangeDaysLabel = computed<string>(() => {
    switch (this.selectedRange()) {
      case '7d':
        return '7 days';
      case '90d':
        return '90 days';
      default:
        return '30 days';
    }
  });

  protected readonly errorMessage = computed<string>(() => {
    const err = this.topProductsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch top products.';
  });

  revenuePercent(grossRevenue: number): number {
    const max = this.maxRevenue();
    if (max <= 0) return 0;
    return Math.max(4, Math.round((Number(grossRevenue ?? 0) / max) * 100));
  }

  formatUsd(amount: number | null | undefined): string {
    const safe = Number(amount ?? 0);
    return `$${safe.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}
