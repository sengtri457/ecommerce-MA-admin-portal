import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Customer, CustomerDetail } from '../models/customer';
import { PagedResponse } from '../models/pagination';

export interface CustomerListParams {
  page?: number;
  size?: number;
  search?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/customers`;

  list(params?: CustomerListParams): Promise<PagedResponse<Customer>> {
    let httpParams = new HttpParams();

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
      this.http.get<PagedResponse<Customer>>(this.baseUrl, { params: httpParams })
    );
  }

  getById(id: string): Promise<CustomerDetail> {
    return firstValueFrom(
      this.http.get<CustomerDetail>(`${this.baseUrl}/${id}`)
    );
  }
}
