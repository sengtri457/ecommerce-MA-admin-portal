import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { AnalyticsApi } from '../../api/analytics.api';

@Component({
  selector: 'app-revenue-chart',
  standalone: true,
  imports: [CommonModule, NgxEchartsDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 bg-white border border-neutral-200/90 rounded-xl shadow-xs">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 class="text-base font-semibold text-neutral-900">Revenue & Order Trend</h2>
          <p class="text-xs text-neutral-500 mt-0.5">
            Gross daily revenue and order volume for the selected window
          </p>
        </div>

        <div class="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg border border-neutral-200 self-start sm:self-auto">
          <button
            type="button"
            (click)="setRange('7d')"
            [class.bg-white]="range() === '7d'"
            [class.text-neutral-900]="range() === '7d'"
            [class.shadow-xs]="range() === '7d'"
            [class.text-neutral-600]="range() !== '7d'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-7d-btn"
          >
            7 Days
          </button>
          <button
            type="button"
            (click)="setRange('30d')"
            [class.bg-white]="range() === '30d'"
            [class.text-neutral-900]="range() === '30d'"
            [class.shadow-xs]="range() === '30d'"
            [class.text-neutral-600]="range() !== '30d'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-30d-btn"
          >
            30 Days
          </button>
          <button
            type="button"
            (click)="setRange('90d')"
            [class.bg-white]="range() === '90d'"
            [class.text-neutral-900]="range() === '90d'"
            [class.shadow-xs]="range() === '90d'"
            [class.text-neutral-600]="range() !== '90d'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-90d-btn"
          >
            90 Days
          </button>
        </div>
      </div>

      <!-- Quick Summary Badges -->
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6 p-3 bg-neutral-50/80 rounded-lg border border-neutral-100">
        <div>
          <p class="text-[11px] font-medium text-neutral-500 uppercase">Period Revenue</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5" data-testid="period-revenue">
            \${{ periodTotalRevenue() | number: '1.2-2' }}
          </p>
        </div>
        <div>
          <p class="text-[11px] font-medium text-neutral-500 uppercase">Period Orders</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5" data-testid="period-orders">
            {{ periodTotalOrders() | number }}
          </p>
        </div>
        <div class="col-span-2 sm:col-span-1">
          <p class="text-[11px] font-medium text-neutral-500 uppercase">Avg Order Value</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5" data-testid="avg-order-value">
            \${{ periodAvgOrderValue() | number: '1.2-2' }}
          </p>
        </div>
      </div>

      @if (revenueQuery.isLoading()) {
        <div class="h-80 flex flex-col items-center justify-center space-y-3 bg-neutral-50/40 rounded-lg animate-pulse" data-testid="chart-loading">
          <div class="w-8 h-8 rounded-full border-2 border-primary-600 border-t-transparent animate-spin"></div>
          <span class="text-xs text-neutral-500 font-medium">Aggregating timeline metrics...</span>
        </div>
      } @else if (revenueQuery.isError()) {
        <div class="h-80 flex flex-col items-center justify-center text-center p-6 bg-rose-50/50 rounded-lg border border-rose-100" data-testid="chart-error">
          <svg class="w-8 h-8 text-rose-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p class="text-sm font-semibold text-rose-900">Failed to load revenue metrics</p>
          <button
            type="button"
            (click)="revenueQuery.refetch()"
            class="mt-3 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      } @else {
        <div class="w-full h-80" data-testid="chart-container">
          <div
            echarts
            [options]="chartOptions()"
            [autoResize]="true"
            class="w-full h-full block"
          ></div>
        </div>
      }
    </div>
  `,
})
export class RevenueChartComponent {
  private readonly analyticsApi = inject(AnalyticsApi);

  readonly range = signal<'7d' | '30d' | '90d'>('30d');

  readonly revenueQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'revenue', this.range()],
    queryFn: () => this.analyticsApi.getRevenueSeries(this.range()),
  }));

  setRange(r: '7d' | '30d' | '90d'): void {
    this.range.set(r);
  }

  readonly periodTotalRevenue = computed(() => {
    const points = this.revenueQuery.data()?.points ?? [];
    return points.reduce((acc, p) => acc + p.revenue, 0);
  });

  readonly periodTotalOrders = computed(() => {
    const points = this.revenueQuery.data()?.points ?? [];
    return points.reduce((acc, p) => acc + p.orderCount, 0);
  });

  readonly periodAvgOrderValue = computed(() => {
    const orders = this.periodTotalOrders();
    const rev = this.periodTotalRevenue();
    return orders > 0 ? rev / orders : 0;
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const points = this.revenueQuery.data()?.points ?? [];
    const dates = points.map((p) => {
      // Short format: e.g. "Nov 02" or "11/02"
      const parts = p.date.split('-');
      if (parts.length === 3) {
        return `${parts[1]}/${parts[2]}`;
      }
      return p.date;
    });
    const revenues = points.map((p) => p.revenue);

    return {
      grid: {
        top: 20,
        right: 16,
        bottom: 30,
        left: 54,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0F172A',
        borderColor: '#1E293B',
        textStyle: {
          color: '#F8FAFC',
          fontSize: 12,
        },
        formatter: (params: any) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const idx = params[0].dataIndex;
          const point = points[idx];
          if (!point) return '';
          return `
            <div style="font-weight:600;margin-bottom:4px;font-size:11px;color:#94A3B8;">${point.date}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
              <span>Revenue:</span>
              <span style="font-weight:700;color:#60A5FA;">$${point.revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:2px;">
              <span>Orders:</span>
              <span style="font-weight:600;color:#E2E8F0;">${point.orderCount}</span>
            </div>
          `;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false,
        axisLine: {
          lineStyle: { color: '#E5E7EB' },
        },
        axisLabel: {
          color: '#6B7280',
          fontSize: 11,
          fontFamily: 'inherit',
        },
        axisTick: {
          show: false,
        },
      },
      yAxis: {
        type: 'value',
        axisLine: {
          show: false,
        },
        axisLabel: {
          color: '#6B7280',
          fontSize: 11,
          fontFamily: 'inherit',
          formatter: (val: number) => `$${val}`,
        },
        splitLine: {
          lineStyle: {
            color: '#F3F4F6',
            type: 'dashed',
          },
        },
      },
      series: [
        {
          name: 'Revenue',
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: {
            color: '#2563EB',
          },
          lineStyle: {
            width: 2.5,
            color: '#2563EB',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(37, 99, 235, 0.22)' },
                { offset: 1, color: 'rgba(37, 99, 235, 0.01)' },
              ],
            },
          },
          data: revenues,
        },
      ],
    };
  });
}
