import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { unwrapSuccessResponse } from '../core/http/api-adapter';
import { BackendSuccessResponse } from '../core/http/api-response.model';
import {
  AdminStoreSettings,
  UpdatePaymentMethodsRequest,
  UpdateStoreSettingsRequest,
} from '../models/settings';

@Injectable({
  providedIn: 'root',
})
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/settings`;

  async getSettings(): Promise<AdminStoreSettings> {
    const res = await firstValueFrom(
      this.http.get<BackendSuccessResponse<AdminStoreSettings>>(this.baseUrl),
    );
    return unwrapSuccessResponse<AdminStoreSettings>(res);
  }

  async updateSettings(request: UpdateStoreSettingsRequest): Promise<AdminStoreSettings> {
    const res = await firstValueFrom(
      this.http.put<BackendSuccessResponse<AdminStoreSettings>>(this.baseUrl, request),
    );
    return unwrapSuccessResponse<AdminStoreSettings>(res);
  }

  async updatePaymentMethods(
    request: UpdatePaymentMethodsRequest,
  ): Promise<AdminStoreSettings> {
    const res = await firstValueFrom(
      this.http.patch<BackendSuccessResponse<AdminStoreSettings>>(
        `${this.baseUrl}/payment-methods`,
        request,
      ),
    );
    return unwrapSuccessResponse<AdminStoreSettings>(res);
  }
}
