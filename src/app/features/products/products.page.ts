import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { ColumnDef, StockFeatures } from '@tanstack/angular-table';
import { CatalogApi } from '../../api/catalog.api';
import { Product, ProductVariant } from '../../models/product';
import { DataTableComponent } from '../../shared/data-table/data-table.component';
import { VariantStockMatrixComponent } from './variant-stock-matrix.component';

interface CategoryFilter {
  key: string;
  label: string;
}

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    CurrencyPipe,
    DataTableComponent,
    VariantStockMatrixComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Products & Inventory</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage your apparel catalog, multi-variant stock matrices, and SKU pricing.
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

      <!-- Category Filter Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Product Categories">
          @for (cat of categories; track cat.key) {
            <button
              type="button"
              (click)="onCategorySelected(cat.key)"
              class="whitespace-nowrap px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer"
              [class.border-neutral-900]="selectedCategory() === cat.key"
              [class.text-neutral-900]="selectedCategory() === cat.key"
              [class.border-transparent]="selectedCategory() !== cat.key"
              [class.text-neutral-500]="selectedCategory() !== cat.key"
              [class.hover:text-neutral-700]="selectedCategory() !== cat.key"
              [class.hover:border-neutral-300]="selectedCategory() !== cat.key"
            >
              {{ cat.label }}
            </button>
          }
        </nav>
      </div>

      <!-- Main Products DataTable -->
      <app-data-table
        [data]="productsList()"
        [columns]="columns"
        [loading]="productsQuery.isLoading()"
        [error]="productsQuery.isError() ? 'Failed to load products. Please retry.' : null"
        emptyMessage="No products found in this category."
        filterPlaceholder="Search products or SKU..."
        (rowClick)="onProductSelected($event)"
      />

      <!-- Quick Variant Stock Matrix Drawer -->
      @if (selectedProduct(); as product) {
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
              <div class="flex items-center gap-3">
                @if (product.images.length > 0) {
                  <img
                    [src]="product.images[0]"
                    [alt]="product.title"
                    class="w-12 h-12 rounded-lg object-cover border border-neutral-200"
                  />
                }
                <div>
                  <h2 id="stock-drawer-title" class="text-base font-bold text-neutral-900">
                    {{ product.title }}
                  </h2>
                  <div class="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                    <span class="font-medium text-neutral-700">{{ product.category }}</span>
                    <span>&bull;</span>
                    <span class="font-mono">{{ product.basePrice | currency:'USD' }}</span>
                  </div>
                </div>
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

            <!-- Drawer Body: Variant Stock Matrix -->
            <div class="p-6 space-y-6 flex-1 overflow-y-auto">
              <app-variant-stock-matrix
                #matrix
                [variants]="product.variants"
                [savingVariantId]="savingVariantId()"
                (stockChange)="onVariantStockCommit($event)"
              />

              <!-- Product Details Card -->
              <div class="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2 text-xs">
                <span class="font-semibold text-neutral-800 uppercase tracking-wider block">Description</span>
                <p class="text-neutral-600 leading-relaxed">{{ product.description }}</p>
              </div>
            </div>

            <!-- Drawer Footer -->
            <div class="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <a
                [routerLink]="['/products', product.id, 'edit']"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
              >
                <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit Full Product
              </a>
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
  private readonly qc = injectQueryClient();
  private readonly router = inject(Router);

  protected readonly matrixRef = viewChild<VariantStockMatrixComponent>('matrix');

  protected readonly selectedCategory = signal<string>('ALL');
  protected readonly selectedProduct = signal<Product | null>(null);
  protected readonly savingVariantId = signal<string | null>(null);

  protected readonly categories: CategoryFilter[] = [
    { key: 'ALL', label: 'All Categories' },
    { key: 'Tops', label: 'Tops' },
    { key: 'Bottoms', label: 'Bottoms' },
    { key: 'Outerwear', label: 'Outerwear' },
    { key: 'Accessories', label: 'Accessories' },
    { key: 'Footwear', label: 'Footwear' },
  ];

  // TanStack Query to fetch products
  protected readonly productsQuery = injectQuery(() => ({
    queryKey: ['products', this.selectedCategory()],
    queryFn: () =>
      this.api.list({
        category: this.selectedCategory(),
        size: 50,
      }),
  }));

  protected readonly productsList = computed<Product[]>(() => {
    return this.productsQuery.data()?.content ?? [];
  });

  // TanStack Mutation for inline variant stock updates
  protected readonly updateStockMutation = injectMutation(() => ({
    mutationFn: (v: { variantId: string; newStock: number }) =>
      this.api.updateVariantStock(v.variantId, v.newStock),
    onSuccess: (updatedVariant) => {
      this.savingVariantId.set(null);
      this.qc.invalidateQueries({ queryKey: ['products'] });

      // Update in-place in selectedProduct
      const current = this.selectedProduct();
      if (current) {
        const nextVariants = current.variants.map((v) =>
          v.id === updatedVariant.id ? updatedVariant : v
        );
        this.selectedProduct.set({ ...current, variants: nextVariants });
      }
    },
    onError: (err: any, variables) => {
      this.savingVariantId.set(null);
      const current = this.selectedProduct();
      if (current) {
        const variant = current.variants.find((v) => v.id === variables.variantId);
        if (variant) {
          this.matrixRef()?.revertStock(
            variables.variantId,
            variant.stockQuantity,
            'Failed to save stock update to server. Value reverted.'
          );
        }
      }
    },
  }));

  // Column definitions for DataTable
  protected readonly columns: ColumnDef<StockFeatures, Product, any>[] = [
    {
      id: 'title',
      header: 'Product',
      accessorKey: 'title',
      cell: (info) => {
        const row = info.row.original;
        return `${row.title} (${row.variants.length} variants)`;
      },
    },
    {
      id: 'category',
      header: 'Category',
      accessorKey: 'category',
      cell: (info) => info.getValue(),
    },
    {
      id: 'basePrice',
      header: 'Base Price',
      accessorKey: 'basePrice',
      cell: (info) => `$${Number(info.getValue()).toFixed(2)}`,
    },
    {
      id: 'totalStock',
      header: 'Total Stock',
      cell: (info) => {
        const row = info.row.original;
        const total = row.variants.reduce((acc, v) => acc + v.stockQuantity, 0);
        return `${total} units`;
      },
    },
    {
      id: 'status',
      header: 'Stock Status',
      cell: (info) => {
        const row = info.row.original;
        const total = row.variants.reduce((acc, v) => acc + v.stockQuantity, 0);
        const hasZero = row.variants.some((v) => v.stockQuantity <= 0);

        if (total <= 0) {
          return 'OUT_OF_STOCK';
        }
        if (hasZero || total < 5) {
          return 'LOW_STOCK';
        }
        return 'IN_STOCK';
      },
    },
  ];

  onCategorySelected(category: string): void {
    this.selectedCategory.set(category);
  }

  onProductSelected(prod: Product): void {
    this.selectedProduct.set(prod);
  }

  closeDrawer(): void {
    this.selectedProduct.set(null);
  }

  async onVariantStockCommit(event: { variantId: string; newStock: number }): Promise<void> {
    this.savingVariantId.set(event.variantId);
    try {
      await this.updateStockMutation.mutateAsync(event);
    } catch {
      // Handled in onError
    }
  }

  refresh(): void {
    this.qc.invalidateQueries({ queryKey: ['products'] });
  }
}
