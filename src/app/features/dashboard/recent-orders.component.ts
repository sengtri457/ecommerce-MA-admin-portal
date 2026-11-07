import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { OrdersApi } from '../../api/orders.api';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';

@Component({
  selector: 'app-recent-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 bg-white border border-neutral-200/80 rounded-2xl shadow-xs flex flex-col justify-between h-full">
      <div>
        <!-- Card Header with Figma 'Action Needed' Badge -->
        <div class="flex items-center justify-between mb-1">
          <h2 class="text-base font-bold text-neutral-900 tracking-tight">Fulfillment Hub</h2>
          <span class="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#FEF7ED] text-[#B45309] border border-[#FDE68A]/60">
            Action Needed
          </span>
        </div>
        <p class="text-xs text-neutral-500 mb-5">
          Pending high-value orders awaiting courier binding:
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
          <div class="p-6 text-center text-xs text-rose-600 bg-rose-50 rounded-xl" data-testid="recent-orders-error">
            Failed to load pending fulfillment orders.
          </div>
        } @else if ((ordersQuery.data()?.content ?? []).length === 0) {
          <div class="p-8 text-center text-xs text-neutral-500 bg-neutral-50 rounded-xl" data-testid="recent-orders-empty">
            All orders dispatched! No pending orders awaiting courier.
          </div>
        } @else {
          <!-- Order Queue Cards matching Figma -->
          <div class="space-y-3">
            @for (order of ordersQuery.data()?.content; track order.id) {
              <div
                class="p-3.5 bg-neutral-50/60 hover:bg-neutral-50 border border-neutral-200/60 hover:border-neutral-300 rounded-xl transition-all flex items-center justify-between gap-3"
                [attr.data-testid]="'recent-order-row-' + order.id"
              >
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-neutral-900 font-mono tracking-tight">
                      #{{ order.orderNumber }}
                    </span>
                    <span class="px-1.5 py-0.5 text-xs font-semibold text-neutral-900">
                      \${{ order.totalAmount | number: '1.2-2' }}
                    </span>
                    <app-status-badge [status]="order.status" size="sm" />
                  </div>
                  <p class="text-[11px] text-neutral-600 truncate mt-1 font-medium">
                    {{ order.customerName }} &bull; {{ order.deliveryAddress || 'Phnom Penh Flagship Hub' }}
                  </p>
                </div>

                <!-- Instant Dispatch Action Button -->
                <button
                  type="button"
                  (click)="quickDispatch(order.id)"
                  class="px-3 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] hover:bg-neutral-800 rounded-lg shadow-2xs transition-all cursor-pointer shrink-0"
                >
                  Dispatch
                </button>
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
          <span>View All 24 Pending Orders</span>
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
  private readonly router = inject(Router);

  readonly ordersQuery = injectQuery(() => ({
    queryKey: ['admin', 'orders', 'recent'],
    queryFn: () => this.ordersApi.list({ page: 0, size: 5 }),
  }));

  quickDispatch(orderId: string): void {
    this.router.navigate(['/dispatch'], { queryParams: { orderId } });
  }
}
