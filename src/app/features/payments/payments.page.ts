import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { PaymentsApi } from '../../api/payments.api';
import { isApiError } from '../../core/http/api-response.model';
import {
  AdminPaymentDetail,
  AdminPaymentSummary,
  PaymentStatus,
  canReconcilePayment,
  formatPaymentAmount,
  formatPaymentProvider,
  formatRedactedMetadata,
  isBakongPayment,
} from '../../models/payment';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';

interface PaymentStatusTab {
  key: PaymentStatus | 'ALL';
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
  selector: 'app-payments-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    StatusBadgeComponent,
    CopyButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Payments Ledger</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Audit payment transactions, inspect Bakong KHQR verification history, and reconcile pending orders.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="paymentsQuery.isFetching()"
            data-testid="payments-refresh-btn"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <!-- Active Order ID Filter Banner -->
      @if (orderIdFilter()) {
        <div
          class="px-4 py-2.5 bg-neutral-900 text-white rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
          data-testid="payments-order-filter-banner"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-semibold shrink-0">Filtered by Order ID:</span>
            <span class="font-mono text-neutral-200 truncate">{{ orderIdFilter() }}</span>
          </div>
          <button
            type="button"
            (click)="clearOrderIdFilter()"
            data-testid="clear-order-filter-btn"
            class="px-2.5 py-1 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-lg cursor-pointer transition-colors"
          >
            Clear Order Filter
          </button>
        </div>
      }

      <!-- Payment Status Filter Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Payment Status Tabs">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onStatusTabSelected(tab.key)"
              [attr.data-testid]="'payment-status-tab-' + tab.key"
              [attr.aria-pressed]="selectedStatus() === tab.key"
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

      <!-- Search, Currency & Date Range Filter Toolbar -->
      <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div class="lg:col-span-2">
          <label for="payments-order-search" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Order Number
          </label>
          <div class="relative">
            <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              id="payments-order-search"
              type="text"
              [ngModel]="orderNumberInput()"
              (ngModelChange)="onOrderNumberInput($event)"
              placeholder="Search by order number (e.g. ORD-2026)..."
              data-testid="payments-search-input"
              class="w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
          </div>
        </div>

        <div>
          <label for="payments-currency-filter" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Currency
          </label>
          <select
            id="payments-currency-filter"
            [ngModel]="selectedCurrency()"
            (ngModelChange)="onCurrencyChange($event)"
            data-testid="payments-currency-select"
            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900"
          >
            <option value="ALL">All Currencies</option>
            <option value="USD">USD</option>
            <option value="KHR">KHR</option>
          </select>
        </div>

        <div>
          <label for="payments-created-from" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Created From
          </label>
          <input
            id="payments-created-from"
            type="date"
            [ngModel]="createdFromInput()"
            (ngModelChange)="onCreatedFromChange($event)"
            data-testid="payments-created-from"
            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <div>
          <label for="payments-created-to" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Created To
          </label>
          <input
            id="payments-created-to"
            type="date"
            [ngModel]="createdToInput()"
            (ngModelChange)="onCreatedToChange($event)"
            data-testid="payments-created-to"
            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>
      </div>

