import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Promotion } from '../models/promotion';

@Injectable({ providedIn: 'root' })
export class PromotionsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/promotions`;

  list(): Promise<Promotion[]> {
    return firstValueFrom(this.http.get<Promotion[]>(this.baseUrl));
  }

  create(promo: Omit<Promotion, 'id' | 'usageCount' | 'createdAt'>): Promise<Promotion> {
    return firstValueFrom(this.http.post<Promotion>(this.baseUrl, promo));
  }

  toggleActive(id: string): Promise<Promotion> {
    return firstValueFrom(this.http.patch<Promotion>(`${this.baseUrl}/${id}/toggle`, {}));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.baseUrl}/${id}`));
  }
}
