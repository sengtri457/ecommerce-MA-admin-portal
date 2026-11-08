import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { CustomersApi } from '../../api/customers.api';
import { Customer, CustomerDetail } from '../../models/customer';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, CopyButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Customers</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage registered customers, view purchase history, and monitor customer lifetime value.
          </p>
        </div>
      </div>

      <!-- Quick Metrics -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Registered Buyers</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="total-customers-metric">
            {{ customersQuery.data()?.totalElements ?? 0 }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Aggregate Lifetime Spend</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5" data-testid="total-spend-metric">
            \${{ aggregateSpend() | number: '1.2-2' }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Avg Spend per Customer</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-800 mt-1.5" data-testid="avg-spend-metric">
            \${{ avgSpendPerCustomer() | number: '1.2-2' }}
          </p>
        </div>
      </div>

      <!-- Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex items-center justify-between">
        <div class="relative w-full max-w-sm">
          <svg class="w-4 h-4 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by name, email, or phone..."
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
            class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
            data-testid="customer-search-input"
          />
        </div>
      </div>

      <!-- Customers Table -->
      <div class="bg-white border border-neutral-200/90 rounded-xl shadow-xs overflow-hidden">
        @if (customersQuery.isLoading()) {
          <div class="p-8 space-y-4 animate-pulse" data-testid="customers-loading">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (customersQuery.isError()) {
          <div class="p-8 text-center text-rose-600 bg-rose-50" data-testid="customers-error">
            Failed to load customers. Please try again.
          </div>
        } @else if ((customersQuery.data()?.content ?? []).length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500" data-testid="customers-empty">
            No customers found matching your search.
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th class="px-5 py-3.5">Customer</th>
                  <th class="px-5 py-3.5">Phone</th>
                  <th class="px-5 py-3.5">Total Orders</th>
                  <th class="px-5 py-3.5">Lifetime Spend</th>
                  <th class="px-5 py-3.5">Joined</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (cust of customersQuery.data()?.content; track cust.id) {
                  <tr
                    (click)="selectCustomer(cust)"
                    class="hover:bg-neutral-50/80 transition-colors cursor-pointer"
                    [attr.data-testid]="'customer-row-' + cust.id"
                  >
                    <td class="px-5 py-4">
                      <div class="flex items-center gap-3">
                        @if (cust.avatarUrl) {
                          <img
                            [src]="cust.avatarUrl"
                            [alt]="cust.name"
                            class="w-9 h-9 rounded-full object-cover border border-neutral-200"
                          />
                        } @else {
                          <div class="w-9 h-9 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-xs shrink-0">
                            {{ cust.name.slice(0, 2).toUpperCase() }}
                          </div>
                        }
                        <div>
                          <p class="font-semibold text-neutral-900 text-xs">{{ cust.name }}</p>
                          <p class="text-[11px] text-neutral-500">{{ cust.email }}</p>
                        </div>
                      </div>
                    </td>

                    <td class="px-5 py-4 font-mono text-neutral-700">
                      {{ cust.phone }}
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded-full font-semibold text-neutral-800 bg-neutral-100 text-[11px]">
                        {{ cust.totalOrders }} orders
                      </span>
                    </td>

                    <td class="px-5 py-4 font-bold font-mono text-neutral-900 whitespace-nowrap">
                      \${{ cust.lifetimeSpend | number: '1.2-2' }}
                    </td>

                    <td class="px-5 py-4 text-neutral-500 whitespace-nowrap">
                      {{ cust.createdAt | date: 'mediumDate' }}
                    </td>

                    <td class="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] hover:underline cursor-pointer transition-colors"
                        [attr.data-testid]="'view-customer-btn-' + cust.id"
                      >
                        View Profile &rarr;
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Customer Detail Drawer -->
      @if (selectedCustomer(); as cust) {
        <div class="fixed inset-0 z-50 overflow-hidden bg-neutral-900/30 backdrop-blur-2xs flex justify-end animate-in fade-in duration-200">
          <div class="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-neutral-200">
            <!-- Drawer Header -->
            <div class="p-6 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-neutral-900">Customer Profile</h3>
                <p class="text-xs text-neutral-500 mt-0.5">Purchasing record and transaction history</p>
              </div>
              <button
                type="button"
                (click)="closeDrawer()"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
                data-testid="close-drawer-btn"
                aria-label="Close drawer"
              >
                ✕
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="p-6 flex-1 overflow-y-auto space-y-6">
              <!-- Customer Info Card -->
              <div class="flex items-center gap-4 p-4 bg-neutral-50 rounded-xl border border-neutral-100">
                <div class="w-12 h-12 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-sm shrink-0">
                  {{ cust.name.slice(0, 2).toUpperCase() }}
                </div>
                <div>
                  <h4 class="text-sm font-bold text-neutral-900">{{ cust.name }}</h4>
                  <p class="text-xs text-neutral-500">{{ cust.email }}</p>
                  <div class="mt-0.5">
                    <app-copy-button [text]="cust.phone" label="Phone" />
                  </div>
                </div>
              </div>

              <!-- LTV Metrics -->
              <div class="grid grid-cols-2 gap-3">
                <div class="p-3.5 bg-neutral-50/80 rounded-xl border border-neutral-100">
                  <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Orders</p>
                  <p class="text-lg font-bold font-mono text-neutral-900 mt-1">{{ cust.totalOrders }}</p>
                </div>
                <div class="p-3.5 bg-neutral-50/80 rounded-xl border border-neutral-100">
                  <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Lifetime Spend</p>
                  <p class="text-lg font-bold font-mono text-emerald-600 mt-1">\${{ cust.lifetimeSpend | number: '1.2-2' }}</p>
                </div>
              </div>

              <!-- Orders History Section -->
              <div>
                <div class="flex items-center justify-between mb-3">
                  <h5 class="text-xs font-bold text-neutral-900 uppercase tracking-wider">Recent Orders</h5>
                  <button
                    type="button"
                    (click)="drillDownToOrders(cust)"
                    class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] hover:underline cursor-pointer transition-colors"
                    data-testid="drilldown-orders-btn"
                  >
                    Search in Orders &rarr;
                  </button>
                </div>

                @if (customerDetailQuery.isLoading()) {
                  <div class="space-y-2 animate-pulse">
                    <div class="h-10 bg-neutral-100 rounded-lg"></div>
                    <div class="h-10 bg-neutral-100 rounded-lg"></div>
                  </div>
                } @else if ((customerDetailQuery.data()?.recentOrders ?? []).length === 0) {
                  <p class="text-xs text-neutral-400 italic">No recent order records attached.</p>
                } @else {
                  <div class="divide-y divide-neutral-100 border border-neutral-100 rounded-lg overflow-hidden">
                    @for (ord of customerDetailQuery.data()?.recentOrders; track ord.id) {
                      <div class="p-3 flex items-center justify-between hover:bg-neutral-50/60 transition-colors">
                        <div>
                          <p class="text-xs font-mono font-bold text-neutral-900">{{ ord.orderNumber }}</p>
                          <p class="text-[11px] text-neutral-500">{{ ord.createdAt | date: 'shortDate' }}</p>
                        </div>
                        <div class="text-right flex items-center gap-2">
                          <span class="text-xs font-semibold font-mono text-neutral-900">\${{ ord.totalAmount | number: '1.2-2' }}</span>
                          <app-status-badge [status]="ord.status" size="sm" />
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomersPage {
  private readonly customersApi = inject(CustomersApi);
  private readonly router = inject(Router);

  readonly searchQuery = signal<string>('');
  readonly selectedCustomer = signal<Customer | null>(null);

  readonly customersQuery = injectQuery(() => ({
    queryKey: ['admin', 'customers', { search: this.searchQuery() }],
    queryFn: () =>
      this.customersApi.list({
        search: this.searchQuery(),
        page: 0,
        size: 50,
      }),
  }));

  readonly customerDetailQuery = injectQuery(() => ({
    queryKey: ['admin', 'customers', this.selectedCustomer()?.id],
    queryFn: () => this.customersApi.getById(this.selectedCustomer()!.id),
    enabled: !!this.selectedCustomer(),
  }));

  readonly aggregateSpend = computed(() => {
    const list = this.customersQuery.data()?.content ?? [];
    return list.reduce((sum, c) => sum + c.lifetimeSpend, 0);
  });

  readonly avgSpendPerCustomer = computed(() => {
    const list = this.customersQuery.data()?.content ?? [];
    return list.length > 0 ? this.aggregateSpend() / list.length : 0;
  });

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchQuery.set(val);
  }

  selectCustomer(cust: Customer): void {
    this.selectedCustomer.set(cust);
  }

  closeDrawer(): void {
    this.selectedCustomer.set(null);
  }

  drillDownToOrders(cust: Customer): void {
    this.router.navigate(['/orders'], { queryParams: { search: cust.name } });
  }
}
