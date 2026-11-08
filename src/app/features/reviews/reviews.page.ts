import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { ReviewsApi } from '../../api/reviews.api';
import { ProductReview, ReviewStatus } from '../../models/review';
import { INITIAL_MOCK_REVIEWS } from '../../core/mock/data/mock-reviews';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-reviews-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Customer Product Reviews</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Moderate buyer feedback, star ratings, and verified customer testimonials.
          </p>
        </div>

        <!-- Moderation Filter Tabs -->
        <div class="flex items-center gap-1.5 bg-neutral-100 p-1 rounded-xl">
          @for (tab of filterTabs; track tab.key) {
            <button
              type="button"
              (click)="selectedFilter.set(tab.key)"
              [class.bg-white]="selectedFilter() === tab.key"
              [class.text-neutral-900]="selectedFilter() === tab.key"
              [class.shadow-xs]="selectedFilter() === tab.key"
              [class.text-neutral-500]="selectedFilter() !== tab.key"
              class="px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer transition-all"
            >
              {{ tab.label }}
            </button>
          }
        </div>
      </div>

      <!-- Quick Ratings Summary -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Average Store Rating</p>
          <div class="flex items-baseline gap-2 mt-1.5">
            <span class="text-2xl font-bold font-mono tracking-tight text-neutral-900">{{ averageRating() }}</span>
            <span class="text-amber-500 text-sm">★★★★★</span>
          </div>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Feedback</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ reviews().length }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Pending Moderation</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-amber-600 mt-1.5">{{ pendingCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Approved Reviews</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5">{{ approvedCount() }}</p>
        </div>
      </div>

      <!-- Reviews Feed Cards -->
      <div class="space-y-4">
        @if (reviews().length === 0) {
          <div class="py-12 text-center text-sm text-neutral-400 bg-white border border-neutral-200 rounded-2xl">
            No customer reviews found matching filter.
          </div>
        }

        @for (rev of reviews(); track rev.id) {
          <div class="bg-white border border-neutral-200/90 rounded-2xl p-5 shadow-xs space-y-3 transition-all hover:border-neutral-300">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-xs">
                  {{ rev.customerName.slice(0, 2).toUpperCase() }}
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-neutral-900">{{ rev.customerName }}</span>
                    @if (rev.verifiedPurchase) {
                      <span class="px-1.5 py-0.5 text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                        ✓ Verified Buyer
                      </span>
                    }
                  </div>
                  <p class="text-[11px] text-neutral-500">
                    Reviewed <span class="font-semibold text-neutral-800">{{ rev.productTitle }}</span> &bull; {{ rev.createdAt | date:'mediumDate' }}
                  </p>
                </div>
              </div>

              <!-- Rating Stars + Status Badge -->
              <div class="flex items-center gap-3 self-start sm:self-auto">
                <div class="text-amber-500 text-sm tracking-tight">
                  @for (star of [1, 2, 3, 4, 5]; track star) {
                    <span>{{ star <= rev.rating ? '★' : '☆' }}</span>
                  }
                </div>
                <span
                  class="px-2 py-0.5 text-[10px] font-semibold rounded-full uppercase"
                  [class.bg-emerald-50]="rev.status === 'APPROVED'"
                  [class.text-emerald-700]="rev.status === 'APPROVED'"
                  [class.border]="rev.status === 'APPROVED'"
                  [class.border-emerald-200]="rev.status === 'APPROVED'"
                  [class.bg-amber-50]="rev.status === 'PENDING'"
                  [class.text-amber-700]="rev.status === 'PENDING'"
                  [class.border]="rev.status === 'PENDING'"
                  [class.border-amber-200]="rev.status === 'PENDING'"
                  [class.bg-red-50]="rev.status === 'FLAGGED'"
                  [class.text-red-700]="rev.status === 'FLAGGED'"
                  [class.border]="rev.status === 'FLAGGED'"
                  [class.border-red-200]="rev.status === 'FLAGGED'"
                >
                  {{ rev.status }}
                </span>
              </div>
            </div>

            @if (rev.title) {
              <h4 class="text-xs font-bold text-neutral-900">{{ rev.title }}</h4>
            }

            <p class="text-xs text-neutral-700 leading-relaxed font-sans bg-neutral-50/70 p-3.5 rounded-xl border border-neutral-100">
              "{{ rev.comment }}"
            </p>

            <!-- Moderation Action Row -->
            <div class="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
              @if (rev.status !== 'APPROVED') {
                <button
                  type="button"
                  (click)="moderate(rev.id, 'APPROVED')"
                  [disabled]="moderateMutation.isPending()"
                  class="px-3 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition-colors"
                >
                  Approve Review
                </button>
              }

              @if (rev.status !== 'FLAGGED') {
                <button
                  type="button"
                  (click)="moderate(rev.id, 'FLAGGED')"
                  [disabled]="moderateMutation.isPending()"
                  class="px-3 py-1 text-[11px] font-semibold rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                >
                  Flag as Inappropriate
                </button>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ReviewsPage {
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly selectedFilter = signal<ReviewStatus | 'ALL'>('ALL');

  readonly filterTabs: { key: ReviewStatus | 'ALL'; label: string }[] = [
    { key: 'ALL', label: 'All Reviews' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'APPROVED', label: 'Approved' },
    { key: 'FLAGGED', label: 'Flagged' },
  ];

  protected readonly reviewsQuery = injectQuery(() => ({
    queryKey: ['reviews', this.selectedFilter()],
    queryFn: () => this.reviewsApi.list(this.selectedFilter()),
  }));

  readonly reviews = computed<ProductReview[]>(() => {
    const list = this.reviewsQuery.data() ?? INITIAL_MOCK_REVIEWS;
    const filter = this.selectedFilter();
    if (!filter || filter === 'ALL') return list;
    return list.filter((r) => r.status === filter);
  });

  readonly pendingCount = computed(() =>
    this.reviews().filter((r) => r.status === 'PENDING').length
  );

  readonly approvedCount = computed(() =>
    this.reviews().filter((r) => r.status === 'APPROVED').length
  );

  readonly averageRating = computed(() => {
    const list = this.reviews();
    if (list.length === 0) return '5.0';
    const sum = list.reduce((acc, r) => acc + r.rating, 0);
    return (sum / list.length).toFixed(1);
  });

  protected readonly moderateMutation = injectMutation(() => ({
    mutationFn: (v: { id: string; status: ReviewStatus }) =>
      this.reviewsApi.moderate(v.id, v.status),
    onSuccess: (updated) => {
      this.qc.invalidateQueries({ queryKey: ['reviews'] });
      this.toast.success(`Review #${updated.id.slice(-4)} marked as ${updated.status}.`);
    },
    onError: (err: any) => {
      this.toast.error(err?.message || 'Failed to moderate review.');
    },
  }));

  async moderate(id: string, status: ReviewStatus): Promise<void> {
    try {
      await this.moderateMutation.mutateAsync({ id, status });
    } catch {
      // Handled in query cache
    }
  }
}
