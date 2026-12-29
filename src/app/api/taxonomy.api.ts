import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import { unwrapOptionalSuccessResponse, unwrapSuccessResponse } from '../core/http/api-adapter';
import { BackendSuccessResponse } from '../core/http/api-response.model';
import {
  Category,
  CategoryRequest,
  CategoryResponseDto,
  Department,
  DepartmentRequest,
  DepartmentResponseDto,
  ReorderRequest,
  Subcategory,
  SubcategoryRequest,
  SubcategoryResponseDto,
} from '../models/taxonomy';
import { mapWithConcurrency } from '../shared/utils/concurrency';

const TREE_CONCURRENCY_LIMIT = 4;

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
export class TaxonomyApi {
  private readonly http = inject(HttpClient);
  private readonly catalogBaseUrl = `${environment.apiBaseUrl}/catalog`;
  private readonly adminBaseUrl = `${environment.apiBaseUrl}/admin`;

  // --- Public Verified Reads ---

  async getDepartments(signal?: AbortSignal): Promise<DepartmentResponseDto[]> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<DepartmentResponseDto[]>>(
        `${this.catalogBaseUrl}/departments`,
      ),
      signal,
    );
    return unwrapSuccessResponse<DepartmentResponseDto[]>(res);
  }

  async getCategoriesByDepartment(
    departmentId: string,
    signal?: AbortSignal,
  ): Promise<CategoryResponseDto[]> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<CategoryResponseDto[]>>(
        `${this.catalogBaseUrl}/departments/${departmentId}/categories`,
      ),
      signal,
    );
    return unwrapSuccessResponse<CategoryResponseDto[]>(res);
  }

  async getCategory(categoryId: string, signal?: AbortSignal): Promise<CategoryResponseDto> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<CategoryResponseDto>>(
        `${this.catalogBaseUrl}/categories/${categoryId}`,
      ),
      signal,
    );
    return unwrapSuccessResponse<CategoryResponseDto>(res);
  }

  async getSubcategoriesByCategory(
    categoryId: string,
    signal?: AbortSignal,
  ): Promise<SubcategoryResponseDto[]> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<SubcategoryResponseDto[]>>(
        `${this.catalogBaseUrl}/categories/${categoryId}/subcategories`,
      ),
      signal,
    );
    return unwrapSuccessResponse<SubcategoryResponseDto[]>(res);
  }

  /**
   * Composes the 3-tier taxonomy tree client-side from verified public catalog endpoints,
   * stitching parent `departmentId` and `categoryId` onto categories and subcategories.
   */
  async getTree(signal?: AbortSignal): Promise<Department[]> {
    const departments = await this.getDepartments(signal);

    return mapWithConcurrency(
      departments,
      TREE_CONCURRENCY_LIMIT,
      async (dept, _idx, abortSignal) => {
        const rawCategories = await this.getCategoriesByDepartment(dept.id, abortSignal);

        const categories = await mapWithConcurrency(
          rawCategories,
          TREE_CONCURRENCY_LIMIT,
          async (cat, _cIdx, subSignal): Promise<Category> => {
            const rawSubs = await this.getSubcategoriesByCategory(cat.id, subSignal);
            const subcategories: Subcategory[] = rawSubs.map((sub) => ({
              id: sub.id,
              categoryId: cat.id,
              slug: sub.slug,
              name: sub.name,
              iconUrl: sub.iconUrl ?? null,
            }));

            return {
              id: cat.id,
              departmentId: dept.id,
              slug: cat.slug,
              name: cat.name,
              imageUrl: cat.imageUrl ?? null,
              iconUrl: cat.iconUrl ?? null,
              displayOrder: cat.displayOrder ?? null,
              subcategories,
            };
          },
          abortSignal,
        );

        return {
          id: dept.id,
          slug: dept.slug,
          name: dept.name,
          iconUrl: dept.iconUrl ?? null,
          displayOrder: dept.displayOrder ?? null,
          categories,
        };
      },
      signal,
    );
  }

  // --- Admin Verified Department CRUD & Reorder ---

  async createDepartment(request: DepartmentRequest): Promise<Department> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<DepartmentResponseDto>>(
        `${this.adminBaseUrl}/departments`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<DepartmentResponseDto>(res);
    return {
      id: dto.id,
      slug: dto.slug,
      name: dto.name,
      iconUrl: dto.iconUrl ?? null,
      displayOrder: dto.displayOrder ?? null,
      categories: [],
    };
  }

  async updateDepartment(id: string, request: DepartmentRequest): Promise<Department> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<DepartmentResponseDto>>(
        `${this.adminBaseUrl}/departments/${id}`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<DepartmentResponseDto>(res);
    return {
      id: dto.id,
      slug: dto.slug,
      name: dto.name,
      iconUrl: dto.iconUrl ?? null,
      displayOrder: dto.displayOrder ?? null,
      categories: [],
    };
  }

  async deleteDepartment(id: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.adminBaseUrl}/departments/${id}`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async reorderDepartments(orderedIds: string[]): Promise<void> {
    const payload: ReorderRequest = { orderedIds };
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.adminBaseUrl}/departments/reorder`, payload),
    );
    unwrapOptionalSuccessResponse(res);
  }

  // --- Admin Verified Category CRUD & Reorder ---

  async createCategory(request: CategoryRequest): Promise<Category> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<CategoryResponseDto>>(
        `${this.adminBaseUrl}/categories`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<CategoryResponseDto>(res);
    return {
      id: dto.id,
      departmentId: request.departmentId,
      slug: dto.slug,
      name: dto.name,
      imageUrl: dto.imageUrl ?? null,
      iconUrl: dto.iconUrl ?? null,
      displayOrder: dto.displayOrder ?? null,
      subcategories: [],
    };
  }

  async updateCategory(id: string, request: CategoryRequest): Promise<Category> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<CategoryResponseDto>>(
        `${this.adminBaseUrl}/categories/${id}`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<CategoryResponseDto>(res);
    return {
      id: dto.id,
      departmentId: request.departmentId,
      slug: dto.slug,
      name: dto.name,
      imageUrl: dto.imageUrl ?? null,
      iconUrl: dto.iconUrl ?? null,
      displayOrder: dto.displayOrder ?? null,
      subcategories: [],
    };
  }

  async deleteCategory(id: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.adminBaseUrl}/categories/${id}`),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async reorderCategories(departmentId: string, orderedIds: string[]): Promise<void> {
    const payload: ReorderRequest = { orderedIds };
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.adminBaseUrl}/categories/reorder/${departmentId}`, payload),
    );
    unwrapOptionalSuccessResponse(res);
  }

  // --- Admin Verified Subcategory CRUD ---

  async createSubcategory(request: SubcategoryRequest): Promise<Subcategory> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<SubcategoryResponseDto>>(
        `${this.adminBaseUrl}/subcategories`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<SubcategoryResponseDto>(res);
    return {
      id: dto.id,
      categoryId: request.categoryId,
      slug: dto.slug,
      name: dto.name,
      iconUrl: dto.iconUrl ?? null,
    };
  }

  async updateSubcategory(id: string, request: SubcategoryRequest): Promise<Subcategory> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<SubcategoryResponseDto>>(
        `${this.adminBaseUrl}/subcategories/${id}`,
        request,
      ),
    );
    const dto = unwrapSuccessResponse<SubcategoryResponseDto>(res);
    return {
      id: dto.id,
      categoryId: request.categoryId,
      slug: dto.slug,
      name: dto.name,
      iconUrl: dto.iconUrl ?? null,
    };
  }

  async deleteSubcategory(id: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.adminBaseUrl}/subcategories/${id}`),
    );
    unwrapOptionalSuccessResponse(res);
  }
}
