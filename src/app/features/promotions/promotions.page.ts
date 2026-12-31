import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { PromotionsApi } from '../../api/promotions.api';
import { applyFieldErrorsToForm, normalizeApiError } from '../../core/http/api-adapter';
import {
  AdminPromotion,
  DiscountType,
  PromotionRequest,
} from '../../models/promotion';
import { PagedResponse } from '../../models/pagination';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';

type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoInstantOrNull(localValue: string | null | undefined): string | null {
  const trimmed = (localValue ?? '').trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

@Component({
  selector: 'app-promotions-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Discounts &amp; Promotions</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage promotional coupon codes, discount caps, usage limits, and active schedules.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="promotionsQuery.isFetching()"
            class="px-3 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors"
          >
            Refresh
          </button>
          <button
            type="button"
            (click)="openCreateModal()"
            data-testid="create-promotion-btn"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
          >
            + Create Coupon
          </button>
        </div>
      </div>

      <!-- Page-Scoped & Total Metrics -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Matching Promotions</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="promotions-total-metric">
            {{ totalElements() }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Active on This Page</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-700 mt-1.5">
            {{ activeOnPageCount() }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Redemptions on This Page</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">
            {{ redemptionsOnPage() }}
          </p>
        </div>
      </div>

      <!-- Filter Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          [ngModel]="codeInput()"
          (ngModelChange)="onCodeInput($event)"
          placeholder="Search by coupon code..."
          aria-label="Search by coupon code"
          data-testid="promotions-search-input"
          class="px-3 py-2 text-xs font-mono uppercase bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900"
        />

        <select
          [ngModel]="activeFilter()"
          (ngModelChange)="onActiveFilterChange($event)"
          aria-label="Filter by active status"
          data-testid="promotions-status-filter"
          class="px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>

        <select
          [ngModel]="discountTypeFilter()"
          (ngModelChange)="onDiscountTypeFilterChange($event)"
          aria-label="Filter by discount type"
          data-testid="promotions-type-filter"
          class="px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
        >
          <option value="ALL">All Discount Types</option>
          <option value="PERCENTAGE">Percentage (%)</option>
          <option value="FIXED_AMOUNT">Fixed Amount ($)</option>
        </select>
      </div>

      <!-- Server-Paginated Promotions Table -->
      <div class="bg-white border border-neutral-200/90 rounded-xl shadow-xs overflow-hidden">
        @if (promotionsQuery.isLoading()) {
          <div class="p-8 space-y-3 animate-pulse" data-testid="promotions-loading">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (promotionsQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="promotions-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load promotions</p>
            <p class="text-xs text-rose-700">{{ promotionsErrorMessage() }}</p>
            <button
              type="button"
              (click)="promotionsQuery.refetch()"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (promos().length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500 space-y-2" data-testid="promotions-empty">
            <p>No promotions found matching your filters.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Coupon Code</th>
                  <th scope="col" class="px-5 py-3.5">Discount Offer</th>
                  <th scope="col" class="px-5 py-3.5">Min. Spend</th>
                  <th scope="col" class="px-5 py-3.5">Usage</th>
                  <th scope="col" class="px-5 py-3.5">Schedule</th>
                  <th scope="col" class="px-5 py-3.5">Status</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (promo of promos(); track promo.id) {
                  <tr class="hover:bg-neutral-50/60 transition-colors" [attr.data-testid]="'promotion-row-' + promo.id">
                    <td class="px-5 py-4 whitespace-nowrap">
                      <span class="px-2.5 py-1 bg-neutral-100 border border-neutral-200 rounded font-mono font-bold text-neutral-900 text-xs">
                        {{ promo.code }}
                      </span>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <div class="font-semibold text-neutral-900">
                        @if (promo.discountType === 'PERCENTAGE') {
                          {{ promo.discountValue }}% OFF
                        } @else {
                          {{ promo.discountValue | currency:'USD' }} OFF
                        }
                      </div>
                      @if (promo.maxDiscountAmount) {
                        <p class="text-[11px] text-neutral-500">
                          Max cap: {{ promo.maxDiscountAmount | currency:'USD' }}
                        </p>
                      }
                    </td>

                    <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                      {{ promo.minOrderAmount !== null ? (promo.minOrderAmount | currency:'USD') : 'None' }}
                    </td>

                    <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                      <div>
                        {{ promo.timesUsed }} {{ promo.maxUsage ? '/ ' + promo.maxUsage : 'uses' }}
                      </div>
                      @if (promo.maxUsagePerUser) {
                        <p class="text-[11px] text-neutral-500">
                          Limit {{ promo.maxUsagePerUser }}/user
                        </p>
                      }
                    </td>

                    <td class="px-5 py-4 text-neutral-500 whitespace-nowrap">
                      <div>
                        {{ promo.startsAt ? (promo.startsAt | date:'mediumDate') : 'Immediate' }}
                        to
                        {{ promo.expiresAt ? (promo.expiresAt | date:'mediumDate') : 'No expiry' }}
                      </div>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <button
                        type="button"
                        (click)="toggleActive(promo)"
                        [disabled]="statusMutation.isPending()"
                        [attr.data-testid]="'toggle-promo-' + promo.id"
                        [class.bg-emerald-50]="promo.isActive"
                        [class.text-emerald-700]="promo.isActive"
                        [class.border-emerald-200]="promo.isActive"
                        [class.bg-neutral-100]="!promo.isActive"
                        [class.text-neutral-600]="!promo.isActive"
                        [class.border-neutral-200]="!promo.isActive"
                        class="px-2.5 py-1 text-xs font-semibold border rounded-md cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {{ promo.isActive ? 'Active' : 'Inactive' }}
                      </button>
                    </td>

                    <td class="px-5 py-4 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="openEditModal(promo)"
                          [attr.data-testid]="'edit-promo-' + promo.id"
                          class="px-2.5 py-1 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-50 rounded-md cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          (click)="confirmDelete(promo)"
                          [disabled]="promo.timesUsed > 0 || deleteMutation.isPending()"
                          [attr.title]="
                            promo.timesUsed > 0
                              ? 'Cannot delete a promotion that has already been redeemed; deactivate it instead.'
                              : 'Delete promotion'
                          "
                          [attr.data-testid]="'delete-promo-' + promo.id"
                          class="px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-md cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          <div class="px-5 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="promotions-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} promotions)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || promotionsQuery.isFetching()"
                data-testid="promotions-prev-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || promotionsQuery.isFetching()"
                data-testid="promotions-next-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Create / Edit Promotion Modal -->
      @if (showModal()) {
        <div
          class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          (click)="closeModal()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-modal-title"
          data-testid="promo-modal-backdrop"
        >
          <div
            class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-lg overflow-hidden p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            (click)="$event.stopPropagation()"
          >
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 id="promo-modal-title" class="text-base font-bold text-neutral-900">
                {{ editingPromotionId() ? 'Edit Promotion' : 'Create Promotional Coupon' }}
              </h3>
              <button
                type="button"
                (click)="closeModal()"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            @if (formError()) {
              <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800" data-testid="promo-form-error">
                {{ formError() }}
              </div>
            }

            <form [formGroup]="promoForm" (ngSubmit)="saveCoupon()" class="space-y-3">
              <div>
                <label for="promo-code" class="block text-xs font-semibold text-neutral-700 mb-1">Coupon Code *</label>
                <input
                  id="promo-code"
                  type="text"
                  formControlName="code"
                  placeholder="e.g. AUTUMN26"
                  data-testid="promo-code-input"
                  class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
                @if (fieldError('code'); as err) {
                  <p class="text-[11px] text-rose-600 mt-1" data-testid="promo-error-code">{{ err }}</p>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="promo-type" class="block text-xs font-semibold text-neutral-700 mb-1">Discount Type *</label>
                  <select
                    id="promo-type"
                    formControlName="discountType"
                    data-testid="promo-type-select"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed Amount ($)</option>
                  </select>
                </div>
                <div>
                  <label for="promo-value" class="block text-xs font-semibold text-neutral-700 mb-1">Discount Value *</label>
                  <input
                    id="promo-value"
                    type="number"
                    step="0.01"
                    min="0.01"
                    formControlName="discountValue"
                    data-testid="promo-value-input"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  @if (fieldError('discountValue'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1" data-testid="promo-error-discountValue">{{ err }}</p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="promo-min-order" class="block text-xs font-semibold text-neutral-700 mb-1">Min. Order Amount ($)</label>
                  <input
                    id="promo-min-order"
                    type="number"
                    step="0.01"
                    min="0"
                    formControlName="minOrderAmount"
                    data-testid="promo-min-order-input"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  @if (fieldError('minOrderAmount'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>
                <div>
                  <label for="promo-max-discount" class="block text-xs font-semibold text-neutral-700 mb-1">Max Discount Cap ($)</label>
                  <input
                    id="promo-max-discount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    formControlName="maxDiscountAmount"
                    data-testid="promo-max-discount-input"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  @if (fieldError('maxDiscountAmount'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="promo-max-usage" class="block text-xs font-semibold text-neutral-700 mb-1">Max Total Usage</label>
                  <input
                    id="promo-max-usage"
                    type="number"
                    min="1"
                    step="1"
                    formControlName="maxUsage"
                    data-testid="promo-max-usage-input"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  @if (fieldError('maxUsage'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>
                <div>
                  <label for="promo-max-per-user" class="block text-xs font-semibold text-neutral-700 mb-1">Max Usage Per User</label>
                  <input
                    id="promo-max-per-user"
                    type="number"
                    min="1"
                    step="1"
                    formControlName="maxUsagePerUser"
                    data-testid="promo-max-per-user-input"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                  @if (fieldError('maxUsagePerUser'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="promo-starts-at" class="block text-xs font-semibold text-neutral-700 mb-1">Starts At</label>
                  <input
                    id="promo-starts-at"
                    type="datetime-local"
                    formControlName="startsAt"
                    data-testid="promo-starts-at-input"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                </div>
                <div>
                  <label for="promo-expires-at" class="block text-xs font-semibold text-neutral-700 mb-1">Expires At</label>
                  <input
                    id="promo-expires-at"
                    type="datetime-local"
                    formControlName="expiresAt"
                    data-testid="promo-expires-at-input"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                </div>
              </div>

              <label class="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  formControlName="isActive"
                  class="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                <span>Active immediately</span>
              </label>

              <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  (click)="closeModal()"
                  class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="promoForm.invalid || saveMutation.isPending()"
                  data-testid="save-promo-btn"
                  class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                >
                  {{ saveMutation.isPending() ? 'Saving...' : (editingPromotionId() ? 'Update Coupon' : 'Save Coupon') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class PromotionsPage {
  private readonly promotionsApi = inject(PromotionsApi);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;

  readonly codeInput = signal<string>('');
  readonly debouncedCode = toDebouncedSignal(this.codeInput, 300);
  readonly activeFilter = signal<ActiveFilter>('ALL');
  readonly discountTypeFilter = signal<DiscountType | 'ALL'>('ALL');
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  readonly showModal = signal<boolean>(false);
  readonly editingPromotionId = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  readonly promoForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    discountType: ['PERCENTAGE' as DiscountType, Validators.required],
    discountValue: [20 as number | null, [Validators.required, Validators.min(0.01)]],
    minOrderAmount: [null as number | null, [Validators.min(0)]],
    maxDiscountAmount: [null as number | null, [Validators.min(0.01)]],
    maxUsage: [null as number | null, [Validators.min(1)]],
    maxUsagePerUser: [null as number | null, [Validators.min(1)]],
    startsAt: [''],
    expiresAt: [''],
    isActive: [true],
  });

  protected readonly promotionsQuery = injectQuery(() => {
    const isActive =
      this.activeFilter() === 'ACTIVE'
        ? true
        : this.activeFilter() === 'INACTIVE'
          ? false
          : undefined;
    const code = this.debouncedCode().trim().toUpperCase();
    const discountType = this.discountTypeFilter();
    const page = this.pageIndex();

    return {
      queryKey: [
        'admin',
        'promotions',
        {
          code,
          isActive,
          discountType,
          page,
          size: this.pageSize,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.promotionsApi.list(
          {
            code: code || undefined,
            isActive,
            discountType: discountType !== 'ALL' ? discountType : undefined,
            page,
            size: this.pageSize,
            sort: 'code,asc',
          },
          abortSignal,
        ),
    };
  });

  readonly promos = computed<AdminPromotion[]>(
    () => this.promotionsQuery.data()?.content ?? [],
  );
  readonly totalElements = computed<number>(
    () => this.promotionsQuery.data()?.totalElements ?? 0,
  );
  readonly totalPages = computed<number>(
    () => this.promotionsQuery.data()?.totalPages ?? 0,
  );

  readonly activeOnPageCount = computed<number>(
    () => this.promos().filter((p) => p.isActive).length,
  );
  readonly redemptionsOnPage = computed<number>(() =>
    this.promos().reduce((sum, p) => sum + (p.timesUsed ?? 0), 0),
  );

  protected readonly promotionsErrorMessage = computed<string>(() => {
    const err = this.promotionsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch promotions.';
  });

  protected readonly statusMutation = injectMutation(() => ({
    mutationFn: (v: { id: string; isActive: boolean; code: string }) =>
      this.promotionsApi.updateStatus(v.id, v.isActive),
    onMutate: async (vars) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'promotions'] });
      const previousPages = this.qc.getQueriesData<PagedResponse<AdminPromotion>>({
        queryKey: ['admin', 'promotions'],
      });
      const currentFilter = this.activeFilter();
      const shouldRemove =
        (currentFilter === 'ACTIVE' && !vars.isActive) ||
        (currentFilter === 'INACTIVE' && vars.isActive);
      this.qc.setQueriesData<PagedResponse<AdminPromotion>>(
        { queryKey: ['admin', 'promotions'] },
        (old) => {
          if (!old) return old;
          if (shouldRemove) {
            const nextContent = old.content.filter((p) => p.id !== vars.id);
            const removed = old.content.length - nextContent.length;
            const nextTotal = Math.max(0, old.totalElements - removed);
            return {
              ...old,
              content: nextContent,
              totalElements: nextTotal,
              totalPages: old.size > 0 ? Math.ceil(nextTotal / old.size) : old.totalPages,
            };
          }
          return {
            ...old,
            content: old.content.map((p) =>
              p.id === vars.id ? { ...p, isActive: vars.isActive } : p,
            ),
          };
        },
      );
      return { previousPages };
    },
    onSuccess: (_res, vars) => {
      this.toast.success(
        vars.isActive
          ? `Coupon ${vars.code} is now active.`
          : `Coupon ${vars.code} is now inactive.`,
      );
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previousPages) {
        for (const [key, data] of context.previousPages) {
          this.qc.setQueryData(key, data);
        }
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'promotions'] });
    },
  }));

  protected readonly saveMutation = injectMutation(() => ({
    mutationFn: (v: { id: string | null; request: PromotionRequest }) =>
      v.id
        ? this.promotionsApi.update(v.id, v.request)
        : this.promotionsApi.create(v.request),
    onSuccess: (saved, vars) => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'promotions'] });
      this.closeModal();
      this.toast.success(
        vars.id
          ? `Coupon "${saved.code}" updated successfully.`
          : `Coupon "${saved.code}" created successfully.`,
      );
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.promoForm, apiErr);
      this.formError.set(apiErr.message);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly deleteMutation = injectMutation(() => ({
    mutationFn: (promo: AdminPromotion) => this.promotionsApi.delete(promo.id),
    onMutate: async (promo: AdminPromotion) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'promotions'] });
      const previousPages = this.qc.getQueriesData<PagedResponse<AdminPromotion>>({
        queryKey: ['admin', 'promotions'],
      });
      this.qc.setQueriesData<PagedResponse<AdminPromotion>>(
        { queryKey: ['admin', 'promotions'] },
        (old) => {
          if (!old) return old;
          const nextContent = old.content.filter((p) => p.id !== promo.id);
          if (nextContent.length === old.content.length) return old;
          const nextTotal = Math.max(0, old.totalElements - 1);
          return {
            ...old,
            content: nextContent,
            totalElements: nextTotal,
            totalPages: old.size > 0 ? Math.ceil(nextTotal / old.size) : old.totalPages,
          };
        },
      );
      return { previousPages };
    },
    onSuccess: (_res, promo) => {
      this.toast.success(`Coupon "${promo.code}" deleted.`);
    },
    onError: (err: unknown, _promo, context) => {
      if (context?.previousPages) {
        for (const [key, data] of context.previousPages) {
          this.qc.setQueryData(key, data);
        }
      }
      const apiErr = normalizeApiError(err);
      const message =
        apiErr.status === 409
          ? 'This promotion has already been used on orders and cannot be deleted. Deactivate it instead.'
          : apiErr.message;
      this.toast.error(message);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'promotions'] });
    },
  }));

  constructor() {
    effect(() => {
      this.debouncedCode();
      this.pageIndex.set(0);
    });
  }

  onCodeInput(value: string): void {
    this.codeInput.set(value);
  }

  onActiveFilterChange(filter: ActiveFilter): void {
    this.activeFilter.set(filter);
    this.pageIndex.set(0);
  }

  onDiscountTypeFilterChange(type: DiscountType | 'ALL'): void {
    this.discountTypeFilter.set(type);
    this.pageIndex.set(0);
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

  openCreateModal(): void {
    this.editingPromotionId.set(null);
    this.formError.set(null);
    this.promoForm.reset({
      code: '',
      discountType: 'PERCENTAGE',
      discountValue: 15,
      minOrderAmount: null,
      maxDiscountAmount: null,
      maxUsage: null,
      maxUsagePerUser: null,
      startsAt: '',
      expiresAt: '',
      isActive: true,
    });
    this.showModal.set(true);
  }

  openEditModal(promo: AdminPromotion): void {
    this.editingPromotionId.set(promo.id);
    this.formError.set(null);
    this.promoForm.reset({
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      minOrderAmount: promo.minOrderAmount,
      maxDiscountAmount: promo.maxDiscountAmount,
      maxUsage: promo.maxUsage,
      maxUsagePerUser: promo.maxUsagePerUser,
      startsAt: toDateTimeLocalValue(promo.startsAt),
      expiresAt: toDateTimeLocalValue(promo.expiresAt),
      isActive: promo.isActive,
    });
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingPromotionId.set(null);
    this.formError.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showModal()) {
      this.closeModal();
    }
  }

  fieldError(controlName: string): string | null {
    const ctrl = this.promoForm.get(controlName);
    if (!ctrl || !ctrl.errors) return null;
    if (ctrl.errors['server']) return String(ctrl.errors['server']);
    if (!ctrl.touched && !ctrl.dirty) return null;
    if (ctrl.errors['required']) return 'This field is required.';
    if (ctrl.errors['maxlength']) return 'Exceeds maximum length.';
    if (ctrl.errors['min']) return `Value must be at least ${ctrl.errors['min'].min}.`;
    return 'Invalid value.';
  }

  async toggleActive(promo: AdminPromotion): Promise<void> {
    if (this.statusMutation.isPending()) return;
    try {
      await this.statusMutation.mutateAsync({
        id: promo.id,
        isActive: !promo.isActive,
        code: promo.code,
      });
    } catch {
      // Handled in mutation onError
    }
  }

  async saveCoupon(): Promise<void> {
    if (this.promoForm.invalid || this.saveMutation.isPending()) {
      this.promoForm.markAllAsTouched();
      return;
    }

    const raw = this.promoForm.getRawValue();
    const request: PromotionRequest = {
      code: (raw.code ?? '').trim().toUpperCase(),
      discountType: raw.discountType ?? 'PERCENTAGE',
      discountValue: Number(raw.discountValue),
      minOrderAmount:
        raw.minOrderAmount !== null && raw.minOrderAmount !== undefined && String(raw.minOrderAmount) !== ''
          ? Number(raw.minOrderAmount)
          : null,
      maxDiscountAmount:
        raw.maxDiscountAmount !== null && raw.maxDiscountAmount !== undefined && String(raw.maxDiscountAmount) !== ''
          ? Number(raw.maxDiscountAmount)
          : null,
      maxUsage:
        raw.maxUsage !== null && raw.maxUsage !== undefined && String(raw.maxUsage) !== ''
          ? Number(raw.maxUsage)
          : null,
      maxUsagePerUser:
        raw.maxUsagePerUser !== null && raw.maxUsagePerUser !== undefined && String(raw.maxUsagePerUser) !== ''
          ? Number(raw.maxUsagePerUser)
          : null,
      startsAt: toIsoInstantOrNull(raw.startsAt),
      expiresAt: toIsoInstantOrNull(raw.expiresAt),
      isActive: Boolean(raw.isActive),
    };

    this.formError.set(null);
    try {
      await this.saveMutation.mutateAsync({
        id: this.editingPromotionId(),
        request,
      });
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmDelete(promo: AdminPromotion): Promise<void> {
    if (promo.timesUsed > 0 || this.deleteMutation.isPending()) return;

    const confirmed = await this.confirmDialog.open({
      title: 'Delete Promotion',
      message: `Permanently delete coupon "${promo.code}"? Promotions that have been used on orders cannot be deleted.`,
      confirmText: 'Delete Coupon',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteMutation.mutateAsync(promo);
    } catch {
      // Handled in mutation onError
    }
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'promotions'] });
  }
}
