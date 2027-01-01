import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  buildHttpParams,
  normalizeApiError,
  normalizePaginationResponse,
  unwrapSuccessResponse,
} from '../core/http/api-adapter';
import {
  BackendPaginationResponse,
  BackendSuccessResponse,
} from '../core/http/api-response.model';
import { PagedResponse } from '../models/pagination';
import {
  AdminPaymentDetail,
  AdminPaymentListParams,
  AdminPaymentSummary,
} from '../models/payment';

export type { AdminPaymentListParams } from '../models/payment';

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

@Injectable({
  providedIn: 'root',
})
export class PaymentsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/payments`;

  async list(
    params?: AdminPaymentListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminPaymentSummary>> {
    const httpParams = buildHttpParams({
      status: params?.status && params.status !== 'ALL' ? params.status : undefined,
      orderId: params?.orderId,
      orderNumber: params?.orderNumber,
      currency: params?.currency && params.currency !== 'ALL' ? params.currency : undefined,
      createdFrom: params?.createdFrom,
      createdTo: params?.createdTo,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<AdminPaymentSummary> | PagedResponse<AdminPaymentSummary>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<AdminPaymentSummary>(res);
  }

  /** The order's payment, or `null` when the customer has not started one. */
  async get(orderId: string, signal?: AbortSignal): Promise<AdminPaymentDetail | null> {
    try {
      return await this.getByOrderId(orderId, signal);
    } catch (err: unknown) {
      if (normalizeApiError(err).status === 404) return null;
      throw err;
    }
  }

  async getByOrderId(orderId: string, signal?: AbortSignal): Promise<AdminPaymentDetail> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<AdminPaymentDetail>>(`${this.baseUrl}/${orderId}`),
      signal,
    );
    return unwrapSuccessResponse<AdminPaymentDetail>(res);
  }

  async reconcile(orderId: string): Promise<AdminPaymentDetail> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<AdminPaymentDetail>>(
        `${this.baseUrl}/${orderId}/reconcile`,
        null,
      ),
    );
    return unwrapSuccessResponse<AdminPaymentDetail>(res);
  }
}
