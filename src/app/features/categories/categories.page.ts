import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { CatalogApi } from '../../api/catalog.api';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  itemCount: number;
  featured: boolean;
  active: boolean;
  description: string;
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Product Categories</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Organize catalog taxonomy, store navigation hierarchies, and department filters.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            (click)="openAddModal()"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Category
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Categories</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ categories().length }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Active in Store</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5">{{ activeCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Featured Collections</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-[#944434] mt-1.5">{{ featuredCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Catalog Products</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5">{{ totalProducts() }}</p>
        </div>
      </div>

      <!-- Search & Filter Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex items-center justify-between">
        <div class="relative w-full max-w-sm">
          <svg class="w-4 h-4 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search categories..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
          />
        </div>
      </div>

      <!-- Categories Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        @for (cat of filteredCategories(); track cat.id) {
          <div class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2 mb-2">
                <div class="flex items-center gap-2">
                  <h3 class="font-bold text-sm text-neutral-900 tracking-tight">{{ cat.name }}</h3>
                  @if (cat.featured) {
                    <span class="px-2 py-0.5 text-[10px] font-semibold bg-[#FBF2EE] text-[#944434] border border-[#FADAD6] rounded-full">
                      Featured
                    </span>
                  }
                </div>
                <span
                  class="w-2 h-2 rounded-full"
                  [class.bg-emerald-500]="cat.active"
                  [class.bg-neutral-300]="!cat.active"
                  [title]="cat.active ? 'Active' : 'Inactive'"
                ></span>
              </div>

              <p class="text-xs text-neutral-500 line-clamp-2 mb-4 leading-relaxed">
                {{ cat.description }}
              </p>
            </div>

            <div class="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
              <span class="font-mono text-neutral-600 font-medium">
                {{ cat.itemCount }} Products
              </span>
              <a
                [routerLink]="['/products']"
                [queryParams]="{ category: cat.name }"
                class="font-semibold text-[#944434] hover:text-[#7E3729] cursor-pointer inline-flex items-center gap-1"
              >
                View Items &rarr;
              </a>
            </div>
          </div>
        }
      </div>

      <!-- Simple Add Category Modal -->
      @if (showAddModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">Add New Category</h3>
              <button
                type="button"
                (click)="showAddModal.set(false)"
                class="text-neutral-400 hover:text-neutral-600 p-1"
              >
                ✕
              </button>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  [(ngModel)]="newCatName"
                  placeholder="e.g. Silk & Cashmere"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
                <textarea
                  [(ngModel)]="newCatDesc"
                  placeholder="Brief description for customer catalog browsing..."
                  rows="3"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                ></textarea>
              </div>

              <div class="flex items-center gap-2 pt-1">
                <input type="checkbox" id="featuredCheck" [(ngModel)]="newCatFeatured" class="rounded text-[#944434] focus:ring-[#944434]" />
                <label for="featuredCheck" class="text-xs font-medium text-neutral-700 cursor-pointer">Feature on storefront homepage</label>
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
              <button
                type="button"
                (click)="showAddModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="saveNewCategory()"
                [disabled]="!newCatName.trim()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                Save Category
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CategoriesPage {
  readonly searchQuery = signal<string>('');
  readonly showAddModal = signal<boolean>(false);

  newCatName = '';
  newCatDesc = '';
  newCatFeatured = false;

  readonly categories = signal<CategoryItem[]>([
    { id: 'cat-1', name: 'Tops', slug: 'tops', itemCount: 18, featured: true, active: true, description: 'Linen shirts, structured knit tees, tailored poplin overshirts.' },
    { id: 'cat-2', name: 'Bottoms', slug: 'bottoms', itemCount: 14, featured: true, active: true, description: 'Pleated trousers, raw denim, and relaxed drawstring linen shorts.' },
    { id: 'cat-3', name: 'Dresses', slug: 'dresses', itemCount: 12, featured: true, active: true, description: 'Bias-cut silk slip dresses, sculpted crepe gowns, and eveningwear.' },
    { id: 'cat-4', name: 'Outerwear', slug: 'outerwear', itemCount: 9, featured: false, active: true, description: 'Double-breasted wool coats, trench jackets, and leather bombers.' },
    { id: 'cat-5', name: 'Accessories', slug: 'accessories', itemCount: 22, featured: true, active: true, description: 'Full-grain leather totes, woven belts, silk scarves, and eyewear.' },
    { id: 'cat-6', name: 'Footwear', slug: 'footwear', itemCount: 11, featured: false, active: true, description: 'Handcrafted leather loafers, mule sandals, and minimalist court shoes.' },
  ]);

  readonly filteredCategories = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.categories();
    return this.categories().filter(
      (c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
    );
  });

  readonly activeCount = computed(() => this.categories().filter((c) => c.active).length);
  readonly featuredCount = computed(() => this.categories().filter((c) => c.featured).length);
  readonly totalProducts = computed(() =>
    this.categories().reduce((sum, c) => sum + c.itemCount, 0)
  );

  openAddModal(): void {
    this.newCatName = '';
    this.newCatDesc = '';
    this.newCatFeatured = false;
    this.showAddModal.set(true);
  }

  saveNewCategory(): void {
    if (!this.newCatName.trim()) return;

    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      name: this.newCatName.trim(),
      slug: this.newCatName.trim().toLowerCase().replace(/\s+/g, '-'),
      itemCount: 0,
      featured: this.newCatFeatured,
      active: true,
      description: this.newCatDesc.trim() || 'Store catalog category collection.',
    };

    this.categories.update((prev) => [newCat, ...prev]);
    this.showAddModal.set(false);
  }
}
