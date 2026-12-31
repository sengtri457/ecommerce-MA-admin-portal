import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../toast/toast.service';

@Component({
  selector: 'app-copy-button',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      (click)="copy($event)"
      class="inline-flex items-center gap-1 max-w-full min-w-0 text-[11px] font-mono text-neutral-500 hover:text-neutral-900 transition-colors p-1 rounded hover:bg-neutral-100 cursor-pointer group"
      [attr.title]="copied() ? 'Copied!' : (displayText() ? text() : 'Copy ' + (label() || 'text'))"
      [attr.aria-label]="copied() ? 'Copied' : 'Copy ' + (label() || 'text')"
    >
      @if (!iconOnly()) {
        <span class="truncate min-w-0">{{ displayText() ?? text() }}</span>
      }
      @if (copied()) {
        <svg class="w-3.5 h-3.5 text-emerald-600 animate-in zoom-in-50 duration-150 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      } @else {
        <svg class="w-3 h-3 text-neutral-400 group-hover:text-neutral-600 transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      }
    </button>
  `,
})
export class CopyButtonComponent {
  private readonly toast = inject(ToastService);

  readonly text = input.required<string>();
  readonly displayText = input<string | null>(null);
  readonly iconOnly = input<boolean>(false);
  readonly label = input<string>('');

  protected readonly copied = signal(false);

  async copy(event: MouseEvent): Promise<void> {
    event.stopPropagation();
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(this.text());
      }
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
      const name = this.label() || 'Text';
      this.toast.info(`${name} copied to clipboard.`);
    } catch {
      // Fallback
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }
  }
}
