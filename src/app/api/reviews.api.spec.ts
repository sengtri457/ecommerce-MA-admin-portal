import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ReviewsApi } from './reviews.api';
import { environment } from '../../environments/environment';

describe('ReviewsApi', () => {
  let api: ReviewsApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ReviewsApi,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    api = TestBed.inject(ReviewsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET /admin/reviews without status param when ALL', async () => {
    const promise = api.list('ALL');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/reviews`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    await promise;
  });

  it('calls GET /admin/reviews?status=PENDING when status specified', async () => {
    const promise = api.list('PENDING');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/reviews?status=PENDING`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    await promise;
  });

  it('calls PATCH /admin/reviews/:id/status', async () => {
    const promise = api.moderate('rev-1', 'APPROVED');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/reviews/rev-1/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'APPROVED' });
    req.flush({ id: 'rev-1', status: 'APPROVED' });
    await promise;
  });
});
