import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { CatalogApi } from '../../api/catalog.api';
import { ProductVariant } from '../../models/product';
import { INITIAL_MOCK_PRODUCTS } from '../../core/mock/data/mock-products';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { ToastService } from '../../shared/toast/toast.service';

interface StockRow {
  productTitle: string;
  variant: ProductVariant;
}

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CopyButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Inventory & Stock Radar</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Real-time SKU quantities, restock alerts, and multi-variant stock matrix management.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <a
            routerLink="/products/new"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
          >
            + New Stock SKU
          </a>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Tracked SKUs</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ totalSkus() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">In Stock Units</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5">{{ inStockUnits() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Low Stock Warnings</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-amber-600 mt-1.5">{{ lowStockCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Out of Stock</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-rose-600 mt-1.5">{{ outOfStockCount() }}</p>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="stockFilter.set('ALL')"
            [class.bg-neutral-900]="stockFilter() === 'ALL'"
            [class.text-white]="stockFilter() === 'ALL'"
            [class.bg-neutral-100]="stockFilter() !== 'ALL'"
            [class.text-neutral-700]="stockFilter() !== 'ALL'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            All Variants
          </button>
          <button
            type="button"
            (click)="stockFilter.set('LOW')"
            [class.bg-neutral-900]="stockFilter() === 'LOW'"
            [class.text-white]="stockFilter() === 'LOW'"
            [class.bg-neutral-100]="stockFilter() !== 'LOW'"
            [class.text-neutral-700]="stockFilter() !== 'LOW'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Low Stock (&le; 5)
          </button>
          <button
            type="button"
            (click)="stockFilter.set('OUT')"
            [class.bg-neutral-900]="stockFilter() === 'OUT'"
            [class.text-white]="stockFilter() === 'OUT'"
            [class.bg-neutral-100]="stockFilter() !== 'OUT'"
            [class.text-neutral-700]="stockFilter() !== 'OUT'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Out of Stock (0)
          </button>
        </div>

        <div class="relative w-full sm:max-w-xs">
          <svg class="w-4 h-4 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search SKU, product or color..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
          />
        </div>
      </div>

      <!-- Stock Table -->
      <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs overflow-hidden">
        @if (productsQuery.isLoading()) {
          <div class="p-8 space-y-4 animate-pulse">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (filteredStockRows().length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500">
            <p>No inventory variants match your selected filter.</p>
            @if (searchQuery() || stockFilter() !== 'ALL') {
              <button
                type="button"
                (click)="searchQuery.set(''); stockFilter.set('ALL')"
                class="mt-3 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
              >
                Reset Stock Filters
              </button>
            }
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th class="px-5 py-3.5">Product & SKU</th>
                  <th class="px-5 py-3.5">Color Swatch</th>
                  <th class="px-5 py-3.5">Size</th>
                  <th class="px-5 py-3.5">Quantity</th>
                  <th class="px-5 py-3.5">Stock Status</th>
                  <th class="px-5 py-3.5 text-right">Quick Update</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (row of filteredStockRows(); track row.variant.id) {
                  <tr class="hover:bg-neutral-50/60 transition-colors">
                    <td class="px-5 py-4">
                      <div>
                        <p class="font-semibold text-neutral-900 text-xs">{{ row.productTitle }}</p>
                        <div class="mt-0.5">
                          <app-copy-button [text]="row.variant.sku" label="SKU" />
                        </div>
                      </div>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <span
                          class="w-3.5 h-3.5 rounded-full border border-neutral-300 shadow-2xs"
                          [style.backgroundColor]="row.variant.colorHex"
                        ></span>
                        <span class="font-medium text-neutral-800">{{ row.variant.colorName }}</span>
                      </div>
                    </td>

                    <td class="px-5 py-4 font-mono font-medium text-neutral-900 whitespace-nowrap">
                      {{ row.variant.size }}
                    </td>

                    <td class="px-5 py-4 font-mono font-bold text-neutral-900 whitespace-nowrap">
                      {{ row.variant.stockQuantity }} units
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      @if (row.variant.stockQuantity === 0) {
                        <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          Out of Stock
                        </span>
                      } @else if (row.variant.stockQuantity <= 5) {
                        <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          Low Stock
                        </span>
                      } @else {
                        <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          In Stock
                        </span>
                      }
                    </td>

                    <td class="px-5 py-4 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="adjustStock(row.variant, -1)"
                          [disabled]="row.variant.stockQuantity <= 0"
                          class="w-7 h-7 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 text-neutral-700 font-bold cursor-pointer transition-colors"
                          title="Decrease by 1"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          (click)="adjustStock(row.variant, 5)"
                          class="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 font-semibold cursor-pointer transition-colors"
                          title="Add 5 units"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          (click)="adjustStock(row.variant, 20)"
                          class="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 font-semibold cursor-pointer transition-colors"
                          title="Add 20 units"
                        >
                          +20
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class InventoryPage {
  private readonly catalogApi = inject(CatalogApi);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal('');
  readonly stockFilter = signal<'ALL' | 'LOW' | 'OUT'>('ALL');

  protected readonly productsQuery = injectQuery(() => ({
    queryKey: ['admin', 'inventory', 'products'],
    queryFn: () => this.catalogApi.list({ size: 100 }),
  }));

  readonly stockRows = computed<StockRow[]>(() => {
    const products = this.productsQuery.data()?.content ?? INITIAL_MOCK_PRODUCTS;
    const rows: StockRow[] = [];
    for (const p of products) {
      for (const v of p.variants) {
        rows.push({ productTitle: p.title, variant: v });
      }
    }
    return rows;
  });

  readonly filteredStockRows = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const filter = this.stockFilter();

    return this.stockRows().filter((r) => {
      if (filter === 'LOW' && r.variant.stockQuantity > 5) return false;
      if (filter === 'OUT' && r.variant.stockQuantity !== 0) return false;

      if (!q) return true;
      return (
        r.productTitle.toLowerCase().includes(q) ||
        r.variant.sku.toLowerCase().includes(q) ||
        r.variant.colorName.toLowerCase().includes(q)
      );
    });
  });

  readonly totalSkus = computed(() => this.stockRows().length);
  readonly inStockUnits = computed(() =>
    this.stockRows().reduce((sum, r) => sum + r.variant.stockQuantity, 0)
  );
  readonly lowStockCount = computed(
    () => this.stockRows().filter((r) => r.variant.stockQuantity > 0 && r.variant.stockQuantity <= 5).length
  );
  readonly outOfStockCount = computed(
    () => this.stockRows().filter((r) => r.variant.stockQuantity === 0).length
  );

  async adjustStock(variant: ProductVariant, delta: number): Promise<void> {
    const nextVal = Math.max(0, variant.stockQuantity + delta);
    await this.catalogApi.updateVariantStock(variant.id, nextVal);
    this.qc.invalidateQueries({ queryKey: ['admin', 'inventory', 'products'] });
    this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    this.toast.info(`SKU ${variant.sku} stock updated to ${nextVal} units.`);
  }
}
