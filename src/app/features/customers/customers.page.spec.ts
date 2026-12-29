import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersApi } from '../../api/customers.api';
import { OrdersApi } from '../../api/orders.api';
import { AdminUser } from '../../models/customer';
import { OrderSummary } from '../../models/order';
import { CustomersPage } from './customers.page';

describe('CustomersPage', () => {
  let fixture: ComponentFixture<CustomersPage>;
  let component: CustomersPage;
  let router: Router;

  let mockCustomersApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
  };
  let mockOrdersApi: {
    list: ReturnType<typeof vi.fn>;
  };

  const mockUser: AdminUser = {
    id: 'user-uuid-001',
    email: 'bopha.vorn@example.com',
    fullName: 'Bopha Vorn',
    phoneNumber: '+855 12 887 766',
    avatarUrl: null,
    tier: 'GOLD',
    role: 'ROLE_CUSTOMER',
    active: true,
    ordersCount: null,
    wishlistCount: null,
    addressesCount: null,
    createdAt: '2026-09-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
  };

  const mockOrder: OrderSummary = {
    orderId: 'ord-uuid-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'user-uuid-001',
    status: 'DELIVERED',
    itemCount: 2,
    totalAmount: 48.5,
    currency: 'USD',
    paymentMethod: 'BAKONG_KHQR',
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T14:00:00Z',
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  beforeEach(() => {
    mockCustomersApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockUser],
        totalElements: 25,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(mockUser),
    };

    mockOrdersApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockOrder],
        totalElements: 1,
        totalPages: 1,
        size: 10,
        number: 0,
      }),
    };

    TestBed.configureTestingModule({
      imports: [CustomersPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: CustomersApi, useValue: mockCustomersApi },
        { provide: OrdersApi, useValue: mockOrdersApi },
      ],
    });

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(CustomersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('fetches ROLE_CUSTOMER users and renders verified UserResponse fields without fabricated LTV', async () => {
    await flush();

    expect(mockCustomersApi.list).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'ROLE_CUSTOMER',
        page: 0,
        size: 20,
        sort: 'createdAt,desc',
      }),
      expect.any(AbortSignal),
    );

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bopha Vorn');
    expect(el.textContent).toContain('bopha.vorn@example.com');
    expect(el.textContent).toContain('+855 12 887 766');
    expect(el.textContent).toContain('GOLD');
    expect(el.textContent).not.toContain('Lifetime Spend');
  });

  it('supports server-side pagination and active status filters', async () => {
    await flush();

    component.nextPage();
    await flush();
    expect(mockCustomersApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, role: 'ROLE_CUSTOMER' }),
      expect.any(AbortSignal),
    );

    component.onActiveFilterChange('INACTIVE');
    await flush();
    expect(component.pageIndex()).toBe(0);
    expect(mockCustomersApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ active: false, page: 0 }),
      expect.any(AbortSignal),
    );
  });

  it('loads user detail and real recent orders via OrdersApi on drawer open, and drills down with customerId', async () => {
    await flush();
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.selectCustomer(mockUser);
    await flush();

    expect(mockCustomersApi.getById).toHaveBeenCalledWith('user-uuid-001', expect.any(AbortSignal));
    expect(mockOrdersApi.list).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'user-uuid-001',
        page: 0,
        size: 10,
        sort: 'createdAt,desc',
      }),
      expect.any(AbortSignal),
    );

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="customer-recent-orders"]')?.textContent).toContain(
      'ORD-2026-1001',
    );

    component.drillDownToOrders(mockUser.id);
    expect(navSpy).toHaveBeenCalledWith(['/orders'], {
      queryParams: { customerId: 'user-uuid-001' },
    });

    component.closeDrawer();
    fixture.detectChanges();
    expect(component.selectedCustomerId()).toBeNull();
  });

  it('renders error and empty states cleanly', async () => {
    mockCustomersApi.list.mockRejectedValueOnce(new Error('Users endpoint down'));
    component.onActiveFilterChange('ACTIVE');
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="customers-error"]')?.textContent).toContain(
      'Users endpoint down',
    );

    mockCustomersApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    component.onActiveFilterChange('INACTIVE');
    await flush();
    expect(el.querySelector('[data-testid="customers-empty"]')).toBeTruthy();
  });
});
