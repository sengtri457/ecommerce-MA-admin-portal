import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReviewsApi } from '../../api/reviews.api';
import { AdminReview } from '../../models/review';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { ReviewsPage } from './reviews.page';

describe('ReviewsPage', () => {
  let fixture: ComponentFixture<ReviewsPage>;
  let component: ReviewsPage;

  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: { open: ReturnType<typeof vi.fn> };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  const mockReview: AdminReview = {
    id: 'rev-uuid-1',
    productId: 101,
    productTitle: 'Classic Cotton Oversized Tee',
    userId: 'user-uuid-1',
    reviewerName: 'Bopha Vorn',
    rating: 4,
    title: 'Nice fabric',
    comment: 'Breathable cotton and accurate sizing.',
    verifiedPurchase: true,
    createdAt: '2026-11-05T10:00:00Z',
    updatedAt: '2026-11-05T10:00:00Z',
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockReview],
        totalElements: 1,
        totalPages: 1,
        size: 20,
        number: 0,
      }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [ReviewsPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: ReviewsApi, useValue: mockApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(ReviewsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders reviewerName without unsupported Approve/Flag moderation controls', async () => {
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bopha Vorn');
    expect(el.textContent).toContain('Classic Cotton Oversized Tee');
    expect(el.textContent).not.toContain('Approve Review');
    expect(el.textContent).not.toContain('Flag as Inappropriate');
    expect(el.textContent).not.toContain('Pending Moderation');
  });

  it('filters by minRating and maxRating and never falls back to mock reviews when empty', async () => {
    await flush();

    mockApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    component.onMinRatingChange(4);
    component.onMaxRatingChange(5);
    await flush();

    expect(mockApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        minRating: 4,
        maxRating: 5,
        page: 0,
        size: 20,
      }),
      expect.any(AbortSignal),
    );
    expect(component.reviews()).toEqual([]);
    expect(fixture.nativeElement.querySelector('[data-testid="reviews-empty"]')).toBeTruthy();
  });

  it('deletes a review only after ConfirmDialog confirmation', async () => {
    await flush();

    await component.confirmDelete(mockReview);
    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ danger: true }),
    );
    expect(mockApi.delete).toHaveBeenCalledWith('rev-uuid-1');

    mockApi.delete.mockClear();
    mockConfirmDialog.open.mockResolvedValueOnce(false);
    await component.confirmDelete(mockReview);
    expect(mockApi.delete).not.toHaveBeenCalled();
  });
});
