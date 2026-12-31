import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { AnalyticsApi } from '../../api/analytics.api';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { normalizeApiError } from '../../core/http/api-adapter';
import { ProductDetail, ProductVariant } from '../../models/product';
import { Category, Department } from '../../models/taxonomy';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { ToastService } from '../../shared/toast/toast.service';
import { mapWithConcurrency } from '../../shared/utils/concurrency';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';

export const INVENTORY_DETAIL_CONCURRENCY = 4;
export const INVENTORY_LOW_STOCK_THRESHOLD = 5;

export interface InventoryStockRow {
  productId: number;
  productTitle: string;
  productBrand: string;
  variant: ProductVariant;
}

interface InventoryPageBatch {
  products: ProductDetail[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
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
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Inventory &amp; Stock Radar</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Paginated active catalog variants with delta stock adjustments and global low-stock alerts.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="inventoryQuery.isFetching() || summaryQuery.isFetching()"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors"
            data-testid="inventory-refresh-btn"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
          <a
            routerLink="/products/new"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
          >
            + New Product SKU
          </a>
        </div>
      </div>

      @if (summaryQuery.isError()) {
        <div
          class="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4 text-xs text-amber-900"
          data-testid="inventory-summary-error"
        >
          <span>{{ summaryErrorMessage() }}</span>
          <button
            type="button"
            (click)="summaryQuery.refetch()"
            class="px-3 py-1 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-50 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      }

      <!-- Metrics Strip: Strictly Distinguishing Page-Scoped vs Global Totals -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs" data-testid="metric-page-skus">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">SKUs on This Page</p>
            <span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-100 text-neutral-600">Page</span>
          </div>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ skusOnPage() }}</p>
          <p class="text-[11px] text-neutral-500 mt-1">
            From {{ pageProductCount() }} of {{ totalProducts() }} active products
          </p>
        </div>

        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs" data-testid="metric-page-units">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">Units on This Page</p>
            <span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-100 text-neutral-600">Page</span>
          </div>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-700 mt-1.5">{{ unitsOnPage() }}</p>
          <p class="text-[11px] text-neutral-500 mt-1">
            Combined stock across variants on page {{ pageIndex() + 1 }}
          </p>
        </div>

        <div class="p-4 sm:p-5 bg-white border border-amber-200/90 rounded-2xl shadow-xs" data-testid="metric-global-low-stock">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
              Global Low Stock Alerts (&le; {{ lowStockThreshold() }})
            </p>
            <span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 text-amber-800 border border-amber-200">Global</span>
          </div>
          @if (summaryQuery.isLoading()) {
            <div class="h-8 w-16 bg-neutral-100 rounded-md animate-pulse mt-1.5"></div>
          } @else {
            <p class="text-2xl font-bold font-mono tracking-tight text-amber-700 mt-1.5">
              {{ globalLowStockCount() !== null ? globalLowStockCount() : '--' }}
            </p>
          }
          <p class="text-[11px] text-neutral-500 mt-1">
            All active variants store-wide
          </p>
        </div>

        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs" data-testid="metric-page-out-of-stock">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">Out of Stock on This Page</p>
            <span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-100 text-neutral-600">Page</span>
          </div>
          <p class="text-2xl font-bold font-mono tracking-tight text-rose-700 mt-1.5">{{ outOfStockOnPage() }}</p>
          <p class="text-[11px] text-neutral-500 mt-1">
            Variants at 0 units in current batch
          </p>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="relative lg:col-span-2">
            <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search active products by title or brand..."
              [ngModel]="searchInput()"
              (ngModelChange)="onSearchInput($event)"
              aria-label="Search active products by title or brand"
              data-testid="inventory-search-input"
              class="w-full pl-9 pr-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
            />
          </div>

