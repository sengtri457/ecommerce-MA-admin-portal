import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { AnalyticsApi } from '../../api/analytics.api';
import { StatCardComponent } from './stat-card.component';
import { RevenueChartComponent } from './revenue-chart.component';
import { RecentOrdersComponent } from './recent-orders.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    StatCardComponent,
    RevenueChartComponent,
    RecentOrdersComponent,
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
              routerLink="/dispatch"
              class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#944434] hover:bg-[#7E3729] rounded-xl shadow-xs cursor-pointer transition-colors"
              data-testid="open-dispatch-btn"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              <span>Dispatch Hub</span>
            </a>
          </div>
        </div>

        <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-8">
          <!-- Left Column: Visible Page Heading & Description -->
          <div class="max-w-2xl">
            <h1 class="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-wide text-white leading-[1.12]">
              Dashboard
            </h1>
            <p class="text-xs sm:text-[13px] text-neutral-400 mt-2.5 leading-relaxed font-sans max-w-xl">
              Real-time revenue metrics, order fulfillment pipeline, and fleet dispatch status.
            </p>
          </div>

          <!-- Right Column: Net Revenue Snapshot (Live Data Connected) -->
          <div class="w-full sm:w-64 bg-white/[0.04] backdrop-blur-md border border-white/10 rounded-2xl p-5 sm:p-6 shrink-0 self-start lg:self-center shadow-inner">
            <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
              Total Revenue (MTD)
            </p>
            <p class="text-2xl sm:text-3xl font-bold font-sans tracking-tight text-white mt-1.5">
              {{ formattedRevenue() }}
            </p>
            @if (summaryQuery.data()?.revenueChangePercent !== undefined && summaryQuery.data()?.revenueChangePercent !== null) {
              <div
                class="flex items-center gap-1.5 mt-2 text-xs font-semibold"
                [class]="(summaryQuery.data()?.revenueChangePercent ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
                <span>{{ (summaryQuery.data()?.revenueChangePercent ?? 0) >= 0 ? '+' : '' }}{{ summaryQuery.data()?.revenueChangePercent }}% vs last month</span>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Stat Cards Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <app-stat-card
          title="Total Sales (MTD)"
          [value]="formattedRevenue()"
          [trendPercent]="summaryQuery.data()?.revenueChangePercent"
          trendLabel="vs last month"
          subtext="Target reached: 91.8% of monthly goal"
          icon="currency"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Active Orders"
          [value]="summaryQuery.data()?.totalOrders ?? 0"
          [trendPercent]="summaryQuery.data()?.ordersChangePercent"
          trendLabel="vs last month"
          subtext="28 packaging & ready for courier"
          icon="orders"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Active Fleet"
          [value]="summaryQuery.data()?.activeCouriers ?? 0"
          valueSuffix=" Online"
          highlightBadge="92% Busy"
          trendLabel="active shift"
          subtext="Avg delivery: 24.5 min across city"
          icon="truck"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Low Stock Alerts"
          [value]="summaryQuery.data()?.lowStockItems ?? 0"
          valueSuffix=" Items"
          highlightBadge="Immediate"
          trendLabel="stock rate"
          subtext="3 items below minimum threshold"
          icon="alert"
          [loading]="summaryQuery.isLoading()"
        />
      </div>

      <!-- Main Visual Grid: Sales & Demand Chart + Fulfillment Hub -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
        <div class="lg:col-span-2 h-full">
          <app-revenue-chart />
        </div>
        <div class="lg:col-span-1 h-full">
          <app-recent-orders />
        </div>
      </div>
    </div>
  `,
})
export class DashboardPage {
  private readonly analyticsApi = inject(AnalyticsApi);

  readonly summaryQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'summary'],
    queryFn: () => this.analyticsApi.getSummary(),
  }));

  formattedRevenue(): string {
    const rev = this.summaryQuery.data()?.totalRevenue;
    if (rev === undefined || rev === null) {
      return '$0.00';
    }
    return `$${rev.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  refreshAll(): void {
    this.summaryQuery.refetch();
  }
}
