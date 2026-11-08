import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService, ToastType } from './toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
      aria-atomic="true"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg backdrop-blur-md transition-all duration-300 animate-in slide-in-from-bottom-3"
          [ngClass]="getCardClasses(toast.type)"
          role="status"
        >
          <!-- Status Icon -->
          <div class="shrink-0 mt-0.5">
            @switch (toast.type) {
              @case ('success') {
                <div class="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              }
              @case ('error') {
                <div class="w-5 h-5 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
              }
              @case ('warning') {
                <div class="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              }
              @default {
                <div class="w-5 h-5 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              }
            }
          </div>

          <!-- Message -->
          <div class="flex-1 text-xs font-medium leading-relaxed" [ngClass]="getTextClasses(toast.type)">
            {{ toast.message }}
          </div>

          <!-- Dismiss Button -->
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            class="shrink-0 p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100/60 cursor-pointer transition-colors"
            aria-label="Dismiss toast"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  getCardClasses(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'bg-white/95 border-emerald-200 text-neutral-800 shadow-emerald-500/5';
      case 'error':
        return 'bg-white/95 border-rose-200 text-neutral-800 shadow-rose-500/5';
      case 'warning':
        return 'bg-white/95 border-amber-200 text-neutral-800 shadow-amber-500/5';
      default:
        return 'bg-white/95 border-neutral-200 text-neutral-800 shadow-neutral-500/5';
    }
  }

  getTextClasses(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'text-emerald-950';
      case 'error':
        return 'text-rose-950';
      case 'warning':
        return 'text-amber-950';
      default:
        return 'text-neutral-900';
    }
  }
}