      <!-- Server-Paginated Payments Table -->
      <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        @if (paymentsQuery.isLoading()) {
          <div class="p-6 space-y-3 animate-pulse" data-testid="payments-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (paymentsQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="payments-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load payment ledger</p>
            <p class="text-xs text-rose-700">{{ paymentsErrorMessage() }}</p>
            <button
              type="button"
              (click)="paymentsQuery.refetch()"
              data-testid="payments-retry-btn"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (paymentsList().length === 0) {
          <div class="p-12 text-center text-neutral-500 space-y-3" data-testid="payments-empty">
            <p class="text-sm font-medium text-neutral-700">No payments found matching your filters.</p>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                data-testid="payments-reset-filters-btn"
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
                  <th scope="col" class="px-4 py-3">Provider</th>
                  <th scope="col" class="px-4 py-3">Amount</th>
                  <th scope="col" class="px-4 py-3">Payment Status</th>
                  <th scope="col" class="px-4 py-3">Order Status</th>
                  <th scope="col" class="px-4 py-3">Reference</th>
                  <th scope="col" class="px-4 py-3">Created At</th>
                  <th scope="col" class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (payment of paymentsList(); track payment.paymentId) {
                  <tr
                    class="hover:bg-neutral-50/80 transition-colors"
                    [attr.data-testid]="'payment-row-' + payment.paymentId"
                  >
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="onPaymentSelect(payment)"
                          class="font-mono font-semibold text-neutral-900 hover:underline cursor-pointer"
                        >
                          {{ payment.orderNumber }}
                        </button>
                        <app-copy-button [text]="payment.orderNumber" [iconOnly]="true" label="Order #" />
                      </div>
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap font-medium text-neutral-800">
                      {{ formatProvider(payment.provider) }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap font-mono font-semibold text-neutral-900">
                      {{ formatAmount(payment.amount, payment.currency) }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <app-status-badge [status]="payment.paymentStatus" size="sm" />
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <app-status-badge [status]="payment.orderStatus" size="sm" />
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap">
                      @if (payment.providerTransactionId) {
                        <div class="flex items-center gap-1">
                          <span class="font-mono text-neutral-800" [title]="payment.providerTransactionId">
                            {{ payment.providerTransactionId.length > 12 ? payment.providerTransactionId.slice(0, 12) + '...' : payment.providerTransactionId }}
                          </span>
                          <app-copy-button [text]="payment.providerTransactionId" [iconOnly]="true" label="TX ID" />
                        </div>
                      } @else if (payment.md5) {
                        <div class="flex items-center gap-1">
                          <span class="font-mono text-neutral-500" [title]="payment.md5">
                            MD5: {{ payment.md5.slice(0, 8) }}...
                          </span>
                          <app-copy-button [text]="payment.md5" [iconOnly]="true" label="MD5" />
                        </div>
                      } @else {
                        <span class="text-neutral-400">None</span>
                      }
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap text-neutral-500">
                      {{ payment.createdAt | date: 'short' }}
                    </td>
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="onPaymentSelect(payment)"
                        [attr.data-testid]="'inspect-payment-btn-' + payment.paymentId"
                        class="px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Server Pagination Footer -->
          <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="payments-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} payments)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || paymentsQuery.isFetching()"
                data-testid="payments-prev-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || paymentsQuery.isFetching()"
                data-testid="payments-next-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Payment Detail Drawer (Loaded via GET /api/v1/admin/payments/{orderId}) -->
      @if (selectedOrderId() !== null) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          (click)="closeDrawer()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-drawer-title"
          data-testid="payment-detail-drawer"
        >
          <div
            class="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col"
            (click)="$event.stopPropagation()"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-start justify-between gap-3 bg-neutral-50/50">
              <div class="min-w-0">
                @if (selectedPaymentHeader(); as header) {
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 id="payment-drawer-title" class="text-base font-bold text-neutral-900 flex items-center gap-1.5">
                      <span>Payment {{ header.orderNumber }}</span>
                      <app-copy-button [text]="header.orderNumber" [iconOnly]="true" label="Order #" />
                    </h2>
                    <app-status-badge [status]="header.paymentStatus" size="sm" />
                  </div>
                  <div class="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-neutral-500">
                    <span>Created {{ header.createdAt | date: 'medium' }}</span>
                    <a
                      [routerLink]="['/orders']"
                      [queryParams]="{ orderId: header.orderId }"
                      data-testid="open-related-order-link"
                      class="font-semibold text-[#944434] hover:underline cursor-pointer"
                    >
                      Open Order Pipeline
                    </a>
                  </div>
                } @else {
                  <h2 id="payment-drawer-title" class="text-base font-bold text-neutral-900">
                    Payment Details
                  </h2>
                }
              </div>

              <button
                type="button"
                (click)="closeDrawer()"
                class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Close payment drawer"
                data-testid="close-payment-drawer-btn"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="flex-1 overflow-y-auto p-6 space-y-6">
              @if (detailQuery.isLoading()) {
                <div class="space-y-4 animate-pulse" data-testid="payment-detail-loading">
                  <div class="h-24 bg-neutral-100 rounded-xl"></div>
                  <div class="h-32 bg-neutral-100 rounded-xl"></div>
                  <div class="h-40 bg-neutral-100 rounded-xl"></div>
                </div>
              } @else if (detailQuery.isError()) {
                <div class="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3" data-testid="payment-detail-error">
                  <p class="text-xs font-semibold text-rose-900">Failed to load payment details.</p>
                  <p class="text-xs text-rose-700">{{ detailErrorMessage() }}</p>
                  <button
                    type="button"
                    (click)="detailQuery.refetch()"
                    data-testid="payment-detail-retry-btn"
                    class="px-3.5 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              } @else if (detailQuery.data(); as detail) {
                <!-- Reconciliation Action Box -->
                <div class="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-3" data-testid="payment-reconcile-section">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Bakong KHQR Reconciliation
                    </span>
                    <app-status-badge [status]="detail.orderStatus" size="sm" />
                  </div>

                  @if (canReconcile(detail)) {
                    @if (detail.orderStatus === 'CANCELLED') {
                      <p class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                        This order is already cancelled. If reconciliation confirms the customer paid an earlier QR, the order will stay cancelled and require a manual refund.
                      </p>
                    } @else {
                      <p class="text-xs text-neutral-600">
                        Query Bakong Open API using every QR hash generated for this order to verify settlement and mark the order paid.
                      </p>
                    }

                    <button
                      type="button"
                      (click)="onReconcile(detail)"
                      [disabled]="reconcileMutation.isPending()"
                      data-testid="reconcile-payment-btn"
                      class="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#944434] text-white hover:bg-[#7d382b] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      @if (reconcileMutation.isPending()) {
                        <span>Reconciling with Bakong...</span>
                      } @else {
                        <span>Reconcile with Bakong KHQR</span>
                      }
                    </button>
                  } @else if (detail.paymentStatus === 'PAID') {
                    <p class="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5" data-testid="payment-already-paid-note">
                      Payment is verified and settled
                      @if (detail.verifiedAt) {
                        on {{ detail.verifiedAt | date: 'medium' }}
                      }.
                    </p>
                  } @else if (!isBakong(detail.provider)) {
                    <p class="text-xs text-neutral-600" data-testid="payment-non-bakong-note">
                      Cash on Delivery payments are settled automatically when the order is confirmed delivered.
                    </p>
                  } @else {
                    <p class="text-xs text-neutral-600" data-testid="payment-ineligible-note">
                      Reconciliation is only available when the order is in Payment Pending or Cancelled state.
                    </p>
                  }
                </div>

                <!-- Failure Reason Alert -->
                @if (detail.failureReason) {
                  <div class="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-1 text-xs" data-testid="payment-failure-reason">
                    <span class="font-semibold text-rose-900 block">Failure / Expiry Reason</span>
                    <p class="text-rose-800">{{ detail.failureReason }}</p>
                    @if (detail.failedAt) {
                      <p class="text-[11px] text-rose-600">Recorded at {{ detail.failedAt | date: 'medium' }}</p>
                    }
                  </div>
                }

                <!-- Transaction Metadata Cards -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="p-4 border border-neutral-200 rounded-xl space-y-2 text-xs" data-testid="payment-detail-amounts">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Amount &amp; Provider
                    </span>
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Amount</span>
                      <span class="font-mono font-bold text-neutral-900">
                        {{ formatAmount(detail.amount, detail.currency) }}
                      </span>
                    </div>
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Currency</span>
                      <span class="font-mono font-medium text-neutral-900">{{ detail.currency }}</span>
                    </div>
                    @if (detail.exchangeRate !== null && detail.exchangeRate !== undefined) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Exchange Rate</span>
                        <span class="font-mono text-neutral-800">{{ detail.exchangeRate | number: '1.0-2' }} KHR/USD</span>
                      </div>
                    }
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Provider</span>
                      <span class="font-semibold text-neutral-900">{{ formatProvider(detail.provider) }}</span>
                    </div>
                    @if (detail.merchantAccountId) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500 shrink-0">Merchant Account</span>
                        <span class="font-mono text-neutral-800 truncate" [title]="detail.merchantAccountId">
                          {{ detail.merchantAccountId }}
                        </span>
                      </div>
                    }
                    @if (detail.billNumber) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Bill Number</span>
                        <span class="font-mono text-neutral-800">{{ detail.billNumber }}</span>
                      </div>
                    }
                  </div>

                  <div class="p-4 border border-neutral-200 rounded-xl space-y-2 text-xs" data-testid="payment-detail-identifiers">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Identifiers &amp; Timestamps
                    </span>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-neutral-500 shrink-0">Payment ID</span>
                      <div class="flex items-center gap-1 min-w-0">
                        <span class="font-mono text-neutral-800 truncate max-w-[140px]" [title]="detail.paymentId">
                          {{ detail.paymentId }}
                        </span>
                        <app-copy-button [text]="detail.paymentId" [iconOnly]="true" label="Payment ID" />
                      </div>
                    </div>
                    @if (detail.providerTransactionId) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500 shrink-0">Provider TX ID</span>
                        <div class="flex items-center gap-1 min-w-0">
                          <span class="font-mono text-neutral-800 truncate max-w-[140px]" [title]="detail.providerTransactionId">
                            {{ detail.providerTransactionId }}
                          </span>
                          <app-copy-button [text]="detail.providerTransactionId" [iconOnly]="true" label="TX ID" />
                        </div>
                      </div>
                    }
                    @if (detail.md5) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500 shrink-0">KHQR MD5</span>
                        <div class="flex items-center gap-1 min-w-0">
                          <span class="font-mono text-neutral-800 truncate max-w-[140px]" [title]="detail.md5">
                            {{ detail.md5 }}
                          </span>
                          <app-copy-button [text]="detail.md5" [iconOnly]="true" label="MD5" />
                        </div>
                      </div>
                    }
                    @if (detail.expiresAt) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Expires At</span>
                        <span class="font-mono text-neutral-800">{{ detail.expiresAt | date: 'short' }}</span>
                      </div>
                    }
                    @if (detail.verifiedAt) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Verified At</span>
                        <span class="font-mono text-emerald-700">{{ detail.verifiedAt | date: 'short' }}</span>
                      </div>
                    }
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Updated At</span>
                      <span class="font-mono text-neutral-800">{{ detail.updatedAt | date: 'short' }}</span>
                    </div>
                  </div>
                </div>

                <!-- Redacted Provider Metadata -->
                @if (formattedMetadata(); as metadata) {
                  <details class="border border-neutral-200 rounded-xl overflow-hidden" data-testid="payment-redacted-metadata">
                    <summary class="px-4 py-3 bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer hover:bg-neutral-100 transition-colors">
                      Redacted Provider Metadata
                    </summary>
                    <pre class="p-4 text-[11px] font-mono text-neutral-700 bg-white overflow-x-auto leading-relaxed">{{ metadata }}</pre>
                  </details>
                }

                <!-- Payment Status History Timeline -->
                <div class="space-y-3" data-testid="payment-detail-history">
                  <h3 class="text-xs font-semibold text-neutral-900 uppercase tracking-wider">
                    Payment Status History ({{ detail.statusHistory?.length ?? 0 }})
                  </h3>
                  @if (!detail.statusHistory || detail.statusHistory.length === 0) {
                    <p class="text-xs text-neutral-500">No payment status history recorded.</p>
                  } @else {
                    <ol class="border border-neutral-200 rounded-xl divide-y divide-neutral-100 overflow-hidden">
                      @for (entry of detail.statusHistory; track entry.id) {
                        <li class="p-3.5 text-xs space-y-1">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-2">
                              <span class="font-semibold text-neutral-900 font-mono">
                                @if (entry.fromStatus) {
                                  {{ entry.fromStatus }} &rarr; {{ entry.toStatus }}
                                } @else {
                                  {{ entry.toStatus }}
                                }
                              </span>
                              @if (entry.source) {
                                <span class="px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                                  {{ entry.source }}
                                </span>
                              }
                            </div>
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
export class PaymentsPage {
  private readonly api = inject(PaymentsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly qc = injectQueryClient();
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;
  protected readonly formatAmount = formatPaymentAmount;
  protected readonly formatProvider = formatPaymentProvider;
  protected readonly canReconcile = canReconcilePayment;
  protected readonly isBakong = isBakongPayment;

  readonly selectedStatus = signal<PaymentStatus | 'ALL'>('ALL');
  readonly orderNumberInput = signal<string>('');
  readonly debouncedOrderNumber = toDebouncedSignal(this.orderNumberInput, 300);
  readonly selectedCurrency = signal<string>('ALL');
  readonly createdFromInput = signal<string>('');
  readonly createdToInput = signal<string>('');
  readonly orderIdFilter = signal<string | null>(null);
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  protected readonly selectedOrderId = signal<string | null>(null);
  protected readonly selectedPaymentSummary = signal<AdminPaymentSummary | null>(null);

  protected readonly statusTabs: readonly PaymentStatusTab[] = [
    { key: 'ALL', label: 'All Payments' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'PAID', label: 'Paid' },
    { key: 'FAILED', label: 'Failed' },
    { key: 'EXPIRED', label: 'Expired' },
    { key: 'REFUNDED', label: 'Refunded' },
  ];

  protected readonly paymentsQuery = injectQuery(() => {
    const status = this.selectedStatus();
    const orderNumber = this.debouncedOrderNumber().trim();
    const currency = this.selectedCurrency();
    const createdFrom = toIsoDayStart(this.createdFromInput());
    const createdTo = toIsoDayEnd(this.createdToInput());
    const orderId = this.orderIdFilter();
    const page = this.pageIndex();

    return {
      queryKey: [
        'admin',
        'payments',
        'list',
        {
          status,
          orderNumber,
          currency,
          createdFrom: createdFrom ?? null,
          createdTo: createdTo ?? null,
          orderId,
          page,
          size: this.pageSize,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.api.list(
          {
            status,
            orderNumber: orderNumber || undefined,
            currency: currency !== 'ALL' ? currency : undefined,
            createdFrom,
            createdTo,
            orderId: orderId || undefined,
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
      queryKey: ['admin', 'payments', 'detail', orderId],
      queryFn: ({ signal: abortSignal }) => this.api.getByOrderId(orderId!, abortSignal),
      enabled: orderId !== null,
    };
  });

  protected readonly reconcileMutation = injectMutation(() => ({
    mutationFn: (orderId: string) => this.api.reconcile(orderId),
    onSuccess: (updated: AdminPaymentDetail) => {
      this.qc.setQueryData(['admin', 'payments', 'detail', updated.orderId], updated);
      void this.qc.invalidateQueries({ queryKey: ['admin', 'payments', 'list'] });
      void this.qc.invalidateQueries({ queryKey: ['orders'] });
      void this.qc.invalidateQueries({ queryKey: ['orders', updated.orderId] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics'] });

      if (updated.paymentStatus === 'PAID' && updated.orderStatus === 'CANCELLED') {
        this.toast.warning(
          `Payment ${updated.orderNumber} is PAID, but the order was already cancelled. Issue a manual refund.`,
        );
      } else if (updated.paymentStatus === 'PAID') {
        this.toast.success(`Payment verified and order ${updated.orderNumber} marked PAID.`);
      } else {
        this.toast.info(
          `Reconciliation complete: payment status is ${updated.paymentStatus}.`,
        );
      }
    },
    onError: (err: unknown, orderId: string) => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'payments'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'payments', 'detail', orderId] });

      if (isApiError(err) && err.status === 503) {
        this.toast.warning(
          'Bakong KHQR service is unavailable or not configured on the backend (503).',
        );
        return;
      }

      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reconcile payment with Bakong KHQR.';
      this.toast.error(msg);
    },
  }));

  protected readonly paymentsList = computed<AdminPaymentSummary[]>(
    () => this.paymentsQuery.data()?.content ?? [],
  );
  protected readonly totalElements = computed<number>(
    () => this.paymentsQuery.data()?.totalElements ?? 0,
  );
  protected readonly totalPages = computed<number>(
    () => this.paymentsQuery.data()?.totalPages ?? 0,
  );

  protected readonly selectedPaymentHeader = computed<
    Pick<AdminPaymentSummary, 'orderId' | 'orderNumber' | 'paymentStatus' | 'createdAt'> | null
  >(() => this.detailQuery.data() ?? this.selectedPaymentSummary());

  protected readonly formattedMetadata = computed<string | null>(() =>
    formatRedactedMetadata(this.detailQuery.data()?.redactedProviderMetadata),
  );

  protected readonly hasActiveFilters = computed<boolean>(
    () =>
      this.selectedStatus() !== 'ALL' ||
      this.orderNumberInput().trim().length > 0 ||
      this.selectedCurrency() !== 'ALL' ||
      this.createdFromInput().trim().length > 0 ||
      this.createdToInput().trim().length > 0 ||
      this.orderIdFilter() !== null,
  );

  protected readonly paymentsErrorMessage = computed<string>(() => {
    const err = this.paymentsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch payments.';
  });

  protected readonly detailErrorMessage = computed<string>(() => {
    const err = this.detailQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch payment details.';
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const orderId = params.get('orderId')?.trim() || null;
      if (orderId !== this.orderIdFilter()) {
        this.orderIdFilter.set(orderId);
        this.pageIndex.set(0);
      }
      if (orderId && orderId !== this.selectedOrderId()) {
        this.selectedOrderId.set(orderId);
      }
    });

    effect(() => {
      this.debouncedOrderNumber();
      this.pageIndex.set(0);
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedOrderId() !== null) {
      this.closeDrawer();
    }
  }

  onStatusTabSelected(status: PaymentStatus | 'ALL'): void {
    this.selectedStatus.set(status);
    this.pageIndex.set(0);
  }

  onOrderNumberInput(value: string): void {
    this.orderNumberInput.set(value);
  }

  onCurrencyChange(value: string): void {
    this.selectedCurrency.set(value || 'ALL');
    this.pageIndex.set(0);
  }

  onCreatedFromChange(value: string): void {
    this.createdFromInput.set(value);
    this.pageIndex.set(0);
  }

  onCreatedToChange(value: string): void {
    this.createdToInput.set(value);
    this.pageIndex.set(0);
  }

  clearOrderIdFilter(): void {
    this.orderIdFilter.set(null);
    this.pageIndex.set(0);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { orderId: null },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    this.selectedStatus.set('ALL');
    this.orderNumberInput.set('');
    this.selectedCurrency.set('ALL');
    this.createdFromInput.set('');
    this.createdToInput.set('');
    if (this.orderIdFilter() !== null) {
      this.clearOrderIdFilter();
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

  onPaymentSelect(payment: AdminPaymentSummary): void {
    this.selectedPaymentSummary.set(payment);
    this.selectedOrderId.set(payment.orderId);
  }

  closeDrawer(): void {
    this.selectedOrderId.set(null);
    this.selectedPaymentSummary.set(null);
  }

  async onReconcile(detail: AdminPaymentDetail): Promise<void> {
    if (this.reconcileMutation.isPending()) {
      return;
    }

    const confirmed = await this.confirmDialog.open({
      title: 'Reconcile Bakong KHQR Payment',
      message: `Check Bakong Open API for order ${detail.orderNumber} (${this.formatAmount(detail.amount, detail.currency)}) and update payment status if settled?`,
      confirmText: 'Reconcile Payment',
      cancelText: 'Cancel',
    });

    if (!confirmed) {
      return;
    }

    this.reconcileMutation.mutate(detail.orderId);
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'payments'] });
    this.toast.info('Payments ledger refreshed.');
  }
}
