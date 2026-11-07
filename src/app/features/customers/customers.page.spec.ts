import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersPage } from './customers.page';
import { CustomersApi } from '../../api/customers.api';
import { Customer, CustomerDetail } from '../../models/customer';
import { PagedResponse } from '../../models/pagination';

describe('CustomersPage', () => {
  let fixture: ComponentFixture<CustomersPage>;
  let component: CustomersPage;
  let router: Router;
  let mockCustomersApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
  };

  const mockCustomer: Customer = {
    id: 'cust-001',
    name: 'Sokha Chan',
    email: 'sokha.chan@example.com',
    phone: '+855 12 345 678',
    totalOrders: 6,
    lifetimeSpend: 312.5,
    createdAt: '2026-08-14T08:30:00Z',
  };

  const mockDetail: CustomerDetail = {
    ...mockCustomer,
    recentOrders: [
      {
        id: 'ord-1001',
        orderNumber: 'ORD-2026-1001',
        totalAmount: 48.5,
        status: 'PAID',
        createdAt: '2026-11-07T12:00:00Z',
      },
    ],
  };

  const mockPaged: PagedResponse<Customer> = {
    content: [mockCustomer],
    totalElements: 1,
    totalPages: 1,
    size: 50,
    number: 0,
  };

  beforeEach(async () => {
    mockCustomersApi = {
      list: vi.fn().mockResolvedValue(mockPaged),
      getById: vi.fn().mockResolvedValue(mockDetail),
    };

    await TestBed.configureTestingModule({
      imports: [CustomersPage],
      providers: [
        provideRouter([{ path: 'orders', component: class {} as any }]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
        ),
        { provide: CustomersApi, useValue: mockCustomersApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomersPage);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('renders page header and calls customersApi.list', () => {
    expect(fixture.nativeElement.textContent).toContain('Customers');
    expect(mockCustomersApi.list).toHaveBeenCalled();
  });

  it('renders customer row with name, phone, and spend', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Sokha Chan');
    expect(el.textContent).toContain('sokha.chan@example.com');
    expect(el.textContent).toContain('+855 12 345 678');
    expect(el.textContent).toContain('$312.50');
  });

  it('opens customer detail drawer when a customer is clicked', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    component.selectCustomer(mockCustomer);
    fixture.detectChanges();

    expect(component.selectedCustomer()).toEqual(mockCustomer);
    expect(mockCustomersApi.getById).toHaveBeenCalledWith('cust-001');

    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('ORD-2026-1001');
    expect(el.textContent).toContain('$48.50');
  });

  it('drillDownToOrders navigates to /orders with search query', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.drillDownToOrders(mockCustomer);
    expect(navigateSpy).toHaveBeenCalledWith(['/orders'], { queryParams: { search: 'Sokha Chan' } });
  });
});
