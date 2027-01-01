import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { AnalyticsApi } from '../../api/analytics.api';
import { StatCardComponent } from './stat-card.component';
import { RevenueChartComponent } from './revenue-chart.component';
import { RecentOrdersComponent } from './recent-orders.component';
import { TopProductsComponent } from './top-products.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    StatCardComponent,
    RevenueChartComponent,
    RecentOrdersComponent,
    TopProductsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-8 w-full pb-10">
      <!-- Store Analytics & Operations Hero Banner -->
      <section class="relative overflow-hidden rounded-3xl bg-[#0E0E12] border border-neutral-800/80 p-6 sm:p-8 lg:p-10 text-white shadow-xl">
        <!-- Hero Top Control Row -->
        <div class="relative z-10 flex items-center justify-between gap-4 mb-6">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold tracking-widest text-[#E07A5F] bg-[#944434]/20 border border-[#944434]/30 uppercase">
            <span>Store Operations Hub</span>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="refreshAll()"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-300 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl cursor-pointer transition-all backdrop-blur-xs"
              data-testid="refresh-dashboard-btn"
              title="Refresh Dashboard Metrics"
            >
              <svg class="w-3.5 h-3.5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh</span>
            </button>
            <a
              routerLink="/orders"
              class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#944434] hover:bg-[#7E3729] rounded-xl shadow-xs cursor-pointer transition-colors"
              data-testid="open-orders-btn"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span>Orders Pipeline</span>
            </a>
          </div>
        </div>

        <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-8">
          <!-- Left Column: Visible Page Heading & Description -->
          <div class="max-w-2xl">
            <h1 class="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
              Dashboard
            </h1>
            <p class="text-xs sm:text-[13px] text-neutral-400 mt-2.5 leading-relaxed font-sans max-w-xl">
              Live commerce summary, recognized sales trajectory, and recent order activity.
            </p>
          </div>

          <!-- Right Column: Gross Paid Revenue Snapshot -->
          <div class="w-full sm:w-72 bg-white/[0.04] backdrop-blur-md border border-white/10 rounded-2xl p-5 sm:p-6 shrink-0 self-start lg:self-center shadow-inner">
            <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
              Gross Paid Revenue
            </p>
            <p class="text-2xl sm:text-3xl font-bold font-sans tracking-tight text-white mt-1.5" data-testid="hero-gross-revenue">
              {{ formattedGrossRevenue() }}
            </p>
            @if (summaryQuery.data(); as summary) {
              <p class="text-[11px] text-neutral-400 mt-2">
                Completed refunds: {{ formatUsd(summary.completedRefundAmount) }}
              </p>
            }
            <p class="text-[10px] text-neutral-500 mt-1">
              Cash on Delivery revenue is counted upon delivery.
            </p>
          </div>
        </div>
      </section>

      @if (summaryQuery.isError()) {
        <div
          class="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-4 text-xs text-rose-800"
          data-testid="dashboard-summary-error"
        >
          <span>{{ summaryErrorMessage() }}</span>
          <button
            type="button"
            (click)="summaryQuery.refetch()"
            class="px-3 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      }

      <!-- Stat Cards Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <app-stat-card
          title="Paid Revenue (All Time)"
          [value]="formattedGrossRevenue()"
          [subtext]="revenueSubtext()"
          icon="currency"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Total Orders"
          [value]="summaryQuery.data()?.totalOrders ?? 0"
          [subtext]="ordersSubtext()"
          icon="orders"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Awaiting Payment"
          [value]="summaryQuery.data()?.paymentPendingOrders ?? 0"
          [subtext]="refundsSubtext()"
          icon="currency"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Low Stock Alerts"
          [value]="summaryQuery.data()?.lowStockVariantCount ?? 0"
          valueSuffix=" Variants"
          [highlightBadge]="(summaryQuery.data()?.lowStockVariantCount ?? 0) > 0 ? 'Low Stock' : ''"
          [subtext]="lowStockSubtext()"
          icon="alert"
          [loading]="summaryQuery.isLoading()"
        />
      </div>

      <!-- Main Visual Grid: Sales & Demand Chart + Recent Orders -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
        <div class="lg:col-span-2 h-full">
          <app-revenue-chart />
        </div>
        <div class="lg:col-span-1 h-full">
          <app-recent-orders />
        </div>
      </div>

      <!-- Top-Selling Products Ranking -->
      <app-top-products />
    </div>
  `,
})
export class DashboardPage {
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly queryClient = injectQueryClient();

  readonly summaryQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'summary'],
    queryFn: () => this.analyticsApi.getSummary(5),
  }));

  protected readonly formattedGrossRevenue = computed(() =>
    this.formatUsd(this.summaryQuery.data()?.grossPaidRevenue),
  );

  protected readonly revenueSubtext = computed(() => {
    const s = this.summaryQuery.data();
    if (!s) return '';
    return `Paid orders: ${s.paidOrders} • Refunds: ${this.formatUsd(s.completedRefundAmount)}`;
  });

  protected readonly ordersSubtext = computed(() => {
    const s = this.summaryQuery.data();
    if (!s) return '';
    return `Cancelled: ${s.cancelledOrders} • Refunded: ${s.refundedOrders}`;
  });

  protected readonly refundsSubtext = computed(() => {
    const s = this.summaryQuery.data();
    if (!s) return '';
    return `Pending refunds: ${s.pendingRefundRequests} • Approved: ${s.approvedRefundRequests}`;
  });

  protected readonly lowStockSubtext = computed(() => {
    const threshold = this.summaryQuery.data()?.lowStockThreshold ?? 5;
    return `Active variants at or below ${threshold} units`;
  });

  protected readonly summaryErrorMessage = computed(() => {
    const err = this.summaryQuery.error();
    return err instanceof Error && err.message
      ? `Failed to load commerce summary: ${err.message}`
      : 'Failed to load commerce summary.';
  });

  protected formatUsd(amount: number | null | undefined): string {
    if (amount === undefined || amount === null || Number.isNaN(amount)) {
      return '$0.00';
    }
    return `$${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  refreshAll(): void {
    void this.queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] });
    void this.queryClient.invalidateQueries({ queryKey: ['admin', 'orders', 'recent'] });
  }
}
