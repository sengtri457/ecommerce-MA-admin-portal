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
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { AnalyticsApi } from '../../api/analytics.api';
import { RefundsApi } from '../../api/refunds.api';
import { applyFieldErrorsToForm } from '../../core/http/api-adapter';
import { isApiError } from '../../core/http/api-response.model';
import { formatPaymentAmount } from '../../models/payment';
import {
  AdminRefund,
  AdminRefundApproveRequest,
  AdminRefundRejectRequest,
  CompleteRefundRequest,
  RefundStatus,
  canApproveRefund,
  canCompleteRefund,
  canRejectRefund,
  defaultRestockForOrderStatus,
} from '../../models/refund';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';

interface RefundStatusTab {
  key: RefundStatus | 'ALL';
  label: string;
}

type DecisionPanelMode = 'approve' | 'reject' | 'complete';

@Component({
  selector: 'app-refunds-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    StatusBadgeComponent,
    CopyButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Refund Requests Queue</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Review customer refund requests, approve or reject claims, and record settled payout references.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="refundsQuery.isFetching()"
            data-testid="refunds-refresh-btn"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <!-- Deep-Link Order / Customer Filter Banner -->
      @if (orderIdFilter() || customerIdFilter()) {
        <div
          class="px-4 py-2.5 bg-neutral-900 text-white rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
          data-testid="refunds-scoped-filter-banner"
        >
          <div class="flex flex-wrap items-center gap-3 min-w-0">
            @if (orderIdFilter()) {
              <span class="font-semibold">
                Order ID: <span class="font-mono font-normal text-neutral-200">{{ orderIdFilter() }}</span>
              </span>
            }
            @if (customerIdFilter()) {
              <span class="font-semibold">
                Customer ID: <span class="font-mono font-normal text-neutral-200">{{ customerIdFilter() }}</span>
              </span>
            }
          </div>
          <button
            type="button"
            (click)="clearScopedFilters()"
            data-testid="clear-refund-scoped-filters-btn"
            class="px-2.5 py-1 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-lg cursor-pointer transition-colors"
          >
            Clear Filter
          </button>
        </div>
      }

      <!-- Status Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Refund Status Tabs">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onStatusTabSelected(tab.key)"
              [attr.data-testid]="'refund-status-tab-' + tab.key"
              [attr.aria-pressed]="selectedStatus() === tab.key"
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

      <!-- Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div class="w-full sm:max-w-md">
          <label for="refunds-order-search" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Order Number
          </label>
          <div class="relative">
            <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              id="refunds-order-search"
              type="text"
              [ngModel]="orderNumberInput()"
              (ngModelChange)="onOrderNumberInput($event)"
              placeholder="Search by order number (e.g. ORD-2026)..."
              data-testid="refunds-search-input"
              class="w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
          </div>
        </div>

        @if (hasActiveFilters()) {
          <button
            type="button"
            (click)="resetFilters()"
            data-testid="refunds-toolbar-reset-btn"
            class="px-3 py-2 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors shrink-0"
          >
            Reset Filters
          </button>
        }
      </div>

      <!-- Server-Paginated Refunds Table -->
      <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        @if (refundsQuery.isLoading()) {
          <div class="p-6 space-y-3 animate-pulse" data-testid="refunds-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (refundsQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="refunds-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load refund requests</p>
            <p class="text-xs text-rose-700">{{ refundsErrorMessage() }}</p>
            <button
              type="button"
              (click)="refundsQuery.refetch()"
              data-testid="refunds-retry-btn"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (refundsList().length === 0) {
          <div class="p-12 text-center text-neutral-500 space-y-3" data-testid="refunds-empty">
            <p class="text-sm font-medium text-neutral-700">No refund requests found matching your filters.</p>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                data-testid="refunds-reset-filters-btn"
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
                  <th scope="col" class="px-3 py-3">Order #</th>
                  <th scope="col" class="px-3 py-3">Amount</th>
                  <th scope="col" class="px-3 py-3">Refund Status</th>
                  <th scope="col" class="px-3 py-3">Order Status</th>
                  <th scope="col" class="px-3 py-3">Reason</th>
                  <th scope="col" class="px-3 py-3">Payout Ref</th>
                  <th scope="col" class="px-3 py-3">Requested</th>
                  <th scope="col" class="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (refund of refundsList(); track refund.refundId) {
                  <tr
                    class="hover:bg-neutral-50/80 transition-colors"
                    [attr.data-testid]="'refund-row-' + refund.refundId"
                  >
                    <td class="px-3 py-3 whitespace-nowrap">
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          (click)="onRefundSelect(refund)"
                          class="font-mono font-semibold text-neutral-900 hover:underline cursor-pointer"
                        >
                          {{ refund.orderNumber }}
                        </button>
                        <app-copy-button [text]="refund.orderNumber" [iconOnly]="true" label="Order #" />
                      </div>
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap font-mono font-semibold text-neutral-900">
                      {{ formatAmount(refund.amount, refund.currency) }}
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap">
                      <app-status-badge [status]="refund.status" size="sm" />
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap">
                      <app-status-badge [status]="refund.orderStatus" size="sm" />
                    </td>
                    <td class="px-3 py-3 max-w-[160px]">
                      <span class="block truncate text-neutral-700" [title]="refund.reason">
                        {{ refund.reason }}
                      </span>
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap">
                      @if (refund.payoutReference) {
                        <div class="flex items-center gap-1">
                          <span
                            class="font-mono text-neutral-800"
                            [title]="refund.payoutReference"
                            [attr.data-testid]="'refund-payout-ref-' + refund.refundId"
                          >
                            {{ formatShortRef(refund.payoutReference) }}
                          </span>
                          <app-copy-button
                            [text]="refund.payoutReference"
                            [iconOnly]="true"
                            label="Payout Ref"
                          />
                        </div>
                      } @else {
                        <span class="text-neutral-400">Pending</span>
                      }
                    </td>
                    <td class="px-3 py-3 whitespace-nowrap text-neutral-500">
                      {{ refund.createdAt | date: 'short' }}
                    </td>
                    <td class="px-3 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="onRefundSelect(refund)"
                        [attr.data-testid]="'review-refund-btn-' + refund.refundId"
                        class="px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer transition-colors"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Server Pagination Footer -->
          <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="refunds-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} requests)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || refundsQuery.isFetching()"
                data-testid="refunds-prev-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || refundsQuery.isFetching()"
                data-testid="refunds-next-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Refund Detail & Decision Drawer (GET /api/v1/admin/refunds/{refundId}) -->
      @if (selectedRefundId() !== null) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          (click)="closeDrawer()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-drawer-title"
          data-testid="refund-detail-drawer"
        >
          <div
            class="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col"
            (click)="$event.stopPropagation()"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-start justify-between gap-3 bg-neutral-50/50">
              <div class="min-w-0">
                @if (selectedRefundHeader(); as header) {
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 id="refund-drawer-title" class="text-base font-bold text-neutral-900 flex items-center gap-1.5">
                      <span>Refund {{ header.orderNumber }}</span>
                      <app-copy-button [text]="header.orderNumber" [iconOnly]="true" label="Order #" />
                    </h2>
                    <app-status-badge [status]="header.status" size="sm" />
                  </div>
                  <div class="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-neutral-500">
                    <span>Requested {{ header.createdAt | date: 'medium' }}</span>
                    <a
                      [routerLink]="['/orders']"
                      [queryParams]="{ orderId: header.orderId }"
                      data-testid="refund-open-order-link"
                      class="font-semibold text-[#944434] hover:underline cursor-pointer"
                    >
                      Open Order
                    </a>
                    <a
                      [routerLink]="['/payments']"
                      [queryParams]="{ orderId: header.orderId }"
                      data-testid="refund-open-payment-link"
                      class="font-semibold text-neutral-700 hover:underline cursor-pointer"
                    >
                      Payment Ledger
                    </a>
                  </div>
                } @else {
                  <h2 id="refund-drawer-title" class="text-base font-bold text-neutral-900">
                    Refund Details
                  </h2>
                }
              </div>

              <button
                type="button"
                (click)="closeDrawer()"
                class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Close refund drawer"
                data-testid="close-refund-drawer-btn"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="flex-1 overflow-y-auto p-6 space-y-6">
              @if (detailQuery.isLoading()) {
                <div class="space-y-4 animate-pulse" data-testid="refund-detail-loading">
                  <div class="h-24 bg-neutral-100 rounded-xl"></div>
                  <div class="h-32 bg-neutral-100 rounded-xl"></div>
                  <div class="h-44 bg-neutral-100 rounded-xl"></div>
                </div>
              } @else if (detailQuery.isError()) {
                <div class="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3" data-testid="refund-detail-error">
                  <p class="text-xs font-semibold text-rose-900">Failed to load refund details.</p>
                  <p class="text-xs text-rose-700">{{ detailErrorMessage() }}</p>
                  <button
                    type="button"
                    (click)="detailQuery.refetch()"
                    data-testid="refund-detail-retry-btn"
                    class="px-3.5 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              } @else if (detailQuery.data(); as detail) {
                <!-- Customer Reason & Payout Account -->
                <div class="p-4 border border-neutral-200 rounded-xl space-y-2.5 text-xs" data-testid="refund-customer-reason">
                  <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                    Customer Claim
                  </span>
                  <p class="text-sm text-neutral-900 leading-relaxed">{{ detail.reason }}</p>
                  @if (detail.customerRefundAccount) {
                    <div class="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2">
                      <span class="text-neutral-500">Customer Refund Account</span>
                      <div class="flex items-center gap-1.5">
                        <span class="font-mono font-medium text-neutral-900">{{ detail.customerRefundAccount }}</span>
                        <app-copy-button [text]="detail.customerRefundAccount" [iconOnly]="true" label="Account" />
                      </div>
                    </div>
                  }
                </div>

                <!-- Financial & Status Summary -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div class="p-4 border border-neutral-200 rounded-xl space-y-2">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Amount &amp; Status
                    </span>
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Refund Amount</span>
                      <span class="font-mono font-bold text-neutral-900">
                        {{ formatAmount(detail.amount, detail.currency) }}
                      </span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-neutral-500">Order Status</span>
                      <app-status-badge [status]="detail.orderStatus" size="sm" />
                    </div>
                    @if (detail.paymentStatus) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500">Payment Status</span>
                        <app-status-badge [status]="detail.paymentStatus" size="sm" />
                      </div>
                    }
                    <div class="flex justify-between gap-2">
                      <span class="text-neutral-500">Restocked Inventory</span>
                      <span class="font-medium text-neutral-900">
                        {{ detail.restockInventory ? 'Yes' : 'No' }}
                      </span>
                    </div>
                  </div>

                  <div class="p-4 border border-neutral-200 rounded-xl space-y-2">
                    <span class="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                      Audit Metadata
                    </span>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-neutral-500 shrink-0">Refund ID</span>
                      <div class="flex items-center gap-1 min-w-0">
                        <span class="font-mono text-neutral-800 truncate max-w-[140px]" [title]="detail.refundId">
                          {{ detail.refundId }}
                        </span>
                        <app-copy-button [text]="detail.refundId" [iconOnly]="true" label="Refund ID" />
                      </div>
                    </div>
                    @if (detail.payoutReference) {
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-neutral-500 shrink-0">Payout Ref</span>
                        <div class="flex items-center gap-1 min-w-0">
                          <span class="font-mono text-neutral-900 font-semibold truncate max-w-[140px]" [title]="detail.payoutReference">
                            {{ detail.payoutReference }}
                          </span>
                          <app-copy-button [text]="detail.payoutReference" [iconOnly]="true" label="Payout Ref" />
                        </div>
                      </div>
                    }
                    @if (detail.reviewedAt) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Reviewed At</span>
                        <span class="font-mono text-neutral-800">{{ detail.reviewedAt | date: 'short' }}</span>
                      </div>
                    }
                    @if (detail.completedAt) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Completed At</span>
                        <span class="font-mono text-emerald-700">{{ detail.completedAt | date: 'short' }}</span>
                      </div>
                    }
                    @if (detail.restockedAt) {
                      <div class="flex justify-between gap-2">
                        <span class="text-neutral-500">Restocked At</span>
                        <span class="font-mono text-neutral-800">{{ detail.restockedAt | date: 'short' }}</span>
                      </div>
                    }
                  </div>
                </div>

                @if (detail.reviewNote) {
                  <div class="p-3.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs" data-testid="refund-review-note">
                    <span class="font-semibold text-neutral-700 block mb-1">Admin Review Note</span>
                    <p class="text-neutral-700">{{ detail.reviewNote }}</p>
                  </div>
                }

                <!-- Decision / Action Section -->
                @if (detail.status === 'COMPLETED') {
                  <div class="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1" data-testid="refund-completed-banner">
                    <p class="font-semibold">Refund Payout Completed</p>
                    <p>
                      Settled under payout reference <span class="font-mono font-semibold">{{ detail.payoutReference }}</span>.
                      Order and payment records are marked <span class="font-mono">REFUNDED</span>.
                    </p>
                  </div>
                } @else if (detail.status === 'REJECTED') {
                  <div class="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1" data-testid="refund-rejected-banner">
                    <p class="font-semibold">Refund Request Rejected</p>
                    <p>{{ detail.reviewNote || 'This request was rejected by an administrator.' }}</p>
                  </div>
                } @else {
                  <div class="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-4" data-testid="refund-decision-panel">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
                        Admin Decision
                      </span>
                      <div class="flex items-center gap-1.5">
                        @if (canApprove(detail.status)) {
                          <button
                            type="button"
                            (click)="activeDecisionMode.set('approve')"
                            data-testid="mode-approve-btn"
                            class="px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                            [class.bg-neutral-900]="activeDecisionMode() === 'approve'"
                            [class.text-white]="activeDecisionMode() === 'approve'"
                            [class.border-neutral-900]="activeDecisionMode() === 'approve'"
                            [class.bg-white]="activeDecisionMode() !== 'approve'"
                            [class.text-neutral-700]="activeDecisionMode() !== 'approve'"
                            [class.border-neutral-300]="activeDecisionMode() !== 'approve'"
                          >
                            Approve
                          </button>
                        }
                        @if (canComplete(detail.status)) {
                          <button
                            type="button"
                            (click)="activeDecisionMode.set('complete')"
                            data-testid="mode-complete-btn"
                            class="px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                            [class.bg-[#944434]]="activeDecisionMode() === 'complete'"
                            [class.text-white]="activeDecisionMode() === 'complete'"
                            [class.border-[#944434]]="activeDecisionMode() === 'complete'"
                            [class.bg-white]="activeDecisionMode() !== 'complete'"
                            [class.text-neutral-700]="activeDecisionMode() !== 'complete'"
                            [class.border-neutral-300]="activeDecisionMode() !== 'complete'"
                          >
                            Complete Payout
                          </button>
                        }
                        @if (canReject(detail.status)) {
                          <button
                            type="button"
                            (click)="activeDecisionMode.set('reject')"
                            data-testid="mode-reject-btn"
                            class="px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                            [class.bg-rose-700]="activeDecisionMode() === 'reject'"
                            [class.text-white]="activeDecisionMode() === 'reject'"
                            [class.border-rose-700]="activeDecisionMode() === 'reject'"
                            [class.bg-white]="activeDecisionMode() !== 'reject'"
                            [class.text-rose-700]="activeDecisionMode() !== 'reject'"
                            [class.border-rose-300]="activeDecisionMode() !== 'reject'"
                          >
                            Reject
                          </button>
                        }
                      </div>
                    </div>

                    <!-- APPROVE FORM -->
                    @if (activeDecisionMode() === 'approve' && canApprove(detail.status)) {
                      <form [formGroup]="approveForm" (ngSubmit)="submitApprove(detail)" class="space-y-3" data-testid="approve-refund-form">
                        <div>
                          <label for="approve-note-input" class="block text-xs font-medium text-neutral-700 mb-1">
                            Review Note (optional)
                          </label>
                          <textarea
                            id="approve-note-input"
                            formControlName="note"
                            rows="3"
                            maxlength="1000"
                            placeholder="Optional approval instructions or verification note..."
                            data-testid="approve-note-input"
                            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                          ></textarea>
                          @if (approveForm.controls.note.errors?.['server']; as serverErr) {
                            <p class="text-[11px] text-rose-600 mt-1" data-testid="approve-note-server-error">{{ serverErr }}</p>
                          } @else if (approveForm.controls.note.errors?.['maxlength']) {
                            <p class="text-[11px] text-rose-600 mt-1">Review note must not exceed 1000 characters.</p>
                          }
                        </div>

                        <button
                          type="submit"
                          [disabled]="approveForm.invalid || isMutating()"
                          data-testid="submit-approve-btn"
                          class="px-4 py-2 text-xs font-semibold rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          {{ approveMutation.isPending() ? 'Approving...' : 'Approve Refund Request' }}
                        </button>
                      </form>
                    }

                    <!-- REJECT FORM -->
                    @if (activeDecisionMode() === 'reject' && canReject(detail.status)) {
                      <form [formGroup]="rejectForm" (ngSubmit)="submitReject(detail)" class="space-y-3" data-testid="reject-refund-form">
                        <div>
                          <label for="reject-note-input" class="block text-xs font-medium text-neutral-700 mb-1">
                            Rejection Reason <span class="text-rose-600">*</span>
                          </label>
                          <textarea
                            id="reject-note-input"
                            formControlName="note"
                            rows="3"
                            maxlength="1000"
                            placeholder="Explain why this refund request is rejected..."
                            data-testid="reject-note-input"
                            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-rose-600"
                          ></textarea>
                          @if (rejectForm.controls.note.errors?.['server']; as serverErr) {
                            <p class="text-[11px] text-rose-600 mt-1" data-testid="reject-note-server-error">{{ serverErr }}</p>
                          } @else if (rejectForm.controls.note.touched && rejectForm.controls.note.invalid) {
                            <p class="text-[11px] text-rose-600 mt-1">A rejection reason is required (max 1000 characters).</p>
                          }
                        </div>

                        <button
                          type="submit"
                          [disabled]="rejectForm.invalid || isMutating()"
                          data-testid="submit-reject-btn"
                          class="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-700 text-white hover:bg-rose-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          {{ rejectMutation.isPending() ? 'Rejecting...' : 'Reject Refund Request' }}
                        </button>
                      </form>
                    }

                    <!-- COMPLETE PAYOUT FORM -->
                    @if (activeDecisionMode() === 'complete' && canComplete(detail.status)) {
                      <form [formGroup]="completeForm" (ngSubmit)="submitComplete(detail)" class="space-y-3" data-testid="complete-refund-form">
                        <div>
                          <label for="complete-payout-ref-input" class="block text-xs font-medium text-neutral-700 mb-1">
                            Payout Reference <span class="text-rose-600">*</span>
                          </label>
                          <input
                            id="complete-payout-ref-input"
                            type="text"
                            formControlName="payoutReference"
                            maxlength="128"
                            placeholder="e.g. ABA-TX-20261108-0042"
                            data-testid="complete-payout-ref-input"
                            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-mono bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#944434]"
                          />
                          @if (completeForm.controls.payoutReference.errors?.['server']; as serverErr) {
                            <p class="text-[11px] text-rose-600 mt-1" data-testid="complete-payout-ref-server-error">{{ serverErr }}</p>
                          } @else if (completeForm.controls.payoutReference.touched && completeForm.controls.payoutReference.invalid) {
                            <p class="text-[11px] text-rose-600 mt-1">Payout reference is required (max 128 characters).</p>
                          }
                        </div>

                        <label class="flex items-start gap-2.5 text-xs text-neutral-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            formControlName="restockInventory"
                            data-testid="complete-restock-checkbox"
                            class="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                          />
                          <span>
                            <span class="font-medium text-neutral-900 block">Return items to stock</span>
                            <span class="text-[11px] text-neutral-500">
                              Defaults to enabled for unshipped orders (Paid, Processing, Ready for Pickup) and disabled for Delivered orders.
                            </span>
                          </span>
                        </label>

                        <div>
                          <label for="complete-note-input" class="block text-xs font-medium text-neutral-700 mb-1">
                            Settlement Note (optional)
                          </label>
                          <textarea
                            id="complete-note-input"
                            formControlName="note"
                            rows="2"
                            maxlength="1000"
                            placeholder="Optional payout settlement note..."
                            data-testid="complete-note-input"
                            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#944434]"
                          ></textarea>
                          @if (completeForm.controls.note.errors?.['server']; as serverErr) {
                            <p class="text-[11px] text-rose-600 mt-1">{{ serverErr }}</p>
                          }
                        </div>

                        <button
                          type="submit"
                          [disabled]="completeForm.invalid || isMutating()"
                          data-testid="submit-complete-btn"
                          class="px-4 py-2 text-xs font-semibold rounded-lg bg-[#944434] text-white hover:bg-[#7d382b] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          {{ completeMutation.isPending() ? 'Completing Payout...' : 'Complete Refund Payout' }}
                        </button>
                      </form>
                    }
                  </div>
                }
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class RefundsPage {
  private readonly api = inject(RefundsApi);
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly qc = injectQueryClient();
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;
  protected readonly formatAmount = formatPaymentAmount;
  protected readonly canApprove = canApproveRefund;
  protected readonly canReject = canRejectRefund;
  protected readonly canComplete = canCompleteRefund;

  readonly selectedStatus = signal<RefundStatus | 'ALL'>('ALL');
  readonly orderNumberInput = signal<string>('');
  readonly debouncedOrderNumber = toDebouncedSignal(this.orderNumberInput, 300);
  readonly orderIdFilter = signal<string | null>(null);
  readonly customerIdFilter = signal<string | null>(null);
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  protected readonly selectedRefundId = signal<string | null>(null);
  protected readonly selectedRefundSummary = signal<AdminRefund | null>(null);
  protected readonly activeDecisionMode = signal<DecisionPanelMode>('approve');

  protected readonly approveForm = new FormGroup({
    note: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
  });

  protected readonly rejectForm = new FormGroup({
    note: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S+/), Validators.maxLength(1000)],
    }),
  });

  protected readonly completeForm = new FormGroup({
    payoutReference: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S+/), Validators.maxLength(128)],
    }),
    restockInventory: new FormControl<boolean>(false, { nonNullable: true }),
    note: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
  });

  protected readonly statusTabs: readonly RefundStatusTab[] = [
    { key: 'ALL', label: 'All Requests' },
    { key: 'REQUESTED', label: 'Requested' },
    { key: 'APPROVED', label: 'Approved' },
    { key: 'REJECTED', label: 'Rejected' },
    { key: 'COMPLETED', label: 'Completed' },
  ];

  protected readonly summaryCountsQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'summary', 5],
    staleTime: 60_000,
    queryFn: () => this.analyticsApi.getSummary(5),
  }));

  protected readonly refundsQuery = injectQuery(() => {
    const status = this.selectedStatus();
    const orderNumber = this.debouncedOrderNumber().trim();
    const orderId = this.orderIdFilter();
    const customerId = this.customerIdFilter();
    const page = this.pageIndex();

    return {
      queryKey: [
        'admin',
        'refunds',
        'list',
        {
          status,
          orderNumber,
          orderId,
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
            orderId: orderId || undefined,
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
    const refundId = this.selectedRefundId();
    return {
      queryKey: ['admin', 'refunds', 'detail', refundId],
      queryFn: ({ signal: abortSignal }) => this.api.getById(refundId!, abortSignal),
      enabled: refundId !== null,
    };
  });

  protected readonly approveMutation = injectMutation(() => ({
    mutationFn: ({ refundId, request }: { refundId: string; request: AdminRefundApproveRequest }) =>
      this.api.approve(refundId, request),
    onSuccess: (updated: AdminRefund) => {
      this.syncAfterDecision(updated);
      this.approveForm.reset({ note: '' });
      this.toast.success(`Refund request for ${updated.orderNumber} approved.`);
    },
    onError: (err: unknown) => this.handleFormError(err, this.approveForm, 'Failed to approve refund request.'),
  }));

  protected readonly rejectMutation = injectMutation(() => ({
    mutationFn: ({ refundId, request }: { refundId: string; request: AdminRefundRejectRequest }) =>
      this.api.reject(refundId, request),
    onSuccess: (updated: AdminRefund) => {
      this.syncAfterDecision(updated);
      this.rejectForm.reset({ note: '' });
      this.toast.info(`Refund request for ${updated.orderNumber} rejected.`);
    },
    onError: (err: unknown) => this.handleFormError(err, this.rejectForm, 'Failed to reject refund request.'),
  }));

  protected readonly completeMutation = injectMutation(() => ({
    mutationFn: ({ refundId, request }: { refundId: string; request: CompleteRefundRequest }) =>
      this.api.complete(refundId, request),
    onSuccess: (updated: AdminRefund) => {
      this.syncAfterDecision(updated);
      this.completeForm.reset({ payoutReference: '', restockInventory: false, note: '' });
      void this.qc.invalidateQueries({ queryKey: ['orders'] });
      void this.qc.invalidateQueries({ queryKey: ['orders', updated.orderId] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'payments'] });
      if (updated.restockInventory) {
        void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
        void this.qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      }
      this.toast.success(
        `Refund for ${updated.orderNumber} completed (ref ${updated.payoutReference}).`,
      );
    },
    onError: (err: unknown) =>
      this.handleFormError(err, this.completeForm, 'Failed to complete refund payout.'),
  }));

  protected readonly isMutating = computed<boolean>(
    () =>
      this.approveMutation.isPending() ||
      this.rejectMutation.isPending() ||
      this.completeMutation.isPending(),
  );

  protected readonly refundsList = computed<AdminRefund[]>(
    () => this.refundsQuery.data()?.content ?? [],
  );
  protected readonly totalElements = computed<number>(
    () => this.refundsQuery.data()?.totalElements ?? 0,
  );
  protected readonly totalPages = computed<number>(
    () => this.refundsQuery.data()?.totalPages ?? 0,
  );

  protected readonly selectedRefundHeader = computed<AdminRefund | null>(
    () => this.detailQuery.data() ?? this.selectedRefundSummary(),
  );

  protected readonly hasActiveFilters = computed<boolean>(
    () =>
      this.selectedStatus() !== 'ALL' ||
      this.orderNumberInput().trim().length > 0 ||
      this.orderIdFilter() !== null ||
      this.customerIdFilter() !== null,
  );

  protected readonly refundsErrorMessage = computed<string>(() => {
    const err = this.refundsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch refund requests.';
  });

  protected readonly detailErrorMessage = computed<string>(() => {
    const err = this.detailQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch refund details.';
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const orderId = params.get('orderId')?.trim() || null;
      const customerId = params.get('customerId')?.trim() || null;
      const refundId = params.get('refundId')?.trim() || null;

      if (orderId !== this.orderIdFilter()) {
        this.orderIdFilter.set(orderId);
        this.pageIndex.set(0);
      }
      if (customerId !== this.customerIdFilter()) {
        this.customerIdFilter.set(customerId);
        this.pageIndex.set(0);
      }
      if (refundId && refundId !== this.selectedRefundId()) {
        this.selectedRefundId.set(refundId);
      }
    });

    effect(() => {
      this.debouncedOrderNumber();
      this.pageIndex.set(0);
    });

    // Synchronize default decision tab & restock checkbox whenever loaded refund changes
    effect(() => {
      const detail = this.detailQuery.data();
      if (!detail) return;
      if (detail.status === 'REQUESTED') {
        this.activeDecisionMode.set('approve');
      } else if (detail.status === 'APPROVED') {
        this.activeDecisionMode.set('complete');
        const restock = this.completeForm.controls.restockInventory;
        if (!restock.dirty) {
          restock.setValue(defaultRestockForOrderStatus(detail.orderStatus), { emitEvent: false });
        }
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedRefundId() !== null) {
      this.closeDrawer();
    }
  }

  formatShortRef(value: string, maxLength = 12): string {
    const trimmed = value.trim();
    if (trimmed.length <= maxLength) {
      return trimmed;
    }
    return `${trimmed.slice(0, maxLength)}...`;
  }

  statusCountFor(key: RefundStatus | 'ALL'): string | null {
    const summary = this.summaryCountsQuery.data();
    if (!summary) return null;
    if (key === 'REQUESTED') {
      return String(summary.pendingRefundRequests ?? 0);
    }
    if (key === 'APPROVED') {
      return String(summary.approvedRefundRequests ?? 0);
    }
    return null;
  }

  onStatusTabSelected(status: RefundStatus | 'ALL'): void {
    this.selectedStatus.set(status);
    this.pageIndex.set(0);
  }

  onOrderNumberInput(value: string): void {
    this.orderNumberInput.set(value);
  }

  clearScopedFilters(): void {
    this.orderIdFilter.set(null);
    this.customerIdFilter.set(null);
    this.pageIndex.set(0);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { orderId: null, customerId: null },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    this.selectedStatus.set('ALL');
    this.orderNumberInput.set('');
    if (this.orderIdFilter() !== null || this.customerIdFilter() !== null) {
      this.clearScopedFilters();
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

  onRefundSelect(refund: AdminRefund): void {
    this.approveForm.reset({ note: '' });
    this.rejectForm.reset({ note: '' });
    this.completeForm.reset({
      payoutReference: '',
      restockInventory: defaultRestockForOrderStatus(refund.orderStatus),
      note: '',
    });
    this.selectedRefundSummary.set(refund);
    this.selectedRefundId.set(refund.refundId);
  }

  closeDrawer(): void {
    this.selectedRefundId.set(null);
    this.selectedRefundSummary.set(null);
  }

  submitApprove(detail: AdminRefund): void {
    if (this.approveForm.invalid || this.isMutating()) {
      this.approveForm.markAllAsTouched();
      return;
    }
    const note = this.approveForm.controls.note.value.trim();
    this.approveMutation.mutate({
      refundId: detail.refundId,
      request: note ? { note } : {},
    });
  }

  async submitReject(detail: AdminRefund): Promise<void> {
    if (this.rejectForm.invalid || this.isMutating()) {
      this.rejectForm.markAllAsTouched();
      return;
    }

    const confirmed = await this.confirmDialog.open({
      title: 'Reject Refund Request',
      message: `Reject refund request for order ${detail.orderNumber} (${this.formatAmount(detail.amount, detail.currency)})?`,
      confirmText: 'Reject Request',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    this.rejectMutation.mutate({
      refundId: detail.refundId,
      request: { note: this.rejectForm.controls.note.value.trim() },
    });
  }

  async submitComplete(detail: AdminRefund): Promise<void> {
    if (this.completeForm.invalid || this.isMutating()) {
      this.completeForm.markAllAsTouched();
      return;
    }

    const payoutReference = this.completeForm.controls.payoutReference.value.trim();
    const restock = this.completeForm.controls.restockInventory;
    const note = this.completeForm.controls.note.value.trim();

    const confirmed = await this.confirmDialog.open({
      title: `Complete refund for ${detail.orderNumber} (${this.formatAmount(detail.amount, detail.currency)})`,
      message:
        'This records the refund. It does not send money; pay the customer first and enter the reference.',
      confirmText: 'Complete Payout',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    this.completeMutation.mutate({
      refundId: detail.refundId,
      request: {
        payoutReference,
        // Untouched: the backend decides from the order status.
        ...(restock.dirty ? { restockInventory: restock.value } : {}),
        ...(note ? { note } : {}),
      },
    });
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'refunds'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics'] });
    this.toast.info('Refund requests queue refreshed.');
  }

  private syncAfterDecision(updated: AdminRefund): void {
    this.qc.setQueryData(['admin', 'refunds', 'detail', updated.refundId], updated);
    this.selectedRefundSummary.set(updated);
    void this.qc.invalidateQueries({ queryKey: ['admin', 'refunds'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics'] });
  }

  private handleFormError(err: unknown, form: FormGroup, fallback: string): void {
    // A 409 means someone else already changed this request.
    void this.qc.invalidateQueries({ queryKey: ['admin', 'refunds'] });
    if (isApiError(err)) {
      applyFieldErrorsToForm(form, err);
    }
    const msg = err instanceof Error && err.message ? err.message : fallback;
    this.toast.error(msg);
  }
}
