import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface CustomerReview {
  id: string;
  customerName: string;
  productTitle: string;
  rating: number;
  comment: string;
  status: 'APPROVED' | 'PENDING' | 'FLAGGED';
  verifiedPurchase: boolean;
  createdAt: string;
}

@Component({
  selector: 'app-reviews-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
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
      </div>

      <!-- Quick Ratings Summary -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Average Store Rating</p>
          <div class="flex items-baseline gap-2 mt-1.5">
            <span class="text-2xl font-bold font-mono tracking-tight text-neutral-900">4.8</span>
            <span class="text-amber-500 text-sm">★★★★★</span>
          </div>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Feedback</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5">{{ reviews().length }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Pending Review</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-amber-600 mt-1.5">{{ pendingCount() }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Verified Buyers</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5">96%</p>
        </div>
      </div>

      <!-- Reviews Feed Cards -->
      <div class="space-y-4">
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
                  <p class="text-[11px] text-neutral-500">Reviewed <span class="font-semibold text-neutral-800">{{ rev.productTitle }}</span> &bull; {{ rev.createdAt }}</p>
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
                  [class.border-amber-200]="rev.status === 'PENDING'"
                >
                  {{ rev.status }}
                </span>
              </div>
            </div>

            <p class="text-xs text-neutral-700 leading-relaxed font-sans bg-neutral-50/70 p-3.5 rounded-xl border border-neutral-100">
              "{{ rev.comment }}"
            </p>

            <div class="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 text-xs">
              @if (rev.status === 'PENDING') {
                <button
                  type="button"
                  (click)="updateStatus(rev, 'APPROVED')"
                  class="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg cursor-pointer transition-colors"
                >
                  Approve Review
                </button>
              }
              <button
                type="button"
                (click)="deleteReview(rev.id)"
                class="px-3 py-1 text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 rounded-lg cursor-pointer transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ReviewsPage {
  readonly reviews = signal<CustomerReview[]>([
    {
      id: 'rev-1',
      customerName: 'Sokha Chan',
      productTitle: 'Classic Cotton Oversized Tee',
      rating: 5,
      comment: 'Incredible texture and tailoring. Holds its shape perfectly after washing. Phnom Penh courier arrived in less than 25 minutes!',
      status: 'APPROVED',
      verifiedPurchase: true,
      createdAt: '2 days ago',
    },
    {
      id: 'rev-2',
      customerName: 'Bopha Vorn',
      productTitle: 'Bias-Cut Silk Slip Dress',
      rating: 5,
      comment: 'The drape and silk weight are absolute atelier quality. Fits true to size with beautiful drape.',
      status: 'APPROVED',
      verifiedPurchase: true,
      createdAt: '4 days ago',
    },
    {
      id: 'rev-3',
      customerName: 'Samnang Kheng',
      productTitle: 'Pleated Linen Trousers',
      rating: 4,
      comment: 'Very breathable for the summer heat. Would love to see additional colorways like navy and forest green.',
      status: 'PENDING',
      verifiedPurchase: true,
      createdAt: 'Yesterday',
    },
  ]);

  readonly pendingCount = computed(() => this.reviews().filter((r) => r.status === 'PENDING').length);

  updateStatus(review: CustomerReview, status: 'APPROVED' | 'PENDING' | 'FLAGGED'): void {
    this.reviews.update((list) =>
      list.map((r) => (r.id === review.id ? { ...r, status } : r))
    );
  }

  deleteReview(id: string): void {
    this.reviews.update((list) => list.filter((r) => r.id !== id));
  }
}
