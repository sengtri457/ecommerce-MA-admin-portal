import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { CustomersApi } from '../../api/customers.api';
import { OrdersApi } from '../../api/orders.api';
import { AdminUser } from '../../models/customer';
import {
  OrderSummary,
  formatOrderCurrency,
  formatOrderPaymentMethod,
} from '../../models/order';
import { CopyButtonComponent } from '../../shared/copy-button/copy-button.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { toDebouncedSignal } from '../../shared/utils/use-debounced';

type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    RouterLink,
    StatusBadgeComponent,
    CopyButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Customers</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Browse registered customer accounts, account status, and individual order history.
          </p>
        </div>

        <button
          type="button"
          (click)="refresh()"
          [disabled]="customersQuery.isFetching()"
          data-testid="customers-refresh-btn"
          class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 shadow-xs cursor-pointer transition-colors self-start sm:self-auto"
        >
          Refresh
        </button>
      </div>

      <!-- Verified Metrics Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Matching Customers</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="total-customers-metric">
            {{ totalElements() }}
          </p>
          <p class="text-[11px] text-neutral-500 mt-1">Across all pages for current filter</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Active on This Page</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-700 mt-1.5" data-testid="active-page-customers-metric">
            {{ activeOnPageCount() }}
          </p>
          <p class="text-[11px] text-neutral-500 mt-1">Out of {{ customersList().length }} loaded on page {{ pageIndex() + 1 }}</p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Inactive on This Page</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-700 mt-1.5" data-testid="inactive-page-customers-metric">
            {{ inactiveOnPageCount() }}
          </p>
          <p class="text-[11px] text-neutral-500 mt-1">Accounts currently disabled on this page</p>
        </div>
      </div>

      <!-- Search & Active Status Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="relative w-full max-w-sm">
          <svg class="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by name, email, or phone..."
            [ngModel]="searchInput()"
            (ngModelChange)="onSearchInput($event)"
            aria-label="Search customers"
            class="w-full pl-9 pr-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
            data-testid="customer-search-input"
          />
        </div>

        <div class="flex items-center gap-1.5" role="group" aria-label="Filter by account status">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="onActiveFilterChange(tab.key)"
              [attr.data-testid]="'customer-status-filter-' + tab.key"
              [class.bg-neutral-900]="activeFilter() === tab.key"
              [class.text-white]="activeFilter() === tab.key"
              [class.bg-neutral-100]="activeFilter() !== tab.key"
              [class.text-neutral-700]="activeFilter() !== tab.key"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {{ tab.label }}
            </button>
          }
        </div>
      </div>

      <!-- Server-Paginated Customers Table -->
      <div class="bg-white border border-neutral-200/90 rounded-xl shadow-xs overflow-hidden">
        @if (customersQuery.isLoading()) {
          <div class="p-8 space-y-4 animate-pulse" data-testid="customers-loading">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (customersQuery.isError()) {
          <div class="p-10 text-center space-y-3 bg-rose-50/50" data-testid="customers-error">
            <p class="text-sm font-semibold text-rose-900">Failed to load customers</p>
            <p class="text-xs text-rose-700">{{ customersErrorMessage() }}</p>
            <button
              type="button"
              (click)="customersQuery.refetch()"
              class="px-4 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else if (customersList().length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500 space-y-2" data-testid="customers-empty">
            <p>No customers found matching your filters.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th scope="col" class="px-5 py-3.5">Customer</th>
                  <th scope="col" class="px-5 py-3.5">Phone</th>
                  <th scope="col" class="px-5 py-3.5">Tier</th>
                  <th scope="col" class="px-5 py-3.5">Status</th>
                  <th scope="col" class="px-5 py-3.5">Joined</th>
                  <th scope="col" class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (cust of customersList(); track cust.id) {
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
                            [alt]="displayName(cust)"
                            class="w-9 h-9 rounded-full object-cover border border-neutral-200 shrink-0"
                          />
                        } @else {
                          <div class="w-9 h-9 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-xs shrink-0">
                            {{ initials(cust) }}
                          </div>
                        }
                        <div class="min-w-0">
                          <p class="font-semibold text-neutral-900 text-xs truncate">{{ displayName(cust) }}</p>
                          <p class="text-[11px] text-neutral-500 truncate">{{ cust.email }}</p>
                        </div>
                      </div>
                    </td>

                    <td class="px-5 py-4 font-mono text-neutral-700 whitespace-nowrap">
                      {{ cust.phoneNumber || 'Not provided' }}
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded-full font-semibold text-neutral-700 bg-neutral-100 border border-neutral-200 text-[10px] uppercase">
                        {{ cust.tier || 'STANDARD' }}
                      </span>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      @if (cust.active) {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      } @else {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200">
                          Inactive
                        </span>
                      }
                    </td>

                    <td class="px-5 py-4 text-neutral-500 whitespace-nowrap">
                      {{ cust.createdAt | date: 'mediumDate' }}
                    </td>

                    <td class="px-5 py-4 text-right whitespace-nowrap" (click)="$event.stopPropagation()">
                      <button
                        type="button"
                        (click)="selectCustomer(cust)"
                        class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] hover:underline cursor-pointer transition-colors"
                        [attr.data-testid]="'view-customer-btn-' + cust.id"
                      >
                        View Profile
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Server Pagination Footer -->
          <div class="px-5 py-3 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
            <span data-testid="customers-pagination-summary">
              Showing page {{ pageIndex() + 1 }} of {{ Math.max(1, totalPages()) }} ({{ totalElements() }} customers)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="prevPage()"
                [disabled]="pageIndex() <= 0 || customersQuery.isFetching()"
                data-testid="customers-prev-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="nextPage()"
                [disabled]="pageIndex() + 1 >= totalPages() || customersQuery.isFetching()"
                data-testid="customers-next-page"
                class="px-3 py-1.5 border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Customer Detail Drawer -->
      @if (selectedCustomerId() !== null) {
        <div
          class="fixed inset-0 z-50 overflow-hidden bg-neutral-900/30 backdrop-blur-2xs flex justify-end animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-drawer-title"
        >
          <div class="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-neutral-200">
            <!-- Drawer Header -->
            <div class="p-6 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 id="customer-drawer-title" class="text-base font-bold text-neutral-900">Customer Profile</h3>
                <p class="text-xs text-neutral-500 mt-0.5">Account profile and recent order history</p>
              </div>
              <button
                type="button"
                (click)="closeDrawer()"
                class="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
                data-testid="close-drawer-btn"
                aria-label="Close drawer"
              >
                &times;
              </button>
            </div>

            <!-- Drawer Body -->
            <div class="p-6 flex-1 overflow-y-auto space-y-6">
              @if (activeCustomer(); as cust) {
                <!-- Customer Info Card -->
                <div class="flex items-center gap-4 p-4 bg-neutral-50 rounded-xl border border-neutral-200">
                  <div class="w-12 h-12 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-sm shrink-0">
                    {{ initials(cust) }}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <h4 class="text-sm font-bold text-neutral-900 truncate">{{ displayName(cust) }}</h4>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 border border-neutral-200 text-neutral-700 uppercase">
                        {{ cust.tier || 'STANDARD' }}
                      </span>
                    </div>
                    <p class="text-xs text-neutral-500 truncate">{{ cust.email }}</p>
                    @if (cust.phoneNumber) {
                      <div class="mt-1">
                        <app-copy-button [text]="cust.phoneNumber" label="Phone" />
                      </div>
                    }
                  </div>
                </div>

                <!-- Verified Profile Metadata -->
                <div class="grid grid-cols-2 gap-3 text-xs">
                  <div class="p-3.5 bg-neutral-50/80 rounded-xl border border-neutral-200">
                    <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Account Status</p>
                    <p class="text-sm font-semibold text-neutral-900 mt-1">
                      {{ cust.active ? 'Active' : 'Inactive' }}
                    </p>
                  </div>
                  <div class="p-3.5 bg-neutral-50/80 rounded-xl border border-neutral-200">
                    <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Joined</p>
                    <p class="text-sm font-semibold text-neutral-900 mt-1">
                      {{ cust.createdAt | date: 'mediumDate' }}
                    </p>
                  </div>
                </div>

                <!-- Recent Orders from GET /api/v1/admin/orders?customerId={id}&page=0&size=10 -->
                <div data-testid="customer-recent-orders">
                  <div class="flex items-center justify-between mb-3">
                    <div>
                      <h5 class="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                        Recent Orders
                        @if (customerOrdersQuery.data(); as ordPage) {
                          <span class="font-mono text-neutral-500">({{ ordPage.totalElements }})</span>
                        }
                      </h5>
                    </div>
                    <button
                      type="button"
                      (click)="drillDownToOrders(cust.id)"
                      class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] hover:underline cursor-pointer transition-colors"
                      data-testid="drilldown-orders-btn"
                    >
                      View All in Orders
                    </button>
                  </div>

                  @if (customerOrdersQuery.isLoading()) {
                    <div class="space-y-2 animate-pulse" data-testid="customer-orders-loading">
                      <div class="h-12 bg-neutral-100 rounded-lg"></div>
                      <div class="h-12 bg-neutral-100 rounded-lg"></div>
                    </div>
                  } @else if (customerOrdersQuery.isError()) {
                    <div class="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between gap-2">
                      <span>Failed to load customer orders.</span>
                      <button
                        type="button"
                        (click)="customerOrdersQuery.refetch()"
                        class="px-2.5 py-1 bg-white border border-rose-300 rounded-md font-semibold cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  } @else if (recentOrders().length === 0) {
                    <p class="text-xs text-neutral-500 p-4 bg-neutral-50 rounded-xl border border-neutral-100">
                      No orders placed by this customer yet.
                    </p>
                  } @else {
                    <div class="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                      @for (ord of recentOrders(); track ord.orderId) {
                        <a
                          [routerLink]="['/orders']"
                          [queryParams]="{ orderId: ord.orderId }"
                          class="p-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50 transition-colors cursor-pointer"
                        >
                          <div class="min-w-0">
                            <p class="text-xs font-mono font-bold text-neutral-900">{{ ord.orderNumber }}</p>
                            <p class="text-[11px] text-neutral-500">
                              {{ ord.itemCount }} {{ ord.itemCount === 1 ? 'item' : 'items' }} &bull;
                              {{ formatPaymentMethod(ord.paymentMethod) }} &bull;
                              {{ ord.createdAt | date: 'shortDate' }}
                            </p>
                          </div>
                          <div class="text-right flex items-center gap-2 shrink-0">
                            <span class="text-xs font-semibold font-mono text-neutral-900">
                              {{ formatCurrency(ord.totalAmount, ord.currency) }}
                            </span>
                            <app-status-badge [status]="ord.status" size="sm" />
                          </div>
                        </a>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomersPage {
  private readonly customersApi = inject(CustomersApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly qc = injectQueryClient();
  private readonly router = inject(Router);

  protected readonly Math = Math;
  protected readonly formatCurrency = formatOrderCurrency;
  protected readonly formatPaymentMethod = formatOrderPaymentMethod;

  readonly searchInput = signal<string>('');
  readonly debouncedSearch = toDebouncedSignal(this.searchInput, 300);
  readonly activeFilter = signal<ActiveFilter>('ALL');
  readonly pageIndex = signal<number>(0);
  readonly pageSize = 20;

  readonly selectedCustomerId = signal<string | null>(null);
  protected readonly selectedCustomerSummary = signal<AdminUser | null>(null);

  protected readonly statusTabs: ReadonlyArray<{ key: ActiveFilter; label: string }> = [
    { key: 'ALL', label: 'All' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'INACTIVE', label: 'Inactive' },
  ];

  readonly customersQuery = injectQuery(() => {
    const activeParam =
      this.activeFilter() === 'ACTIVE'
        ? true
        : this.activeFilter() === 'INACTIVE'
          ? false
          : undefined;
    const searchTerm = this.debouncedSearch().trim();
    const page = this.pageIndex();

    return {
      queryKey: [
        'admin',
        'users',
        {
          role: 'ROLE_CUSTOMER',
          searchTerm,
          active: activeParam,
          page,
          size: this.pageSize,
        },
      ],
      queryFn: ({ signal: abortSignal }) =>
        this.customersApi.list(
          {
            role: 'ROLE_CUSTOMER',
            searchTerm: searchTerm || undefined,
            active: activeParam,
            page,
            size: this.pageSize,
            sort: 'createdAt,desc',
          },
          abortSignal,
        ),
    };
  });

  readonly customerDetailQuery = injectQuery(() => {
    const userId = this.selectedCustomerId();
    return {
      queryKey: ['admin', 'users', userId],
      queryFn: ({ signal: abortSignal }) => this.customersApi.getById(userId!, abortSignal),
      enabled: userId !== null,
    };
  });

  readonly customerOrdersQuery = injectQuery(() => {
    const userId = this.selectedCustomerId();
    return {
      queryKey: ['admin', 'users', userId, 'orders'],
      queryFn: ({ signal: abortSignal }) =>
        this.ordersApi.list(
          {
            customerId: userId!,
            page: 0,
            size: 10,
            sort: 'createdAt,desc',
          },
          abortSignal,
        ),
      enabled: userId !== null,
    };
  });

  readonly customersList = computed<AdminUser[]>(
    () => this.customersQuery.data()?.content ?? [],
  );
  readonly totalElements = computed<number>(
    () => this.customersQuery.data()?.totalElements ?? 0,
  );
  readonly totalPages = computed<number>(
    () => this.customersQuery.data()?.totalPages ?? 0,
  );

  readonly activeOnPageCount = computed<number>(
    () => this.customersList().filter((c) => c.active).length,
  );
  readonly inactiveOnPageCount = computed<number>(
    () => this.customersList().filter((c) => !c.active).length,
  );

  readonly activeCustomer = computed<AdminUser | null>(
    () => this.customerDetailQuery.data() ?? this.selectedCustomerSummary(),
  );

  readonly recentOrders = computed<OrderSummary[]>(
    () => this.customerOrdersQuery.data()?.content ?? [],
  );

  protected readonly customersErrorMessage = computed<string>(() => {
    const err = this.customersQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch customers.';
  });

  constructor() {
    effect(() => {
      this.debouncedSearch();
      this.pageIndex.set(0);
    });
  }

  displayName(user: AdminUser): string {
    return user.fullName?.trim() || user.email;
  }

  initials(user: AdminUser): string {
    const label = this.displayName(user);
    return label.slice(0, 2).toUpperCase();
  }

  onSearchInput(value: string): void {
    this.searchInput.set(value);
  }

  onActiveFilterChange(filter: ActiveFilter): void {
    this.activeFilter.set(filter);
    this.pageIndex.set(0);
  }

  prevPage(): void {
    if (this.pageIndex() > 0) {
      this.pageIndex.update((p) => p - 1);
    }
  }

  nextPage(): void {
    if (this.pageIndex() + 1 < this.totalPages()) {
      this.pageIndex.update((p) => p + 1);
    }
  }

  selectCustomer(cust: AdminUser): void {
    this.selectedCustomerSummary.set(cust);
    this.selectedCustomerId.set(cust.id);
  }

  closeDrawer(): void {
    this.selectedCustomerId.set(null);
    this.selectedCustomerSummary.set(null);
  }

  drillDownToOrders(customerId: string): void {
    void this.router.navigate(['/orders'], { queryParams: { customerId } });
  }

  refresh(): void {
    void this.qc.invalidateQueries({ queryKey: ['admin', 'users'] });
  }
}
