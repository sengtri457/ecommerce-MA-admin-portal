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
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Dashboard</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Overview of store revenue, fulfillment, and telemetry
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refreshAll()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 shadow-xs cursor-pointer transition-colors"
            data-testid="refresh-dashboard-btn"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
          <a
            routerLink="/dispatch"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary-600 rounded-lg hover:bg-primary-700 shadow-xs cursor-pointer transition-colors"
            data-testid="open-dispatch-btn"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            Dispatch Hub
          </a>
        </div>
      </div>

      <!-- Stat Cards Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-stat-card
          title="Total Revenue"
          [value]="formattedRevenue()"
          [trendPercent]="summaryQuery.data()?.revenueChangePercent"
          trendLabel="vs last month"
          icon="currency"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Total Orders"
          [value]="summaryQuery.data()?.totalOrders ?? 0"
          [trendPercent]="summaryQuery.data()?.ordersChangePercent"
          trendLabel="vs last month"
          icon="orders"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Couriers Online"
          [value]="summaryQuery.data()?.activeCouriers ?? 0"
          [trendPercent]="summaryQuery.data()?.couriersChangePercent"
          trendLabel="active shift"
          subtext="Ready for assignment"
          icon="truck"
          [loading]="summaryQuery.isLoading()"
        />

        <app-stat-card
          title="Low Stock Alerts"
          [value]="summaryQuery.data()?.lowStockItems ?? 0"
          [trendPercent]="summaryQuery.data()?.lowStockChangePercent"
          trendLabel="stock rate"
          subtext="Variants under threshold"
          icon="alert"
          [loading]="summaryQuery.isLoading()"
        />
      </div>

      <!-- Quick Action Shortcuts -->
      <div class="p-3 bg-neutral-50/80 border border-neutral-200/70 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2 text-neutral-600">
          <span class="font-semibold text-neutral-900">Quick Operations:</span>
          <span>Jump directly to key management consoles</span>
        </div>
        <div class="flex items-center gap-2">
          <a
            routerLink="/products/new"
            class="px-2.5 py-1 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-md hover:bg-neutral-100 hover:text-neutral-900 transition-colors shadow-2xs"
          >
            + Add Product
          </a>
          <a
            routerLink="/orders"
            class="px-2.5 py-1 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-md hover:bg-neutral-100 hover:text-neutral-900 transition-colors shadow-2xs"
          >
            Pending Orders
          </a>
          <a
            routerLink="/products"
            class="px-2.5 py-1 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-md hover:bg-neutral-100 hover:text-neutral-900 transition-colors shadow-2xs"
          >
            Stock Matrix
          </a>
        </div>
      </div>

      <!-- Main Visual Section: Revenue Chart + Recent Orders -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div class="lg:col-span-2">
          <app-revenue-chart />
        </div>
        <div class="lg:col-span-1">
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
