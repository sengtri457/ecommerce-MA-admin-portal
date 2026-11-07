import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Order, OrderStatus } from '../models/order';
import { CourierSuggestion } from '../models/courier';
import { PagedResponse } from '../models/pagination';

export interface OrderListParams {
  status?: OrderStatus | 'ALL' | null;
  page?: number;
  size?: number;
  search?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class OrdersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/orders`;

  list(params?: OrderListParams): Promise<PagedResponse<Order>> {
    let httpParams = new HttpParams();

    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.page !== undefined) {
      httpParams = httpParams.set('page', params.page.toString());
    }
    if (params?.size !== undefined) {
      httpParams = httpParams.set('size', params.size.toString());
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }

    return firstValueFrom(
      this.http.get<PagedResponse<Order>>(this.baseUrl, { params: httpParams })
    );
  }

  getById(id: string): Promise<Order> {
    return firstValueFrom(this.http.get<Order>(`${this.baseUrl}/${id}`));
  }

  transition(id: string, to: OrderStatus): Promise<Order> {
    return firstValueFrom(
      this.http.post<Order>(`${this.baseUrl}/${id}/transition`, { to })
    );
  }

  getCourierSuggestions(id: string): Promise<CourierSuggestion[]> {
    return firstValueFrom(
      this.http.get<CourierSuggestion[]>(`${this.baseUrl}/${id}/courier-suggestions`)
    );
  }

  assignCourier(id: string, courierId: string): Promise<Order> {
    return firstValueFrom(
      this.http.post<Order>(`${this.baseUrl}/${id}/assign-courier`, { courierId })
    );
  }
}
