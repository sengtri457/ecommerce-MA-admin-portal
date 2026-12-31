import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  buildHttpParams,
  normalizePaginationResponse,
  unwrapSuccessResponse,
} from '../core/http/api-adapter';
import {
  BackendPaginationResponse,
  BackendSuccessResponse,
} from '../core/http/api-response.model';
import { PagedResponse } from '../models/pagination';
import {
  AdminRefund,
  AdminRefundApproveRequest,
  AdminRefundListParams,
  AdminRefundRejectRequest,
  CompleteRefundRequest,
} from '../models/refund';

export type { AdminRefundListParams } from '../models/refund';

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
export class RefundsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/refunds`;

  async list(
    params?: AdminRefundListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminRefund>> {
    const httpParams = buildHttpParams({
      status: params?.status && params.status !== 'ALL' ? params.status : undefined,
      orderId: params?.orderId,
      customerId: params?.customerId,
      orderNumber: params?.orderNumber,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<AdminRefund> | PagedResponse<AdminRefund>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<AdminRefund>(res);
  }

  async getById(refundId: string, signal?: AbortSignal): Promise<AdminRefund> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<AdminRefund>>(`${this.baseUrl}/${refundId}`),
      signal,
    );
    return unwrapSuccessResponse<AdminRefund>(res);
  }

  async approve(refundId: string, request?: AdminRefundApproveRequest): Promise<AdminRefund> {
    const note = request?.note?.trim();
    const body: AdminRefundApproveRequest = note ? { note } : {};
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<AdminRefund>>(
        `${this.baseUrl}/${refundId}/approve`,
        body,
      ),
    );
    return unwrapSuccessResponse<AdminRefund>(res);
  }

  async reject(refundId: string, request: AdminRefundRejectRequest): Promise<AdminRefund> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<AdminRefund>>(
        `${this.baseUrl}/${refundId}/reject`,
        { note: request.note.trim() },
      ),
    );
    return unwrapSuccessResponse<AdminRefund>(res);
  }

  async complete(refundId: string, request: CompleteRefundRequest): Promise<AdminRefund> {
    const trimmedNote = request.note?.trim();
    const body: CompleteRefundRequest = {
      payoutReference: request.payoutReference.trim(),
      ...(request.restockInventory !== undefined && request.restockInventory !== null
        ? { restockInventory: request.restockInventory }
        : {}),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<AdminRefund>>(
        `${this.baseUrl}/${refundId}/complete`,
        body,
      ),
    );
    return unwrapSuccessResponse<AdminRefund>(res);
  }
}
