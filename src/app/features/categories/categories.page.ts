import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { applyFieldErrorsToForm, normalizeApiError } from '../../core/http/api-adapter';
import {
  CategoryRequest,
  Department,
  DepartmentRequest,
  Subcategory,
  SubcategoryRequest,
} from '../../models/taxonomy';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

export interface DisplayCategory {
  id: string;
  name: string;
  slug: string;
  departmentId: string;
  departmentName: string;
  imageUrl?: string | null;
  iconUrl?: string | null;
  displayOrder?: number | null;
  subcategories: Subcategory[];
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Product Categories</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Organize catalog departments, categories, and subcategories for storefront navigation.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            (click)="openDepartmentModal()"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 shadow-xs cursor-pointer transition-colors"
            data-testid="add-department-btn"
          >
            + Add Department
          </button>
          <button
            type="button"
            (click)="openSubcategoryModal()"
            [disabled]="categories().length === 0"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors"
            data-testid="add-subcategory-btn"
          >
            + Add Subcategory
          </button>
          <button
            type="button"
            (click)="openCategoryModal()"
            [disabled]="departments().length === 0"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 shadow-xs cursor-pointer transition-colors"
            data-testid="add-category-btn"
          >
            + Add Category
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Departments</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-[#944434] mt-1.5" data-testid="departments-count">
            {{ departments().length }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Categories</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="categories-count">
            {{ categories().length }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Catalog Subcategories</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5" data-testid="subcategories-count">
            {{ totalSubcategories() }}
          </p>
        </div>
      </div>

      <!-- Departments Filter & Management Strip -->
      @if (departments().length > 0) {
        <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs space-y-2.5">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Departments</p>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="selectedDepartmentFilter.set('ALL')"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
              [class.bg-[#0E0E12]]="selectedDepartmentFilter() === 'ALL'"
              [class.text-white]="selectedDepartmentFilter() === 'ALL'"
              [class.border-[#0E0E12]]="selectedDepartmentFilter() === 'ALL'"
              [class.bg-neutral-50]="selectedDepartmentFilter() !== 'ALL'"
              [class.text-neutral-700]="selectedDepartmentFilter() !== 'ALL'"
              [class.border-neutral-200]="selectedDepartmentFilter() !== 'ALL'"
            >
              All ({{ categories().length }})
            </button>

            @for (dept of departments(); track dept.id) {
              <div
                class="inline-flex items-center rounded-lg border text-xs overflow-hidden transition-colors"
                [class.bg-[#FBF2EE]]="selectedDepartmentFilter() === dept.id"
                [class.border-[#944434]]="selectedDepartmentFilter() === dept.id"
                [class.bg-neutral-50]="selectedDepartmentFilter() !== dept.id"
                [class.border-neutral-200]="selectedDepartmentFilter() !== dept.id"
              >
                <button
                  type="button"
                  (click)="selectedDepartmentFilter.set(dept.id)"
                  class="px-3 py-1.5 font-semibold cursor-pointer"
                  [class.text-[#944434]]="selectedDepartmentFilter() === dept.id"
                  [class.text-neutral-700]="selectedDepartmentFilter() !== dept.id"
                >
                  {{ dept.name }} ({{ dept.categories.length }})
                </button>
                <button
                  type="button"
                  (click)="openDepartmentModal(dept)"
                  class="px-1.5 py-1.5 text-neutral-400 hover:text-neutral-700 cursor-pointer border-l border-neutral-200/80"
                  [attr.aria-label]="'Edit department ' + dept.name"
                  title="Edit department"
                >
                  ✎
                </button>
                <button
                  type="button"
                  (click)="confirmDeleteDepartment(dept)"
                  [disabled]="deleteDepartmentMutation.isPending()"
                  class="px-1.5 py-1.5 text-neutral-400 hover:text-rose-600 cursor-pointer border-l border-neutral-200/80 disabled:opacity-40"
                  [attr.aria-label]="'Delete department ' + dept.name"
                  [attr.data-testid]="'delete-dept-btn-' + dept.id"
                  title="Delete department"
                >
                  ✕
                </button>
              </div>
            }
          </div>
        </div>
      }

      <!-- Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex items-center justify-between gap-4">
        <div class="relative w-full max-w-sm">
          <svg class="w-4 h-4 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search categories, subcategories, or departments..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
          />
        </div>

        @if (taxonomyQuery.isFetching()) {
          <span class="text-xs text-neutral-400 animate-pulse shrink-0">Syncing taxonomy...</span>
        }
      </div>

      <!-- States: Loading / Error / Empty / Grid -->
      @if (taxonomyQuery.isLoading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6" data-testid="categories-loading">
          @for (i of [1, 2, 3]; track i) {
            <div class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs animate-pulse space-y-3">
              <div class="h-4 w-32 bg-neutral-200 rounded"></div>
              <div class="h-3 w-24 bg-neutral-100 rounded"></div>
              <div class="flex gap-2">
                <div class="h-5 w-16 bg-neutral-100 rounded"></div>
                <div class="h-5 w-16 bg-neutral-100 rounded"></div>
              </div>
            </div>
          }
        </div>
      } @else if (taxonomyQuery.isError()) {
        <div class="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3" data-testid="categories-error">
          <p class="text-sm font-semibold text-rose-900">Failed to load catalog taxonomy</p>
          <p class="text-xs text-rose-700">{{ taxonomyErrorMessage() }}</p>
          <button
            type="button"
            (click)="taxonomyQuery.refetch()"
            class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      } @else if (filteredCategories().length === 0) {
        <div class="p-10 bg-white border border-neutral-200/90 rounded-2xl text-center space-y-2" data-testid="categories-empty">
          <p class="text-sm font-semibold text-neutral-800">No categories found</p>
          <p class="text-xs text-neutral-500">
            @if (searchQuery() || selectedDepartmentFilter() !== 'ALL') {
              Try clearing your search or department filter.
            } @else {
              Create a department and add your first catalog category to begin organizing products.
            }
          </p>
        </div>
      } @else {
        <!-- Categories Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          @for (cat of filteredCategories(); track cat.id) {
            <div
              class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300 flex flex-col justify-between"
              [attr.data-testid]="'category-card-' + cat.id"
            >
              <div>
                <div class="flex items-start justify-between gap-2 mb-2">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="font-bold text-sm text-neutral-900 tracking-tight truncate">{{ cat.name }}</h3>
                      <span class="px-2 py-0.5 text-[10px] font-semibold bg-[#FBF2EE] text-[#944434] border border-[#FADAD6] rounded-full">
                        {{ cat.departmentName }}
                      </span>
                    </div>
                    <p class="text-[11px] font-mono text-neutral-400 mt-1 truncate">/{{ cat.slug }}</p>
                  </div>

                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      (click)="openCategoryModal(cat)"
                      class="p-1 text-xs text-neutral-400 hover:text-neutral-700 rounded hover:bg-neutral-100 cursor-pointer"
                      [attr.data-testid]="'edit-cat-btn-' + cat.id"
                      title="Edit category"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      (click)="confirmDeleteCategory(cat)"
                      [disabled]="deleteCategoryMutation.isPending()"
                      class="p-1 text-xs text-neutral-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer disabled:opacity-40"
                      [attr.data-testid]="'delete-cat-btn-' + cat.id"
                      title="Delete category"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <!-- Subcategories Badges & Add Button -->
                <div class="my-4">
                  <div class="flex flex-wrap items-center gap-1.5">
                    @for (sub of cat.subcategories; track sub.id) {
                      <span
                        class="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded bg-neutral-100 text-neutral-700 border border-neutral-200"
                        [attr.data-testid]="'sub-chip-' + sub.id"
                      >
                        <span>{{ sub.name }}</span>
                        <button
                          type="button"
                          (click)="openSubcategoryModal(cat.id, sub)"
                          class="text-neutral-400 hover:text-neutral-800 cursor-pointer"
                          title="Edit subcategory"
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          (click)="confirmDeleteSubcategory(sub)"
                          [disabled]="deleteSubcategoryMutation.isPending()"
                          class="text-neutral-400 hover:text-rose-600 cursor-pointer disabled:opacity-40"
                          [attr.data-testid]="'delete-sub-btn-' + sub.id"
                          title="Delete subcategory"
                        >
                          ✕
                        </button>
                      </span>
                    }
                    <button
                      type="button"
                      (click)="openSubcategoryModal(cat.id)"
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
                  {{ cat.subcategories.length }} {{ cat.subcategories.length === 1 ? 'Subcategory' : 'Subcategories' }}
                </span>
                <a
                  [routerLink]="['/products']"
                  [queryParams]="{ categoryId: cat.id }"
                  class="font-semibold text-[#944434] hover:text-[#7E3729] cursor-pointer inline-flex items-center gap-1"
                  [attr.data-testid]="'view-items-link-' + cat.id"
                >
                  View Items &rarr;
                </a>
              </div>
            </div>
          }
        </div>
      }

      <!-- Department Add/Edit Modal -->
      @if (showDeptModal()) {
        <div
          class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          (click)="showDeptModal.set(false)"
          role="dialog"
          aria-modal="true"
        >
          <form
            [formGroup]="departmentForm"
            (ngSubmit)="saveDepartment()"
            (click)="$event.stopPropagation()"
            class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4"
          >
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">
                {{ editingDeptId() ? 'Edit Department' : 'Add New Department' }}
              </h3>
              <button
                type="button"
                (click)="showDeptModal.set(false)"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Department Name *</label>
                <input
                  type="text"
                  formControlName="name"
                  placeholder="e.g. Women"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (departmentForm.controls.name.touched && departmentForm.controls.name.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ departmentForm.controls.name.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Slug (optional)</label>
                <input
                  type="text"
                  formControlName="slug"
                  placeholder="Auto-generated if left blank"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (departmentForm.controls.slug.touched && departmentForm.controls.slug.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ departmentForm.controls.slug.errors?.['server'] }}</p>
                }
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
              <button
                type="button"
                (click)="showDeptModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                [disabled]="departmentForm.invalid || saveDepartmentMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                {{ saveDepartmentMutation.isPending() ? 'Saving...' : 'Save Department' }}
              </button>
            </div>
          </form>
        </div>
      }

      <!-- Category Add/Edit Modal -->
      @if (showAddModal()) {
        <div
          class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          (click)="showAddModal.set(false)"
          role="dialog"
          aria-modal="true"
        >
          <form
            [formGroup]="categoryForm"
            (ngSubmit)="saveCategory()"
            (click)="$event.stopPropagation()"
            class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4"
          >
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">
                {{ editingCatId() ? 'Edit Category' : 'Add New Category' }}
              </h3>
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
                  formControlName="departmentId"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                >
                  @for (dept of departments(); track dept.id) {
                    <option [value]="dept.id">{{ dept.name }}</option>
                  }
                </select>
                @if (categoryForm.controls.departmentId.touched && categoryForm.controls.departmentId.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ categoryForm.controls.departmentId.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  formControlName="name"
                  placeholder="e.g. Silk & Cashmere"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (categoryForm.controls.name.touched && categoryForm.controls.name.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ categoryForm.controls.name.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Slug (optional)</label>
                <input
                  type="text"
                  formControlName="slug"
                  placeholder="Auto-generated if left blank"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (categoryForm.controls.slug.touched && categoryForm.controls.slug.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ categoryForm.controls.slug.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Image URL (optional)</label>
                <input
                  type="url"
                  formControlName="imageUrl"
                  placeholder="https://..."
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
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
                type="submit"
                [disabled]="categoryForm.invalid || saveCategoryMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                {{ saveCategoryMutation.isPending() ? 'Saving...' : 'Save Category' }}
              </button>
            </div>
          </form>
        </div>
      }

      <!-- Subcategory Add/Edit Modal -->
      @if (showAddSubModal()) {
        <div
          class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          (click)="showAddSubModal.set(false)"
          role="dialog"
          aria-modal="true"
        >
          <form
            [formGroup]="subcategoryForm"
            (ngSubmit)="saveSubcategory()"
            (click)="$event.stopPropagation()"
            class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4"
          >
            <div class="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 class="text-base font-bold text-neutral-900">
                {{ editingSubId() ? 'Edit Subcategory' : 'Add New Subcategory' }}
              </h3>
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
                  formControlName="categoryId"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                >
                  @for (cat of categories(); track cat.id) {
                    <option [value]="cat.id">{{ cat.departmentName }} &rarr; {{ cat.name }}</option>
                  }
                </select>
                @if (subcategoryForm.controls.categoryId.touched && subcategoryForm.controls.categoryId.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ subcategoryForm.controls.categoryId.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Subcategory Name *</label>
                <input
                  type="text"
                  formControlName="name"
                  placeholder="e.g. Linen Shirts"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (subcategoryForm.controls.name.touched && subcategoryForm.controls.name.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ subcategoryForm.controls.name.errors?.['server'] }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Slug (optional)</label>
                <input
                  type="text"
                  formControlName="slug"
                  placeholder="Auto-generated if left blank"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                />
                @if (subcategoryForm.controls.slug.touched && subcategoryForm.controls.slug.errors?.['server']) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ subcategoryForm.controls.slug.errors?.['server'] }}</p>
                }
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
                type="submit"
                [disabled]="subcategoryForm.invalid || saveSubcategoryMutation.isPending()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
              >
                {{ saveSubcategoryMutation.isPending() ? 'Saving...' : 'Save Subcategory' }}
              </button>
            </div>
          </form>
        </div>
      }
    </div>
  `,
})
export class CategoriesPage {
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly qc = injectQueryClient();
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal<string>('');
  readonly selectedDepartmentFilter = signal<string>('ALL');

  readonly showDeptModal = signal<boolean>(false);
  readonly editingDeptId = signal<string | null>(null);

  readonly showAddModal = signal<boolean>(false);
  readonly editingCatId = signal<string | null>(null);

  readonly showAddSubModal = signal<boolean>(false);

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showAddSubModal()) {
      this.showAddSubModal.set(false);
    } else if (this.showAddModal()) {
      this.showAddModal.set(false);
    } else if (this.showDeptModal()) {
      this.showDeptModal.set(false);
    }
  }
  readonly editingSubId = signal<string | null>(null);

  readonly departmentForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(50)],
    }),
  });

  readonly categoryForm = new FormGroup({
    departmentId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
    imageUrl: new FormControl('', { nonNullable: true }),
  });

  readonly subcategoryForm = new FormGroup({
    categoryId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
  });

  protected readonly taxonomyQuery = injectQuery(() => ({
    queryKey: ['admin', 'taxonomy', 'tree'],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal: abortSignal }) => this.taxonomyApi.getTree(abortSignal),
  }));

  readonly departments = computed<Department[]>(() => this.taxonomyQuery.data() ?? []);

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
          imageUrl: cat.imageUrl ?? null,
          iconUrl: cat.iconUrl ?? null,
          displayOrder: cat.displayOrder ?? null,
          subcategories: cat.subcategories || [],
        });
      }
    }
    return list;
  });

  readonly filteredCategories = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const deptFilter = this.selectedDepartmentFilter();

    return this.categories().filter((c) => {
      if (deptFilter !== 'ALL' && c.departmentId !== deptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.departmentName.toLowerCase().includes(q) ||
        c.subcategories.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  });

  readonly totalSubcategories = computed(() =>
    this.categories().reduce((sum, c) => sum + c.subcategories.length, 0),
  );

  readonly taxonomyErrorMessage = computed(() => {
    const err = this.taxonomyQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch catalog taxonomy.';
  });

  private invalidateTaxonomy(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'taxonomy'] });
    void this.qc.invalidateQueries({ queryKey: ['taxonomy-tree'] });
  }

  protected readonly saveDepartmentMutation = injectMutation(() => ({
    mutationFn: (v: { id: string | null; request: DepartmentRequest }) =>
      v.id
        ? this.taxonomyApi.updateDepartment(v.id, v.request)
        : this.taxonomyApi.createDepartment(v.request),
    onSuccess: (dept, vars) => {
      this.invalidateTaxonomy();
      this.showDeptModal.set(false);
      this.toast.success(
        vars.id ? `Department "${dept.name}" updated.` : `Department "${dept.name}" created.`,
      );
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.departmentForm, apiErr);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly deleteDepartmentMutation = injectMutation(() => ({
    mutationFn: (id: string) => this.taxonomyApi.deleteDepartment(id),
    onMutate: async (id: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'taxonomy', 'tree'] });
      const previousTree = this.qc.getQueryData<Department[]>(['admin', 'taxonomy', 'tree']);
      if (previousTree) {
        this.qc.setQueryData<Department[]>(
          ['admin', 'taxonomy', 'tree'],
          previousTree.filter((dept) => dept.id !== id),
        );
      }
      return { previousTree };
    },
    onSuccess: () => {
      if (this.selectedDepartmentFilter() !== 'ALL') {
        this.selectedDepartmentFilter.set('ALL');
      }
      this.toast.success('Department deleted.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousTree) {
        this.qc.setQueryData(['admin', 'taxonomy', 'tree'], context.previousTree);
      }
      const apiErr = normalizeApiError(err);
      this.toast.error(apiErr.message);
    },
    onSettled: () => {
      this.invalidateTaxonomy();
    },
  }));

  protected readonly saveCategoryMutation = injectMutation(() => ({
    mutationFn: (v: { id: string | null; request: CategoryRequest }) =>
      v.id
        ? this.taxonomyApi.updateCategory(v.id, v.request)
        : this.taxonomyApi.createCategory(v.request),
    onSuccess: (cat, vars) => {
      this.invalidateTaxonomy();
      this.showAddModal.set(false);
      this.toast.success(
        vars.id ? `Category "${cat.name}" updated.` : `Category "${cat.name}" added to catalog.`,
      );
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.categoryForm, apiErr);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly deleteCategoryMutation = injectMutation(() => ({
    mutationFn: (id: string) => this.taxonomyApi.deleteCategory(id),
    onMutate: async (id: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'taxonomy', 'tree'] });
      const previousTree = this.qc.getQueryData<Department[]>(['admin', 'taxonomy', 'tree']);
      if (previousTree) {
        this.qc.setQueryData<Department[]>(
          ['admin', 'taxonomy', 'tree'],
          previousTree.map((dept) => ({
            ...dept,
            categories: dept.categories.filter((cat) => cat.id !== id),
          })),
        );
      }
      return { previousTree };
    },
    onSuccess: () => {
      this.toast.success('Category deleted.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousTree) {
        this.qc.setQueryData(['admin', 'taxonomy', 'tree'], context.previousTree);
      }
      const apiErr = normalizeApiError(err);
      this.toast.error(apiErr.message);
    },
    onSettled: () => {
      this.invalidateTaxonomy();
    },
  }));

  protected readonly saveSubcategoryMutation = injectMutation(() => ({
    mutationFn: (v: { id: string | null; request: SubcategoryRequest }) =>
      v.id
        ? this.taxonomyApi.updateSubcategory(v.id, v.request)
        : this.taxonomyApi.createSubcategory(v.request),
    onSuccess: (sub, vars) => {
      this.invalidateTaxonomy();
      this.showAddSubModal.set(false);
      this.toast.success(
        vars.id ? `Subcategory "${sub.name}" updated.` : `Subcategory "${sub.name}" created.`,
      );
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.subcategoryForm, apiErr);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly deleteSubcategoryMutation = injectMutation(() => ({
    mutationFn: (id: string) => this.taxonomyApi.deleteSubcategory(id),
    onMutate: async (id: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'taxonomy', 'tree'] });
      const previousTree = this.qc.getQueryData<Department[]>(['admin', 'taxonomy', 'tree']);
      if (previousTree) {
        this.qc.setQueryData<Department[]>(
          ['admin', 'taxonomy', 'tree'],
          previousTree.map((dept) => ({
            ...dept,
            categories: dept.categories.map((cat) => ({
              ...cat,
              subcategories: (cat.subcategories ?? []).filter((sub) => sub.id !== id),
            })),
          })),
        );
      }
      return { previousTree };
    },
    onSuccess: () => {
      this.toast.success('Subcategory deleted.');
    },
    onError: (err: unknown, _id, context) => {
      if (context?.previousTree) {
        this.qc.setQueryData(['admin', 'taxonomy', 'tree'], context.previousTree);
      }
      const apiErr = normalizeApiError(err);
      this.toast.error(apiErr.message);
    },
    onSettled: () => {
      this.invalidateTaxonomy();
    },
  }));

  openDepartmentModal(dept?: Department): void {
    this.editingDeptId.set(dept?.id ?? null);
    this.departmentForm.reset({
      name: dept?.name ?? '',
      slug: '',
    });
    this.showDeptModal.set(true);
  }

  openCategoryModal(cat?: DisplayCategory): void {
    this.editingCatId.set(cat?.id ?? null);
    const defaultDeptId = cat?.departmentId ?? this.departments()[0]?.id ?? '';
    this.categoryForm.reset({
      departmentId: defaultDeptId,
      name: cat?.name ?? '',
      slug: '',
      imageUrl: cat?.imageUrl ?? '',
    });
    this.showAddModal.set(true);
  }

  openSubcategoryModal(categoryId?: string, sub?: Subcategory): void {
    this.editingSubId.set(sub?.id ?? null);
    const defaultCatId = sub?.categoryId ?? categoryId ?? this.categories()[0]?.id ?? '';
    this.subcategoryForm.reset({
      categoryId: defaultCatId,
      name: sub?.name ?? '',
      slug: '',
    });
    this.showAddSubModal.set(true);
  }

  async saveDepartment(): Promise<void> {
    if (this.departmentForm.invalid || this.saveDepartmentMutation.isPending()) return;
    const raw = this.departmentForm.getRawValue();
    const request: DepartmentRequest = {
      name: raw.name.trim(),
      ...(raw.slug.trim() ? { slug: raw.slug.trim() } : {}),
    };
    try {
      await this.saveDepartmentMutation.mutateAsync({ id: this.editingDeptId(), request });
    } catch {
      // Handled by mutation onError
    }
  }

  async saveCategory(): Promise<void> {
    if (this.categoryForm.invalid || this.saveCategoryMutation.isPending()) return;
    const raw = this.categoryForm.getRawValue();
    const request: CategoryRequest = {
      departmentId: raw.departmentId,
      name: raw.name.trim(),
      ...(raw.slug.trim() ? { slug: raw.slug.trim() } : {}),
      ...(raw.imageUrl.trim() ? { imageUrl: raw.imageUrl.trim() } : {}),
    };
    try {
      await this.saveCategoryMutation.mutateAsync({ id: this.editingCatId(), request });
    } catch {
      // Handled by mutation onError
    }
  }

  async saveSubcategory(): Promise<void> {
    if (this.subcategoryForm.invalid || this.saveSubcategoryMutation.isPending()) return;
    const raw = this.subcategoryForm.getRawValue();
    const request: SubcategoryRequest = {
      categoryId: raw.categoryId,
      name: raw.name.trim(),
      ...(raw.slug.trim() ? { slug: raw.slug.trim() } : {}),
    };
    try {
      await this.saveSubcategoryMutation.mutateAsync({ id: this.editingSubId(), request });
    } catch {
      // Handled by mutation onError
    }
  }

  async confirmDeleteDepartment(dept: Department): Promise<void> {
    const confirmed = await this.confirmDialog.open({
      title: 'Delete Department',
      message: `Delete department "${dept.name}"? Departments that still contain categories cannot be deleted.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteDepartmentMutation.mutateAsync(dept.id);
    } catch {
      // Handled by mutation onError (e.g. 409 Conflict)
    }
  }

  async confirmDeleteCategory(cat: DisplayCategory): Promise<void> {
    const confirmed = await this.confirmDialog.open({
      title: 'Delete Category',
      message: `Delete category "${cat.name}"? Categories that still contain subcategories cannot be deleted.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteCategoryMutation.mutateAsync(cat.id);
    } catch {
      // Handled by mutation onError (e.g. 409 Conflict)
    }
  }

  async confirmDeleteSubcategory(sub: Subcategory): Promise<void> {
    const confirmed = await this.confirmDialog.open({
      title: 'Delete Subcategory',
      message: `Delete subcategory "${sub.name}"? Subcategories still referenced by products cannot be deleted.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteSubcategoryMutation.mutateAsync(sub.id);
    } catch {
      // Handled by mutation onError (e.g. 409 Conflict)
    }
  }
}
