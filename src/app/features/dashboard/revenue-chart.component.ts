import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { AnalyticsApi, DEFAULT_ANALYTICS_TIMEZONE } from '../../api/analytics.api';
import { AnalyticsRange } from '../../models/analytics';

@Component({
  selector: 'app-revenue-chart',
  standalone: true,
  imports: [CommonModule, NgxEchartsDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 bg-white border border-neutral-200/80 rounded-2xl shadow-xs h-full flex flex-col">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 class="text-base font-bold text-neutral-900 tracking-tight">Sales Trajectory</h2>
          <p class="text-xs text-neutral-500 mt-0.5">
            Recognized daily gross sales ({{ timezoneLabel() }}) &bull; COD orders counted on delivery
          </p>
        </div>

        <div class="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl border border-neutral-200/60 self-start sm:self-auto">
          <button
            type="button"
            (click)="setRange('7d')"
            [class.bg-[#0E0E12]]="range() === '7d'"
            [class.text-white]="range() === '7d'"
            [class.shadow-xs]="range() === '7d'"
            [class.text-neutral-600]="range() !== '7d'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-7d-btn"
          >
            7 Days
          </button>
          <button
            type="button"
            (click)="setRange('30d')"
            [class.bg-[#0E0E12]]="range() === '30d'"
            [class.text-white]="range() === '30d'"
            [class.shadow-xs]="range() === '30d'"
            [class.text-neutral-600]="range() !== '30d'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-30d-btn"
          >
            30 Days
          </button>
          <button
            type="button"
            (click)="setRange('90d')"
            [class.bg-[#0E0E12]]="range() === '90d'"
            [class.text-white]="range() === '90d'"
            [class.shadow-xs]="range() === '90d'"
            [class.text-neutral-600]="range() !== '90d'"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer hover:text-neutral-900"
            data-testid="range-90d-btn"
          >
            90 Days
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 p-3.5 bg-neutral-50/80 rounded-xl border border-neutral-100">
        <div>
          <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Gross Sales</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5 font-sans" data-testid="period-revenue">
            \${{ grossSales() | number: '1.2-2' }}
          </p>
        </div>
        <div>
          <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Net Sales</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5 font-sans" data-testid="period-net-sales">
            \${{ netSales() | number: '1.2-2' }}
          </p>
        </div>
        <div>
          <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Paid Orders</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5 font-sans" data-testid="period-orders">
            {{ paidOrders() | number }}
          </p>
        </div>
        <div>
          <p class="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Avg. Order Value</p>
          <p class="text-lg font-bold text-neutral-900 mt-0.5 font-sans" data-testid="avg-order-value">
            \${{ averageOrderValue() | number: '1.2-2' }}
          </p>
        </div>
      </div>

      @if (revenueQuery.isLoading()) {
        <div class="h-80 flex flex-col items-center justify-center space-y-3 bg-neutral-50/40 rounded-xl animate-pulse" data-testid="chart-loading">
          <div class="w-8 h-8 rounded-full border-2 border-[#944434] border-t-transparent animate-spin"></div>
          <span class="text-xs text-neutral-500 font-medium">Loading sales analytics...</span>
        </div>
      } @else if (revenueQuery.isError()) {
        <div class="h-80 flex flex-col items-center justify-center text-center p-6 bg-rose-50/50 rounded-xl border border-rose-100" data-testid="chart-error">
          <svg class="w-8 h-8 text-rose-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p class="text-sm font-semibold text-rose-900">Failed to load sales analytics</p>
          <p class="text-xs text-rose-700 mt-1">{{ errorMessage() }}</p>
          <button
            type="button"
            (click)="revenueQuery.refetch()"
            class="mt-3 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer shadow-2xs"
          >
            Retry
          </button>
        </div>
      } @else if (isEmpty()) {
        <div class="h-80 flex flex-col items-center justify-center text-center p-6 bg-neutral-50/60 rounded-xl border border-neutral-100" data-testid="chart-empty">
          <p class="text-sm font-semibold text-neutral-700">No recognized sales in this period</p>
          <p class="text-xs text-neutral-400 mt-1">
            Paid orders and delivered COD orders within the selected window will appear here.
          </p>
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

        <div class="flex flex-wrap items-center justify-between gap-4 mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-600">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-[#944434]"></span>
            <span class="font-medium">Daily Gross Sales (USD)</span>
          </div>
          @if (revenueQuery.data(); as data) {
            <span class="text-[11px] text-neutral-400">
              Window: {{ data.from }} to {{ data.to }}
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class RevenueChartComponent {
  private readonly analyticsApi = inject(AnalyticsApi);

  readonly range = signal<AnalyticsRange>('30d');

  readonly revenueQuery = injectQuery(() => ({
    queryKey: ['admin', 'analytics', 'sales', this.range()],
    queryFn: () => this.analyticsApi.getSalesAnalytics(this.range()),
  }));

  setRange(r: AnalyticsRange): void {
    this.range.set(r);
  }

  readonly grossSales = computed(() => this.revenueQuery.data()?.grossSales ?? 0);
  readonly netSales = computed(() => this.revenueQuery.data()?.netSales ?? 0);
  readonly paidOrders = computed(() => this.revenueQuery.data()?.paidOrders ?? 0);
  readonly averageOrderValue = computed(() => this.revenueQuery.data()?.averageOrderValue ?? 0);
  readonly timezoneLabel = computed(
    () => this.revenueQuery.data()?.timezone || DEFAULT_ANALYTICS_TIMEZONE,
  );

  readonly isEmpty = computed(() => {
    const data = this.revenueQuery.data();
    if (!data) return false;
    const points = data.dailySales ?? [];
    return (
      points.length === 0 ||
      points.every((p) => p.grossSales === 0 && p.paidOrderCount === 0)
    );
  });

  readonly errorMessage = computed(() => {
    const err = this.revenueQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unexpected server error.';
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const points = this.revenueQuery.data()?.dailySales ?? [];
    const dates = points.map((p) => {
      const parts = p.date.split('-');
      return parts.length === 3 ? `${parts[1]}/${parts[2]}` : p.date;
    });
    const grossSeries = points.map((p) => p.grossSales);

    return {
      grid: {
        top: 20,
        right: 16,
        bottom: 24,
        left: 52,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0E0E12',
        borderColor: '#262626',
        textStyle: {
          color: '#F8FAFC',
          fontSize: 12,
        },
        formatter: (params: unknown) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const idx = (params[0] as { dataIndex?: number }).dataIndex ?? -1;
          const point = points[idx];
          if (!point) return '';
          return `
            <div style="font-weight:600;margin-bottom:6px;font-size:11px;color:#A1A1AA;">${point.date}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
              <span style="color:#E4E4E7;">Gross Sales:</span>
              <span style="font-weight:700;color:#E07A5F;">$${point.grossSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:3px;">
              <span style="color:#A1A1AA;">Paid Orders:</span>
              <span style="font-weight:600;color:#F4F4F5;">${point.paidOrderCount}</span>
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
          color: '#71717A',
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
          color: '#71717A',
          fontSize: 11,
          fontFamily: 'inherit',
          formatter: (val: number) => `$${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`,
        },
        splitLine: {
          lineStyle: {
            color: '#F4F4F5',
            type: 'dashed',
          },
        },
      },
      series: [
        {
          name: 'Daily Gross Sales',
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: {
            color: '#944434',
          },
          lineStyle: {
            width: 3,
            color: '#944434',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(148, 68, 52, 0.28)' },
                { offset: 0.8, color: 'rgba(148, 68, 52, 0.04)' },
                { offset: 1, color: 'rgba(148, 68, 52, 0.00)' },
              ],
            },
          },
          data: grossSeries,
        },
      ],
    };
  });
}
