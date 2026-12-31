import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type StatusVariant = 'amber' | 'blue' | 'indigo' | 'purple' | 'sky' | 'emerald' | 'red' | 'neutral';

interface StatusTheme {
  container: string;
  dot: string;
}

const THEME_MAP: Record<StatusVariant, StatusTheme> = {
  amber: {
    container: 'bg-amber-50 text-amber-700 border-amber-200/80',
    dot: 'bg-amber-500',
  },
  blue: {
    container: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dot: 'bg-blue-500',
  },
  indigo: {
    container: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    dot: 'bg-indigo-500',
  },
  purple: {
    container: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dot: 'bg-purple-500',
  },
  sky: {
    container: 'bg-sky-50 text-sky-700 border-sky-200/80',
    dot: 'bg-sky-500',
  },
  emerald: {
    container: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  red: {
    container: 'bg-red-50 text-red-700 border-red-200/80',
    dot: 'bg-red-500',
  },
  neutral: {
    container: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    dot: 'bg-neutral-500',
  },
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      role="status"
      [class]="badgeClasses()"
    >
      <span class="w-1.5 h-1.5 rounded-full shrink-0" [class]="theme().dot"></span>
      <span class="truncate">{{ displayText() }}</span>
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  readonly label = input<string>();
  readonly size = input<'sm' | 'md'>('md');

  protected readonly variant = computed<StatusVariant>(() => {
    const s = this.status().toUpperCase().trim();

    switch (s) {
      case 'PAYMENT_PENDING':
      case 'PENDING':
      case 'REQUESTED':
      case 'LOW_STOCK':
      case 'WARNING':
        return 'amber';

      case 'PAID':
      case 'APPROVED':
      case 'SCHEDULED':
      case 'INFO':
        return 'blue';

      case 'PROCESSING':
      case 'READY_FOR_PICKUP':
      case 'SHIFT_ACTIVE':
        return 'indigo';

      case 'OUT_FOR_DELIVERY':
        return 'purple';

      case 'DISPATCHED':
      case 'IN_TRANSIT':
        return 'sky';

      case 'DELIVERED':
      case 'IN_STOCK':
      case 'COMPLETED':
      case 'ONLINE':
      case 'ACTIVE':
      case 'SUCCESS':
        return 'emerald';

      case 'CANCELLED':
      case 'REJECTED':
      case 'OUT_OF_STOCK':
      case 'FAILED':
      case 'OFFLINE':
      case 'ERROR':
        return 'red';

      case 'REFUNDED':
      default:
        return 'neutral';
    }
  });

  protected readonly theme = computed<StatusTheme>(() => THEME_MAP[this.variant()]);

  protected readonly badgeClasses = computed<string>(() => {
    const base = 'inline-flex items-center gap-1.5 font-medium border rounded-full transition-colors';
    const sizeCls = this.size() === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
    return `${base} ${sizeCls} ${this.theme().container}`;
  });

  protected readonly displayText = computed<string>(() => {
    const custom = this.label();
    if (custom) return custom;

    const raw = this.status();
    return raw
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  });
}
