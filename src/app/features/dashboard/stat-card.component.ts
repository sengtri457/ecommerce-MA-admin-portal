import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="p-5 bg-white border border-neutral-200/90 rounded-xl shadow-xs transition-shadow hover:shadow-sm"
      [attr.data-testid]="'stat-card-' + testId()"
    >
      @if (loading()) {
        <div class="animate-pulse space-y-3">
          <div class="flex items-center justify-between">
            <div class="h-3 w-24 bg-neutral-200 rounded"></div>
            <div class="h-8 w-8 bg-neutral-200 rounded-lg"></div>
          </div>
          <div class="h-7 w-32 bg-neutral-200 rounded"></div>
          <div class="h-3 w-28 bg-neutral-200 rounded"></div>
        </div>
      } @else {
        <div class="flex items-center justify-between">
          <p class="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            {{ title() }}
          </p>
          @if (icon()) {
            <div class="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-600">
              @switch (icon()) {
                @case ('currency') {
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
                @case ('orders') {
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                }
                @case ('truck') {
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1m-6 0a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                  </svg>
                }
                @case ('alert') {
                  <svg class="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                }
              }
            </div>
          }
        </div>

        <p class="text-2xl font-bold tracking-tight text-neutral-900 mt-2">
          {{ value() }}
        </p>

        @if (trendPercent() !== null && trendPercent() !== undefined) {
          <div class="flex items-center gap-1.5 mt-2 text-xs">
            @if (isPositiveTrend()) {
              <span class="inline-flex items-center font-semibold text-emerald-600 gap-0.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
                +{{ trendPercent() }}%
              </span>
            } @else {
              <span class="inline-flex items-center font-semibold text-rose-600 gap-0.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
                {{ trendPercent() }}%
              </span>
            }
            <span class="text-neutral-500 font-medium">{{ trendLabel() }}</span>
          </div>
        } @else if (subtext()) {
          <p class="text-xs text-neutral-500 font-medium mt-2">{{ subtext() }}</p>
        }
      }
    </div>
  `,
})
export class StatCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly trendPercent = input<number | null | undefined>(null);
  readonly trendLabel = input<string>('vs last period');
  readonly subtext = input<string>('');
  readonly loading = input<boolean>(false);
  readonly icon = input<string>('');

  protected readonly isPositiveTrend = computed(() => {
    const t = this.trendPercent();
    return t !== null && t !== undefined && t >= 0;
  });

  protected readonly testId = computed(() => {
    return this.title().toLowerCase().replace(/\s+/g, '-');
  });
}
