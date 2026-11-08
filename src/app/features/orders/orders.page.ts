import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { ColumnDef, StockFeatures } from '@tanstack/angular-table';
import { Order, OrderStatus } from '../../models/order';
import { OrdersApi } from '../../api/orders.api';
import { DataTableComponent } from '../../shared/data-table/data-table.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { OrderActionsComponent } from './order-actions.component';

interface StatusTab {
  key: OrderStatus | 'ALL';
  label: string;
}

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    DataTableComponent,
    StatusBadgeComponent,
    OrderActionsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Orders</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage customer orders, update fulfillment status, and assign couriers.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refresh()"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <!-- Status Filter Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Order Status Tabs">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onStatusTabSelected(tab.key)"
              class="whitespace-nowrap px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer"
              [class.border-neutral-900]="selectedStatus() === tab.key"
              [class.text-neutral-900]="selectedStatus() === tab.key"
              [class.border-transparent]="selectedStatus() !== tab.key"
              [class.text-neutral-500]="selectedStatus() !== tab.key"
              [class.hover:text-neutral-700]="selectedStatus() !== tab.key"
              [class.hover:border-neutral-300]="selectedStatus() !== tab.key"
            >
              {{ tab.label }}
            </button>
          }
        </nav>
      </div>

      <!-- Main Orders Data Table -->
      <app-data-table
        [data]="ordersList()"
        [columns]="columns"
        [loading]="ordersQuery.isLoading()"
        [error]="ordersQuery.isError() ? 'Failed to load orders. Please retry.' : null"
        emptyMessage="No orders found matching the selected status or query."
        filterPlaceholder="Search order #, customer, address..."
        (rowClick)="onOrderSelect($event)"
      />

      <!-- Order Details Drawer -->
      @if (selectedOrder(); as order) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-title"
        >
          <div
            class="w-full max-w-xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
              <div>
                <div class="flex items-center gap-2.5">
                  <h2 id="drawer-title" class="text-lg font-bold text-neutral-900 font-mono">{{ order.orderNumber }}</h2>
                  <app-status-badge [status]="order.status" size="sm" />
                </div>
                <p class="text-xs text-neutral-500 mt-1">Placed on {{ order.createdAt | date:'medium' }}</p>
              </div>

              <button
                type="button"
                (click)="closeDrawer()"
                class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Close drawer"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="p-6 space-y-6 flex-1 overflow-y-auto">
              <!-- Actions Section -->
              <div class="p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <div class="text-xs font-semibold text-neutral-600 uppercase tracking-wider mb-2.5">
                  Order Actions
                </div>
                <app-order-actions
                  [order]="order"
                  (statusChanged)="onOrderStatusUpdated($event)"
                />
              </div>

              <!-- Customer & Delivery Information -->
              <div class="space-y-3">
                <h3 class="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Customer & Delivery</h3>
                <div class="grid grid-cols-2 gap-4 text-sm bg-white p-4 rounded-xl border border-neutral-200">
                  <div>
                    <span class="text-xs text-neutral-400 block">Customer Name</span>
                    <span class="font-medium text-neutral-900">{{ order.customerName }}</span>
                  </div>
                  <div>
                    <span class="text-xs text-neutral-400 block">Phone Number</span>
                    <span class="font-medium text-neutral-900">{{ order.customerPhone }}</span>
                  </div>
                  <div class="col-span-2">
                    <span class="text-xs text-neutral-400 block">Delivery Address</span>
                    <span class="font-medium text-neutral-800">{{ order.deliveryAddress }}</span>
                  </div>
                  @if (order.courierId) {
                    <div class="col-span-2 pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <div>
                        <span class="text-xs text-neutral-400 block">Assigned Courier</span>
                        <span class="font-mono text-xs font-semibold text-neutral-800">{{ order.courierId }}</span>
                      </div>
                      <a
                        [routerLink]="['/dispatch']"
                        [queryParams]="{ orderId: order.id }"
                        class="text-xs text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-1"
                      >
                        Track on Map &rarr;
                      </a>
                    </div>
                  }
                </div>
              </div>

              <!-- Order Items Breakdown -->
              <div class="space-y-3">
                <h3 class="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Ordered Items</h3>
                <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white divide-y divide-neutral-100">
                  @for (item of order.items; track item.id) {
                    <div class="p-3.5 flex items-center justify-between text-sm">
                      <div>
                        <div class="font-medium text-neutral-900">{{ item.productTitle }}</div>
                        <div class="text-xs text-neutral-500 flex items-center gap-2 mt-0.5">
                          <span>Color: {{ item.colorName }}</span>
                          <span>&bull;</span>
                          <span>Size: {{ item.size }}</span>
                          <span>&bull;</span>
                          <span>Qty: {{ item.quantity }}</span>
                        </div>
                      </div>
                      <div class="font-mono font-medium text-neutral-900">
                        {{ item.unitPrice * item.quantity | currency:'USD' }}
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Financial Summary -->
              <div class="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2 text-sm">
                <div class="flex items-center justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span class="font-mono">{{ order.totalAmount | currency:'USD' }}</span>
                </div>
                <div class="flex items-center justify-between text-neutral-600">
                  <span>Delivery Fee</span>
                  <span class="font-mono text-emerald-600">Free</span>
                </div>
                <div class="pt-2 border-t border-neutral-200 flex items-center justify-between font-bold text-neutral-900 text-base">
                  <span>Total Amount</span>
                  <span class="font-mono">{{ order.totalAmount | currency:'USD' }}</span>
                </div>
              </div>
            </div>

            <!-- Drawer Footer -->
            <div class="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <span class="text-xs text-neutral-400">ID: {{ order.id }}</span>
              <button
                type="button"
                (click)="closeDrawer()"
                class="px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class OrdersPage {
  private readonly api = inject(OrdersApi);
  private readonly qc = injectQueryClient();

  protected readonly selectedStatus = signal<OrderStatus | 'ALL'>('ALL');
  protected readonly selectedOrder = signal<Order | null>(null);

  protected readonly statusTabs: StatusTab[] = [
    { key: 'ALL', label: 'All Orders' },
    { key: 'PAYMENT_PENDING', label: 'Payment Pending' },
    { key: 'PAID', label: 'Paid' },
    { key: 'PROCESSING', label: 'Processing' },
        { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
    { key: 'DISPATCHED', label: 'Dispatched' },
    { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
    { key: 'DELIVERED', label: 'Delivered' },
    { key: 'CANCELLED', label: 'Cancelled' },
    { key: 'REFUNDED', label: 'Refunded' },
  ];

  // TanStack Query to fetch orders reactive to selectedStatus
  protected readonly ordersQuery = injectQuery(() => ({
    queryKey: ['orders', this.selectedStatus()],
    queryFn: () => this.api.list({ status: this.selectedStatus(), size: 50 }),
  }));

  protected readonly ordersList = computed<Order[]>(() => {
    return this.ordersQuery.data()?.content ?? [];
  });

  // Table Column Definitions
  protected readonly columns: ColumnDef<StockFeatures, Order, any>[] = [
    {
      id: 'orderNumber',
      header: 'Order #',
      accessorKey: 'orderNumber',
      cell: (info) => info.getValue(),
    },
    {
      id: 'customerName',
      header: 'Customer',
      accessorKey: 'customerName',
      cell: (info) => {
        const row = info.row.original;
        return `${row.customerName} (${row.customerPhone})`;
      },
    },
    {
      id: 'deliveryAddress',
      header: 'Delivery Address',
      accessorKey: 'deliveryAddress',
      cell: (info) => info.getValue(),
    },
    {
      id: 'totalAmount',
      header: 'Amount',
      accessorKey: 'totalAmount',
      cell: (info) => `$${Number(info.getValue()).toFixed(2)}`,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: (info) => info.getValue(),
    },
    {
      id: 'createdAt',
      header: 'Created At',
      accessorKey: 'createdAt',
      cell: (info) => {
        const val = info.getValue() as string;
        try {
          return new Date(val).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          return val;
        }
      },
    },
  ];

  onStatusTabSelected(status: OrderStatus | 'ALL'): void {
    this.selectedStatus.set(status);
  }

  onOrderSelect(order: Order): void {
    this.selectedOrder.set(order);
  }

  closeDrawer(): void {
    this.selectedOrder.set(null);
  }

  onOrderStatusUpdated(event: { id: string; status: OrderStatus }): void {
    const current = this.selectedOrder();
    if (current && current.id === event.id) {
      this.selectedOrder.set({
        ...current,
        status: event.status,
      });
    }
  }

  refresh(): void {
    this.qc.invalidateQueries({ queryKey: ['orders'] });
  }
}
