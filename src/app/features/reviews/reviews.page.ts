import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { ReviewsApi } from '../../api/reviews.api';
import { normalizeApiError } from '../../core/http/api-adapter';
import { AdminReview } from '../../models/review';
import { PagedResponse } from '../../models/pagination';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-reviews-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Customer Product Reviews</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Inspect published buyer reviews by rating and permanently remove inappropriate content.
          </p>
        </div>

        <button
          type="button"
          (click)="refresh()"
          [disabled]="reviewsQuery.isFetching()"
          class="px-3 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors self-start sm:self-auto"
        >
          Refresh
        </button>
      </div>

      <!-- Summary Metrics -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Matching Reviews</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="reviews-total-metric">
            {{ totalElements() }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Average Rating on Page</p>
          <div class="flex items-baseline gap-2 mt-1.5">
            <span class="text-2xl font-bold font-mono tracking-tight text-neutral-900" data-testid="reviews-avg-metric">
              {{ averageRatingOnPage() }}
            </span>
            <span class="text-amber-500 text-sm" aria-hidden="true">&#9733;</span>
          </div>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Verified Buyers on Page</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-700 mt-1.5">
            {{ verifiedOnPageCount() }}
          </p>
        </div>
      </div>

      <!-- Backend-Supported Rating & Product Filters -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label for="reviews-min-rating" class="block text-[11px] font-semibold text-neutral-600 mb-1">
            Minimum Rating
          </label>
          <select
            id="reviews-min-rating"
            [ngModel]="minRating()"
            (ngModelChange)="onMinRatingChange($event)"
            data-testid="reviews-min-rating"
            class="w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
          >
            <option [ngValue]="null">Any minimum</option>
            @for (r of ratingOptions; track r) {
              <option [ngValue]="r">{{ r }} Star{{ r === 1 ? '' : 's' }} &amp; up</option>
            }
          </select>
        </div>

        <div>
          <label for="reviews-max-rating" class="block text-[11px] font-semibold text-neutral-600 mb-1">
            Maximum Rating
          </label>
          <select
            id="reviews-max-rating"
            [ngModel]="maxRating()"
            (ngModelChange)="onMaxRatingChange($event)"
            data-testid="reviews-max-rating"
            class="w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer"
          >
            <option [ngValue]="null">Any maximum</option>
            @for (r of ratingOptions; track r) {
              <option [ngValue]="r">Up to {{ r }} Star{{ r === 1 ? '' : 's' }}</option>
            }
          </select>
        </div>

        <div>
          <label for="reviews-product-id" class="block text-[11px] font-semibold text-neutral-600 mb-1">
            Product ID (optional)
          </label>
          <input
            id="reviews-product-id"
            type="number"
            min="1"
            [ngModel]="productIdInput()"
            (ngModelChange)="onProductIdChange($event)"
            placeholder="e.g. 101"
            data-testid="reviews-product-id-input"
            class="w-full px-3 py-2 text-xs font-mono bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <div class="flex justify-end">
          <button
            type="button"
            (click)="resetFilters()"
            [disabled]="!hasActiveFilters()"
            data-testid="reviews-reset-filters-btn"
            class="w-full sm:w-auto px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer transition-colors"
          >
            Reset Filters
          </button>
        </div>
      </div>

      <!-- Reviews Feed -->
      @if (reviewsQuery.isLoading()) {
        <div class="space-y-3 animate-pulse" data-testid="reviews-loading">
          @for (i of [1, 2, 3]; track i) {
            <div class="h-28 bg-white border border-neutral-200 rounded-2xl"></div>
          }
        </div>
      } @else if (reviewsQuery.isError()) {
        <div class="p-10 text-center space-y-3 bg-rose-50/50 border border-rose-200 rounded-2xl" data-testid="reviews-error">
          <p class="text-sm font-semibold text-rose-900">Failed to load reviews</p>
          <p class="text-xs text-rose-700">{{ reviewsErrorMessage() }}</p>
          <button
            type="button"
            (click)="reviewsQuery.refetch()"
            class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      } @else if (reviews().length === 0) {
        <div class="py-12 text-center text-sm text-neutral-500 bg-white border border-neutral-200 rounded-2xl" data-testid="reviews-empty">
          No customer reviews found matching your selected filters.
        </div>
      } @else {
        <div class="space-y-4">
          @for (rev of reviews(); track rev.id) {
            <article
              class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs space-y-3 transition-all hover:border-neutral-300"
              [attr.data-testid]="'review-card-' + rev.id"
            >
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-xs shrink-0">
                    {{ reviewerInitials(rev) }}
                  </div>
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-xs font-bold text-neutral-900">{{ reviewerDisplayName(rev) }}</span>
                      @if (rev.verifiedPurchase) {
                        <span class="px-1.5 py-0.5 text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                          Verified Purchase
                        </span>
                      }
                    </div>
                    <p class="text-[11px] text-neutral-500">
                      Reviewed
                      <a
                        [routerLink]="['/products', rev.productId, 'edit']"
                        class="font-semibold text-neutral-800 hover:underline"
                      >
                        {{ rev.productTitle || ('Product #' + rev.productId) }}
                      </a>
                      &bull; {{ rev.createdAt | date: 'mediumDate' }}
                    </p>
                  </div>
                </div>

                <!-- Rating Stars -->
                <div class="flex items-center gap-2 self-start sm:self-auto">
                  <div class="text-amber-500 text-sm tracking-tight" [attr.aria-label]="rev.rating + ' out of 5 stars'">
                    @for (star of [1, 2, 3, 4, 5]; track star) {
                      <span>{{ star <= Math.round(rev.rating) ? '&#9733;' : '&#9734;' }}</span>
                    }
                  </div>
                  <span class="text-xs font-mono font-semibold text-neutral-700">
                    {{ rev.rating }} / 5
                  </span>
                </div>
              </div>

              @if (rev.title) {
                <h2 class="text-xs font-bold text-neutral-900">{{ rev.title }}</h2>
              }

              @if (rev.comment) {
                <p class="text-xs text-neutral-700 leading-relaxed bg-neutral-50/70 p-3.5 rounded-xl border border-neutral-100">
                  {{ rev.comment }}
                </p>
              }

              <!-- Confirmed Permanent Delete Action -->
              <div class="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
                <button
                  type="button"
                  (click)="confirmDelete(rev)"
                  [disabled]="deleteMutation.isPending()"
                  [attr.data-testid]="'delete-review-btn-' + rev.id"
                  class="px-3 py-1 text-[11px] font-semibold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  Delete Review
                </button>
              </div>
            </article>
          }
        </div>

        <!-- Pagination Footer -->
        <div class="px-5 py-3 bg-white border border-neutral-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
          <span data-testid="reviews-pagination-summary">
            Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} reviews)
          </span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="prevPage()"
              [disabled]="pageIndex() <= 0 || reviewsQuery.isFetching()"
              data-testid="reviews-prev-page"
              class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
            >
              Previous
            </button>
            <button
              type="button"
              (click)="nextPage()"
              [disabled]="pageIndex() + 1 >= totalPages() || reviewsQuery.isFetching()"
              data-testid="reviews-next-page"
              class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
            >
              Next
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ReviewsPage {
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  protected readonly Math = Math;
  protected readonly ratingOptions = [1, 2, 3, 4, 5] as const;

  readonly minRating = signal<number | null>(null);
  readonly maxRating = signal<number | null>(null);
  readonly productIdInput = signal<number | null>(null);
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  protected readonly reviewsQuery = injectQuery(() => {
    const minRating = this.minRating();
    const maxRating = this.maxRating();
    const productId = this.productIdInput();
    const page = this.pageIndex();

    return {
      queryKey: [
        'admin',
        'reviews',
        {
          minRating,
          maxRating,
          productId,
          page,
          size: this.pageSize,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.reviewsApi.list(
          {
            minRating: minRating ?? undefined,
            maxRating: maxRating ?? undefined,
            productId: productId && productId > 0 ? productId : undefined,
            page,
            size: this.pageSize,
            sort: 'createdAt,desc',
          },
          abortSignal,
        ),
    };
  });

  readonly reviews = computed<AdminReview[]>(
    () => this.reviewsQuery.data()?.content ?? [],
  );
  readonly totalElements = computed<number>(
    () => this.reviewsQuery.data()?.totalElements ?? 0,
  );
  readonly totalPages = computed<number>(
    () => this.reviewsQuery.data()?.totalPages ?? 0,
  );

  readonly verifiedOnPageCount = computed<number>(
    () => this.reviews().filter((r) => r.verifiedPurchase).length,
  );

  readonly averageRatingOnPage = computed<string>(() => {
    const list = this.reviews();
    if (list.length === 0) return '--';
    const sum = list.reduce((acc, r) => acc + Number(r.rating ?? 0), 0);
    return (sum / list.length).toFixed(1);
  });

  readonly hasActiveFilters = computed<boolean>(
    () =>
      this.minRating() !== null ||
      this.maxRating() !== null ||
      (this.productIdInput() !== null && Number(this.productIdInput()) > 0),
  );

  protected readonly reviewsErrorMessage = computed<string>(() => {
    const err = this.reviewsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch reviews.';
  });

  protected readonly deleteMutation = injectMutation(() => ({
    mutationFn: (reviewId: string) => this.reviewsApi.delete(reviewId),
    onMutate: async (reviewId: string) => {
      await this.qc.cancelQueries({ queryKey: ['admin', 'reviews'] });
      const previousPages = this.qc.getQueriesData<PagedResponse<AdminReview>>({
        queryKey: ['admin', 'reviews'],
      });
      this.qc.setQueriesData<PagedResponse<AdminReview>>(
        { queryKey: ['admin', 'reviews'] },
        (old) => {
          if (!old) return old;
          const nextContent = old.content.filter((r) => r.id !== reviewId);
          if (nextContent.length === old.content.length) return old;
          const nextTotal = Math.max(0, old.totalElements - 1);
          return {
            ...old,
            content: nextContent,
            totalElements: nextTotal,
            totalPages: old.size > 0 ? Math.ceil(nextTotal / old.size) : old.totalPages,
          };
        },
      );
      return { previousPages };
    },
    onSuccess: () => {
      this.toast.success('Review permanently deleted.');
    },
    onError: (err: unknown, _reviewId, context) => {
      if (context?.previousPages) {
        for (const [key, data] of context.previousPages) {
          this.qc.setQueryData(key, data);
        }
      }
      this.toast.error(normalizeApiError(err).message);
    },
    onSettled: () => {
      void this.qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    },
  }));

  reviewerDisplayName(rev: AdminReview): string {
    return rev.reviewerName?.trim() || 'Customer';
  }

  reviewerInitials(rev: AdminReview): string {
    return this.reviewerDisplayName(rev).slice(0, 2).toUpperCase();
  }

  onMinRatingChange(value: number | null): void {
    this.minRating.set(value === null ? null : Number(value));
    this.pageIndex.set(0);
  }

  onMaxRatingChange(value: number | null): void {
    this.maxRating.set(value === null ? null : Number(value));
    this.pageIndex.set(0);
  }

  onProductIdChange(value: string | number | null): void {
    if (value === null || value === '') {
      this.productIdInput.set(null);
    } else {
      const parsed = Number(value);
      this.productIdInput.set(Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : null);
    }
    this.pageIndex.set(0);
  }

  resetFilters(): void {
    this.minRating.set(null);
    this.maxRating.set(null);
    this.productIdInput.set(null);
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

  async confirmDelete(rev: AdminReview): Promise<void> {
    if (this.deleteMutation.isPending()) return;

    const confirmed = await this.confirmDialog.open({
      title: 'Delete Review Permanently',
      message: `Permanently delete the review by "${this.reviewerDisplayName(rev)}"? This action cannot be undone.`,
      confirmText: 'Delete Review',
      cancelText: 'Cancel',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await this.deleteMutation.mutateAsync(rev.id);
    } catch {
      // Handled in mutation onError
    }
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
  }
}
