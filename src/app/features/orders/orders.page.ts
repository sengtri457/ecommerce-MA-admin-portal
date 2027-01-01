import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { AnalyticsApi } from '../../api/analytics.api';
import { OrdersApi } from '../../api/orders.api';
import { PaymentsApi } from '../../api/payments.api';
import {

  OrderDetail,
  OrderStatus,
  OrderSummary,
  formatOrderCurrency,
  formatOrderPaymentMethod,
  getPaymentWarnings,
} from '../../models/order';
import { paymentHeadline } from '../../models/payment';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';
import { OrderActionsComponent } from './order-actions.component';

interface StatusTab {
  key: OrderStatus | 'ALL';
  label: string;
}

function toIsoDayStart(dateInput: string): string | undefined {
  const trimmed = dateInput.trim();
  if (!trimmed) return undefined;
  return `${trimmed}T00:00:00Z`;
}

function toIsoDayEnd(dateInput: string): string | undefined {
  const trimmed = dateInput.trim();
  if (!trimmed) return undefined;
  return `${trimmed}T23:59:59.999Z`;
}

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    StatusBadgeComponent,
    OrderActionsComponent,
    CopyButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Orders</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Monitor order fulfillment, reconcile Bakong KHQR payments, and process status transitions.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="ordersQuery.isFetching()"
            data-testid="orders-refresh-btn"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <!-- Active Customer Filter Pill -->
      @if (customerIdFilter()) {
        <div
          class="px-4 py-2.5 bg-neutral-900 text-white rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
          data-testid="orders-customer-filter-banner"
        >
          <div class="flex items-center gap-2">
            <span class="font-semibold">Filtered by Customer ID:</span>
            <span class="font-mono text-neutral-200">{{ customerIdFilter() }}</span>
          </div>
          <button
            type="button"
            (click)="clearCustomerFilter()"
            data-testid="clear-customer-filter-btn"
            class="px-2.5 py-1 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-lg cursor-pointer transition-colors"
          >
            Clear Customer Filter
          </button>
        </div>
      }

      <!-- Status Filter Tabs with 365-Day Backend Counts -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-[11px] text-neutral-500">
          <span>Filter by order status</span>
          <span data-testid="orders-counts-scope">Badge counts: last 365 days</span>
        </div>
        <div class="border-b border-neutral-200">
          <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Order Status Tabs">
            @for (tab of statusTabs; track tab.key) {
              <button
                type="button"
                (click)="onStatusTabSelected(tab.key)"
                [attr.data-testid]="'order-status-tab-' + tab.key"
                class="whitespace-nowrap px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2"
                [class.border-neutral-900]="selectedStatus() === tab.key"
                [class.text-neutral-900]="selectedStatus() === tab.key"
                [class.border-transparent]="selectedStatus() !== tab.key"
                [class.text-neutral-500]="selectedStatus() !== tab.key"
                [class.hover:text-neutral-700]="selectedStatus() !== tab.key"
                [class.hover:border-neutral-300]="selectedStatus() !== tab.key"
              >
                <span>{{ tab.label }}</span>
                @if (statusCountFor(tab.key); as countLabel) {
                  <span
                    class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold"
                    [class.bg-neutral-900]="selectedStatus() === tab.key"
                    [class.text-white]="selectedStatus() === tab.key"
                    [class.bg-neutral-100]="selectedStatus() !== tab.key"
                    [class.text-neutral-600]="selectedStatus() !== tab.key"
                  >
                    {{ countLabel }}
                  </span>
                }
              </button>
            }
          </nav>
        </div>
      </div>

      <!-- Search & Date Range Filter Toolbar -->
      <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="relative lg:col-span-2">
          <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            [ngModel]="orderNumberInput()"
            (ngModelChange)="onOrderNumberInput($event)"
            placeholder="Search by order number (e.g. ORD-2026)..."
            aria-label="Search by order number"
            data-testid="orders-search-input"
            class="w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <input
          type="date"
          [ngModel]="createdFromInput()"
          (ngModelChange)="onCreatedFromChange($event)"
          aria-label="Created from date"
          data-testid="orders-created-from"
          class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
        />

        <input
          type="date"
          [ngModel]="createdToInput()"
          (ngModelChange)="onCreatedToChange($event)"
          aria-label="Created to date"
          data-testid="orders-created-to"
          class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
        />
      </div>

      <!-- Server-Paginated Orders Table -->
      <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        @if (ordersQuery.isLoading()) {
          <div class="p-6 space-y-3 animate-pulse" data-testid="orders-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (ordersQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="orders-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load orders</p>
            <p class="text-xs text-rose-700">{{ ordersErrorMessage() }}</p>
            <button
              type="button"
              (click)="ordersQuery.refetch()"
              data-testid="orders-retry-btn"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (ordersList().length === 0) {
          <div class="p-12 text-center text-neutral-500 space-y-3" data-testid="orders-empty">
            <p class="text-sm font-medium text-neutral-700">No orders found matching your filters.</p>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                data-testid="orders-reset-filters-btn"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
              >
                Reset Filters
              </button>
            }
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th scope="col" class="px-4 py-3">Order #</th>
                  <th scope="col" class="px-4 py-3">Payment Method</th>
                  <th scope="col" class="px-4 py-3">Items</th>
                  <th scope="col" class="px-4 py-3">Total</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3">Created At</th>
                  <th scope="col" class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (order of ordersList(); track order.orderId) {
                  <tr
                    (click)="onOrderSelect(order)"
                    class="hover:bg-neutral-50/80 transition-colors cursor-pointer"
                    [attr.data-testid]="'order-row-' + order.orderId"
                  >
                    <td class="px-4 py-3.5 whitespace-nowrap" (click)="$event.stopPropagation()">
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="onOrderSelect(order)"
                          class="font-mono font-semibold text-neutral-900 hover:underline cursor-pointer"
                        >
                          {{ order.orderNumber }}
                        </button>
                        <app-copy-button [text]="order.orderNumber" [iconOnly]="true" label="Order #" />
                      </div>
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap font-medium text-neutral-800">
                      {{ formatPaymentMethod(order.paymentMethod) }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap font-mono text-neutral-700">
                      {{ order.itemCount }} {{ order.itemCount === 1 ? 'item' : 'items' }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap font-mono font-semibold text-neutral-900">
                      {{ formatCurrency(order.totalAmount, order.currency) }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <app-status-badge [status]="order.status" size="sm" />
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap text-neutral-500">
                      {{ order.createdAt | date: 'medium' }}
                    </td>
                    <td class="px-4 py-3.5 text-right whitespace-nowrap" (click)="$event.stopPropagation()">
                      <button
                        type="button"
                        (click)="onOrderSelect(order)"
                        [attr.data-testid]="'view-order-btn-' + order.orderId"
                        class="px-2.5 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer transition-colors"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Server Pagination Footer -->
          <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="orders-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} orders)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || ordersQuery.isFetching()"
                data-testid="orders-prev-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || ordersQuery.isFetching()"
                data-testid="orders-next-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Order Detail Drawer (Loaded via GET /api/v1/admin/orders/{orderId}) -->
      @if (selectedOrderId() !== null) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          (click)="closeDrawer()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-title"
          data-testid="order-detail-drawer"
        >
          <div
            class="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200"
            (click)="$event.stopPropagation()"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
              <div class="min-w-0">
                @if (selectedOrderHeader(); as header) {
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 id="drawer-title" class="text-base font-bold text-neutral-900 flex items-center gap-1.5">
                      <span>Order {{ header.orderNumber }}</span>
                      <app-copy-button [text]="header.orderNumber" [iconOnly]="true" label="Order #" />
                    </h2>
                    <app-status-badge [status]="header.status" size="sm" />
                  </div>
                  <p class="text-xs text-neutral-500 mt-1">
                    Placed on {{ header.createdAt | date: 'medium' }}
                  </p>
                } @else {
                  <h2 id="drawer-title" class="text-base font-bold text-neutral-900">
                    Order Details
                  </h2>
                }
              </div>

              <button
                type="button"
                (click)="closeDrawer()"
                class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Close drawer"
                data-testid="close-order-drawer-btn"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="flex-1 overflow-y-auto p-6 space-y-6">
              @if (detailQuery.isLoading()) {
                <div class="space-y-4 animate-pulse" data-testid="order-detail-loading">
                  <div class="h-24 bg-neutral-100 rounded-xl"></div>
                  <div class="h-28 bg-neutral-100 rounded-xl"></div>
                  <div class="h-36 bg-neutral-100 rounded-xl"></div>
                </div>
              } @else if (detailQuery.isError()) {
                <div class="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3" data-testid="order-detail-error">
                  <p class="text-xs font-semibold text-rose-900">Failed to load order details.</p>
                  <p class="text-xs text-rose-700">{{ detailErrorMessage() }}</p>
                  <button
                    type="button"
                    (click)="detailQuery.refetch()"
                    class="px-3.5 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              } @else if (detailQuery.data(); as detail) {
                @for (warning of paymentWarnings(); track warning.kind) {
                  <div
                    role="alert"
                    [attr.data-testid]="'payment-warning-' + warning.kind"
                    class="p-4 rounded-xl border text-sm space-y-1"
                    [class]="warning.kind === 'refund' ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-amber-50 border-amber-300 text-amber-900'"
                  >
                    <p class="font-semibold">{{ warning.text }}</p>
                    @if (warning.kind === 'refund') {
                      <p class="text-xs">Send the money back yourself. The portal cannot do it.</p>
                      @if (warning.transactionId) {
                        <div class="flex items-center gap-2 text-xs min-w-0">
                          <span class="shrink-0">KHQR transaction</span>
                          <app-copy-button [text]="warning.transactionId" label="KHQR transaction" />
                        </div>
                      }
                    }
                  </div>
                }

                <!-- Fulfillment & Payment Actions -->
                <div class="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
                  <span class="text-xs font-semibold text-neutral-600 uppercase tracking-wider block">
                    Fulfillment &amp; Payment Actions
                  </span>
                  <app-order-actions
                    [order]="detail"
                    [payment]="paymentQuery.data() ?? null"
                    (orderUpdated)="onOrderDetailUpdated($event)"
                  />
                </div>

                <!-- Payment status -->
                <div class="p-4 border border-neutral-200 rounded-xl space-y-1.5 text-xs" data-testid="order-payment">
                  <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                    Payment
                  </span>
                  @if (paymentQuery.isLoading()) {
                    <p class="text-neutral-500">Loading payment...</p>
                  } @else if (paymentQuery.isError()) {
                    <div class="flex items-center justify-between gap-2 text-rose-700">
                      <span>Could not load the payment.</span>
                      <button type="button" (click)="paymentQuery.refetch()" class="font-semibold underline cursor-pointer">
                        Retry
                      </button>
                    </div>
                  } @else {
                    <p class="text-sm font-semibold text-neutral-900">
                      {{ paymentHeadline(detail, paymentQuery.data() ?? null) }}
                    </p>
                    @if (paymentQuery.data(); as payment) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Amount</span>
                        <span class="font-mono text-neutral-900">{{ formatCurrency(payment.amount, payment.currency) }} ({{ payment.currency }})</span>
                      </div>
                      @if (payment.providerTransactionId) {
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-neutral-500 shrink-0">Bank transaction</span>
                          <app-copy-button [text]="payment.providerTransactionId" label="Transaction" />
                        </div>
                      }
                      @if (payment.verifiedAt) {
                        <div class="flex justify-between gap-2">
                          <span class="text-neutral-500">Paid at</span>
                          <span class="font-mono text-neutral-900">{{ payment.verifiedAt | date: 'medium' }}</span>
                        </div>
                      }
                      @if (payment.failureReason) {
                        <div class="flex justify-between gap-2">
                          <span class="text-neutral-500 shrink-0">Failure reason</span>
                          <span class="text-rose-700 text-right">{{ payment.failureReason }}</span>
                        </div>
                      }
                    }
                  }
                </div>

                <!-- Shipping Address & Payment Metadata -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="p-4 border border-neutral-200 rounded-xl space-y-1.5" data-testid="order-detail-shipping">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Shipping Address
                    </span>
                    @if (detail.shippingAddress; as addr) {
                      <p class="text-sm font-semibold text-neutral-900">{{ addr.recipientName }}</p>
                      <p class="text-xs text-neutral-600 font-mono">{{ addr.recipientPhone }}</p>
                      <p class="text-xs text-neutral-700 leading-relaxed pt-1">
                        {{ addr.street }}, {{ addr.city }}, {{ addr.country }}
                      </p>
                    } @else {
                      <p class="text-xs text-neutral-500">No shipping address recorded.</p>
                    }
                  </div>

                  <div class="p-4 border border-neutral-200 rounded-xl space-y-1.5 text-xs" data-testid="order-detail-payment-meta">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Payment &amp; Fulfillment Info
                    </span>
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Method</span>
                      <span class="font-semibold text-neutral-900">{{ formatPaymentMethod(detail.paymentMethod) }}</span>
                    </div>
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Currency</span>
                      <span class="font-mono font-medium text-neutral-900">{{ detail.currency }}</span>
                    </div>
                    @if (detail.paymentTransactionId) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500">Transaction ID</span>
                        <app-copy-button [text]="detail.paymentTransactionId" label="TX" />
                      </div>
                    }
                    @if (detail.paymentExpiresAt && detail.status === 'PAYMENT_PENDING') {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Payment Expires</span>
                        <span class="font-mono text-amber-700">{{ detail.paymentExpiresAt | date: 'short' }}</span>
                      </div>
                    }
                    @if (detail.estimatedShipDate) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Est. Ship Date</span>
                        <span class="font-mono text-neutral-800">{{ detail.estimatedShipDate }}</span>
                      </div>
                    }
                    @if (detail.refundEligibleUntil) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Refund Eligible Until</span>
                        <span class="font-mono text-neutral-800">{{ detail.refundEligibleUntil | date: 'mediumDate' }}</span>
                      </div>
                    }
                  </div>
                </div>

                @if (detail.notes) {
                  <div class="p-3.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs">
                    <span class="font-semibold text-neutral-700 block mb-1">Order Notes</span>
                    <p class="text-neutral-600">{{ detail.notes }}</p>
                  </div>
                }

                <!-- Order Items Breakdown -->
                <div class="space-y-3" data-testid="order-detail-items">
                  <h3 class="text-xs font-semibold text-neutral-900 uppercase tracking-wider">
                    Order Items ({{ detail.items.length }})
                  </h3>
                  <div class="border border-neutral-200 rounded-xl divide-y divide-neutral-100 overflow-hidden">
                    @for (item of detail.items; track item.variantId + ':' + item.sku) {
                      <div class="p-3.5 flex items-center justify-between gap-3 text-xs hover:bg-neutral-50/50 transition-colors">
                        <div class="flex items-center gap-3 min-w-0">
                          @if (item.imageUrl) {
                            <img
                              [src]="item.imageUrl"
                              [alt]="item.title"
                              class="w-10 h-10 rounded-lg object-cover border border-neutral-200 shrink-0"
                            />
                          } @else {
                            <div class="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center font-bold text-neutral-600 text-[10px] shrink-0">
                              {{ item.quantity }}x
                            </div>
                          }
                          <div class="min-w-0">
                            <p class="font-semibold text-neutral-900 truncate">{{ item.title }}</p>
                            <p class="text-neutral-500 text-[11px]">
                              {{ item.colorName }} &bull; Size {{ item.size }} &bull; Qty {{ item.quantity }}
                            </p>
                            <p class="text-neutral-400 font-mono text-[10px]">{{ item.sku }}</p>
                          </div>
                        </div>
                        <div class="text-right font-mono shrink-0">
                          <div class="font-semibold text-neutral-900">
                            {{ formatCurrency(item.lineTotal, detail.currency) }}
                          </div>
                          <div class="text-[10px] text-neutral-500">
                            {{ formatCurrency(item.unitPrice, detail.currency) }} each
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                </div>

                <!-- Real Payment Breakdown -->
                <div class="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2 text-xs" data-testid="order-detail-totals">
                  <div class="flex justify-between text-neutral-600">
                    <span>Payment Method</span>
                    <span class="font-medium text-neutral-900">{{ formatPaymentMethod(detail.paymentMethod) }}</span>
                  </div>
                  <div class="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span class="font-mono text-neutral-900">{{ formatCurrency(detail.subtotal, detail.currency) }}</span>
                  </div>
                  @if (detail.discountAmount > 0) {
                    <div class="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span class="font-mono">-{{ formatCurrency(detail.discountAmount, detail.currency) }}</span>
                    </div>
                  }
                  <div class="flex justify-between text-neutral-600">
                    <span>Shipping Fee</span>
                    <span class="font-mono text-neutral-900">{{ formatCurrency(detail.shippingFee, detail.currency) }}</span>
                  </div>
                  <div class="pt-2 border-t border-neutral-200 flex justify-between font-bold text-sm text-neutral-900">
                    <span>Total Amount</span>
                    <span class="font-mono">{{ formatCurrency(detail.totalAmount, detail.currency) }}</span>
                  </div>
                </div>

                <!-- Status History Timeline -->
                <div class="space-y-3" data-testid="order-detail-history">
                  <h3 class="text-xs font-semibold text-neutral-900 uppercase tracking-wider">
                    Status History ({{ detail.statusHistory.length }})
                  </h3>
                  @if (detail.statusHistory.length === 0) {
                    <p class="text-xs text-neutral-500">No status history recorded.</p>
                  } @else {
                    <ol class="border border-neutral-200 rounded-xl divide-y divide-neutral-100 overflow-hidden">
                      @for (entry of detail.statusHistory; track entry.id) {
                        <li class="p-3.5 text-xs space-y-1">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-semibold text-neutral-900 font-mono">
                              @if (entry.fromStatus === entry.toStatus) {
                                Note
                              } @else if (entry.fromStatus) {
                                {{ entry.fromStatus }} &rarr; {{ entry.toStatus }}
                              } @else {
                                {{ entry.toStatus }}
                              }
                            </span>
                            <span class="text-[11px] text-neutral-500">
                              {{ entry.changedAt | date: 'medium' }}
                            </span>
                          </div>
                          @if (entry.note) {
                            <p class="text-neutral-600">{{ entry.note }}</p>
                          }
                        </li>
                      }
                    </ol>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class OrdersPage {
  private readonly api = inject(OrdersApi);
  private readonly paymentsApi = inject(PaymentsApi);
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;
  protected readonly formatCurrency = formatOrderCurrency;
  protected readonly formatPaymentMethod = formatOrderPaymentMethod;
  protected readonly paymentHeadline = paymentHeadline;

  readonly selectedStatus = signal<OrderStatus | 'ALL'>('ALL');
  readonly orderNumberInput = signal<string>('');
  readonly debouncedOrderNumber = toDebouncedSignal(this.orderNumberInput, 300);
  readonly createdFromInput = signal<string>('');
  readonly createdToInput = signal<string>('');
  readonly customerIdFilter = signal<string | null>(null);
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  protected readonly selectedOrderId = signal<string | null>(null);
  protected readonly selectedOrderSummary = signal<OrderSummary | null>(null);

  protected readonly statusTabs: readonly StatusTab[] = [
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

  // 365-day counts from verified backend analytics endpoint (replaces legacy size: 100 fetch)
  protected readonly statusCountsQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'sales', '365d'],
    staleTime: 60_000,
    queryFn: () => this.analyticsApi.getSalesAnalytics('365d'),
  }));

  protected readonly ordersQuery = injectQuery(() => {
    const status = this.selectedStatus();
    const orderNumber = this.debouncedOrderNumber().trim();
    const createdFrom = toIsoDayStart(this.createdFromInput());
    const createdTo = toIsoDayEnd(this.createdToInput());
    const customerId = this.customerIdFilter();
    const page = this.pageIndex();

    return {
      queryKey: [
        'orders',
        {
          status,
          orderNumber,
          createdFrom: createdFrom ?? null,
          createdTo: createdTo ?? null,
          customerId,
          page,
          size: this.pageSize,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.api.list(
          {
            status,
            orderNumber: orderNumber || undefined,
            createdFrom,
            createdTo,
            customerId: customerId || undefined,
            page,
            size: this.pageSize,
            sort: 'createdAt,desc',
          },
          abortSignal,
        ),
    };
  });

  protected readonly detailQuery = injectQuery(() => {
    const orderId = this.selectedOrderId();
    return {
      queryKey: ['orders', orderId],
      queryFn: ({ signal: abortSignal }) => this.api.getById(orderId!, abortSignal),
      enabled: orderId !== null,
    };
  });

  protected readonly paymentQuery = injectQuery(() => {
    const orderId = this.selectedOrderId();
    return {
      queryKey: ['admin', 'payments', 'order', orderId],
      queryFn: ({ signal: abortSignal }) => this.paymentsApi.get(orderId!, abortSignal),
      enabled: orderId !== null,
    };
  });

  protected readonly paymentWarnings = computed(() => {
    const order = this.detailQuery.data();
    return order ? getPaymentWarnings(order, this.paymentQuery.data()) : [];
  });

  protected readonly ordersList = computed<OrderSummary[]>(
    () => this.ordersQuery.data()?.content ?? [],
  );
  protected readonly totalElements = computed<number>(
    () => this.ordersQuery.data()?.totalElements ?? 0,
  );
  protected readonly totalPages = computed<number>(
    () => this.ordersQuery.data()?.totalPages ?? 0,
  );

  protected readonly selectedOrderHeader = computed<
    Pick<OrderSummary, 'orderNumber' | 'status' | 'createdAt'> | null
  >(() => this.detailQuery.data() ?? this.selectedOrderSummary());

  protected readonly hasActiveFilters = computed<boolean>(
    () =>
      this.selectedStatus() !== 'ALL' ||
      this.orderNumberInput().trim().length > 0 ||
      this.createdFromInput().trim().length > 0 ||
      this.createdToInput().trim().length > 0 ||
      this.customerIdFilter() !== null,
  );

  protected readonly ordersErrorMessage = computed<string>(() => {
    const err = this.ordersQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch orders.';
  });

  protected readonly detailErrorMessage = computed<string>(() => {
    const err = this.detailQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch order details.';
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const customerId = params.get('customerId')?.trim() || null;
      if (customerId !== this.customerIdFilter()) {
        this.customerIdFilter.set(customerId);
        this.pageIndex.set(0);
      }

      const orderId = params.get('orderId')?.trim() || null;
      if (orderId && orderId !== this.selectedOrderId()) {
        this.selectedOrderId.set(orderId);
      }
    });

    effect(() => {
      this.debouncedOrderNumber();
      this.pageIndex.set(0);
    });
  }

  statusCountFor(key: OrderStatus | 'ALL'): string | null {
    const data = this.statusCountsQuery.data();
    if (!data) return null;
    if (key === 'ALL') {
      return String(data.totalOrders ?? 0);
    }
    const counts = data.orderStatusCounts;
    if (!counts || !(key in counts)) return null;
    return String(counts[key] ?? 0);
  }

  onStatusTabSelected(status: OrderStatus | 'ALL'): void {
    this.selectedStatus.set(status);
    this.pageIndex.set(0);
  }

  onOrderNumberInput(value: string): void {
    this.orderNumberInput.set(value);
  }

  onCreatedFromChange(value: string): void {
    this.createdFromInput.set(value);
    this.pageIndex.set(0);
  }

  onCreatedToChange(value: string): void {
    this.createdToInput.set(value);
    this.pageIndex.set(0);
  }

  clearCustomerFilter(): void {
    this.customerIdFilter.set(null);
    this.pageIndex.set(0);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { customerId: null },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    this.selectedStatus.set('ALL');
    this.orderNumberInput.set('');
    this.createdFromInput.set('');
    this.createdToInput.set('');
    if (this.customerIdFilter() !== null) {
      this.clearCustomerFilter();
    } else {
      this.pageIndex.set(0);
    }
  }

  prevPage(): void {
    if (this.pageIndex() > 0) {
      this.pageIndex.update((p) => p - 1);
    }
  }

  nextPage(): void {
    if (this.pageIndex() + 1 < this.totalPages()) {
      this.pageIndex.update((p) => p + 1);
    }
  }

  onOrderSelect(order: OrderSummary): void {
    this.selectedOrderSummary.set(order);
    this.selectedOrderId.set(order.orderId);
  }

  closeDrawer(): void {
    this.selectedOrderId.set(null);
    this.selectedOrderSummary.set(null);
    if (this.route.snapshot.queryParamMap.has('orderId')) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { orderId: null },
        queryParamsHandling: 'merge',
      });
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedOrderId() !== null) {
      this.closeDrawer();
    }
  }

  onOrderDetailUpdated(updated: OrderDetail): void {
    this.qc.setQueryData(['orders', updated.orderId], updated);
  }


  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['orders'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics'] });
    this.toast.info('Orders pipeline refreshed.');
  }
}
