import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="p-5 sm:p-6 bg-white border border-neutral-200/80 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80 flex flex-col justify-between min-h-[148px]"
      [attr.data-testid]="'stat-card-' + testId()"
    >
      @if (loading()) {
        <div class="animate-pulse space-y-3">
          <div class="flex items-center justify-between">
            <div class="h-3 w-24 bg-neutral-200 rounded"></div>
            <div class="h-8 w-8 bg-neutral-200 rounded-full"></div>
          </div>
          <div class="h-7 w-32 bg-neutral-200 rounded"></div>
          <div class="h-3 w-28 bg-neutral-200 rounded"></div>
        </div>
      } @else {
        <div>
          <!-- Top Row: Title & Styled Icon Badge -->
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-bold uppercase tracking-wider text-neutral-400 truncate">
              {{ title() }}
            </p>
            @if (icon()) {
              <div
                class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 hover:scale-105"
                [class]="iconStyles()"
              >
                @switch (icon()) {
                  @case ('currency') {
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                  @case ('orders') {
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                  }
                  @case ('truck') {
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  }
                  @case ('users') {
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  }
                  @case ('alert') {
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  }
                }
              </div>
            }
          </div>

          <!-- Metric Value & Trend Row -->
          <div class="flex items-baseline flex-wrap gap-2 mt-2">
            <span class="text-2xl font-bold tracking-tight text-neutral-900 font-sans">
              {{ value() }}<span class="text-base font-semibold text-neutral-800">{{ valueSuffix() }}</span>
            </span>
            @if (trendPercent() !== null && trendPercent() !== undefined) {
              <span
                class="inline-flex items-center text-xs font-semibold px-1.5 py-0.5 rounded-md shrink-0"
                [class]="isPositiveTrend() ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50'"
              >
                {{ isPositiveTrend() ? '+' : '' }}{{ trendPercent() }}%
              </span>
            } @else if (highlightBadge()) {
              <span class="text-xs font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-md shrink-0">
                {{ highlightBadge() }}
              </span>
            }
          </div>
        </div>

        <!-- Bottom Subtext / Target Status -->
        <div class="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500 font-medium gap-2">
          @if (subtext()) {
            <span class="truncate">{{ subtext() }}</span>
            @if (trendPercent() !== null && trendPercent() !== undefined) {
              <span class="text-[10px] text-neutral-400 shrink-0">{{ trendLabel() }}</span>
            }
          } @else if (trendPercent() !== null && trendPercent() !== undefined) {
            <span class="truncate">{{ trendLabel() }}</span>
          }
        </div>
      }
    </div>
  `,
})
export class StatCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly valueSuffix = input<string>('');
  readonly trendPercent = input<number | null | undefined>(null);
  readonly trendLabel = input<string>('vs last period');
  readonly subtext = input<string>('');
  readonly highlightBadge = input<string>('');
  readonly loading = input<boolean>(false);
  readonly icon = input<string>('');

  protected readonly isPositiveTrend = computed(() => {
    const t = this.trendPercent();
    return t !== null && t !== undefined && t >= 0;
  });

  protected readonly iconStyles = computed(() => {
    switch (this.icon()) {
      case 'currency':
        return 'bg-[#FDF2EE] text-[#944434]';
      case 'orders':
        return 'bg-neutral-100 text-neutral-800';
      case 'truck':
        return 'bg-[#E8F8F0] text-[#10B981]';
      case 'users':
        return 'bg-blue-50 text-blue-700';
      case 'alert':
        return 'bg-[#FDF2F2] text-[#DC2626]';
      default:
        return 'bg-neutral-100 text-neutral-600';
    }
  });

  protected readonly testId = computed(() => {
    return this.title().toLowerCase().replace(/\s+/g, '-');
  });
}
