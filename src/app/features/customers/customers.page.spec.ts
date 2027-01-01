import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersApi } from '../../api/customers.api';
import { OrdersApi } from '../../api/orders.api';
import { AuthService } from '../../core/auth/auth.service';
import { AdminUser } from '../../models/customer';
import { OrderSummary } from '../../models/order';
import { UserProfile } from '../../models/user';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { CustomersPage } from './customers.page';

describe('CustomersPage', () => {
  let fixture: ComponentFixture<CustomersPage>;
  let component: CustomersPage;
  let router: Router;

  let mockCustomersApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    updateRole: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
  };
  let mockOrdersApi: {
    list: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: {
    open: ReturnType<typeof vi.fn>;
  };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };
  let currentAdminProfile = signal<UserProfile | null>(null);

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
    currentAdminProfile = signal<UserProfile | null>({
      ...mockUser,
      id: 'admin-self-uuid',
      email: 'admin@ma-atelier.com',
      fullName: 'Lead Admin',
      role: 'ROLE_ADMIN',
      active: true,
    });

    mockCustomersApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockUser],
        totalElements: 25,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(mockUser),
      updateRole: vi.fn().mockResolvedValue({ ...mockUser, role: 'ROLE_STAFF' }),
      updateStatus: vi.fn().mockResolvedValue({ ...mockUser, active: false }),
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

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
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
        { provide: AuthService, useValue: { profile: currentAdminProfile.asReadonly() } },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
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

  it('updates another user role and active status after confirmation with audit reason', async () => {
    await flush();
    component.selectCustomer(mockUser);
    await flush();

    const reasonInput = fixture.nativeElement.querySelector(
      '[data-testid="user-admin-reason-input"]',
    ) as HTMLInputElement;
    reasonInput.value = 'Promoted to staff';
    reasonInput.dispatchEvent(new Event('input'));

    const roleSelect = fixture.nativeElement.querySelector(
      '[data-testid="user-role-select"]',
    ) as HTMLSelectElement;
    roleSelect.value = 'ROLE_STAFF';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const updateRoleBtn = fixture.nativeElement.querySelector(
      '[data-testid="update-user-role-btn"]',
    ) as HTMLButtonElement;
    updateRoleBtn.click();
    await flush();

    expect(mockConfirmDialog.open).toHaveBeenCalled();
    expect(mockCustomersApi.updateRole).toHaveBeenCalledWith('user-uuid-001', {
      role: 'ROLE_STAFF',
      reason: 'Promoted to staff',
    });
    expect(mockToast.success).toHaveBeenCalled();

    const toggleStatusBtn = fixture.nativeElement.querySelector(
      '[data-testid="toggle-user-status-btn"]',
    ) as HTMLButtonElement;
    toggleStatusBtn.click();
    await flush();

    expect(mockCustomersApi.updateStatus).toHaveBeenCalledWith('user-uuid-001', {
      active: false,
    });
  });

  it('shows a deleted shopper without their address or account controls', async () => {
    const deleted: AdminUser = {
      ...mockUser,
      fullName: null,
      active: false,
      email: 'deleted-user-uuid-001@deleted.invalid',
      linkedProviders: ['EMAIL', 'GOOGLE'],
    };
    mockCustomersApi.getById.mockResolvedValue(deleted);
    component.selectCustomer(deleted);
    await flush();

    const drawer = fixture.nativeElement.querySelector(
      '[data-testid="customer-detail-drawer"]',
    ) as HTMLElement;
    expect(drawer.textContent).toContain('Deleted account');
    expect(drawer.textContent).toContain('Email + Google');
    expect(drawer.textContent).not.toContain('deleted.invalid');
    expect(drawer.querySelector('[data-testid="user-admin-controls"]')).toBeNull();
    expect(drawer.querySelector('[data-testid="drilldown-orders-btn"]')).toBeTruthy();
  });

  it('disables self-demotion and self-deactivation when viewing the signed-in admin account', async () => {
    const selfAdmin: AdminUser = {
      ...mockUser,
      id: 'admin-self-uuid',
      email: 'admin@ma-atelier.com',
      fullName: 'Lead Admin',
      role: 'ROLE_ADMIN',
      active: true,
    };
    mockCustomersApi.getById.mockResolvedValue(selfAdmin);

    await flush();
    component.selectCustomer(selfAdmin);
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="self-account-guard-note"]')).not.toBeNull();
    const roleSelect = el.querySelector('[data-testid="user-role-select"]') as HTMLSelectElement;
    const updateRoleBtn = el.querySelector(
      '[data-testid="update-user-role-btn"]',
    ) as HTMLButtonElement;
    const toggleStatusBtn = el.querySelector(
      '[data-testid="toggle-user-status-btn"]',
    ) as HTMLButtonElement;

    expect(roleSelect.disabled).toBe(true);
    expect(updateRoleBtn.disabled).toBe(true);
    expect(toggleStatusBtn.disabled).toBe(true);

    // Clicking overlay backdrop closes the drawer
    const backdrop = el.querySelector('[data-testid="customer-detail-drawer"]') as HTMLElement;
    backdrop.click();
    fixture.detectChanges();
    expect(component.selectedCustomerId()).toBeNull();
  });
});
