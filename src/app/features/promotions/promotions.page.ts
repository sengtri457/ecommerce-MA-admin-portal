import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { PromotionsApi } from '../../api/promotions.api';
import { Promotion, DiscountType } from '../../models/promotion';
import { INITIAL_MOCK_PROMOTIONS } from '../../core/mock/data/mock-promotions';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-promotions-page',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Discounts & Promotions</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage promotional campaigns, seasonal coupon codes, and cart discount rules.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            (click)="showCreateModal.set(true)"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
          >
            + Create Coupon
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Active Campaigns</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5">{{ activeCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Redemptions</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ totalRedemptions() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Campaign Count</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-[#944434] mt-1.5">{{ promos().length }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Status Sync</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5">
            {{ promotionsQuery.isLoading() ? 'Syncing...' : 'Live' }}
          </p>
        </div>
      </div>

      <!-- Coupons Table -->
      <div class="bg-white border border-neutral-200/90 rounded-xl shadow-xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs text-neutral-600">
            <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
              <tr>
                <th class="px-5 py-3.5">Coupon Code</th>
                <th class="px-5 py-3.5">Discount Offer</th>
                <th class="px-5 py-3.5">Min. Spend</th>
                <th class="px-5 py-3.5">Redemptions</th>
                <th class="px-5 py-3.5">Valid Period</th>
                <th class="px-5 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              @for (promo of promos(); track promo.id) {
                <tr class="hover:bg-neutral-50/60 transition-colors">
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-1 bg-neutral-100 border border-neutral-200 rounded font-mono font-bold text-neutral-900 text-xs">
                        {{ promo.code }}
                      </span>
                    </div>
                    <p class="text-[11px] text-neutral-500 mt-1">{{ promo.description }}</p>
                  </td>

                  <td class="px-5 py-4 font-semibold text-neutral-900 whitespace-nowrap">
                    @if (promo.discountType === 'PERCENTAGE') {
                      {{ promo.discountValue }}% OFF
                    } @else {
                      {{ promo.discountValue | currency:'USD' }} OFF
                    }
                  </td>

                  <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                    {{ promo.minOrderAmount | currency:'USD' }}
                  </td>

                  <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                    {{ promo.usageCount }} {{ promo.usageLimit ? '/ ' + promo.usageLimit : 'uses' }}
                  </td>

                  <td class="px-5 py-4 text-neutral-500 whitespace-nowrap">
                    {{ promo.endDate | date:'mediumDate' }}
                  </td>

                  <td class="px-5 py-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      (click)="toggleActive(promo)"
                      [disabled]="toggleMutation.isPending()"
                      [class.bg-emerald-50]="promo.isActive"
                      [class.text-emerald-700]="promo.isActive"
                      [class.border-emerald-200]="promo.isActive"
                      [class.bg-neutral-100]="!promo.isActive"
                      [class.text-neutral-500]="!promo.isActive"
                      [class.border-neutral-200]="!promo.isActive"
                      class="px-2.5 py-1 text-xs font-semibold border rounded-md cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {{ promo.isActive ? 'Active' : 'Disabled' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Create Coupon Modal -->
      @if (showCreateModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">Create Promotional Coupon</h3>
              <button
                type="button"
                (click)="showCreateModal.set(false)"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Coupon Code *</label>
                <input
                  type="text"
                  [(ngModel)]="newCode"
                  placeholder="e.g. AUTUMN26"
                  class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
                <input
                  type="text"
                  [(ngModel)]="newDesc"
                  placeholder="e.g. Seasonal 15% markdown"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Type</label>
                  <select
                    [(ngModel)]="newType"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed ($)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Discount Value *</label>
                  <input
                    type="number"
                    [(ngModel)]="newValue"
                    placeholder="20"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Min. Order Amount ($)</label>
                <input
                  type="number"
                  [(ngModel)]="newMinSpend"
                  placeholder="100"
                  class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
              <button
                type="button"
                (click)="showCreateModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="saveCoupon()"
                [disabled]="!newCode.trim() || newValue <= 0 || createMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                @if (createMutation.isPending()) {
                  Creating...
                } @else {
                  Save Coupon
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class PromotionsPage {
  private readonly promotionsApi = inject(PromotionsApi);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly showCreateModal = signal(false);

  newCode = '';
  newDesc = '';
  newType: DiscountType = 'PERCENTAGE';
  newValue = 20;
  newMinSpend = 100;

  protected readonly promotionsQuery = injectQuery(() => ({
    queryKey: ['promotions'],
    queryFn: () => this.promotionsApi.list(),
  }));

  readonly promos = computed<Promotion[]>(() =>
    this.promotionsQuery.data() ?? INITIAL_MOCK_PROMOTIONS
  );

  readonly activeCount = computed(() => this.promos().filter((p) => p.isActive).length);
  readonly totalRedemptions = computed(() =>
    this.promos().reduce((sum, p) => sum + p.usageCount, 0)
  );

  protected readonly toggleMutation = injectMutation(() => ({
    mutationFn: (id: string) => this.promotionsApi.toggleActive(id),
    onSuccess: (updated) => {
      this.qc.invalidateQueries({ queryKey: ['promotions'] });
      this.toast.success(
        updated.isActive
          ? `Coupon ${updated.code} is now ACTIVE.`
          : `Coupon ${updated.code} is now PAUSED.`
      );
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to toggle coupon status.');
    },
  }));

  protected readonly createMutation = injectMutation(() => ({
    mutationFn: (data: Omit<Promotion, 'id' | 'usageCount' | 'createdAt'>) =>
      this.promotionsApi.create(data),
    onSuccess: (created) => {
      this.qc.invalidateQueries({ queryKey: ['promotions'] });
      this.showCreateModal.set(false);
      this.toast.success(`Coupon "${created.code}" created successfully.`);
      this.resetModalForm();
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to create coupon.');
    },
  }));

  async toggleActive(promo: Promotion): Promise<void> {
    try {
      await this.toggleMutation.mutateAsync(promo.id);
    } catch {
      // Handled in query cache
    }
  }

  async saveCoupon(): Promise<void> {
    if (!this.newCode.trim()) return;

    const payload = {
      code: this.newCode.trim().toUpperCase(),
      description: this.newDesc.trim() || 'Store promotional campaign discount',
      discountType: this.newType,
      discountValue: Number(this.newValue),
      minOrderAmount: Number(this.newMinSpend),
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
      usageLimit: 500,
      isActive: true,
    };

    try {
      await this.createMutation.mutateAsync(payload);
    } catch {
      // Handled in query cache
    }
  }

  private resetModalForm(): void {
    this.newCode = '';
    this.newDesc = '';
    this.newType = 'PERCENTAGE';
    this.newValue = 20;
    this.newMinSpend = 100;
  }
}
