import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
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
import { ProductSummary } from '../../models/product';
import { Category, Department } from '../../models/taxonomy';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';
import { VariantStockMatrixComponent } from './variant-stock-matrix.component';

type ActiveStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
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

      <!-- Status Filter Tabs (Active / Inactive / All) -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Product Status Filter">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onStatusFilterChange(tab.key)"
              class="whitespace-nowrap px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer"
              [class.border-neutral-900]="activeFilter() === tab.key"
              [class.text-neutral-900]="activeFilter() === tab.key"
              [class.border-transparent]="activeFilter() !== tab.key"
              [class.text-neutral-500]="activeFilter() !== tab.key"
              [attr.data-testid]="'status-tab-' + tab.key"
            >
              {{ tab.label }}
            </button>
          }
        </nav>
      </div>

      <!-- Search & Live Taxonomy Filter Toolbar -->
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

      <!-- Product Detail & Variant Stock Drawer -->
      @if (selectedProductId() !== null) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-drawer-title"
        >
          <div
            class="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200"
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
        d.categories.map((c) => ({ id: c.id, label: `${d.name} — ${c.name}` })),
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
    };
  });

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

  protected readonly adjustStockMutation = injectMutation(() => ({
    mutationFn: (v: { variantId: string; delta: number; newStock: number; originalStock: number }) =>
      this.api.adjustVariantStock(v.variantId, v.delta),
    onSuccess: (_res, vars) => {
      this.savingVariantId.set(null);
      const productId = this.selectedProductId();
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      if (productId !== null) {
        void this.qc.invalidateQueries({ queryKey: ['admin', 'products', 'detail', productId] });
      }
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
      this.toast.success(`Stock updated to ${vars.newStock} units.`);
    },
    onError: (err: unknown, vars) => {
      this.savingVariantId.set(null);
      const apiErr = normalizeApiError(err);
      this.matrixRef()?.revertStock(vars.variantId, vars.originalStock, apiErr.message);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly toggleStatusMutation = injectMutation(() => ({
    mutationFn: (v: { id: number; isActive: boolean }) => this.api.updateStatus(v.id, v.isActive),
    onSuccess: (_res, vars) => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      this.toast.success(vars.isActive ? 'Product activated.' : 'Product deactivated.');
    },
    onError: (err: unknown) => {
      this.toast.error(normalizeApiError(err).message);
    },
  }));

  protected readonly deleteProductMutation = injectMutation(() => ({
    mutationFn: (id: number) => this.api.delete(id),
    onSuccess: (_res, id) => {
      if (this.selectedProductId() === id) {
        this.closeDrawer();
      }
      void this.qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'summary'] });
      this.toast.success('Product moved to trash.');
    },
    onError: (err: unknown) => {
      this.toast.error(normalizeApiError(err).message);
    },
  }));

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
