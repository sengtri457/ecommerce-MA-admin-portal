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
  AdminUser,
  AdminUserListParams,
  UpdateUserRoleRequest,
  UpdateUserStatusRequest,
} from '../models/customer';
import { PagedResponse } from '../models/pagination';

export type { AdminUserListParams } from '../models/customer';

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
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/users`;

  async list(
    params?: AdminUserListParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<AdminUser>> {
    const httpParams = buildHttpParams({
      searchTerm: params?.searchTerm,
      role: params?.role,
      authProvider: params?.authProvider,
      active: params?.active,
      page: params?.page,
      size: params?.size,
      sort: params?.sort,
    });

    const res = await toAbortablePromise(
      this.http.get<BackendPaginationResponse<AdminUser> | PagedResponse<AdminUser>>(
        this.baseUrl,
        { params: httpParams },
      ),
      signal,
    );

    return normalizePaginationResponse<AdminUser>(res);
  }

  async getById(userId: string, signal?: AbortSignal): Promise<AdminUser> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<AdminUser>>(`${this.baseUrl}/${userId}`),
      signal,
    );
    return unwrapSuccessResponse<AdminUser>(res);
  }

  async updateRole(userId: string, request: UpdateUserRoleRequest): Promise<AdminUser> {
    const reason = request.reason?.trim();
    const body: UpdateUserRoleRequest = {
      role: request.role,
      ...(reason ? { reason } : {}),
    };
    const res = await firstValueFrom(
      this.http.patch<BackendSuccessResponse<AdminUser>>(`${this.baseUrl}/${userId}/role`, body),
    );
    return unwrapSuccessResponse<AdminUser>(res);
  }

  async updateStatus(userId: string, request: UpdateUserStatusRequest): Promise<AdminUser> {
    const reason = request.reason?.trim();
    const body: UpdateUserStatusRequest = {
      active: request.active,
      ...(reason ? { reason } : {}),
    };
    const res = await firstValueFrom(
      this.http.patch<BackendSuccessResponse<AdminUser>>(`${this.baseUrl}/${userId}/status`, body),
    );
    return unwrapSuccessResponse<AdminUser>(res);
  }
}
