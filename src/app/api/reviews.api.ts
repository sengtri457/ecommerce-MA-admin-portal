import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  buildHttpParams,
  normalizePaginationResponse,
  unwrapOptionalSuccessResponse,
} from '../core/http/api-adapter';
import { BackendPaginationResponse } from '../core/http/api-response.model';
import { PagedResponse } from '../models/pagination';
import { AdminReview, ReviewListParams } from '../models/review';

export type { ReviewListParams } from '../models/review';

function toAbortablePromise<T>(obs$: Observable<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) {
    return firstValueFrom(obs$);
  }
  if (signal.aborted) {
    const err = new Error('Request aborted');
    err.name = 'AbortError';
    return Promise.reject(err);
  }
  return firstValueFrom(obs$.pipe(takeUntil(fromEvent(signal, 'abort'))));
}

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/reviews`;

  async list(
    params?: ReviewListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminReview>> {
    const httpParams = buildHttpParams({
      productId: params?.productId,
      userId: params?.userId,
      minRating: params?.minRating,
      maxRating: params?.maxRating,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<AdminReview> | PagedResponse<AdminReview>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<AdminReview>(res);
  }

  async delete(reviewId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/${reviewId}`),
    );
    unwrapOptionalSuccessResponse(res);
  }
}
