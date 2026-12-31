import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { CatalogApi } from '../../api/catalog.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { normalizeApiError } from '../../core/http/api-adapter';
import { AdminDeletedProduct, ProductDetail, ProductSummary, ProductVariant } from '../../models/product';
import { PagedResponse } from '../../models/pagination';
import { Category, Department } from '../../models/taxonomy';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';
import { VariantStockMatrixComponent } from './variant-stock-matrix.component';

type ActiveStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'TRASH';
type TrashScope = 'PRODUCTS' | 'VARIANTS';

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    VariantStockMatrixComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Products &amp; Catalog</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage catalog listings, pricing, product visibility, and variant stock levels.
          </p>
        </div>

        <div class="flex items-center gap-3">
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
          <a
            routerLink="/products/new"
            class="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Product
          </a>
        </div>
      </div>

      <!-- Status Filter Tabs (Active / Inactive / All / Trash) -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Product Status Filter">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onStatusFilterChange(tab.key)"
              class="whitespace-nowrap px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer"
              [class.border-neutral-900]="activeFilter() === tab.key && tab.key !== 'TRASH'"
              [class.text-neutral-900]="activeFilter() === tab.key && tab.key !== 'TRASH'"
              [class.border-rose-600]="activeFilter() === tab.key && tab.key === 'TRASH'"
              [class.text-rose-700]="activeFilter() === tab.key && tab.key === 'TRASH'"
              [class.font-semibold]="activeFilter() === tab.key"
              [class.border-transparent]="activeFilter() !== tab.key"
              [class.text-neutral-500]="activeFilter() !== tab.key && tab.key !== 'TRASH'"
              [class.hover:text-neutral-800]="activeFilter() !== tab.key && tab.key !== 'TRASH'"
              [class.text-rose-600]="activeFilter() !== tab.key && tab.key === 'TRASH'"
              [class.hover:text-rose-700]="activeFilter() !== tab.key && tab.key === 'TRASH'"
              [class.hover:border-rose-300]="activeFilter() !== tab.key && tab.key === 'TRASH'"
              [attr.aria-current]="activeFilter() === tab.key ? 'page' : null"
              [attr.data-testid]="'status-tab-' + tab.key"
            >
              {{ tab.label }}
            </button>
          }
        </nav>
      </div>

      <!-- Search & Live Taxonomy Filter Toolbar -->
      @if (activeFilter() === 'TRASH') {
        <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs space-y-3" data-testid="trash-toolbar">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50 p-1" role="group" aria-label="Trash item type">
              <button
                type="button"
                (click)="onTrashScopeChange('PRODUCTS')"
                data-testid="trash-scope-products"
                [attr.aria-pressed]="trashScope() === 'PRODUCTS'"
                class="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                [class.bg-neutral-900]="trashScope() === 'PRODUCTS'"
                [class.text-white]="trashScope() === 'PRODUCTS'"
                [class.text-neutral-600]="trashScope() !== 'PRODUCTS'"
              >
                Deleted Products
              </button>
              <button
                type="button"
                (click)="onTrashScopeChange('VARIANTS')"
                data-testid="trash-scope-variants"
                [attr.aria-pressed]="trashScope() === 'VARIANTS'"
                class="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                [class.bg-neutral-900]="trashScope() === 'VARIANTS'"
                [class.text-white]="trashScope() === 'VARIANTS'"
                [class.text-neutral-600]="trashScope() !== 'VARIANTS'"
              >
                Deleted Variants
              </button>
            </div>

            @if (trashScope() === 'PRODUCTS') {
              <button
                type="button"
                (click)="confirmClearDeletedProducts()"
                [disabled]="deletedProductsList().length === 0 || isTrashMutating()"
                data-testid="clear-deleted-products-btn"
                class="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg cursor-pointer transition-colors"
              >
                Empty Product Trash
              </button>
            } @else {
              <button
                type="button"
                (click)="confirmClearDeletedVariants()"
                [disabled]="deletedVariantsList().length === 0 || isTrashMutating()"
                data-testid="clear-deleted-variants-btn"
                class="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg cursor-pointer transition-colors"
              >
                Empty Variant Trash
              </button>
            }
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="relative lg:col-span-2">
              <input
                type="text"
                [ngModel]="searchInput()"
                (ngModelChange)="onSearchInput($event)"
                [placeholder]="trashScope() === 'PRODUCTS' ? 'Search deleted products by title or brand...' : 'Search deleted variants by SKU, color, or size...'"
                aria-label="Search trash"
                class="w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                data-testid="trash-search-input"
              />
              <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            @if (trashScope() === 'PRODUCTS') {
              <select
                [ngModel]="selectedDepartmentId()"
                (ngModelChange)="onDepartmentSelected($event)"
                class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900"
                data-testid="trash-department-filter"
                aria-label="Filter deleted products by department"
              >
                <option value="ALL">All Departments</option>
                @for (dept of departments(); track dept.id) {
                  <option [value]="dept.id">{{ dept.name }}</option>
                }
              </select>

              <select
                [ngModel]="selectedCategoryId()"
                (ngModelChange)="onCategorySelected($event)"
                class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900"
                data-testid="trash-category-filter"
                aria-label="Filter deleted products by category"
              >
                <option value="ALL">All Categories</option>
                @for (cat of filteredCategoryOptions(); track cat.id) {
                  <option [value]="cat.id">{{ cat.label }}</option>
                }
              </select>
            }
          </div>
        </div>

        <!-- Trash Tables -->
        <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          @if (trashScope() === 'PRODUCTS') {
            @if (deletedProductsQuery.isLoading()) {
              <div class="p-6 space-y-3 animate-pulse" data-testid="deleted-products-loading">
                @for (i of [1, 2, 3, 4]; track i) {
                  <div class="h-12 bg-neutral-100 rounded-lg"></div>
                }
              </div>
            } @else if (deletedProductsQuery.isError()) {
              <div class="p-8 text-center space-y-3 bg-rose-50/50" data-testid="deleted-products-error">
                <p class="text-sm font-semibold text-rose-900">Failed to load deleted products</p>
                <p class="text-xs text-rose-700">{{ deletedProductsErrorMessage() }}</p>
                <button
                  type="button"
                  (click)="deletedProductsQuery.refetch()"
                  class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            } @else if (deletedProductsList().length === 0) {
              <div class="p-12 text-center text-neutral-500 space-y-2" data-testid="deleted-products-empty">
                <p class="text-sm font-medium text-neutral-700">Product trash is empty</p>
                <p class="text-xs text-neutral-400">Soft-deleted products appear here for restoration or permanent removal.</p>
              </div>
            } @else {
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm border-collapse">
                  <thead class="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600 font-semibold uppercase tracking-wider">
                    <tr>
                      <th scope="col" class="py-2.5 px-3">Product</th>
                      <th scope="col" class="py-2.5 px-3">Brand</th>
                      <th scope="col" class="py-2.5 px-3">Taxonomy</th>
                      <th scope="col" class="py-2.5 px-3">Pricing</th>
                      <th scope="col" class="py-2.5 px-3">Deleted At</th>
                      <th scope="col" class="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-neutral-100">
                    @for (prod of deletedProductsList(); track prod.id) {
                      <tr class="hover:bg-neutral-50/80 transition-colors" [attr.data-testid]="'deleted-product-row-' + prod.id">
                        <td class="py-2.5 px-3">
                          <div class="flex items-center gap-2.5 min-w-0 max-w-[240px]">
                            @if (prod.thumbnailUrl) {
                              <img
                                [src]="prod.thumbnailUrl"
                                [alt]="prod.title"
                                width="36"
                                height="36"
                                class="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                              />
                            } @else {
                              <div class="w-9 h-9 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-[10px] font-mono text-neutral-400 shrink-0">
                                NO IMG
                              </div>
                            }
                            <div class="min-w-0">
                              <p class="font-semibold text-xs text-neutral-900 truncate" [title]="prod.title">{{ prod.title }}</p>
                              <p class="text-[11px] text-neutral-400 font-mono truncate">#{{ prod.id }}</p>
                            </div>
                          </div>
                        </td>
                        <td class="py-2.5 px-3 text-xs text-neutral-700 whitespace-nowrap">{{ prod.brand }}</td>
                        <td class="py-2.5 px-3 text-xs text-neutral-600 whitespace-nowrap">
                          {{ formatDeletedTaxonomy(prod) }}
                        </td>
                        <td class="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                          <span class="font-semibold text-neutral-900">{{ prod.basePrice | currency:'USD' }}</span>
                        </td>
                        <td class="py-2.5 px-3 text-xs text-neutral-500 whitespace-nowrap">
                          {{ prod.deletedAt | date: 'medium' }}
                        </td>
                        <td class="py-2.5 px-3 text-right whitespace-nowrap">
                          <div class="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              (click)="restoreDeletedProduct(prod)"
                              [disabled]="isTrashMutating()"
                              [attr.data-testid]="'restore-product-btn-' + prod.id"
                              class="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed rounded-md cursor-pointer transition-colors"
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              (click)="confirmPermanentDeleteProduct(prod)"
                              [disabled]="isTrashMutating()"
                              [attr.data-testid]="'permanent-delete-product-btn-' + prod.id"
                              class="px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed rounded-md cursor-pointer transition-colors"
                            >
                              Delete Permanently
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
                <span data-testid="deleted-products-pagination-summary">
                  Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, deletedProductsTotalPages()) }} ({{ deletedProductsTotalElements() }} deleted products)
                </span>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="prevPage()"
                    [disabled]="pageIndex() <= 0 || deletedProductsQuery.isFetching()"
                    class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    (click)="nextTrashPage(deletedProductsTotalPages())"
                    [disabled]="pageIndex() + 1 >= deletedProductsTotalPages() || deletedProductsQuery.isFetching()"
                    class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                  >
                    Next
                  </button>
                </div>
              </div>
            }
          } @else {
            @if (deletedVariantsQuery.isLoading()) {
              <div class="p-6 space-y-3 animate-pulse" data-testid="deleted-variants-loading">
                @for (i of [1, 2, 3, 4]; track i) {
                  <div class="h-12 bg-neutral-100 rounded-lg"></div>
                }
              </div>
            } @else if (deletedVariantsQuery.isError()) {
              <div class="p-8 text-center space-y-3 bg-rose-50/50" data-testid="deleted-variants-error">
                <p class="text-sm font-semibold text-rose-900">Failed to load deleted variants</p>
                <p class="text-xs text-rose-700">{{ deletedVariantsErrorMessage() }}</p>
                <button
                  type="button"
                  (click)="deletedVariantsQuery.refetch()"
                  class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            } @else if (deletedVariantsList().length === 0) {
              <div class="p-12 text-center text-neutral-500 space-y-2" data-testid="deleted-variants-empty">
                <p class="text-sm font-medium text-neutral-700">Variant trash is empty</p>
                <p class="text-xs text-neutral-400">Soft-deleted product variants appear here for restoration or permanent removal.</p>
              </div>
            } @else {
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm border-collapse">
                  <thead class="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600 font-semibold uppercase tracking-wider">
                    <tr>
                      <th scope="col" class="py-2.5 px-3">SKU</th>
                      <th scope="col" class="py-2.5 px-3">Color</th>
                      <th scope="col" class="py-2.5 px-3">Size</th>
                      <th scope="col" class="py-2.5 px-3">Stock Qty</th>
                      <th scope="col" class="py-2.5 px-3">Price Override</th>
                      <th scope="col" class="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-neutral-100">
                    @for (variant of deletedVariantsList(); track variant.id) {
                      <tr class="hover:bg-neutral-50/80 transition-colors" [attr.data-testid]="'deleted-variant-row-' + variant.id">
                        <td class="py-2.5 px-3 font-mono text-xs font-semibold text-neutral-900 whitespace-nowrap">
                          {{ variant.sku }}
                        </td>
                        <td class="py-2.5 px-3 text-xs text-neutral-700 whitespace-nowrap">
                          <span class="inline-flex items-center gap-2">
                            <span
                              class="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                              [style.background-color]="variant.colorHex"
                              aria-hidden="true"
                            ></span>
                            <span>{{ variant.colorName }}</span>
                          </span>
                        </td>
                        <td class="py-2.5 px-3 font-mono text-xs text-neutral-700 whitespace-nowrap">
                          {{ variant.size }}
                        </td>
                        <td class="py-2.5 px-3 font-mono text-xs text-neutral-800 whitespace-nowrap">
                          {{ variant.stockQuantity }}
                        </td>
                        <td class="py-2.5 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          @if (variant.priceOverride !== null && variant.priceOverride !== undefined) {
                            {{ variant.priceOverride | currency:'USD' }}
                          } @else {
                            Standard
                          }
                        </td>
                        <td class="py-2.5 px-3 text-right whitespace-nowrap">
                          <div class="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              (click)="restoreDeletedVariant(variant)"
                              [disabled]="isTrashMutating()"
                              [attr.data-testid]="'restore-variant-btn-' + variant.id"
                              class="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed rounded-md cursor-pointer transition-colors"
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              (click)="confirmPermanentDeleteVariant(variant)"
                              [disabled]="isTrashMutating()"
                              [attr.data-testid]="'permanent-delete-variant-btn-' + variant.id"
                              class="px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed rounded-md cursor-pointer transition-colors"
                            >
                              Delete Permanently
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
                <span data-testid="deleted-variants-pagination-summary">
                  Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, deletedVariantsTotalPages()) }} ({{ deletedVariantsTotalElements() }} deleted variants)
                </span>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="prevPage()"
                    [disabled]="pageIndex() <= 0 || deletedVariantsQuery.isFetching()"
                    class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    (click)="nextTrashPage(deletedVariantsTotalPages())"
                    [disabled]="pageIndex() + 1 >= deletedVariantsTotalPages() || deletedVariantsQuery.isFetching()"
                    class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                  >
                    Next
                  </button>
                </div>
              </div>
            }
          }
        </div>
      } @else {
      <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="relative lg:col-span-2">
          <input
            type="text"
            [ngModel]="searchInput()"
            (ngModelChange)="onSearchInput($event)"
            placeholder="Search products by title or brand..."
            class="w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
            data-testid="products-search-input"
          />
          <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <select
          [ngModel]="selectedDepartmentId()"
          (ngModelChange)="onDepartmentSelected($event)"
          class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
          data-testid="products-department-filter"
          aria-label="Filter by department"
        >
          <option value="ALL">All Departments</option>
          @for (dept of departments(); track dept.id) {
            <option [value]="dept.id">{{ dept.name }}</option>
          }
        </select>

        <select
          [ngModel]="selectedCategoryId()"
          (ngModelChange)="onCategorySelected($event)"
          class="px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
          data-testid="products-category-filter"
          aria-label="Filter by category"
        >
          <option value="ALL">All Categories</option>
          @for (cat of filteredCategoryOptions(); track cat.id) {
            <option [value]="cat.id">{{ cat.label }}</option>
          }
        </select>
      </div>

      <!-- Server-Paginated Products Table -->
      <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        @if (productsQuery.isLoading()) {
          <div class="p-6 space-y-3 animate-pulse" data-testid="products-loading">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (productsQuery.isError()) {
          <div class="p-8 text-center space-y-3 bg-rose-50/50" data-testid="products-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load products</p>
            <p class="text-xs text-rose-700">{{ productsErrorMessage() }}</p>
            <button
              type="button"
              (click)="productsQuery.refetch()"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (productsList().length === 0) {
          <div class="p-12 text-center text-neutral-500 space-y-2" data-testid="products-empty">
            <p class="text-sm font-medium text-neutral-700">No products found</p>
            <p class="text-xs text-neutral-400">Try adjusting your filters or create a new product.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm border-collapse">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600 font-semibold uppercase tracking-wider">
                <tr>
                  <th class="py-2.5 px-3">Product</th>
                  <th class="py-2.5 px-3">Brand</th>
                  <th class="py-2.5 px-3">Subcategory</th>
                  <th class="py-2.5 px-3">Pricing</th>
                  <th class="py-2.5 px-3">Tags</th>
                  <th class="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (prod of productsList(); track prod.id) {
                  <tr
                    (click)="onProductSelected(prod)"
                    class="hover:bg-neutral-50/80 transition-colors cursor-pointer"
                    [attr.data-testid]="'product-row-' + prod.id"
                  >
                    <td class="py-2.5 px-3">
                      <div class="flex items-center gap-2.5 min-w-0 max-w-[220px]">
                        @if (prod.images.length > 0) {
                          <img
                            [src]="prod.images[0].imageUrl"
                            [alt]="prod.title"
                            class="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                        } @else {
                          <div class="w-9 h-9 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-[10px] font-mono text-neutral-400 shrink-0">
                            NO IMG
                          </div>
                        }
                        <div class="min-w-0">
                          <p class="font-semibold text-xs text-neutral-900 truncate" [title]="prod.title">{{ prod.title }}</p>
                          <p class="text-[11px] text-neutral-400 font-mono truncate">#{{ prod.id }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="py-2.5 px-3 text-xs text-neutral-700 whitespace-nowrap">{{ prod.brand }}</td>
                    <td class="py-2.5 px-3 text-xs text-neutral-600 whitespace-nowrap">
                      {{ prod.subcategory?.name || '—' }}
                    </td>
                    <td class="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                      <div class="flex items-center gap-1.5">
                        <span class="font-semibold text-neutral-900">{{ prod.basePrice | currency:'USD' }}</span>
                        @if (prod.discountPercent > 0) {
                          <span class="text-[10px] line-through text-neutral-400">{{ prod.originalPrice | currency:'USD' }}</span>
                          <span class="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-700 rounded">
                            -{{ prod.discountPercent }}%
                          </span>
                        }
                      </div>
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      <div class="flex flex-wrap gap-1">
                        @if (prod.isNew) {
                          <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            New
                          </span>
                        }
                        @if (prod.isFeatured) {
                          <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            Featured
                          </span>
                        }
                        @if (!prod.isNew && !prod.isFeatured) {
                          <span class="text-xs text-neutral-400">—</span>
                        }
                      </div>
                    </td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap" (click)="$event.stopPropagation()">
                      <div class="inline-flex items-center gap-1">
                        <button
                          type="button"
                          (click)="onProductSelected(prod)"
                          class="px-2 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer"
                          [attr.data-testid]="'manage-stock-btn-' + prod.id"
                        >
                          Stock
                        </button>
                        <a
                          [routerLink]="['/products', prod.id, 'edit']"
                          class="px-2 py-1 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-50 rounded-md cursor-pointer"
                        >
                          Edit
                        </a>
                        <button
                          type="button"
                          (click)="confirmDeleteProduct(prod)"
                          [disabled]="deleteProductMutation.isPending()"
                          class="px-2 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 rounded-md cursor-pointer"
                          [attr.data-testid]="'delete-product-btn-' + prod.id"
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

          <!-- Server Pagination Footer -->
          <div class="px-4 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="products-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} products)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || productsQuery.isFetching()"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 cursor-pointer font-medium"
                data-testid="products-prev-page"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || productsQuery.isFetching()"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 cursor-pointer font-medium"
                data-testid="products-next-page"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>
      }

      <!-- Product Detail & Variant Stock Drawer -->
      @if (selectedProductId() !== null) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          (click)="closeDrawer()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-drawer-title"
          data-testid="product-detail-drawer"
        >
          <div
            class="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200"
            (click)="$event.stopPropagation()"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
              <div class="flex items-center gap-3 min-w-0">
                @if (selectedProductHeader(); as headerProd) {
                  @if (headerProd.images.length > 0) {
                    <img
                      [src]="headerProd.images[0].imageUrl"
                      [alt]="headerProd.title"
                      class="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0"
                    />
                  }
                  <div class="min-w-0">
                    <h2 id="stock-drawer-title" class="text-base font-bold text-neutral-900 truncate">
                      {{ headerProd.title }}
                    </h2>
                    <div class="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                      <span class="font-medium text-neutral-700">{{ headerProd.brand }}</span>
                      <span>&bull;</span>
                      <span class="font-mono">{{ headerProd.basePrice | currency:'USD' }}</span>
                    </div>
                  </div>
                }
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
              @if (detailQuery.isLoading()) {
                <div class="space-y-3 animate-pulse" data-testid="product-detail-loading">
                  <div class="h-10 bg-neutral-100 rounded-lg"></div>
                  <div class="h-32 bg-neutral-100 rounded-xl"></div>
                </div>
              } @else if (detailQuery.isError()) {
                <div class="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-2" data-testid="product-detail-error">
                  <p class="text-xs font-semibold text-rose-800">Failed to load product variants.</p>
                  <button
                    type="button"
                    (click)="detailQuery.refetch()"
                    class="px-3 py-1 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              } @else if (detailQuery.data(); as detail) {
                <!-- Visibility Status Controls -->
                <div class="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p class="text-xs font-semibold text-neutral-900">Catalog Visibility</p>
                    <p class="text-[11px] text-neutral-500">Toggle storefront availability for this product.</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      (click)="setProductStatus(detail.id, true)"
                      [disabled]="toggleStatusMutation.isPending()"
                      class="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg cursor-pointer"
                      data-testid="activate-product-btn"
                    >
                      Set Active
                    </button>
                    <button
                      type="button"
                      (click)="setProductStatus(detail.id, false)"
                      [disabled]="toggleStatusMutation.isPending()"
                      class="px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-50 rounded-lg cursor-pointer"
                      data-testid="deactivate-product-btn"
                    >
                      Set Inactive
                    </button>
                  </div>
                </div>

                <!-- Variant Stock Matrix (Delta-based stock adjustment) -->
                <app-variant-stock-matrix
                  #matrix
                  [variants]="detail.variants"
                  [savingVariantId]="savingVariantId()"
                  (stockChange)="onVariantStockCommit($event)"
                />

                <!-- Product Details Card -->
                <div class="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2 text-xs">
                  <span class="font-semibold text-neutral-800 uppercase tracking-wider block">Description</span>
                  <p class="text-neutral-600 leading-relaxed">{{ detail.description || 'No description provided.' }}</p>
                  @if (detail.material || detail.care) {
                    <div class="pt-2 border-t border-neutral-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      @if (detail.material) {
                        <p class="text-neutral-600"><span class="font-semibold text-neutral-800">Material:</span> {{ detail.material }}</p>
                      }
                      @if (detail.care) {
                        <p class="text-neutral-600"><span class="font-semibold text-neutral-800">Care:</span> {{ detail.care }}</p>
                      }
                    </div>
                  }
                </div>
              }
            </div>

            <!-- Drawer Footer -->
            <div class="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <a
                  [routerLink]="['/products', selectedProductId(), 'edit']"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
                >
                  Edit Full Product
                </a>
                @if (selectedProductHeader(); as p) {
                  <button
                    type="button"
                    (click)="confirmDeleteProduct(p)"
                    [disabled]="deleteProductMutation.isPending()"
                    class="px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Move to Trash
                  </button>
                }
              </div>
              <button
                type="button"
                (click)="closeDrawer()"
                class="px-4 py-2 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProductsPage {
  private readonly api = inject(CatalogApi);
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly route = inject(ActivatedRoute);
  private readonly qc = injectQueryClient();
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;
  protected readonly matrixRef = viewChild<VariantStockMatrixComponent>('matrix');

  readonly searchInput = signal<string>('');
  readonly debouncedSearch = toDebouncedSignal(this.searchInput, 300);
  readonly activeFilter = signal<ActiveStatusFilter>('ALL');
  readonly trashScope = signal<TrashScope>('PRODUCTS');
  readonly selectedDepartmentId = signal<string>('ALL');
  readonly selectedCategoryId = signal<string>('ALL');
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  protected readonly selectedProductId = signal<number | null>(null);
  protected readonly selectedProductSummary = signal<ProductSummary | null>(null);
  protected readonly savingVariantId = signal<string | null>(null);

  protected readonly statusTabs: ReadonlyArray<{ key: ActiveStatusFilter; label: string }> = [
    { key: 'ALL', label: 'All Products' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'INACTIVE', label: 'Inactive' },
    { key: 'TRASH', label: 'Trash' },
  ];

  protected readonly taxonomyQuery = injectQuery(() => ({
    queryKey: ['admin', 'taxonomy', 'tree'],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal: abortSignal }) => this.taxonomyApi.getTree(abortSignal),
  }));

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

  protected readonly productsQuery = injectQuery(() => {
    const activeParam =
      this.activeFilter() === 'ACTIVE'
        ? true
        : this.activeFilter() === 'INACTIVE'
          ? false
          : undefined;

    return {
      queryKey: [
        'admin',
        'products',
        'list',
        {
          page: this.pageIndex(),
          size: this.pageSize,
          searchTerm: this.debouncedSearch().trim(),
          departmentId: this.selectedDepartmentId(),
          categoryId: this.selectedCategoryId(),
          active: activeParam,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.api.list(
          {
            page: this.pageIndex(),
            size: this.pageSize,
            sort: 'createdAt,desc',
            searchTerm: this.debouncedSearch().trim() || undefined,
            departmentId:
              this.selectedDepartmentId() !== 'ALL' ? this.selectedDepartmentId() : undefined,
            categoryId:
              this.selectedCategoryId() !== 'ALL' ? this.selectedCategoryId() : undefined,
            active: activeParam,
          },
          abortSignal,
        ),
      enabled: this.activeFilter() !== 'TRASH',
    };
  });

  protected readonly deletedProductsQuery = injectQuery(() => ({
    queryKey: [
      'admin',
      'products',
      'deleted',
      {
        page: this.pageIndex(),
        size: this.pageSize,
        searchTerm: this.debouncedSearch().trim(),
        departmentId: this.selectedDepartmentId(),
        categoryId: this.selectedCategoryId(),
      },
    ],
    queryFn: ({ signal: abortSignal }) =>
      this.api.listDeleted(
        {
          page: this.pageIndex(),
          size: this.pageSize,
          sort: 'deletedAt,desc',
          searchTerm: this.debouncedSearch().trim() || undefined,
          departmentId:
            this.selectedDepartmentId() !== 'ALL' ? this.selectedDepartmentId() : undefined,
          categoryId:
            this.selectedCategoryId() !== 'ALL' ? this.selectedCategoryId() : undefined,
        },
        abortSignal,
      ),
    enabled: this.activeFilter() === 'TRASH' && this.trashScope() === 'PRODUCTS',
  }));

  protected readonly deletedVariantsQuery = injectQuery(() => ({
    queryKey: [
      'admin',
      'products',
      'variants',
      'deleted',
      {
        page: this.pageIndex(),
        size: this.pageSize,
        searchTerm: this.debouncedSearch().trim(),
      },
    ],
    queryFn: ({ signal: abortSignal }) =>
      this.api.listDeletedVariants(
        {
          page: this.pageIndex(),
          size: this.pageSize,
          sort: 'deletedAt,desc',
          searchTerm: this.debouncedSearch().trim() || undefined,
        },
        abortSignal,
      ),
    enabled: this.activeFilter() === 'TRASH' && this.trashScope() === 'VARIANTS',
  }));

  protected readonly detailQuery = injectQuery(() => {
    const productId = this.selectedProductId();
    return {
      queryKey: ['admin', 'products', 'detail', productId],
      queryFn: ({ signal: abortSignal }) => this.api.getById(productId!, abortSignal),
      enabled: productId !== null,
    };
  });

  protected readonly productsList = computed<ProductSummary[]>(
    () => this.productsQuery.data()?.content ?? [],
  );
  protected readonly totalElements = computed(
    () => this.productsQuery.data()?.totalElements ?? 0,
  );
  protected readonly totalPages = computed(() => this.productsQuery.data()?.totalPages ?? 0);

  protected readonly selectedProductHeader = computed<ProductSummary | null>(
    () => this.detailQuery.data() ?? this.selectedProductSummary(),
  );

  protected readonly productsErrorMessage = computed(() => {
    const err = this.productsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch products.';
  });

  protected readonly deletedProductsList = computed<AdminDeletedProduct[]>(
    () => this.deletedProductsQuery.data()?.content ?? [],
  );
  protected readonly deletedProductsTotalElements = computed(
    () => this.deletedProductsQuery.data()?.totalElements ?? 0,
  );
  protected readonly deletedProductsTotalPages = computed(
    () => this.deletedProductsQuery.data()?.totalPages ?? 0,
  );
  protected readonly deletedProductsErrorMessage = computed(() => {
    const err = this.deletedProductsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch deleted products.';
  });

  protected readonly deletedVariantsList = computed<ProductVariant[]>(
    () => this.deletedVariantsQuery.data()?.content ?? [],
  );
  protected readonly deletedVariantsTotalElements = computed(
    () => this.deletedVariantsQuery.data()?.totalElements ?? 0,
  );
  protected readonly deletedVariantsTotalPages = computed(
    () => this.deletedVariantsQuery.data()?.totalPages ?? 0,
  );
  protected readonly deletedVariantsErrorMessage = computed(() => {
    const err = this.deletedVariantsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch deleted variants.';
  });

  protected readonly adjustStockMutation = injectMutation(() => ({
    mutationFn: (v: { variantId: string; delta: number; newStock: number; originalStock: number }) =>
      this.api.adjustVariantStock(v.variantId, v.delta),
    onMutate: async (vars) => {
      const productId = this.selectedProductId();
      if (productId === null) return { productId: null, previousDetail: undefined as ProductDetail | undefined };
      const detailKey = ['admin', 'products', 'detail', productId] as const;
      await this.qc.cancelQueries({ queryKey: detailKey });
      const previousDetail = this.qc.getQueryData<ProductDetail>(detailKey);
      if (previousDetail) {
        this.qc.setQueryData<ProductDetail>(detailKey, {
          ...previousDetail,
          variants: previousDetail.variants.map((variant) =>
            variant.id === vars.variantId
              ? { ...variant, stockQuantity: vars.newStock }
              : variant,
          ),
        });
      }
      return { productId, previousDetail };
    },
    onSuccess: (_res, vars) => {
      this.savingVariantId.set(null);
      this.toast.success(`Stock updated to ${vars.newStock} units.`);
    },
    onError: (err: unknown, vars, context) => {
      this.savingVariantId.set(null);
      if (context?.productId !== null && context?.productId !== undefined && context.previousDetail) {
        this.qc.setQueryData(['admin', 'products', 'detail', context.productId], context.previousDetail);
      }
      const apiErr = normalizeApiError(err);
      this.matrixRef()?.revertStock(vars.variantId, vars.originalStock, apiErr.message);
      this.toast.error(apiErr.message);
    },
    onSettled: (_data, _error, _vars, context) => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      if (context?.productId !== null && context?.productId !== undefined) {
        void this.qc.invalidateQueries({ queryKey: ['admin', 'products', 'detail', context.productId] });
      }
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
    },
  }));

  protected readonly toggleStatusMutation = injectMutation(() => ({
    mutationFn: (v: { id: number; isActive: boolean }) => this.api.updateStatus(v.id, v.isActive),
    onMutate: async (vars) => {
      const currentFilter = this.activeFilter();
      const shouldRemoveFromCurrentTab =
        (currentFilter === 'ACTIVE' && !vars.isActive) ||
        (currentFilter === 'INACTIVE' && vars.isActive);
      if (!shouldRemoveFromCurrentTab) {
        return { previousLists: null as ReturnType<typeof this.snapshotProductLists> | null };
      }
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'list'] });
      const previousLists = this.snapshotProductLists();
      this.optimisticallyRemoveFromPagedCache<ProductSummary>(
        ['admin', 'products', 'list'],
        (item) => item.id === vars.id,
      );
      return { previousLists };
    },
    onSuccess: (_res, vars) => {
      this.toast.success(vars.isActive ? 'Product activated.' : 'Product deactivated.');
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previousLists) {
        this.restoreSnapshots(context.previousLists);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    },
  }));

  protected readonly deleteProductMutation = injectMutation(() => ({
    mutationFn: (id: number) => this.api.delete(id),
    onMutate: async (id: number) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'list'] });
      const previousLists = this.snapshotProductLists();
      this.optimisticallyRemoveFromPagedCache<ProductSummary>(
        ['admin', 'products', 'list'],
        (item) => item.id === id,
      );
      if (this.selectedProductId() === id) {
        this.closeDrawer();
      }
      return { previousLists };
    },
    onSuccess: () => {
      this.toast.success('Product moved to trash.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousLists) {
        this.restoreSnapshots(context.previousLists);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
    },
  }));

  protected readonly restoreProductMutation = injectMutation(() => ({
    mutationFn: (id: number) => this.api.restoreProduct(id),
    onMutate: async (id: number) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'deleted'] });
      const previousDeleted = this.qc.getQueriesData<PagedResponse<AdminDeletedProduct>>({
        queryKey: ['admin', 'products', 'deleted'],
      });
      this.optimisticallyRemoveFromPagedCache<AdminDeletedProduct>(
        ['admin', 'products', 'deleted'],
        (item) => item.id === id,
      );
      return { previousDeleted };
    },
    onSuccess: () => {
      this.toast.success('Product restored from trash.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousDeleted) {
        this.restoreSnapshots(context.previousDeleted);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly permanentDeleteProductMutation = injectMutation(() => ({
    mutationFn: (id: number) => this.api.permanentDeleteProduct(id),
    onMutate: async (id: number) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'deleted'] });
      const previousDeleted = this.qc.getQueriesData<PagedResponse<AdminDeletedProduct>>({
        queryKey: ['admin', 'products', 'deleted'],
      });
      this.optimisticallyRemoveFromPagedCache<AdminDeletedProduct>(
        ['admin', 'products', 'deleted'],
        (item) => item.id === id,
      );
      return { previousDeleted };
    },
    onSuccess: () => {
      this.toast.success('Product permanently deleted.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousDeleted) {
        this.restoreSnapshots(context.previousDeleted);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly clearDeletedProductsMutation = injectMutation(() => ({
    mutationFn: () => this.api.clearDeletedProducts(),
    onMutate: async () => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'deleted'] });
      const previousDeleted = this.qc.getQueriesData<PagedResponse<AdminDeletedProduct>>({
        queryKey: ['admin', 'products', 'deleted'],
      });
      this.optimisticallyClearPagedCache<AdminDeletedProduct>(['admin', 'products', 'deleted']);
      return { previousDeleted };
    },
    onSuccess: (res) => {
      this.toast.success(`Cleared ${res.deletedCount} deleted product(s) from trash.`);
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previousDeleted) {
        this.restoreSnapshots(context.previousDeleted);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly restoreVariantMutation = injectMutation(() => ({
    mutationFn: (variantId: string) => this.api.restoreVariant(variantId),
    onMutate: async (variantId: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'variants', 'deleted'] });
      const previousVariants = this.qc.getQueriesData<PagedResponse<ProductVariant>>({
        queryKey: ['admin', 'products', 'variants', 'deleted'],
      });
      this.optimisticallyRemoveFromPagedCache<ProductVariant>(
        ['admin', 'products', 'variants', 'deleted'],
        (item) => item.id === variantId,
      );
      return { previousVariants };
    },
    onSuccess: () => {
      this.toast.success('Product variant restored from trash.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousVariants) {
        this.restoreSnapshots(context.previousVariants);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly permanentDeleteVariantMutation = injectMutation(() => ({
    mutationFn: (variantId: string) => this.api.permanentDeleteVariant(variantId),
    onMutate: async (variantId: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'variants', 'deleted'] });
      const previousVariants = this.qc.getQueriesData<PagedResponse<ProductVariant>>({
        queryKey: ['admin', 'products', 'variants', 'deleted'],
      });
      this.optimisticallyRemoveFromPagedCache<ProductVariant>(
        ['admin', 'products', 'variants', 'deleted'],
        (item) => item.id === variantId,
      );
      return { previousVariants };
    },
    onSuccess: () => {
      this.toast.success('Product variant permanently deleted.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousVariants) {
        this.restoreSnapshots(context.previousVariants);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly clearDeletedVariantsMutation = injectMutation(() => ({
    mutationFn: () => this.api.clearDeletedVariants(),
    onMutate: async () => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'products', 'variants', 'deleted'] });
      const previousVariants = this.qc.getQueriesData<PagedResponse<ProductVariant>>({
        queryKey: ['admin', 'products', 'variants', 'deleted'],
      });
      this.optimisticallyClearPagedCache<ProductVariant>([
        'admin',
        'products',
        'variants',
        'deleted',
      ]);
      return { previousVariants };
    },
    onSuccess: (res) => {
      this.toast.success(`Cleared ${res.deletedCount} deleted variant(s) from trash.`);
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previousVariants) {
        this.restoreSnapshots(context.previousVariants);
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      this.invalidateCatalogCaches();
    },
  }));

  protected readonly isTrashMutating = computed<boolean>(
    () =>
      this.restoreProductMutation.isPending() ||
      this.permanentDeleteProductMutation.isPending() ||
      this.clearDeletedProductsMutation.isPending() ||
      this.restoreVariantMutation.isPending() ||
      this.permanentDeleteVariantMutation.isPending() ||
      this.clearDeletedVariantsMutation.isPending(),
  );

  constructor() {
    const initialCategoryId = this.route.snapshot.queryParamMap.get('categoryId');
    if (initialCategoryId) {
      this.selectedCategoryId.set(initialCategoryId);
    }

    // Reset page index when debounced search changes
    effect(() => {
      this.debouncedSearch();
      this.pageIndex.set(0);
    });
  }

  onSearchInput(value: string): void {
    this.searchInput.set(value);
  }

  onStatusFilterChange(status: ActiveStatusFilter): void {
    this.activeFilter.set(status);
    this.pageIndex.set(0);
    if (status === 'TRASH') {
      this.closeDrawer();
    }
  }

  onTrashScopeChange(scope: TrashScope): void {
    this.trashScope.set(scope);
    this.pageIndex.set(0);
  }

  nextTrashPage(totalPages: number): void {
    if (this.pageIndex() + 1 < totalPages) {
      this.pageIndex.update((p) => p + 1);
    }
  }

  formatDeletedTaxonomy(prod: AdminDeletedProduct): string {
    const parts = [prod.departmentName, prod.categoryName, prod.subcategoryName].filter(
      (p): p is string => Boolean(p && p.trim()),
    );
    return parts.length > 0 ? parts.join(' / ') : 'Unassigned';
  }

  async restoreDeletedProduct(prod: AdminDeletedProduct): Promise<void> {
    if (this.isTrashMutating()) return;
    try {
      await this.restoreProductMutation.mutateAsync(prod.id);
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmPermanentDeleteProduct(prod: AdminDeletedProduct): Promise<void> {
    if (this.isTrashMutating()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Permanently Delete Product',
      message: `Permanently delete "${prod.title}"? This removes the product permanently and cannot be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.permanentDeleteProductMutation.mutateAsync(prod.id);
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmClearDeletedProducts(): Promise<void> {
    if (this.isTrashMutating()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Empty Product Trash',
      message: 'Permanently delete all soft-deleted products in trash? This cannot be undone.',
      confirmText: 'Empty Trash',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.clearDeletedProductsMutation.mutateAsync();
    } catch {
      // Handled in mutation onError
    }
  }

  async restoreDeletedVariant(variant: ProductVariant): Promise<void> {
    if (this.isTrashMutating()) return;
    try {
      await this.restoreVariantMutation.mutateAsync(variant.id);
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmPermanentDeleteVariant(variant: ProductVariant): Promise<void> {
    if (this.isTrashMutating()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Permanently Delete Variant',
      message: `Permanently delete variant "${variant.sku}" (${variant.colorName}, ${variant.size})? This cannot be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.permanentDeleteVariantMutation.mutateAsync(variant.id);
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmClearDeletedVariants(): Promise<void> {
    if (this.isTrashMutating()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Empty Variant Trash',
      message: 'Permanently delete all soft-deleted product variants in trash? This cannot be undone.',
      confirmText: 'Empty Trash',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.clearDeletedVariantsMutation.mutateAsync();
    } catch {
      // Handled in mutation onError
    }
  }

  private invalidateCatalogCaches(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
  }

  private snapshotProductLists() {
    return this.qc.getQueriesData<PagedResponse<ProductSummary>>({
      queryKey: ['admin', 'products', 'list'],
    });
  }

  private optimisticallyRemoveFromPagedCache<T>(
    queryKey: readonly unknown[],
    predicate: (item: T) => boolean,
  ): void {
    this.qc.setQueriesData<PagedResponse<T>>({ queryKey }, (old) => {
      if (!old) return old;
      const nextContent = old.content.filter((item) => !predicate(item));
      if (nextContent.length === old.content.length) return old;
      const nextTotal = Math.max(0, old.totalElements - (old.content.length - nextContent.length));
      return {
        ...old,
        content: nextContent,
        totalElements: nextTotal,
        totalPages: old.size > 0 ? Math.ceil(nextTotal / old.size) : old.totalPages,
      };
    });
  }

  private optimisticallyClearPagedCache<T>(queryKey: readonly unknown[]): void {
    this.qc.setQueriesData<PagedResponse<T>>({ queryKey }, (old) => {
      if (!old) return old;
      return {
        ...old,
        content: [],
        totalElements: 0,
        totalPages: 0,
      };
    });
  }

  private restoreSnapshots<T>(snapshots: Array<[readonly unknown[], T | undefined]>): void {
    for (const [key, data] of snapshots) {
      this.qc.setQueryData(key, data);
    }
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

  onProductSelected(prod: ProductSummary): void {
    this.selectedProductSummary.set(prod);
    this.selectedProductId.set(prod.id);
  }

  closeDrawer(): void {
    this.selectedProductId.set(null);
    this.selectedProductSummary.set(null);
    this.savingVariantId.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedProductId() !== null) {
      this.closeDrawer();
    }
  }

  async onVariantStockCommit(event: { variantId: string; newStock: number }): Promise<void> {
    const detail = this.detailQuery.data();
    const variant = detail?.variants.find((v) => v.id === event.variantId);
    if (!variant) return;

    const delta = event.newStock - variant.stockQuantity;
    if (delta === 0) return;

    this.savingVariantId.set(event.variantId);
    try {
      await this.adjustStockMutation.mutateAsync({
        variantId: event.variantId,
        delta,
        newStock: event.newStock,
        originalStock: variant.stockQuantity,
      });
    } catch {
      // Handled in mutation onError
    }
  }

  async setProductStatus(id: number, isActive: boolean): Promise<void> {
    if (this.toggleStatusMutation.isPending()) return;
    try {
      await this.toggleStatusMutation.mutateAsync({ id, isActive });
    } catch {
      // Handled in mutation onError
    }
  }

  async confirmDeleteProduct(prod: ProductSummary): Promise<void> {
    if (this.deleteProductMutation.isPending()) return;

    const confirmed = await this.confirmDialog.open({
      title: 'Move Product to Trash',
      message: `Soft-delete "${prod.title}"? It will be hidden from the storefront and can be restored from trash.`,
      confirmText: 'Delete Product',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteProductMutation.mutateAsync(prod.id);
    } catch {
      // Handled in mutation onError
    }
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
  }
}
