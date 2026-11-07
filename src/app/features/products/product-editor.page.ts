import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-product-editor-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">
            {{ id() ? 'Edit Product #' + id() : 'Create New Product' }}
          </h1>
          <p class="text-sm text-neutral-500 mt-1">Configure product details, variants, and stock levels</p>
        </div>
        <a
          routerLink="/products"
          class="px-3.5 py-1.5 border border-neutral-300 text-neutral-700 hover:bg-neutral-100 font-medium text-sm rounded-lg transition-colors cursor-pointer"
        >
          Back to List
        </a>
      </div>

      <div class="p-8 bg-white border border-neutral-200 rounded-xl text-center shadow-xs">
        <p class="text-neutral-500 text-sm">Product reactive form & variant stock matrix will be implemented in Phase 3.</p>
      </div>
    </div>
  `,
})
export class ProductEditorPage {
  readonly id = input<string>();
}
