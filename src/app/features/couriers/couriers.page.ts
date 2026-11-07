import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-couriers-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Couriers</h1>
          <p class="text-sm text-neutral-500 mt-1">Fleet onboarding, active shifts, and delivery status</p>
        </div>
      </div>

      <div class="p-8 bg-white border border-neutral-200 rounded-xl text-center shadow-xs">
        <p class="text-neutral-500 text-sm">Courier shifts and profiles will be loaded in Phase 6.</p>
      </div>
    </div>
  `,
})
export class CouriersPage {}
