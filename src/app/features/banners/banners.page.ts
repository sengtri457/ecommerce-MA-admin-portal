import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { BannersApi } from '../../api/banners.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { applyFieldErrorsToForm } from '../../core/http/api-adapter';
import { isApiError } from '../../core/http/api-response.model';
import {
  AdminBanner,
  BANNER_IMAGE_URL_REGEX,
  BannerRequest,
  getBannerScheduleState,
} from '../../models/banner';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { ToastService } from '../../shared/toast/toast.service';

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

function scheduleWindowValidator(control: AbstractControl): ValidationErrors | null {
  const startsRaw = control.get('startsAt')?.value as string | undefined;
  const expiresRaw = control.get('expiresAt')?.value as string | undefined;
  if (!startsRaw?.trim() || !expiresRaw?.trim()) {
    return null;
  }
  const startMs = Date.parse(startsRaw);
  const endMs = Date.parse(expiresRaw);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return null;
  }
  return startMs < endMs ? null : { invalidScheduleWindow: true };
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIsoInstantOrNull(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

@Component({
  selector: 'app-banners-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DatePipe,
    StatusBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Storefront Banners</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage homepage hero banners, schedule display windows, and control carousel display order.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="refresh()"
            [disabled]="bannersQuery.isFetching()"
            data-testid="banners-refresh-btn"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>

          <button
            type="button"
            (click)="openCreateDrawer()"
            data-testid="create-banner-btn"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#944434] text-white hover:bg-[#7d382b] shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            New Banner
          </button>
        </div>
      </div>

      <!-- Filter & Search Bar -->
      <div class="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter banners by status">
          @for (filter of statusFilters; track filter.key) {
            <button
              type="button"
              (click)="statusFilter.set(filter.key)"
              [attr.data-testid]="'banner-filter-' + filter.key"
              [attr.aria-pressed]="statusFilter() === filter.key"
              class="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer"
              [class.bg-neutral-900]="statusFilter() === filter.key"
              [class.text-white]="statusFilter() === filter.key"
              [class.border-neutral-900]="statusFilter() === filter.key"
              [class.bg-white]="statusFilter() !== filter.key"
              [class.text-neutral-600]="statusFilter() !== filter.key"
              [class.border-neutral-300]="statusFilter() !== filter.key"
              [class.hover:bg-neutral-50]="statusFilter() !== filter.key"
            >
              {{ filter.label }}
            </button>
          }
        </div>

        <div class="w-full sm:max-w-xs">
          <label for="banners-search-input" class="block text-[11px] font-medium text-neutral-600 mb-1">
            Filter by Title or Link
          </label>
          <input
            id="banners-search-input"
            type="text"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Search banners..."
            data-testid="banners-search-input"
            class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>
      </div>

      @if (!canReorder() && allBanners().length > 1) {
        <p class="text-xs text-neutral-500 px-1" data-testid="banners-reorder-disabled-note">
          Clear status and search filters to reorder banners.
        </p>
      }

      <!-- Banners List -->
      <div class="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        @if (bannersQuery.isLoading()) {
          <div class="p-6 space-y-3 animate-pulse" data-testid="banners-loading">
            @for (i of [1, 2, 3]; track i) {
              <div class="h-24 bg-neutral-100 rounded-xl"></div>
            }
          </div>
        } @else if (bannersQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="banners-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load storefront banners</p>
            <p class="text-xs text-rose-700">{{ bannersErrorMessage() }}</p>
            <button
              type="button"
              (click)="bannersQuery.refetch()"
              data-testid="banners-retry-btn"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (filteredBanners().length === 0) {
          <div class="p-12 text-center text-neutral-500 space-y-3" data-testid="banners-empty">
            <p class="text-sm font-medium text-neutral-700">
              @if (allBanners().length === 0) {
                No storefront banners configured yet.
              } @else {
                No banners match your current filter.
              }
            </p>
            @if (allBanners().length === 0) {
              <button
                type="button"
                (click)="openCreateDrawer()"
                data-testid="empty-create-banner-btn"
                class="px-4 py-2 text-xs font-semibold bg-[#944434] text-white hover:bg-[#7d382b] rounded-lg cursor-pointer transition-colors"
              >
                Create First Banner
              </button>
            } @else {
              <button
                type="button"
                (click)="resetFilters()"
                data-testid="banners-reset-filters-btn"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
              >
                Reset Filters
              </button>
            }
          </div>
        } @else {
          <div class="divide-y divide-neutral-200">
            @for (banner of filteredBanners(); track banner.id; let idx = $index; let last = $last) {
              <div
                class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50/70 transition-colors"
                [attr.data-testid]="'banner-row-' + banner.id"
              >
                <div class="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                  <!-- Order Controls -->
                  <div class="flex sm:flex-col items-center gap-1 shrink-0">
                    <button
                      type="button"
                      (click)="moveBanner(idx, -1)"
                      [disabled]="!canReorder() || idx === 0 || reorderMutation.isPending()"
                      [attr.data-testid]="'move-up-banner-' + banner.id"
                      aria-label="Move banner up"
                      class="p-1.5 rounded-md border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                    <span class="text-[11px] font-mono font-semibold text-neutral-500 px-1">
                      #{{ banner.displayOrder + 1 }}
                    </span>
                    <button
                      type="button"
                      (click)="moveBanner(idx, 1)"
                      [disabled]="!canReorder() || last || reorderMutation.isPending()"
                      [attr.data-testid]="'move-down-banner-' + banner.id"
                      aria-label="Move banner down"
                      class="p-1.5 rounded-md border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>

                  <!-- Image Preview -->
                  <div class="w-32 h-18 rounded-lg border border-neutral-200 bg-neutral-100 overflow-hidden shrink-0 flex items-center justify-center">
                    @if (!failedImageIds().has(banner.id)) {
                      <img
                        [src]="banner.imageUrl"
                        [alt]="banner.title"
                        width="128"
                        height="72"
                        (error)="markImageFailed(banner.id)"
                        class="w-full h-full object-cover"
                      />
                    } @else {
                      <span class="text-[10px] font-medium text-neutral-500 px-2 text-center">Image unavailable</span>
                    }
                  </div>

                  <!-- Banner Metadata -->
                  <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <h2 class="text-sm font-semibold text-neutral-900 truncate">{{ banner.title }}</h2>
                      <app-status-badge [status]="scheduleState(banner)" size="sm" />
                    </div>
                    @if (banner.subtitle) {
                      <p class="text-xs text-neutral-600 line-clamp-2">{{ banner.subtitle }}</p>
                    }
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-500">
                      @if (banner.linkType || banner.linkTarget) {
                        <span>
                          Link:
                          <span class="font-mono text-neutral-700">
                            {{ banner.linkType || 'TARGET' }}
                            @if (banner.linkTarget) {
                              / {{ banner.linkTarget }}
                            }
                          </span>
                        </span>
                      }
                      @if (banner.startsAt || banner.expiresAt) {
                        <span>
                          Schedule:
                          @if (banner.startsAt) {
                            {{ banner.startsAt | date: 'short' }}
                          } @else {
                            Now
                          }
                          to
                          @if (banner.expiresAt) {
                            {{ banner.expiresAt | date: 'short' }}
                          } @else {
                            No expiry
                          }
                        </span>
                      } @else {
                        <span>Schedule: Always visible</span>
                      }
                    </div>
                  </div>
                </div>

                <!-- Row Actions -->
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    (click)="toggleBannerStatus(banner)"
                    [disabled]="pendingStatusIds().has(banner.id)"
                    [attr.data-testid]="'toggle-banner-status-' + banner.id"
                    class="px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    [class.border-amber-300]="banner.isActive"
                    [class.text-amber-800]="banner.isActive"
                    [class.bg-amber-50]="banner.isActive"
                    [class.hover:bg-amber-100]="banner.isActive"
                    [class.border-emerald-300]="!banner.isActive"
                    [class.text-emerald-800]="!banner.isActive"
                    [class.bg-emerald-50]="!banner.isActive"
                    [class.hover:bg-emerald-100]="!banner.isActive"
                  >
                    {{ banner.isActive ? 'Deactivate' : 'Activate' }}
                  </button>

                  <button
                    type="button"
                    (click)="openEditDrawer(banner)"
                    [attr.data-testid]="'edit-banner-btn-' + banner.id"
                    class="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    (click)="confirmDeleteBanner(banner)"
                    [disabled]="deleteMutation.isPending()"
                    [attr.data-testid]="'delete-banner-btn-' + banner.id"
                    class="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Create / Edit Banner Drawer -->
      @if (isDrawerOpen()) {
        <div
          class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
          (click)="closeDrawer()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="banner-drawer-title"
          data-testid="banner-editor-drawer"
        >
          <div
            class="w-full max-w-xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col"
            (click)="$event.stopPropagation()"
          >
            <!-- Drawer Header -->
            <div class="px-6 py-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
              <h2 id="banner-drawer-title" class="text-base font-bold text-neutral-900">
                {{ editingBanner() ? 'Edit Storefront Banner' : 'New Storefront Banner' }}
              </h2>
              <button
                type="button"
                (click)="closeDrawer()"
                aria-label="Close banner editor"
                data-testid="close-banner-drawer-btn"
                class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 cursor-pointer transition-colors"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Drawer Form -->
            <form
              [formGroup]="bannerForm"
              (ngSubmit)="submitBanner()"
              class="flex-1 overflow-y-auto p-6 space-y-4"
              data-testid="banner-form"
            >
              <div>
                <label for="banner-title-input" class="block text-xs font-medium text-neutral-700 mb-1">
                  Title <span class="text-rose-600">*</span>
                </label>
                <input
                  id="banner-title-input"
                  type="text"
                  formControlName="title"
                  maxlength="255"
                  placeholder="e.g. Autumn Linen Capsule"
                  data-testid="banner-title-input"
                  class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
                @if (bannerForm.controls.title.errors?.['server']; as serverErr) {
                  <p class="text-[11px] text-rose-600 mt-1" data-testid="banner-title-server-error">{{ serverErr }}</p>
                } @else if (bannerForm.controls.title.touched && bannerForm.controls.title.invalid) {
                  <p class="text-[11px] text-rose-600 mt-1">Banner title is required (max 255 characters).</p>
                }
              </div>

              <div>
                <label for="banner-subtitle-input" class="block text-xs font-medium text-neutral-700 mb-1">
                  Subtitle
                </label>
                <textarea
                  id="banner-subtitle-input"
                  formControlName="subtitle"
                  rows="2"
                  maxlength="1000"
                  placeholder="Short editorial line shown under the banner headline..."
                  data-testid="banner-subtitle-input"
                  class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                ></textarea>
                @if (bannerForm.controls.subtitle.errors?.['server']; as serverErr) {
                  <p class="text-[11px] text-rose-600 mt-1">{{ serverErr }}</p>
                }
              </div>

              <div class="space-y-2">
                <label for="banner-image-url-input" class="block text-xs font-medium text-neutral-700">
                  Image URL (http:// or https://) <span class="text-rose-600">*</span>
                </label>
                <input
                  id="banner-image-url-input"
                  type="url"
                  formControlName="imageUrl"
                  (input)="previewLoadError.set(false)"
                  placeholder="https://cdn.example.com/banners/autumn.jpg"
                  data-testid="banner-image-url-input"
                  class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-mono bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
                @if (bannerForm.controls.imageUrl.errors?.['server']; as serverErr) {
                  <p class="text-[11px] text-rose-600" data-testid="banner-image-url-server-error">{{ serverErr }}</p>
                } @else if (bannerForm.controls.imageUrl.touched && bannerForm.controls.imageUrl.invalid) {
                  <p class="text-[11px] text-rose-600" data-testid="banner-image-url-error">
                    Enter a valid image URL starting with http:// or https://.
                  </p>
                }

                <!-- Live 16:9 Preview -->
                @if (isPreviewUrlValid()) {
                  <div class="rounded-xl border border-neutral-200 bg-neutral-100 overflow-hidden aspect-video flex items-center justify-center" data-testid="banner-image-preview">
                    @if (!previewLoadError()) {
                      <img
                        [src]="bannerForm.controls.imageUrl.value.trim()"
                        [alt]="bannerForm.controls.title.value || 'Banner preview'"
                        width="320"
                        height="180"
                        (error)="previewLoadError.set(true)"
                        class="w-full h-full object-cover"
                      />
                    } @else {
                      <span class="text-xs text-neutral-500 px-4 text-center">
                        Unable to load preview image from this URL.
                      </span>
                    }
                  </div>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="banner-link-input" class="block text-xs font-medium text-neutral-700 mb-1">
                    Link
                  </label>
                  <select
                    id="banner-link-input"
                    formControlName="departmentSlug"
                    data-testid="banner-link-input"
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  >
                    <option value="">None</option>
                    @for (slug of unlistedDepartmentSlug(); track slug) {
                      <option [value]="slug">{{ slug }}</option>
                    }
                    @for (dept of departmentsQuery.data(); track dept.id) {
                      <option [value]="dept.slug">{{ dept.name }}</option>
                    }
                  </select>
                  @if (departmentsQuery.isError()) {
                    <p class="text-[11px] text-rose-600 mt-1">
                      Could not load departments.
                      <button type="button" (click)="departmentsQuery.refetch()" class="font-semibold underline cursor-pointer">Retry</button>
                    </p>
                  }
                  @if (unsupportedLink(); as link) {
                    <p class="text-[11px] text-amber-700 mt-1" data-testid="banner-unsupported-link">
                      The mobile app cannot open this banner's current link ({{ link }}). Saving removes it.
                    </p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="banner-starts-at-input" class="block text-xs font-medium text-neutral-700 mb-1">
                    Starts At (optional)
                  </label>
                  <input
                    id="banner-starts-at-input"
                    type="datetime-local"
                    formControlName="startsAt"
                    data-testid="banner-starts-at-input"
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                </div>

                <div>
                  <label for="banner-expires-at-input" class="block text-xs font-medium text-neutral-700 mb-1">
                    Expires At (optional)
                  </label>
                  <input
                    id="banner-expires-at-input"
                    type="datetime-local"
                    formControlName="expiresAt"
                    data-testid="banner-expires-at-input"
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                </div>
              </div>

              @if (bannerForm.errors?.['invalidScheduleWindow']) {
                <p class="text-[11px] text-rose-600" data-testid="banner-schedule-error">
                  Start date must be strictly earlier than expiry date.
                </p>
              }

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                <div>
                  <label for="banner-display-order-input" class="block text-xs font-medium text-neutral-700 mb-1">
                    Display Order
                  </label>
                  <input
                    id="banner-display-order-input"
                    type="number"
                    min="0"
                    formControlName="displayOrder"
                    data-testid="banner-display-order-input"
                    class="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-mono bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  />
                </div>

                <label class="flex items-center gap-2 text-xs font-medium text-neutral-700 mt-4 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    formControlName="isActive"
                    data-testid="banner-active-checkbox"
                    class="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                  />
                  <span>Active on Storefront</span>
                </label>
              </div>

              <div class="pt-4 border-t border-neutral-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  (click)="closeDrawer()"
                  class="px-4 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="bannerForm.invalid || saveMutation.isPending()"
                  data-testid="submit-banner-btn"
                  class="px-4 py-2 text-xs font-semibold rounded-lg bg-[#944434] text-white hover:bg-[#7d382b] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  @if (saveMutation.isPending()) {
                    Saving...
                  } @else if (editingBanner()) {
                    Save Changes
                  } @else {
                    Create Banner
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class BannersPage {
  private readonly api = inject(BannersApi);
  private readonly taxonomyApi = inject(TaxonomyApi);
  private readonly qc = injectQueryClient();
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);

  protected readonly scheduleState = getBannerScheduleState;

  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly searchQuery = signal<string>('');
  protected readonly isDrawerOpen = signal<boolean>(false);
  protected readonly editingBanner = signal<AdminBanner | null>(null);
  protected readonly previewLoadError = signal<boolean>(false);
  protected readonly failedImageIds = signal<Set<string>>(new Set());
  protected readonly pendingStatusIds = signal<Set<string>>(new Set());

  protected readonly statusFilters: readonly { key: StatusFilter; label: string }[] = [
    { key: 'ALL', label: 'All Banners' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'INACTIVE', label: 'Inactive' },
  ];

  protected readonly bannerForm = new FormGroup(
    {
      title: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/\S+/), Validators.maxLength(255)],
      }),
      subtitle: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.maxLength(1000)],
      }),
      imageUrl: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(BANNER_IMAGE_URL_REGEX)],
      }),
      // The mobile app opens only department links.
      departmentSlug: new FormControl<string>('', { nonNullable: true }),
      displayOrder: new FormControl<number>(0, {
        nonNullable: true,
        validators: [Validators.min(0)],
      }),
      startsAt: new FormControl<string>('', { nonNullable: true }),
      expiresAt: new FormControl<string>('', { nonNullable: true }),
      isActive: new FormControl<boolean>(true, { nonNullable: true }),
    },
    { validators: [scheduleWindowValidator] },
  );

  protected readonly departmentsQuery = injectQuery(() => ({
    queryKey: ['admin', 'taxonomy', 'departments'],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal: abortSignal }) => this.taxonomyApi.getDepartments(abortSignal),
  }));

  private readonly savedDepartmentSlug = computed<string>(() => {
    const banner = this.editingBanner();
    return banner?.linkType === 'DEPARTMENT' ? (banner.linkTarget ?? '') : '';
  });

  /** Keeps the saved department selectable while the list loads, or after it was deleted. */
  protected readonly unlistedDepartmentSlug = computed<string[]>(() => {
    const slug = this.savedDepartmentSlug();
    const listed = this.departmentsQuery.data()?.some((d) => d.slug === slug);
    return slug && !listed ? [slug] : [];
  });

  protected readonly unsupportedLink = computed<string | null>(() => {
    const banner = this.editingBanner();
    if (!banner?.linkType || banner.linkType === 'DEPARTMENT') return null;
    return [banner.linkType, banner.linkTarget].filter(Boolean).join(' / ');
  });

  protected readonly bannersQuery = injectQuery(() => ({
    queryKey: ['admin', 'banners'],
    queryFn: ({ signal: abortSignal }) => this.api.list(abortSignal),
  }));

  protected readonly saveMutation = injectMutation(() => ({
    mutationFn: ({ bannerId, request }: { bannerId: string | null; request: BannerRequest }) =>
      bannerId ? this.api.update(bannerId, request) : this.api.create(request),
    onSuccess: (saved: AdminBanner, vars) => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'banners'] });
      this.closeDrawer();
      this.toast.success(
        vars.bannerId
          ? `Banner "${saved.title}" updated.`
          : `Banner "${saved.title}" created.`,
      );
    },
    onError: (err: unknown) => {
      if (isApiError(err)) {
        applyFieldErrorsToForm(this.bannerForm, err);
      }
      const msg = err instanceof Error && err.message ? err.message : 'Failed to save banner.';
      this.toast.error(msg);
    },
  }));

  protected readonly reorderMutation = injectMutation(() => ({
    mutationFn: (orderedIds: string[]) => this.api.reorder(orderedIds),
    onMutate: async (orderedIds: string[]) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'banners'] });
      const previousBanners = this.qc.getQueryData<AdminBanner[]>(['admin', 'banners']);
      if (previousBanners) {
        const byId = new Map(previousBanners.map((b) => [b.id, b]));
        const reordered = orderedIds
          .map((id, idx) => {
            const item = byId.get(id);
            return item ? { ...item, displayOrder: idx } : null;
          })
          .filter((item): item is AdminBanner => item !== null);
        this.qc.setQueryData<AdminBanner[]>(['admin', 'banners'], reordered);
      }
      return { previousBanners };
    },
    onSuccess: () => {
      this.toast.success('Banner display order updated.');
    },
    onError: (err: unknown, _orderedIds, context) => {
      if (context?.previousBanners) {
        this.qc.setQueryData(['admin', 'banners'], context.previousBanners);
      }
      const msg = err instanceof Error && err.message ? err.message : 'Failed to reorder banners.';
      this.toast.error(msg);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'banners'] });
    },
  }));

  protected readonly deleteMutation = injectMutation(() => ({
    mutationFn: (bannerId: string) => this.api.delete(bannerId),
    onMutate: async (bannerId: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'banners'] });
      const previousBanners = this.qc.getQueryData<AdminBanner[]>(['admin', 'banners']);
      if (previousBanners) {
        this.qc.setQueryData<AdminBanner[]>(
          ['admin', 'banners'],
          previousBanners.filter((b) => b.id !== bannerId),
        );
      }
      return { previousBanners };
    },
    onSuccess: () => {
      this.toast.success('Banner deleted.');
    },
    onError: (err: unknown, _bannerId, context) => {
      if (context?.previousBanners) {
        this.qc.setQueryData(['admin', 'banners'], context.previousBanners);
      }
      const msg = err instanceof Error && err.message ? err.message : 'Failed to delete banner.';
      this.toast.error(msg);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'banners'] });
    },
  }));

  protected readonly allBanners = computed<AdminBanner[]>(() => this.bannersQuery.data() ?? []);

  protected readonly canReorder = computed<boolean>(
    () => this.statusFilter() === 'ALL' && this.searchQuery().trim().length === 0,
  );

  protected readonly filteredBanners = computed<AdminBanner[]>(() => {
    const status = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.allBanners().filter((b) => {
      if (status === 'ACTIVE' && !b.isActive) return false;
      if (status === 'INACTIVE' && b.isActive) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !(b.subtitle ?? '').toLowerCase().includes(q) &&
        !(b.linkTarget ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  protected readonly bannersErrorMessage = computed<string>(() => {
    const err = this.bannersQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch banners.';
  });

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isDrawerOpen()) {
      this.closeDrawer();
    }
  }

  isPreviewUrlValid(): boolean {
    return BANNER_IMAGE_URL_REGEX.test(this.bannerForm.controls.imageUrl.value.trim());
  }

  markImageFailed(bannerId: string): void {
    this.failedImageIds.update((prev) => {
      const next = new Set(prev);
      next.add(bannerId);
      return next;
    });
  }

  resetFilters(): void {
    this.statusFilter.set('ALL');
    this.searchQuery.set('');
  }

  openCreateDrawer(): void {
    this.editingBanner.set(null);
    this.previewLoadError.set(false);
    this.bannerForm.reset({
      title: '',
      subtitle: '',
      imageUrl: '',
      departmentSlug: '',
      displayOrder: this.allBanners().length,
      startsAt: '',
      expiresAt: '',
      isActive: true,
    });
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(banner: AdminBanner): void {
    this.editingBanner.set(banner);
    this.previewLoadError.set(false);
    this.bannerForm.reset({
      title: banner.title,
      subtitle: banner.subtitle ?? '',
      imageUrl: banner.imageUrl,
      departmentSlug: this.savedDepartmentSlug(),
      displayOrder: banner.displayOrder,
      startsAt: toDatetimeLocalValue(banner.startsAt),
      expiresAt: toDatetimeLocalValue(banner.expiresAt),
      isActive: banner.isActive,
    });
    this.isDrawerOpen.set(true);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
    this.editingBanner.set(null);
  }

  submitBanner(): void {
    if (this.bannerForm.invalid || this.saveMutation.isPending()) {
      this.bannerForm.markAllAsTouched();
      return;
    }

    const raw = this.bannerForm.getRawValue();
    const request: BannerRequest = {
      title: raw.title.trim(),
      subtitle: raw.subtitle.trim() || null,
      imageUrl: raw.imageUrl.trim(),
      linkType: raw.departmentSlug ? 'DEPARTMENT' : null,
      linkTarget: raw.departmentSlug || null,
      displayOrder: Math.max(0, Number(raw.displayOrder) || 0),
      isActive: raw.isActive,
      startsAt: toIsoInstantOrNull(raw.startsAt),
      expiresAt: toIsoInstantOrNull(raw.expiresAt),
    };

    this.saveMutation.mutate({
      bannerId: this.editingBanner()?.id ?? null,
      request,
    });
  }

  async toggleBannerStatus(banner: AdminBanner): Promise<void> {
    if (this.pendingStatusIds().has(banner.id)) {
      return;
    }
    const nextActive = !banner.isActive;
    const previousBanners = this.qc.getQueryData<AdminBanner[]>(['admin', 'banners']);
    this.pendingStatusIds.update((prev) => new Set(prev).add(banner.id));
    if (previousBanners) {
      this.qc.setQueryData<AdminBanner[]>(
        ['admin', 'banners'],
        previousBanners.map((b) => (b.id === banner.id ? { ...b, isActive: nextActive } : b)),
      );
    }
    try {
      await this.api.updateStatus(banner.id, nextActive);
      this.toast.success(
        nextActive ? `Banner "${banner.title}" activated.` : `Banner "${banner.title}" deactivated.`,
      );
    } catch (err: unknown) {
      if (previousBanners) {
        this.qc.setQueryData(['admin', 'banners'], previousBanners);
      }
      const msg = err instanceof Error && err.message ? err.message : 'Failed to update banner status.';
      this.toast.error(msg);
    } finally {
      this.pendingStatusIds.update((prev) => {
        const next = new Set(prev);
        next.delete(banner.id);
        return next;
      });
      void this.qc.invalidateQueries({ queryKey: ['admin', 'banners'] });
    }
  }

  moveBanner(index: number, direction: -1 | 1): void {
    if (!this.canReorder() || this.reorderMutation.isPending()) {
      return;
    }
    const list = [...this.allBanners()];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) {
      return;
    }
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);
    this.reorderMutation.mutate(list.map((b) => b.id));
  }

  async confirmDeleteBanner(banner: AdminBanner): Promise<void> {
    if (this.deleteMutation.isPending()) {
      return;
    }
    const confirmed = await this.confirmDialog.open({
      title: 'Delete Storefront Banner',
      message: `Permanently delete banner "${banner.title}"? This cannot be undone.`,
      confirmText: 'Delete Banner',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;
    this.deleteMutation.mutate(banner.id);
  }

  refresh(): void {
    this.failedImageIds.set(new Set());
    void this.qc.invalidateQueries({ queryKey: ['admin', 'banners'] });
    this.toast.info('Storefront banners refreshed.');
  }
}
