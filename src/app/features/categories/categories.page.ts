import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { Department, Category, Subcategory } from '../../models/taxonomy';
import { INITIAL_MOCK_TAXONOMY } from '../../core/mock/data/mock-taxonomy';
import { ToastService } from '../../shared/toast/toast.service';

interface DisplayCategory {
  id: string;
  name: string;
  slug: string;
  departmentId: string;
  departmentName: string;
  subcategories: Subcategory[];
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
            (click)="openAddSubModal()"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Subcategory
          </button>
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
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Departments</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-[#944434] mt-1.5">{{ departments().length }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Catalog Subcategories</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5">{{ totalSubcategories() }}</p>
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
            placeholder="Search categories or departments..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
          />
        </div>

        @if (taxonomyQuery.isLoading()) {
          <span class="text-xs text-neutral-400 animate-pulse">Syncing taxonomy...</span>
        }
      </div>

      <!-- Categories Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        @for (cat of filteredCategories(); track cat.id) {
          <div class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2 mb-2">
                <div class="flex items-center gap-2">
                  <h3 class="font-bold text-sm text-neutral-900 tracking-tight">{{ cat.name }}</h3>
                  <span class="px-2 py-0.5 text-[10px] font-semibold bg-[#FBF2EE] text-[#944434] border border-[#FADAD6] rounded-full">
                    {{ cat.departmentName }}
                  </span>
                </div>
                <span
                  class="w-2 h-2 rounded-full"
                  [class.bg-emerald-500]="cat.active"
                  [class.bg-neutral-300]="!cat.active"
                  [title]="cat.active ? 'Active' : 'Inactive'"
                ></span>
              </div>

              <p class="text-xs text-neutral-500 line-clamp-2 mb-3 leading-relaxed">
                {{ cat.description }}
              </p>

              <!-- Subcategories Badges & Add Button -->
              <div class="mb-4">
                <div class="flex flex-wrap items-center gap-1.5">
                  @for (sub of cat.subcategories; track sub.id) {
                    <span class="px-2 py-0.5 text-[10px] font-mono rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                      {{ sub.name }}
                    </span>
                  }
                  <button
                    type="button"
                    (click)="openAddSubModal(cat.id)"
                    class="px-2 py-0.5 text-[10px] font-semibold text-[#944434] border border-dashed border-[#FADAD6] hover:border-[#944434] rounded bg-[#FBF2EE]/60 hover:bg-[#FBF2EE] cursor-pointer inline-flex items-center gap-0.5 transition-colors"
                    title="Add subcategory to {{ cat.name }}"
                  >
                    + Add Sub
                  </button>
                </div>
              </div>
            </div>

            <div class="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
              <span class="font-mono text-neutral-600 font-medium">
                {{ cat.subcategories.length }} Subcategories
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

      <!-- Add Category Modal -->
      @if (showAddModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">Add New Category</h3>
              <button
                type="button"
                (click)="showAddModal.set(false)"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Target Department *</label>
                <select
                  [(ngModel)]="selectedDeptId"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                >
                  @for (dept of departments(); track dept.id) {
                    <option [value]="dept.id">{{ dept.name }}</option>
                  }
                </select>
              </div>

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
                [disabled]="!newCatName.trim() || createCategoryMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                @if (createCategoryMutation.isPending()) {
                  Saving...
                } @else {
                  Save Category
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add Subcategory Modal -->
      @if (showAddSubModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">Add New Subcategory</h3>
              <button
                type="button"
                (click)="showAddSubModal.set(false)"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Parent Category *</label>
                <select
                  [(ngModel)]="selectedCatIdForSub"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                >
                  @for (cat of categories(); track cat.id) {
                    <option [value]="cat.id">{{ cat.departmentName }} &rarr; {{ cat.name }}</option>
                  }
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Subcategory Name *</label>
                <input
                  type="text"
                  [(ngModel)]="newSubName"
                  placeholder="e.g. Mechanical Keyboards"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
              <button
                type="button"
                (click)="showAddSubModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="saveNewSubcategory()"
                [disabled]="!newSubName.trim() || !selectedCatIdForSub || createSubcategoryMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                @if (createSubcategoryMutation.isPending()) {
                  Saving...
                } @else {
                  Save Subcategory
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CategoriesPage {
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal<string>('');
  readonly showAddModal = signal<boolean>(false);
  readonly showAddSubModal = signal<boolean>(false);

  selectedDeptId = '';
  newCatName = '';
  newCatDesc = '';

  selectedCatIdForSub = '';
  newSubName = '';

  protected readonly taxonomyQuery = injectQuery(() => ({
    queryKey: ['taxonomy-tree'],
    queryFn: () => this.taxonomyApi.getTree(),
  }));

  readonly departments = computed<Department[]>(() =>
    this.taxonomyQuery.data() ?? INITIAL_MOCK_TAXONOMY
  );

  readonly categories = computed<DisplayCategory[]>(() => {
    const list: DisplayCategory[] = [];
    for (const dept of this.departments()) {
      for (const cat of dept.categories) {
        list.push({
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          departmentId: dept.id,
          departmentName: dept.name,
          subcategories: cat.subcategories || [],
          itemCount: (cat.subcategories?.length || 1) * 12,
          featured: true,
          active: true,
          description: `Fine collection of ${cat.name.toLowerCase()} curated for ${dept.name.toLowerCase()}.`,
        });
      }
    }
    return list;
  });

  readonly filteredCategories = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.categories();
    return this.categories().filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.departmentName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  });

  readonly activeCount = computed(() => this.categories().filter((c) => c.active).length);
  readonly totalSubcategories = computed(() =>
    this.categories().reduce((sum, c) => sum + c.subcategories.length, 0)
  );

  protected readonly createCategoryMutation = injectMutation(() => ({
    mutationFn: (v: { deptId: string; name: string }) =>
      this.taxonomyApi.createCategory(v.deptId, v.name),
    onSuccess: (cat) => {
      this.qc.invalidateQueries({ queryKey: ['taxonomy-tree'] });
      this.showAddModal.set(false);
      this.toast.success(`Category "${cat.name}" added to catalog.`);
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to create category.');
    },
  }));

  protected readonly createSubcategoryMutation = injectMutation(() => ({
    mutationFn: (v: { catId: string; name: string }) =>
      this.taxonomyApi.createSubcategory(v.catId, v.name),
    onSuccess: (sub) => {
      this.qc.invalidateQueries({ queryKey: ['taxonomy-tree'] });
      this.showAddSubModal.set(false);
      this.newSubName = '';
      this.toast.success(`Subcategory "${sub.name}" created.`);
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to create subcategory.');
    },
  }));

  openAddModal(): void {
    const firstDept = this.departments()[0];
    this.selectedDeptId = firstDept ? firstDept.id : '';
    this.newCatName = '';
    this.newCatDesc = '';
    this.showAddModal.set(true);
  }

  openAddSubModal(categoryId?: string): void {
    if (categoryId) {
      this.selectedCatIdForSub = categoryId;
    } else {
      this.selectedCatIdForSub = this.categories()[0]?.id || '';
    }
    this.newSubName = '';
    this.showAddSubModal.set(true);
  }

  async saveNewCategory(): Promise<void> {
    if (!this.newCatName.trim()) return;
    const deptId = this.selectedDeptId || this.departments()[0]?.id;
    if (!deptId) return;

    try {
      await this.createCategoryMutation.mutateAsync({
        deptId,
        name: this.newCatName.trim(),
      });
    } catch {
      // Handled by query cache
    }
  }

  async saveNewSubcategory(): Promise<void> {
    if (!this.newSubName.trim() || !this.selectedCatIdForSub) return;

    try {
      await this.createSubcategoryMutation.mutateAsync({
        catId: this.selectedCatIdForSub,
        name: this.newSubName.trim(),
      });
    } catch {
      // Handled by query cache
    }
  }
}
