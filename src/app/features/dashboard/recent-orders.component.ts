import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { OrdersApi } from '../../api/orders.api';
import { OrderStatus, OrderSummary } from '../../models/order';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';

interface RecentOrderRow {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly status: OrderStatus;
  readonly itemCount: number | null;
  readonly paymentMethod: string | null;
  readonly totalAmount: number;
  readonly currency: string;
  readonly createdAt: string;
}

type BackendOrderSummaryLike = OrderSummary & {
  id?: string;
  items?: unknown[];
};

@Component({
  selector: 'app-recent-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-5 sm:p-6 bg-white border border-neutral-200/80 rounded-2xl shadow-xs flex flex-col justify-between h-full">
      <div>
        <!-- Card Header -->
        <div class="flex items-center justify-between mb-1">
          <h2 class="text-base font-bold text-neutral-900 tracking-tight">Recent Orders</h2>
          <span class="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200/80 shrink-0">
            Latest 5
          </span>
        </div>
        <p class="text-xs text-neutral-500 mb-5">
          Most recent orders sorted by creation time
        </p>

        @if (ordersQuery.isLoading()) {
          <div class="space-y-3" data-testid="recent-orders-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="p-3.5 border border-neutral-100 rounded-xl animate-pulse space-y-2">
                <div class="flex items-center justify-between">
                  <div class="h-3 w-20 bg-neutral-200 rounded"></div>
                  <div class="h-6 w-16 bg-neutral-200 rounded-lg"></div>
                </div>
                <div class="h-3.5 w-3/4 bg-neutral-200 rounded"></div>
              </div>
            }
          </div>
        } @else if (ordersQuery.isError()) {
          <div class="p-6 text-center text-xs text-rose-600 bg-rose-50 rounded-xl space-y-2" data-testid="recent-orders-error">
            <p>Failed to load recent orders.</p>
            <button
              type="button"
              (click)="ordersQuery.refetch()"
              class="px-3 py-1 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (recentOrders().length === 0) {
          <div class="p-8 text-center text-xs text-neutral-500 bg-neutral-50 rounded-xl" data-testid="recent-orders-empty">
            No orders placed yet.
          </div>
        } @else {
          <div class="space-y-3">
            @for (order of recentOrders(); track order.orderId) {
              <div
                class="p-3.5 bg-neutral-50/70 hover:bg-neutral-50/90 border border-neutral-200/70 hover:border-neutral-300 rounded-xl transition-all space-y-2.5"
                [attr.data-testid]="'recent-order-row-' + order.orderId"
              >
                <!-- Top Header: Order Number + Status Badge -->
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-neutral-900 font-mono tracking-tight whitespace-nowrap">
                    #{{ order.orderNumber }}
                  </span>
                  <app-status-badge [status]="order.status" size="sm" class="shrink-0" />
                </div>

                <!-- Verified OrderSummary Metadata -->
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-600 font-medium">
                  @if (order.itemCount !== null) {
                    <span>{{ order.itemCount }} {{ order.itemCount === 1 ? 'item' : 'items' }}</span>
                    <span class="text-neutral-300">&bull;</span>
                  }
                  @if (order.paymentMethod) {
                    <span>{{ formatPaymentMethod(order.paymentMethod) }}</span>
                    <span class="text-neutral-300">&bull;</span>
                  }
                  <span class="text-neutral-500">{{ order.createdAt | date: 'short' }}</span>
                </div>

                <!-- Bottom Footer: Price + Open Order Detail Link -->
                <div class="pt-2 border-t border-neutral-200/50 flex items-center justify-between gap-2">
                  <div class="flex items-baseline gap-1">
                    <span class="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">Total</span>
                    <span class="text-xs font-bold font-mono text-neutral-900 whitespace-nowrap">
                      {{ formatAmount(order.totalAmount, order.currency) }}
                    </span>
                  </div>

                  <a
                    [routerLink]="['/orders']"
                    [queryParams]="{ orderId: order.orderId }"
                    class="px-3 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] hover:bg-neutral-800 rounded-lg shadow-2xs transition-all cursor-pointer shrink-0"
                    [attr.data-testid]="'view-order-link-' + order.orderId"
                  >
                    View Order
                  </a>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Footer Link to Full Pipeline -->
      <div class="mt-6 pt-4 border-t border-neutral-100 text-center">
        <a
          routerLink="/orders"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 hover:text-black transition-colors cursor-pointer"
          data-testid="view-all-orders-link"
        >
          <span>View All Orders</span>
          <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </a>
      </div>
    </div>
  `,
})
export class RecentOrdersComponent {
  private readonly ordersApi = inject(OrdersApi);

  readonly ordersQuery = injectQuery(() => ({
    queryKey: ['admin', 'orders', 'recent'],
    queryFn: () => this.ordersApi.list({ page: 0, size: 5, sort: 'createdAt,desc' }),
  }));

  readonly recentOrders = computed<RecentOrderRow[]>(() => {
    const list = (this.ordersQuery.data()?.content ?? []) as BackendOrderSummaryLike[];
    return list.map((row) => ({
      orderId: row.orderId ?? row.id ?? '',
      orderNumber: row.orderNumber,
      status: row.status,
      itemCount:
        typeof row.itemCount === 'number'
          ? row.itemCount
          : Array.isArray(row.items)
            ? row.items.length
            : null,
      paymentMethod: row.paymentMethod ?? null,
      totalAmount: Number(row.totalAmount ?? 0),
      currency: row.currency || 'USD',
      createdAt: row.createdAt,
    }));
  });

  protected formatPaymentMethod(method: string): string {
    switch (method.toUpperCase()) {
      case 'BAKONG_KHQR':
        return 'Bakong KHQR';
      case 'CASH_ON_DELIVERY':
        return 'Cash on delivery';
      default:
        return method;
    }
  }

  protected formatAmount(amount: number, currency: string): string {
    if (currency.toUpperCase() === 'KHR') {
      return `${Math.round(amount).toLocaleString('en-US')} KHR`;
    }
    return `$${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}
