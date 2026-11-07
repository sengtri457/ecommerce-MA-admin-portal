import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductVariant } from '../../models/product';

@Component({
  selector: 'app-variant-stock-matrix',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white shadow-xs">
      <div class="px-4 py-3 bg-neutral-50/80 border-b border-neutral-200 flex items-center justify-between">
        <div>
          <h4 class="text-xs font-semibold text-neutral-800 uppercase tracking-wider">Variant Inventory Matrix</h4>
          <p class="text-xs text-neutral-500">Edit stock levels inline. Changes commit automatically on Enter or blur.</p>
        </div>
        <div class="text-xs text-neutral-500 font-mono">
          {{ variants().length }} Variant{{ variants().length === 1 ? '' : 's' }}
        </div>
      </div>

      <!-- Error Banner if save failed -->
      @if (errorMessage()) {
        <div class="p-3 bg-red-50 border-b border-red-200 text-xs text-red-700 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{{ errorMessage() }}</span>
          </div>
          <button
            type="button"
            (click)="errorMessage.set(null)"
            class="text-red-500 hover:text-red-800 font-semibold cursor-pointer"
          >
            &times;
          </button>
        </div>
      }

      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-medium text-xs">
            <tr>
              <th scope="col" class="py-3 px-4">Color</th>
              <th scope="col" class="py-3 px-4">Size</th>
              <th scope="col" class="py-3 px-4">SKU</th>
              <th scope="col" class="py-3 px-4 w-36">Stock Available</th>
              <th scope="col" class="py-3 px-4">Inventory Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100">
            @for (v of variants(); track v.id) {
              <tr class="hover:bg-neutral-50/60 transition-colors">
                <!-- Color swatch + name -->
                <td class="py-3 px-4">
                  <div class="flex items-center gap-2.5">
                    <span
                      class="w-4 h-4 rounded-full border border-neutral-300 shadow-xs shrink-0"
                      [style.backgroundColor]="v.colorHex"
                      [attr.aria-label]="v.colorName"
                      [title]="v.colorName + ' (' + v.colorHex + ')'"
                    ></span>
                    <span class="font-medium text-neutral-900 text-xs">{{ v.colorName }}</span>
                  </div>
                </td>

                <!-- Size -->
                <td class="py-3 px-4 font-mono font-medium text-xs text-neutral-800">
                  {{ v.size }}
                </td>

                <!-- SKU -->
                <td class="py-3 px-4 text-neutral-500 font-mono text-xs">
                  {{ v.sku }}
                </td>

                <!-- Stock input -->
                <td class="py-3 px-4">
                  <div class="relative flex items-center">
                    <input
                      #stockInput
                      type="number"
                      min="0"
                      step="1"
                      [value]="v.stockQuantity"
                      [disabled]="savingVariantId() === v.id"
                      (change)="commit(v, $event)"
                      (keydown.enter)="$any($event.target).blur()"
                      class="h-8 w-24 rounded-lg border border-neutral-300 px-2 font-mono text-xs text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-neutral-900 disabled:opacity-50 transition-colors"
                      [attr.aria-label]="'Stock for ' + v.colorName + ' size ' + v.size"
                    />
                    @if (savingVariantId() === v.id) {
                      <span class="ml-2 text-neutral-400 animate-spin text-xs">⟳</span>
                    }
                  </div>
                </td>

                <!-- Status Badge (bound to saved server stockQuantity) -->
                <td class="py-3 px-4">
                  @if (v.stockQuantity <= 0) {
                    <span
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-red-50 text-red-700 border border-red-200"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                      Out of Stock
                    </span>
                  } @else if (v.stockQuantity < 5) {
                    <span
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                      Low Stock ({{ v.stockQuantity }})
                    </span>
                  } @else {
                    <span
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      In Stock
                    </span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class VariantStockMatrixComponent {
  readonly variants = input.required<ProductVariant[]>();
  readonly savingVariantId = input<string | null>(null);

  readonly stockChange = output<{ variantId: string; newStock: number }>();

  protected readonly errorMessage = signal<string | null>(null);
  protected readonly stockInputs = viewChildren<ElementRef<HTMLInputElement>>('stockInput');

  commit(v: ProductVariant, event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const raw = inputEl.value;
    const parsed = Math.max(0, Math.floor(Number(raw)));
    const newStock = Number.isFinite(parsed) ? parsed : 0;

    // Normalize value in the input field (clamp negative/floats)
    inputEl.value = newStock.toString();

    if (newStock !== v.stockQuantity) {
      this.errorMessage.set(null);
      this.stockChange.emit({ variantId: v.id, newStock });
    }
  }

  /**
   * Reverts an input field if server mutation fails.
   */
  revertStock(variantId: string, originalStock: number, errorMsg?: string): void {
    if (errorMsg) {
      this.errorMessage.set(errorMsg);
    }
    const inputs = this.stockInputs();
    const idx = this.variants().findIndex((v) => v.id === variantId);
    if (idx !== -1 && inputs[idx]) {
      inputs[idx].nativeElement.value = originalStock.toString();
    }
  }
}
