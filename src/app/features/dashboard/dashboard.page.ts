import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Dashboard</h1>
          <p class="text-sm text-neutral-500 mt-1">Overview of store revenue, fulfillment, and telemetry</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="p-5 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <p class="text-xs font-medium text-neutral-500 uppercase tracking-wider">Total Revenue</p>
          <p class="text-2xl font-bold text-neutral-900 mt-2">$0.00</p>
          <p class="text-xs text-emerald-600 mt-1 font-medium">+0% from last month</p>
        </div>
        <div class="p-5 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <p class="text-xs font-medium text-neutral-500 uppercase tracking-wider">Active Orders</p>
          <p class="text-2xl font-bold text-neutral-900 mt-2">0</p>
          <p class="text-xs text-neutral-500 mt-1">In processing & delivery</p>
        </div>
        <div class="p-5 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <p class="text-xs font-medium text-neutral-500 uppercase tracking-wider">Couriers Online</p>
          <p class="text-2xl font-bold text-neutral-900 mt-2">0</p>
          <p class="text-xs text-neutral-500 mt-1">Ready for assignment</p>
        </div>
        <div class="p-5 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <p class="text-xs font-medium text-neutral-500 uppercase tracking-wider">Inventory Alerts</p>
          <p class="text-2xl font-bold text-neutral-900 mt-2">0</p>
          <p class="text-xs text-amber-600 mt-1 font-medium">Variants low on stock</p>
        </div>
      </div>
    </div>
  `,
})
export class DashboardPage {}
