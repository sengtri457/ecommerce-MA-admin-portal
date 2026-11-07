import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Product, ProductVariant } from '../models/product';
import { PagedResponse } from '../models/pagination';

export interface ProductListParams {
  page?: number;
  size?: number;
  search?: string | null;
  category?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/products`;
  private readonly variantsUrl = `${environment.apiBaseUrl}/admin/variants`;

  list(params?: ProductListParams): Promise<PagedResponse<Product>> {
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
    if (params?.category && params.category !== 'ALL') {
      httpParams = httpParams.set('category', params.category);
    }

    return firstValueFrom(
      this.http.get<PagedResponse<Product>>(this.baseUrl, { params: httpParams })
    );
  }

  getById(id: string): Promise<Product> {
    return firstValueFrom(this.http.get<Product>(`${this.baseUrl}/${id}`));
  }

  create(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    return firstValueFrom(this.http.post<Product>(this.baseUrl, data));
  }

  update(id: string, data: Partial<Product>): Promise<Product> {
    return firstValueFrom(this.http.put<Product>(`${this.baseUrl}/${id}`, data));
  }

  updateVariantStock(variantId: string, stockQuantity: number): Promise<ProductVariant> {
    return firstValueFrom(
      this.http.patch<ProductVariant>(`${this.variantsUrl}/${variantId}/stock`, {
        stockQuantity,
      })
    );
  }
}
