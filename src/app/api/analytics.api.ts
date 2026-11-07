import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AnalyticsSummary, RevenueSeriesResponse } from '../models/analytics';

@Injectable({
  providedIn: 'root',
})
export class AnalyticsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/analytics`;

  getSummary(): Promise<AnalyticsSummary> {
    return firstValueFrom(
      this.http.get<AnalyticsSummary>(`${this.baseUrl}/summary`)
    );
  }

  getRevenueSeries(range: '7d' | '30d' | '90d' = '30d'): Promise<RevenueSeriesResponse> {
    const params = new HttpParams().set('range', range);
    return firstValueFrom(
      this.http.get<RevenueSeriesResponse>(`${this.baseUrl}/revenue`, { params })
    );
  }
}
