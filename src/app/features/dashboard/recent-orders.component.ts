import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { OrdersApi } from '../../api/orders.api';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';

@Component({
  selector: 'app-recent-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 bg-white border border-neutral-200/90 rounded-xl shadow-xs">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-base font-semibold text-neutral-900">Recent Orders</h2>
          <p class="text-xs text-neutral-500 mt-0.5">Latest customer transactions</p>
        </div>
        <a
          routerLink="/orders"
          class="text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline flex items-center gap-1 cursor-pointer"
          data-testid="view-all-orders-link"
        >
          View all
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </a>
      </div>

      @if (ordersQuery.isLoading()) {
        <div class="space-y-3" data-testid="recent-orders-loading">
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <div class="flex items-center justify-between p-3 border border-neutral-100 rounded-lg animate-pulse">
              <div class="space-y-1.5">
                <div class="h-3.5 w-24 bg-neutral-200 rounded"></div>
                <div class="h-3 w-32 bg-neutral-200 rounded"></div>
              </div>
              <div class="h-6 w-20 bg-neutral-200 rounded"></div>
            </div>
          }
        </div>
      } @else if (ordersQuery.isError()) {
        <div class="p-6 text-center text-xs text-rose-600 bg-rose-50 rounded-lg" data-testid="recent-orders-error">
          Failed to load recent orders.
        </div>
      } @else if ((ordersQuery.data()?.content ?? []).length === 0) {
        <div class="p-8 text-center text-xs text-neutral-500" data-testid="recent-orders-empty">
          No recent orders found.
        </div>
      } @else {
        <div class="divide-y divide-neutral-100">
          @for (order of ordersQuery.data()?.content; track order.id) {
            <div
              class="py-3 flex items-center justify-between gap-3 hover:bg-neutral-50/60 transition-colors px-2 rounded-lg"
              [attr.data-testid]="'recent-order-row-' + order.id"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-neutral-900 font-mono tracking-tight">
                    {{ order.orderNumber }}
                  </span>
                  <span class="text-xs font-semibold text-neutral-900">
                    \${{ order.totalAmount | number: '1.2-2' }}
                  </span>
                </div>
                <p class="text-xs text-neutral-500 truncate mt-0.5">
                  {{ order.customerName }} &bull; {{ order.createdAt | date: 'shortDate' }}
                </p>
              </div>

              <div>
                <app-status-badge [status]="order.status" size="sm" />
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class RecentOrdersComponent {
  private readonly ordersApi = inject(OrdersApi);

  readonly ordersQuery = injectQuery(() => ({
    queryKey: ['admin', 'orders', 'recent'],
    queryFn: () => this.ordersApi.list({ page: 0, size: 5 }),
  }));
}