          <select
            [ngModel]="selectedDepartmentId()"
            (ngModelChange)="onDepartmentSelected($event)"
            aria-label="Filter by department"
            data-testid="inventory-department-filter"
            class="px-3 py-2 border border-neutral-200 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            @for (dept of departments(); track dept.id) {
              <option [value]="dept.id">{{ dept.name }}</option>
            }
          </select>

          <select
            [ngModel]="selectedCategoryId()"
            (ngModelChange)="onCategorySelected($event)"
            aria-label="Filter by category"
            data-testid="inventory-category-filter"
            class="px-3 py-2 border border-neutral-200 rounded-lg text-xs bg-white text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            @for (cat of filteredCategoryOptions(); track cat.id) {
              <option [value]="cat.id">{{ cat.label }}</option>
            }
          </select>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter variants on current page by stock level">
            <button
              type="button"
              (click)="stockFilter.set('ALL')"
              [class.bg-neutral-900]="stockFilter() === 'ALL'"
              [class.text-white]="stockFilter() === 'ALL'"
              [class.bg-neutral-100]="stockFilter() !== 'ALL'"
              [class.text-neutral-700]="stockFilter() !== 'ALL'"
              data-testid="stock-filter-ALL"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              All on Page ({{ skusOnPage() }})
            </button>
            <button
              type="button"
              (click)="stockFilter.set('LOW')"
              [class.bg-neutral-900]="stockFilter() === 'LOW'"
              [class.text-white]="stockFilter() === 'LOW'"
              [class.bg-neutral-100]="stockFilter() !== 'LOW'"
              [class.text-neutral-700]="stockFilter() !== 'LOW'"
              data-testid="stock-filter-LOW"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Low Stock (&le; {{ lowStockThreshold() }})
            </button>
            <button
              type="button"
              (click)="stockFilter.set('OUT')"
              [class.bg-neutral-900]="stockFilter() === 'OUT'"
              [class.text-white]="stockFilter() === 'OUT'"
              [class.bg-neutral-100]="stockFilter() !== 'OUT'"
              [class.text-neutral-700]="stockFilter() !== 'OUT'"
              data-testid="stock-filter-OUT"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Out of Stock (0)
            </button>
          </div>

          @if (inventoryQuery.isFetching() && !inventoryQuery.isLoading()) {
            <span class="text-[11px] text-neutral-500 font-medium" data-testid="inventory-syncing">
              Syncing stock levels...
            </span>
          }
        </div>
      </div>

      <!-- Stock Table -->
      <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs overflow-hidden">
        @if (inventoryQuery.isLoading()) {
          <div class="p-8 space-y-4 animate-pulse" data-testid="inventory-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (inventoryQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="inventory-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load inventory stock</p>
            <p class="text-xs text-rose-700">{{ inventoryErrorMessage() }}</p>
            <button
              type="button"
              (click)="inventoryQuery.refetch()"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
              data-testid="inventory-retry-btn"
            >
              Retry
            </button>
          </div>
        } @else if (filteredStockRows().length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500 space-y-3" data-testid="inventory-empty">
            <p class="font-medium text-neutral-700">
              @if (stockRows().length === 0) {
                No active product variants found for this page or filter.
              } @else {
                No variants on this page match the selected stock status filter.
              }
            </p>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="resetFilters()"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
                data-testid="inventory-reset-filters-btn"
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
                  <th scope="col" class="px-5 py-3.5">Product &amp; SKU</th>
                  <th scope="col" class="px-5 py-3.5">Color Swatch</th>
                  <th scope="col" class="px-5 py-3.5">Size</th>
                  <th scope="col" class="px-5 py-3.5">Quantity</th>
                  <th scope="col" class="px-5 py-3.5">Stock Status</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Quick Delta Update</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (row of filteredStockRows(); track row.variant.id) {
                  <tr class="hover:bg-neutral-50/60 transition-colors" [attr.data-testid]="'inventory-row-' + row.variant.id">
                    <td class="px-5 py-4">
                      <div>
                        <a
                          [routerLink]="['/products', row.productId, 'edit']"
                          class="font-semibold text-neutral-900 hover:underline text-xs"
                        >
                          {{ row.productTitle }}
                        </a>
                        <span class="ml-1.5 text-[11px] text-neutral-400">{{ row.productBrand }}</span>
                        <div class="mt-0.5">
                          <app-copy-button [text]="row.variant.sku" label="SKU" />
                        </div>
                      </div>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <span
                          class="w-3.5 h-3.5 rounded-full border border-neutral-300 shadow-2xs shrink-0"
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
                      } @else if (row.variant.stockQuantity <= lowStockThreshold()) {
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
                        @if (isVariantPending(row.variant.id)) {
                          <span class="text-[11px] text-neutral-500 mr-1" [attr.data-testid]="'variant-saving-' + row.variant.id">
                            Saving...
                          </span>
                        }
                        <button
                          type="button"
                          (click)="adjustStock(row, -1)"
                          [disabled]="row.variant.stockQuantity <= 0 || isVariantPending(row.variant.id)"
                          class="w-7 h-7 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-700 font-bold cursor-pointer transition-colors"
                          [attr.aria-label]="'Decrease stock by 1 for ' + row.variant.sku"
                          [attr.data-testid]="'stock-dec-1-' + row.variant.id"
                          title="Decrease by 1"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          (click)="adjustStock(row, 5)"
                          [disabled]="isVariantPending(row.variant.id)"
                          class="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-700 font-semibold cursor-pointer transition-colors"
                          [attr.aria-label]="'Add 5 units for ' + row.variant.sku"
                          [attr.data-testid]="'stock-inc-5-' + row.variant.id"
                          title="Add 5 units"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          (click)="adjustStock(row, 20)"
                          [disabled]="isVariantPending(row.variant.id)"
                          class="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-700 font-semibold cursor-pointer transition-colors"
                          [attr.aria-label]="'Add 20 units for ' + row.variant.sku"
                          [attr.data-testid]="'stock-inc-20-' + row.variant.id"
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

        <!-- Server-Side Product Pagination Footer -->
        @if (!inventoryQuery.isLoading() && !inventoryQuery.isError() && totalProducts() > 0) {
          <div class="px-5 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="inventory-pagination-summary">
              Product page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }}
              ({{ totalProducts() }} active products, {{ skusOnPage() }} variants on this page)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || inventoryQuery.isFetching()"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                data-testid="inventory-prev-page"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || inventoryQuery.isFetching()"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                data-testid="inventory-next-page"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class InventoryPage {
  private readonly catalogApi = inject(CatalogApi);
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;

  readonly searchInput = signal<string>('');
  readonly debouncedSearch = toDebouncedSignal(this.searchInput, 300);
  readonly selectedDepartmentId = signal<string>('ALL');
  readonly selectedCategoryId = signal<string>('ALL');
  readonly stockFilter = signal<'ALL' | 'LOW' | 'OUT'>('ALL');
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 10;

  readonly pendingVariantIds = signal<ReadonlySet<string>>(new Set());

  protected readonly taxonomyQuery = injectQuery(() => ({
    queryKey: ['admin', 'taxonomy', 'tree'],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal }) => this.taxonomyApi.getTree(signal),
  }));

  protected readonly summaryQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'summary'],
    queryFn: () => this.analyticsApi.getSummary(INVENTORY_LOW_STOCK_THRESHOLD),
  }));

  protected readonly inventoryQuery = injectQuery(() => {
    const page = this.pageIndex();
    const searchTerm = this.debouncedSearch().trim();
    const departmentId = this.selectedDepartmentId();
    const categoryId = this.selectedCategoryId();

    return {
      queryKey: [
        'admin',
        'inventory',
        {
          page,
          size: this.pageSize,
          searchTerm,
          departmentId,
          categoryId,
        },
      ],
      queryFn: async ({ signal }): Promise<InventoryPageBatch> => {
        const listRes = await this.catalogApi.list(
          {
            active: true,
            page,
            size: this.pageSize,
            sort: 'createdAt,desc',
            searchTerm: searchTerm || undefined,
            departmentId: departmentId !== 'ALL' ? departmentId : undefined,
            categoryId: categoryId !== 'ALL' ? categoryId : undefined,
          },
          signal,
        );

        const details = await mapWithConcurrency(
          listRes.content,
          INVENTORY_DETAIL_CONCURRENCY,
          (product, _idx, abortSignal) =>
            this.qc.fetchQuery({
              queryKey: ['admin', 'products', 'detail', product.id],
              queryFn: ({ signal: detailSignal }) =>
                this.catalogApi.getById(product.id, abortSignal ?? detailSignal),
              staleTime: 30_000,
            }),
          signal,
        );

        return {
          products: details,
          page: listRes.number,
          size: listRes.size,
          totalElements: listRes.totalElements,
          totalPages: listRes.totalPages,
        };
      },
    };
  });

  readonly departments = computed<Department[]>(() => this.taxonomyQuery.data() ?? []);

  readonly filteredCategories = computed<Category[]>(() => {
    const deptId = this.selectedDepartmentId();
    if (deptId === 'ALL') {
      return this.departments().flatMap((d) => d.categories);
    }
    return this.departments().find((d) => d.id === deptId)?.categories ?? [];
  });

  readonly filteredCategoryOptions = computed<Array<{ id: string; label: string }>>(() => {
    const deptId = this.selectedDepartmentId();
    if (deptId === 'ALL') {
      return this.departments().flatMap((d) =>
        d.categories.map((c) => ({ id: c.id, label: `${d.name} / ${c.name}` })),
      );
    }
    return this.filteredCategories().map((c) => ({ id: c.id, label: c.name }));
  });

  readonly stockRows = computed<InventoryStockRow[]>(() => {
    const products = this.inventoryQuery.data()?.products ?? [];
    const rows: InventoryStockRow[] = [];
    for (const product of products) {
      for (const variant of product.variants ?? []) {
        rows.push({
          productId: product.id,
          productTitle: product.title,
          productBrand: product.brand,
          variant,
        });
      }
    }
    return rows;
  });

  readonly filteredStockRows = computed<InventoryStockRow[]>(() => {
    const filter = this.stockFilter();
    const threshold = this.lowStockThreshold();

    return this.stockRows().filter((row) => {
      if (filter === 'LOW') {
        return row.variant.stockQuantity <= threshold;
      }
      if (filter === 'OUT') {
        return row.variant.stockQuantity === 0;
      }
      return true;
    });
  });

  readonly lowStockThreshold = computed<number>(
    () => this.summaryQuery.data()?.lowStockThreshold ?? INVENTORY_LOW_STOCK_THRESHOLD,
  );
  readonly globalLowStockCount = computed<number | null>(() => {
    const data = this.summaryQuery.data();
    return data ? data.lowStockVariantCount : null;
  });

  readonly skusOnPage = computed<number>(() => this.stockRows().length);
  readonly unitsOnPage = computed<number>(() =>
    this.stockRows().reduce((sum, r) => sum + r.variant.stockQuantity, 0),
  );
  readonly outOfStockOnPage = computed<number>(
    () => this.stockRows().filter((r) => r.variant.stockQuantity === 0).length,
  );

  readonly pageProductCount = computed<number>(
    () => this.inventoryQuery.data()?.products.length ?? 0,
  );
  readonly totalProducts = computed<number>(
    () => this.inventoryQuery.data()?.totalElements ?? 0,
  );
  readonly totalPages = computed<number>(() => this.inventoryQuery.data()?.totalPages ?? 0);

  readonly hasActiveFilters = computed<boolean>(
    () =>
      this.searchInput().trim().length > 0 ||
      this.selectedDepartmentId() !== 'ALL' ||
      this.selectedCategoryId() !== 'ALL' ||
      this.stockFilter() !== 'ALL',
  );

  protected readonly inventoryErrorMessage = computed<string>(() => {
    const err = this.inventoryQuery.error();
    return err instanceof Error && err.message
      ? err.message
      : 'Unable to fetch active products and variant stock levels.';
  });

  protected readonly summaryErrorMessage = computed<string>(() => {
    const err = this.summaryQuery.error();
    return err instanceof Error && err.message
      ? `Global low-stock alert count unavailable: ${err.message}`
      : 'Global low-stock alert count unavailable.';
  });

  constructor() {
    effect(() => {
      this.debouncedSearch();
      this.pageIndex.set(0);
    });
  }

  onSearchInput(value: string): void {
    this.searchInput.set(value);
  }

  onDepartmentSelected(deptId: string): void {
    this.selectedDepartmentId.set(deptId);
    this.selectedCategoryId.set('ALL');
    this.pageIndex.set(0);
  }

  onCategorySelected(catId: string): void {
    this.selectedCategoryId.set(catId);
    this.pageIndex.set(0);
  }

  resetFilters(): void {
    this.searchInput.set('');
    this.selectedDepartmentId.set('ALL');
    this.selectedCategoryId.set('ALL');
    this.stockFilter.set('ALL');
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

  isVariantPending(variantId: string): boolean {
    return this.pendingVariantIds().has(variantId);
  }

  async adjustStock(row: InventoryStockRow, delta: number): Promise<void> {
    const variant = row.variant;
    if (delta === 0) return;
    if (this.pendingVariantIds().has(variant.id)) return;
    const expectedStock = variant.stockQuantity + delta;
    if (expectedStock < 0) return;

    this.setVariantPending(variant.id, true);
    const previousInventory = this.qc.getQueriesData<InventoryPageBatch>({
      queryKey: ['admin', 'inventory'],
    });
    const detailKey = ['admin', 'products', 'detail', row.productId] as const;
    const previousDetail = this.qc.getQueryData<ProductDetail>(detailKey);

    this.qc.setQueriesData<InventoryPageBatch>({ queryKey: ['admin', 'inventory'] }, (old) => {
      if (!old) return old;
      return {
        ...old,
        products: old.products.map((prod) =>
          prod.id === row.productId
            ? {
                ...prod,
                variants: (prod.variants ?? []).map((v) =>
                  v.id === variant.id ? { ...v, stockQuantity: expectedStock } : v,
                ),
              }
            : prod,
        ),
      };
    });
    if (previousDetail) {
      this.qc.setQueryData<ProductDetail>(detailKey, {
        ...previousDetail,
        variants: (previousDetail.variants ?? []).map((v) =>
          v.id === variant.id ? { ...v, stockQuantity: expectedStock } : v,
        ),
      });
    }

    try {
      await this.catalogApi.adjustVariantStock(variant.id, delta);
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
      const signedDelta = delta > 0 ? `+${delta}` : `${delta}`;
      this.toast.success(`SKU ${variant.sku} adjusted by ${signedDelta} (now ${expectedStock} units).`);
    } catch (err: unknown) {
      for (const [key, data] of previousInventory) {
        this.qc.setQueryData(key, data);
      }
      if (previousDetail) {
        this.qc.setQueryData(detailKey, previousDetail);
      }
      this.toast.error(normalizeApiError(err).message);
    } finally {
      this.setVariantPending(variant.id, false);
    }
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
  }

  private setVariantPending(variantId: string, pending: boolean): void {
    this.pendingVariantIds.update((prev) => {
      const next = new Set(prev);
      if (pending) {
        next.add(variantId);
      } else {
        next.delete(variantId);
      }
      return next;
    });
  }
}
