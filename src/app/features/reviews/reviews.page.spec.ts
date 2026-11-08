import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReviewsPage } from './reviews.page';
import { ReviewsApi } from '../../api/reviews.api';
import { ProductReview } from '../../models/review';

describe('ReviewsPage', () => {
  let fixture: ComponentFixture<ReviewsPage>;
  let component: ReviewsPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    moderate: ReturnType<typeof vi.fn>;
  };

  const mockReviews: ProductReview[] = [
    {
      id: 'rev-1',
      productId: 'prod-001',
      productTitle: 'Classic Cotton Oversized Tee',
      customerName: 'Bopha Vorn',
      rating: 5,
      title: 'Flawless fit',
      comment: 'Very premium cotton.',
      status: 'PENDING',
      verifiedPurchase: true,
      createdAt: '2026-11-04',
    },
  ];

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue(mockReviews),
      moderate: vi.fn().mockResolvedValue({ ...mockReviews[0], status: 'APPROVED' }),
    };

    TestBed.configureTestingModule({
      imports: [ReviewsPage],
      providers: [
        provideTanStackQuery(new QueryClient()),
        { provide: ReviewsApi, useValue: mockApi },
      ],
    });

    fixture = TestBed.createComponent(ReviewsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and customer reviews', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Customer Product Reviews');
    expect(component.reviews().length).toBeGreaterThanOrEqual(1);
  });

  it('updates selectedFilter when filter tab is clicked', () => {
    component.selectedFilter.set('APPROVED');
    expect(component.selectedFilter()).toBe('APPROVED');
  });

  it('calls moderate API when approving a review', async () => {
    await component.moderate('rev-1', 'APPROVED');
    expect(mockApi.moderate).toHaveBeenCalledWith('rev-1', 'APPROVED');
  });
});
