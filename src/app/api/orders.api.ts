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
import {
  AdminPaymentDetail,
  OrderActionNoteRequest,
  OrderDetail,
  OrderListParams,
  OrderStatus,
  OrderSummary,
} from '../models/order';
import { PagedResponse } from '../models/pagination';

export type { OrderListParams } from '../models/order';

const ORDER_TRANSITION_ENDPOINTS: Partial<Record<OrderStatus, string>> = {
  PROCESSING: 'process',
  READY_FOR_PICKUP: 'ready-for-pickup',
  DISPATCHED: 'dispatch',
  OUT_FOR_DELIVERY: 'out-for-delivery',
  DELIVERED: 'deliver',
  CANCELLED: 'cancel',
  REFUNDED: 'refund',
};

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

function buildNoteBody(note?: string): OrderActionNoteRequest {
  const trimmed = note?.trim();
  return trimmed ? { note: trimmed } : {};
}

@Injectable({
  providedIn: 'root',
})
export class OrdersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/orders`;
  private readonly paymentsBaseUrl = `${environment.apiBaseUrl}/admin/payments`;

  async list(
    params?: OrderListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<OrderSummary>> {
    const httpParams = buildHttpParams({
      status: params?.status && params.status !== 'ALL' ? params.status : undefined,
      customerId: params?.customerId,
      orderNumber: params?.orderNumber,
      createdFrom: params?.createdFrom,
      createdTo: params?.createdTo,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<OrderSummary> | PagedResponse<OrderSummary>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<OrderSummary>(res);
  }

  async getById(orderId: string, signal?: AbortSignal): Promise<OrderDetail> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<OrderDetail>>(`${this.baseUrl}/${orderId}`),
      signal,
    );
    return unwrapSuccessResponse<OrderDetail>(res);
  }

  markProcessing(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'process', note);
  }

  markReadyForPickup(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'ready-for-pickup', note);
  }

  markDispatched(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'dispatch', note);
  }

  markOutForDelivery(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'out-for-delivery', note);
  }

  markDelivered(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'deliver', note);
  }

  cancel(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'cancel', note);
  }

  refund(orderId: string, note?: string): Promise<OrderDetail> {
    return this.postAction(orderId, 'refund', note);
  }

  /**
   * Routes a target `OrderStatus` to its verified dedicated Spring Boot endpoint.
   * Note: Marking an order `PAID` is performed exclusively via `reconcilePayment(orderId)`.
   */
  transition(orderId: string, to: OrderStatus, note?: string): Promise<OrderDetail> {
    const segment = ORDER_TRANSITION_ENDPOINTS[to];
    if (!segment) {
      return Promise.reject(
        new Error(
          to === 'PAID'
            ? 'Direct PAID transition is not supported; use reconcilePayment(orderId) instead.'
            : `Unsupported order status transition target: ${to}`,
        ),
      );
    }
    return this.postAction(orderId, segment, note);
  }

  /**
   * Triggers live Bakong KHQR verification via `POST /api/v1/admin/payments/{orderId}/reconcile`.
   * Returns HTTP 503 if `BAKONG_API_TOKEN` is unconfigured on the backend.
   */
  async reconcilePayment(orderId: string): Promise<AdminPaymentDetail> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<AdminPaymentDetail>>(
        `${this.paymentsBaseUrl}/${orderId}/reconcile`,
        null,
      ),
    );
    return unwrapSuccessResponse<AdminPaymentDetail>(res);
  }

  private async postAction(
    orderId: string,
    segment: string,
    note?: string,
  ): Promise<OrderDetail> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<OrderDetail>>(
        `${this.baseUrl}/${orderId}/${segment}`,
        buildNoteBody(note),
      ),
    );
    return unwrapSuccessResponse<OrderDetail>(res);
  }
}
