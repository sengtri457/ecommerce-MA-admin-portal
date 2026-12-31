import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  buildHttpParams,
  unwrapOptionalSuccessResponse,
  unwrapSuccessResponse,
} from '../core/http/api-adapter';
import { BackendSuccessResponse } from '../core/http/api-response.model';
import {
  AdminBanner,
  BannerReorderRequest,
  BannerRequest,
  RawBannerDto,
  normalizeBanner,
} from '../models/banner';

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
export class BannersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/banners`;

  async list(signal?: AbortSignal): Promise<AdminBanner[]> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<RawBannerDto[]>>(this.baseUrl),
      signal,
    );
    return unwrapSuccessResponse<RawBannerDto[]>(res).map(normalizeBanner);
  }

  async getById(bannerId: string, signal?: AbortSignal): Promise<AdminBanner> {
    const res = await toAbortablePromise(
      this.http.get<BackendSuccessResponse<RawBannerDto>>(`${this.baseUrl}/${bannerId}`),
      signal,
    );
    return normalizeBanner(unwrapSuccessResponse<RawBannerDto>(res));
  }

  async create(request: BannerRequest): Promise<AdminBanner> {
    const res = await firstValueFrom(
      this.http.post<BackendSuccessResponse<RawBannerDto>>(this.baseUrl, request),
    );
    return normalizeBanner(unwrapSuccessResponse<RawBannerDto>(res));
  }

  async update(bannerId: string, request: BannerRequest): Promise<AdminBanner> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<RawBannerDto>>(
        `${this.baseUrl}/${bannerId}`,
        request,
      ),
    );
    return normalizeBanner(unwrapSuccessResponse<RawBannerDto>(res));
  }

  async updateStatus(bannerId: string, isActive: boolean): Promise<void> {
    const params = buildHttpParams({ isActive });
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/${bannerId}/status`, null, { params }),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async reorder(orderedIds: string[]): Promise<void> {
    const body: BannerReorderRequest = { orderedIds };
    const res = await firstValueFrom(
      this.http.patch<null>(`${this.baseUrl}/reorder`, body),
    );
    unwrapOptionalSuccessResponse(res);
  }

  async delete(bannerId: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.delete<null>(`${this.baseUrl}/${bannerId}`),
    );
    unwrapOptionalSuccessResponse(res);
  }
}
