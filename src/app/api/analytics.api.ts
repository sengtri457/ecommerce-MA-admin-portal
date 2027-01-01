import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { buildHttpParams, unwrapSuccessResponse } from '../core/http/api-adapter';
import { BackendSuccessResponse } from '../core/http/api-response.model';
import {
  AdminCommerceSummary,
  AdminSalesAnalytics,
  AnalyticsRange,
  DailySalesPoint,
  TopProductSales,
} from '../models/analytics';

export const DEFAULT_ANALYTICS_TIMEZONE = 'Asia/Phnom_Penh';

const RANGE_OFFSET_DAYS: Record<AnalyticsRange, number> = {
  '7d': 6,
  '30d': 29,
  '90d': 89,
  '365d': 364,
};

function formatIsoDateInTimezone(date: Date, timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fall back to UTC ISO date if timezone formatting is unavailable.
  }

  return date.toISOString().slice(0, 10);
}

function parseUtcDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return null;
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  return new Date(Date.UTC(year, month, day));
}

function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveAnalyticsDateRange(
  range: AnalyticsRange,
  referenceDate: Date = new Date(),
  timezone: string = DEFAULT_ANALYTICS_TIMEZONE,
): { from: string; to: string } {
  const to = formatIsoDateInTimezone(referenceDate, timezone);
  const toDate = parseUtcDate(to) ?? referenceDate;
  const fromDate = new Date(toDate.getTime());
  fromDate.setUTCDate(fromDate.getUTCDate() - RANGE_OFFSET_DAYS[range]);

  return {
    from: formatUtcDate(fromDate),
    to,
  };
}

/**
 * Zero-fills sparse `dailySales` entries returned by Spring Boot so chart X-axes remain continuous.
 */
export function fillMissingDailySales(
  from: string,
  to: string,
  sparsePoints: readonly DailySalesPoint[],
): DailySalesPoint[] {
  const start = parseUtcDate(from);
  const end = parseUtcDate(to);

  if (!start || !end || start.getTime() > end.getTime()) {
    return [...sparsePoints];
  }

  const byDate = new Map<string, DailySalesPoint>();
  for (const point of sparsePoints) {
    byDate.set(point.date, {
      date: point.date,
      paidOrderCount: Number(point.paidOrderCount ?? 0),
      grossSales: Number(point.grossSales ?? 0),
    });
  }

  const filled: DailySalesPoint[] = [];
  const cursor = new Date(start.getTime());

  while (cursor.getTime() <= end.getTime()) {
    const iso = formatUtcDate(cursor);
    filled.push(
      byDate.get(iso) ?? {
        date: iso,
        paidOrderCount: 0,
        grossSales: 0,
      },
    );
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return filled;
}

@Injectable({
  providedIn: 'root',
})
export class AnalyticsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/dashboard`;

  async getSummary(lowStockThreshold = 5): Promise<AdminCommerceSummary> {
    const params = buildHttpParams({ lowStockThreshold });
    const res = await firstValueFrom(
      this.http.get<BackendSuccessResponse<AdminCommerceSummary>>(`${this.baseUrl}/summary`, {
        params,
      }),
    );
    return unwrapSuccessResponse<AdminCommerceSummary>(res);
  }

  async getSalesAnalytics(
    range: AnalyticsRange = '30d',
    timezone: string = DEFAULT_ANALYTICS_TIMEZONE,
  ): Promise<AdminSalesAnalytics> {
    const { from, to } = resolveAnalyticsDateRange(range, new Date(), timezone);
    const params = buildHttpParams({ from, to, timezone });
    const res = await firstValueFrom(
      this.http.get<BackendSuccessResponse<AdminSalesAnalytics>>(`${this.baseUrl}/analytics`, {
        params,
      }),
    );
    const data = unwrapSuccessResponse<AdminSalesAnalytics>(res);

    return {
      ...data,
      dailySales: fillMissingDailySales(data.from || from, data.to || to, data.dailySales ?? []),
    };
  }

  async getTopProducts(options?: {
    from?: string;
    to?: string;
    timezone?: string;
    limit?: number;
  }): Promise<TopProductSales[]> {
    const params = buildHttpParams({
      from: options?.from,
      to: options?.to,
      timezone: options?.timezone ?? DEFAULT_ANALYTICS_TIMEZONE,
      limit: options?.limit ?? 10,
    });
    const res = await firstValueFrom(
      this.http.get<BackendSuccessResponse<TopProductSales[]>>(`${this.baseUrl}/top-products`, {
        params,
      }),
    );
    return unwrapSuccessResponse<TopProductSales[]>(res);
  }
}
