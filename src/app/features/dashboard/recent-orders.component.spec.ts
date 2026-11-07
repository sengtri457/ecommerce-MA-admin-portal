import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RecentOrdersComponent } from './recent-orders.component';
import { OrdersApi } from '../../api/orders.api';
import { Order } from '../../models/order';
import { PagedResponse } from '../../models/pagination';

describe('RecentOrdersComponent', () => {
  let fixture: ComponentFixture<RecentOrdersComponent>;
  let component: RecentOrdersComponent;
  let mockOrdersApi: { list: ReturnType<typeof vi.fn> };

  const mockPagedOrders: PagedResponse<Order> = {
    content: [
      {
        id: 'ord-1001',
        orderNumber: 'ORD-2026-1001',
        customerName: 'Sokha Chan',
        customerPhone: '+855 12 345 678',
        deliveryAddress: '#123 St 51, Phnom Penh',
        totalAmount: 45.0,
        status: 'PAID',
        items: [],
        createdAt: '2026-11-07T10:00:00Z',
        updatedAt: '2026-11-07T10:00:00Z',
      },
      {
        id: 'ord-1002',
        orderNumber: 'ORD-2026-1002',
        customerName: 'Bopha Vorn',
        customerPhone: '+855 12 987 654',
        deliveryAddress: '#45 St 214, Phnom Penh',
        totalAmount: 89.5,
        status: 'DISPATCHED',
        items: [],
        createdAt: '2026-11-07T11:15:00Z',
        updatedAt: '2026-11-07T11:15:00Z',
      },
    ],
    number: 0,
    size: 5,
    totalElements: 2,
    totalPages: 1,
  };

  beforeEach(async () => {
    mockOrdersApi = {
      list: vi.fn().mockResolvedValue(mockPagedOrders),
    };

    await TestBed.configureTestingModule({
      imports: [RecentOrdersComponent],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient({
          defaultOptions: { queries: { retry: false } },
        })),
        { provide: OrdersApi, useValue: mockOrdersApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RecentOrdersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('calls ordersApi.list with size 5 on init', () => {
    expect(mockOrdersApi.list).toHaveBeenCalledWith({ page: 0, size: 5 });
  });

  it('renders order rows with order number and total amount', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('ORD-2026-1001');
    expect(el.textContent).toContain('Sokha Chan');
    expect(el.textContent).toContain('$45.00');

    expect(el.textContent).toContain('ORD-2026-1002');
    expect(el.textContent).toContain('Bopha Vorn');
    expect(el.textContent).toContain('$89.50');
  });

  it('contains view all link targeting /orders', () => {
    const link = fixture.nativeElement.querySelector('[data-testid="view-all-orders-link"]');
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/orders');
  });
});
