import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Orders</h1>
          <p class="text-sm text-neutral-500 mt-1">Order transition pipeline: payment verification, processing, and fulfillment</p>
        </div>
      </div>

      <div class="p-8 bg-white border border-neutral-200 rounded-xl text-center shadow-xs">
        <p class="text-neutral-500 text-sm">Order state machine and DataTable will be implemented in Phase 2.</p>
      </div>
    </div>
  `,
})
export class OrdersPage {}
