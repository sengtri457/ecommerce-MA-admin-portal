import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  buildHttpParams,
  normalizePaginationResponse,
  unwrapOptionalSuccessResponse,
  unwrapSuccessResponse,
} from '../core/http/api-adapter';
import {
  BackendPaginationResponse,
  BackendSuccessResponse,
} from '../core/http/api-response.model';
import { PagedResponse } from '../models/pagination';
import {
  AdminPromotion,
  PromotionListParams,
  PromotionRequest,
  RawPromotionDto,
  normalizePromotion,
} from '../models/promotion';

export type { PromotionListParams } from '../models/promotion';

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
export class PromotionsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/promotions`;

  async list(
    params?: PromotionListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminPromotion>> {
    const httpParams = buildHttpParams({
      code: params?.code,
      isActive: params?.isActive,
      discountType:
        params?.discountType && params.discountType !== 'ALL'
          ? params.discountType
          : undefined,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<RawPromotionDto> | PagedResponse<RawPromotionDto>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse(res, normalizePromotion);
  }

  async getById(promotionId: string, signal?: AbortSignal): Promise<AdminPromotion> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<RawPromotionDto>>(`${this.baseUrl}/${promotionId}`),
      signal,
    );
    return normalizePromotion(unwrapSuccessResponse<RawPromotionDto>(res));
  }

  async create(request: PromotionRequest): Promise<AdminPromotion> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<RawPromotionDto>>(this.baseUrl, request),
    );
    return normalizePromotion(unwrapSuccessResponse<RawPromotionDto>(res));
  }

  async update(promotionId: string, request: PromotionRequest): Promise<AdminPromotion> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<RawPromotionDto>>(
        `${this.baseUrl}/${promotionId}`,
        request,
      ),
    );
    return normalizePromotion(unwrapSuccessResponse<RawPromotionDto>(res));
  }

  async updateStatus(promotionId: string, isActive: boolean): Promise<void> {
    const params = buildHttpParams({ isActive });
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/${promotionId}/status`, null, { params }),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async delete(promotionId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/${promotionId}`),
    );
    unwrapOptionalSuccessResponse(res);
  }
}
