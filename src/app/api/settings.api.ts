import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiKey, ApiKeySecretResponse, StoreProfile, WebhookConfig } from '../models/settings';

@Injectable({
  providedIn: 'root',
})
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/settings`;

  getProfile(): Promise<StoreProfile> {
    return firstValueFrom(
      this.http.get<StoreProfile>(`${this.baseUrl}/profile`)
    );
  }

  updateProfile(profile: Partial<StoreProfile>): Promise<StoreProfile> {
    return firstValueFrom(
      this.http.put<StoreProfile>(`${this.baseUrl}/profile`, profile)
    );
  }

  listApiKeys(): Promise<ApiKey[]> {
    return firstValueFrom(
      this.http.get<ApiKey[]>(`${this.baseUrl}/api-keys`)
    );
  }

  revealApiKey(id: string): Promise<ApiKeySecretResponse> {
    return firstValueFrom(
      this.http.post<ApiKeySecretResponse>(`${this.baseUrl}/api-keys/${id}/reveal`, {})
    );
  }

  createApiKey(name: string): Promise<ApiKey> {
    return firstValueFrom(
      this.http.post<ApiKey>(`${this.baseUrl}/api-keys`, { name })
    );
  }

  revokeApiKey(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.baseUrl}/api-keys/${id}`)
    );
  }

  listWebhooks(): Promise<WebhookConfig[]> {
    return firstValueFrom(
      this.http.get<WebhookConfig[]>(`${this.baseUrl}/webhooks`)
    );
  }

  createWebhook(payload: { url: string; events: string[] }): Promise<WebhookConfig> {
    return firstValueFrom(
      this.http.post<WebhookConfig>(`${this.baseUrl}/webhooks`, payload)
    );
  }

  toggleWebhookActive(id: string, active: boolean): Promise<WebhookConfig> {
    return firstValueFrom(
      this.http.patch<WebhookConfig>(`${this.baseUrl}/webhooks/${id}/active`, { active })
    );
  }

  deleteWebhook(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.baseUrl}/webhooks/${id}`)
    );
  }
}
