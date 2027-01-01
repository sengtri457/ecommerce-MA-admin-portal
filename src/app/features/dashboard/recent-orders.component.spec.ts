import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RecentOrdersComponent } from './recent-orders.component';
import { OrdersApi } from '../../api/orders.api';
import { PagedResponse } from '../../models/pagination';

describe('RecentOrdersComponent', () => {
  let fixture: ComponentFixture<RecentOrdersComponent>;
  let component: RecentOrdersComponent;
  let mockOrdersApi: { list: ReturnType<typeof vi.fn> };

  const mockOrderSummaries: PagedResponse<any> = {
    content: [
      {
        orderId: 'ord-uuid-1001',
        orderNumber: 'ORD-2026-1001',
        customerId: 'cust-1',
        status: 'PAID',
        itemCount: 2,
        totalAmount: 45.0,
        currency: 'USD',
        paymentMethod: 'BAKONG_KHQR',
        createdAt: '2026-11-07T10:00:00Z',
        updatedAt: '2026-11-07T10:00:00Z',
      },
      {
        orderId: 'ord-uuid-1002',
        orderNumber: 'ORD-2026-1002',
        customerId: 'cust-2',
        status: 'PROCESSING',
        itemCount: 1,
        totalAmount: 89.5,
        currency: 'USD',
        paymentMethod: 'CASH_ON_DELIVERY',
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
      list: vi.fn().mockResolvedValue(mockOrderSummaries),
    };

    await TestBed.configureTestingModule({
      imports: [RecentOrdersComponent],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: OrdersApi, useValue: mockOrdersApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RecentOrdersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('calls ordersApi.list with page 0, size 5, and sort createdAt,desc', () => {
    expect(mockOrdersApi.list).toHaveBeenCalledWith({
      page: 0,
      size: 5,
      sort: 'createdAt,desc',
    });
  });

  it('renders verified OrderSummary fields and links each row to /orders?orderId=...', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('ORD-2026-1001');
    expect(el.textContent).toContain('2 items');
    expect(el.textContent).toContain('Bakong KHQR');
    expect(el.textContent).toContain('$45.00');

    expect(el.textContent).toContain('ORD-2026-1002');
    expect(el.textContent).toContain('1 item');
    expect(el.textContent).toContain('Cash on delivery');
    expect(el.textContent).toContain('$89.50');

    const link = el.querySelector('[data-testid="view-order-link-ord-uuid-1001"]');
    expect(link?.getAttribute('href')).toBe('/orders?orderId=ord-uuid-1001');
  });

  it('renders empty and error states cleanly', async () => {
    mockOrdersApi.list.mockResolvedValueOnce({
      content: [],
      number: 0,
      size: 5,
      totalElements: 0,
      totalPages: 0,
    });
    await component.ordersQuery.refetch();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="recent-orders-empty"]')).toBeTruthy();

    mockOrdersApi.list.mockRejectedValueOnce(new Error('Network error'));
    await component.ordersQuery.refetch();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="recent-orders-error"]')).toBeTruthy();
  });

  it('contains view all link targeting /orders', () => {
    const link = fixture.nativeElement.querySelector('[data-testid="view-all-orders-link"]');
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/orders');
  });
});
