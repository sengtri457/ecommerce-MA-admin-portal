import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import { AdminReview } from '../models/review';
import { ReviewsApi } from './reviews.api';

describe('ReviewsApi', () => {
  let api: ReviewsApi;
  let httpMock: HttpTestingController;

  const mockReview: AdminReview = {
    id: 'rev-uuid-1',
    productId: 101,
    productTitle: 'Classic Cotton Tee',
    userId: 'user-uuid-1',
    reviewerName: 'Bopha Vorn',
    rating: 5,
    title: 'Great quality',
    comment: 'Fits well and holds shape.',
    verifiedPurchase: true,
    createdAt: '2026-11-05T10:00:00Z',
    updatedAt: '2026-11-05T10:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ReviewsApi, provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ReviewsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends rating/product filters and normalizes PaginationResponse<AdminReview>', async () => {
    const promise = api.list({
      productId: 101,
      minRating: 3,
      maxRating: 5,
      page: 0,
      size: 20,
      sort: 'createdAt,desc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/reviews` &&
        r.params.get('productId') === '101' &&
        r.params.get('minRating') === '3' &&
        r.params.get('maxRating') === '5' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Reviews retrieved successfully',
      timestamp: '2026-11-05T10:00:00Z',
      page: 1,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: false,
      payload: [mockReview],
    });

    const res = await promise;
    expect(res.content).toEqual([mockReview]);
    expect(res.number).toBe(0);
  });

  it('delete() sends DELETE /admin/reviews/{reviewId} and handles 204 No Content', async () => {
    const promise = api.delete('rev-uuid-1');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/reviews/rev-uuid-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeUndefined();
  });
});
