import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { CONFIRM_DIALOG_DATA, ConfirmDialogData } from './confirm-dialog.config';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      cdkTrapFocus
      cdkTrapFocusAutoCapture
      class="w-full max-w-md bg-white border border-neutral-200 rounded-xl shadow-xl overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-150"
    >
      <div class="flex items-start gap-4">
        <div
          class="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
          [class]="resolvedDanger() ? 'bg-red-100 text-red-600' : 'bg-neutral-100 text-neutral-700'"
        >
          @if (resolvedDanger()) {
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          } @else {
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        </div>

        <div class="flex-1 min-w-0">
          <h2 id="confirm-dialog-title" class="text-base font-semibold text-neutral-900 leading-tight">
            {{ resolvedTitle() }}
          </h2>
          <p id="confirm-dialog-desc" class="text-sm text-neutral-500 mt-2">
            {{ resolvedMessage() }}
          </p>
        </div>
      </div>

      <div class="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          (click)="onCancel()"
          class="px-4 py-2 border border-neutral-300 hover:bg-neutral-100 text-neutral-700 font-medium text-sm rounded-lg transition-colors cursor-pointer"
        >
          {{ resolvedCancelText() }}
        </button>
        <button
          type="button"
          (click)="onConfirm()"
          class="px-4 py-2 font-medium text-sm text-white rounded-lg transition-colors cursor-pointer"
          [class]="resolvedDanger() ? 'bg-red-600 hover:bg-red-700' : 'bg-neutral-900 hover:bg-neutral-800'"
        >
          {{ resolvedConfirmText() }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  private readonly injectedData = inject<ConfirmDialogData | null>(CONFIRM_DIALOG_DATA, { optional: true });

  readonly title = input<string>();
  readonly message = input<string>();
  readonly confirmText = input<string>();
  readonly cancelText = input<string>();
  readonly danger = input<boolean | undefined>(undefined);

  readonly result = output<boolean>();

  protected readonly resolvedTitle = computed(() => this.title() ?? this.injectedData?.title ?? 'Confirm Action');
  protected readonly resolvedMessage = computed(() => this.message() ?? this.injectedData?.message ?? 'Are you sure you want to proceed?');
  protected readonly resolvedConfirmText = computed(() => this.confirmText() ?? this.injectedData?.confirmText ?? 'Confirm');
  protected readonly resolvedCancelText = computed(() => this.cancelText() ?? this.injectedData?.cancelText ?? 'Cancel');
  protected readonly resolvedDanger = computed(() => this.danger() ?? this.injectedData?.danger ?? false);

  @HostListener('keydown.escape')
  protected handleEscape(): void {
    this.onCancel();
  }

  onConfirm(): void {
    this.result.emit(true);
  }

  onCancel(): void {
    this.result.emit(false);
  }
}
