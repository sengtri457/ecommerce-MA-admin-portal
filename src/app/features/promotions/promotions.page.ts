import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface PromoCode {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minSpend: number;
  usageCount: number;
  maxUsage: number;
  active: boolean;
  expiresAt: string;
}

@Component({
  selector: 'app-promotions-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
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
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Discount Delivered</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-[#944434] mt-1.5">\$4,820</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Conversion Boost</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5">+14.2%</p>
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
                <th class="px-5 py-3.5">Expires</th>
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
                    @if (promo.discountType === 'PERCENT') {
                      {{ promo.discountValue }}% OFF
                    } @else {
                      \${{ promo.discountValue }} OFF
                    }
                  </td>

                  <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                    \${{ promo.minSpend }}
                  </td>

                  <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                    {{ promo.usageCount }} / {{ promo.maxUsage }}
                  </td>

                  <td class="px-5 py-4 text-neutral-500 whitespace-nowrap">
                    {{ promo.expiresAt }}
                  </td>

                  <td class="px-5 py-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      (click)="toggleActive(promo)"
                      [class.bg-emerald-50]="promo.active"
                      [class.text-emerald-700]="promo.active"
                      [class.border-emerald-200]="promo.active"
                      [class.bg-neutral-100]="!promo.active"
                      [class.text-neutral-500]="!promo.active"
                      [class.border-neutral-200]="!promo.active"
                      class="px-2.5 py-1 text-xs font-semibold border rounded-md cursor-pointer transition-colors"
                    >
                      {{ promo.active ? 'Active' : 'Disabled' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class PromotionsPage {
  readonly showCreateModal = signal(false);

  readonly promos = signal<PromoCode[]>([
    {
      id: 'promo-1',
      code: 'SUMMER26',
      description: 'Exclusive 20% seasonal storewide markdown',
      discountType: 'PERCENT',
      discountValue: 20,
      minSpend: 150,
      usageCount: 142,
      maxUsage: 500,
      active: true,
      expiresAt: 'Aug 31, 2026',
    },
    {
      id: 'promo-2',
      code: 'VIP50',
      description: 'Private client VIP $50 cart reduction',
      discountType: 'FIXED',
      discountValue: 50,
      minSpend: 250,
      usageCount: 38,
      maxUsage: 100,
      active: true,
      expiresAt: 'Dec 31, 2026',
    },
    {
      id: 'promo-3',
      code: 'FREESHIP',
      description: 'Phnom Penh complimentary same-day courier dispatch',
      discountType: 'FIXED',
      discountValue: 10,
      minSpend: 80,
      usageCount: 290,
      maxUsage: 1000,
      active: true,
      expiresAt: 'Nov 30, 2026',
    },
  ]);

  readonly activeCount = computed(() => this.promos().filter((p) => p.active).length);
  readonly totalRedemptions = computed(() =>
    this.promos().reduce((sum, p) => sum + p.usageCount, 0)
  );

  toggleActive(promo: PromoCode): void {
    this.promos.update((list) =>
      list.map((p) => (p.id === promo.id ? { ...p, active: !p.active } : p))
    );
  }
}
