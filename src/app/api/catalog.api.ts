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
  AdminDeletedProduct,
  DeletedCountResponse,
  DeletedProductListParams,
  DeletedVariantListParams,
  ProductDetail,
  ProductImage,
  ProductListParams,
  ProductRequest,
  ProductSummary,
  ProductVariant,
  ProductVariantRequest,
  StockAdjustmentRequest,
  UpdateProductVariantRequest,
} from '../models/product';
import { ReorderRequest } from '../models/taxonomy';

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
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/products`;

  async list(
    params?: ProductListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<ProductSummary>> {
    const httpParams = buildHttpParams({
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
      searchTerm: params?.searchTerm,
      departmentId: params?.departmentId,
      categoryId: params?.categoryId,
      subcategoryId: params?.subcategoryId,
      isNew: params?.isNew,
      isFeatured: params?.isFeatured,
      active: params?.active,
      minPrice: params?.minPrice,
      maxPrice: params?.maxPrice,
      sizes: params?.sizes,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<ProductSummary> | PagedResponse<ProductSummary>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<ProductSummary>(res);
  }

  async getById(id: number | string, signal?: AbortSignal): Promise<ProductDetail> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<ProductDetail>>(`${this.baseUrl}/${id}`),
      signal,
    );
    return unwrapSuccessResponse<ProductDetail>(res);
  }

  /**
   * Creates a product via `POST /api/v1/admin/products` (`multipart/form-data`).
   * Appends `product` as a JSON string for backend `@ModelAttribute ProductMultipartRequest`
   * (`StringToProductRequestConverter`) and `images` as binary `MultipartFile` parts.
   */
  async create(product: ProductRequest, images: readonly File[] = []): Promise<ProductDetail> {
    const formData = new FormData();
    formData.append('product', JSON.stringify(product));
    for (const file of images) {
      formData.append('images', file, file.name);
    }

    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<ProductDetail>>(this.baseUrl, formData),
    );
    return unwrapSuccessResponse<ProductDetail>(res);
  }

  /**
   * Updates core product fields & subcategory only (`PUT /api/v1/admin/products/{id}`).
   * Note: Backend ignores `variants` on PUT; manage variants via dedicated sub-endpoints.
   */
  async update(id: number | string, data: ProductRequest): Promise<ProductSummary> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<ProductSummary>>(`${this.baseUrl}/${id}`, data),
    );
    return unwrapSuccessResponse<ProductSummary>(res);
  }

  async updateStatus(id: number | string, isActive: boolean): Promise<void> {
    const params = buildHttpParams({ isActive });
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/${id}/status`, null, { params }),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async delete(id: number | string): Promise<void> {
    const res = await firstValueFrom(this.http.delete<null>(`${this.baseUrl}/${id}`));
    unwrapOptionalSuccessResponse(res);
  }

  // --- Product Image Endpoints ---

  async addImages(productId: number | string, images: readonly File[]): Promise<ProductImage[]> {
    const formData = new FormData();
    for (const file of images) {
      formData.append('images', file, file.name);
    }

    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<ProductImage[]>>(
        `${this.baseUrl}/${productId}/images`,
        formData,
      ),
    );
    return unwrapSuccessResponse<ProductImage[]>(res);
  }

  async removeImage(imageId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/images/${imageId}`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async reorderImages(productId: number | string, orderedIds: string[]): Promise<void> {
    const payload: ReorderRequest = { orderedIds };
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/${productId}/images/reorder`, payload),
    );
    unwrapOptionalSuccessResponse(res);
  }

  // --- Product Variant & Stock Endpoints ---

  async addVariant(
    productId: number | string,
    request: ProductVariantRequest,
  ): Promise<ProductVariant> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<ProductVariant>>(
        `${this.baseUrl}/${productId}/variants`,
        request,
      ),
    );
    return unwrapSuccessResponse<ProductVariant>(res);
  }

  async updateVariant(
    variantId: string,
    request: UpdateProductVariantRequest,
  ): Promise<ProductVariant> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<ProductVariant>>(
        `${this.baseUrl}/variants/${variantId}`,
        request,
      ),
    );
    return unwrapSuccessResponse<ProductVariant>(res);
  }

  /**
   * Adjusts variant stock by a signed delta (`current + delta`) via
   * `PATCH /api/v1/admin/products/variants/{variantId}/stock` returning HTTP 204.
   */
  async adjustVariantStock(variantId: string, delta: number): Promise<void> {
    const payload: StockAdjustmentRequest = { quantity: delta };
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/variants/${variantId}/stock`, payload),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async removeVariant(variantId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/variants/${variantId}`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  // --- Soft-Delete Trash & Restore Endpoints (Phase 9D) ---

  async listDeleted(
    params?: DeletedProductListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminDeletedProduct>> {
    const httpParams = buildHttpParams({
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
      searchTerm: params?.searchTerm,
      departmentId: params?.departmentId,
      categoryId: params?.categoryId,
      subcategoryId: params?.subcategoryId,
      deletedFrom: params?.deletedFrom,
      deletedTo: params?.deletedTo,
    });

    const res = await toAbortablePromise(
      this.http.get<
        BackendPaginationResponse<AdminDeletedProduct> | PagedResponse<AdminDeletedProduct>
      >(`${this.baseUrl}/deleted`, { params: httpParams }),
      signal,
    );

    return normalizePaginationResponse<AdminDeletedProduct>(res);
  }

  async restoreProduct(id: number | string): Promise<void> {
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/${id}/restore`, null),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async permanentDeleteProduct(id: number | string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/${id}/permanent`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async clearDeletedProducts(): Promise<DeletedCountResponse> {
    const res = await firstValueFrom(
      this.http.delete<BackendSuccessResponse<DeletedCountResponse>>(`${this.baseUrl}/deleted`),
    );
    return unwrapSuccessResponse<DeletedCountResponse>(res);
  }

  async listDeletedVariants(
    params?: DeletedVariantListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<ProductVariant>> {
    const httpParams = buildHttpParams({
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
      searchTerm: params?.searchTerm,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<ProductVariant> | PagedResponse<ProductVariant>>(
        `${this.baseUrl}/variants/deleted`,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<ProductVariant>(res);
  }

  async restoreVariant(variantId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/variants/${variantId}/restore`, null),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async permanentDeleteVariant(variantId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/variants/${variantId}/permanent`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async clearDeletedVariants(): Promise<DeletedCountResponse> {
    const res = await firstValueFrom(
      this.http.delete<BackendSuccessResponse<DeletedCountResponse>>(
        `${this.baseUrl}/variants/deleted`,
      ),
    );
    return unwrapSuccessResponse<DeletedCountResponse>(res);
  }
}
