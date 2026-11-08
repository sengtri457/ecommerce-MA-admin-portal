import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrdersPage } from './orders.page';
import { OrdersApi } from '../../api/orders.api';
import { Order } from '../../models/order';

describe('OrdersPage', () => {
  let fixture: ComponentFixture<OrdersPage>;
  let component: OrdersPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    transition: ReturnType<typeof vi.fn>;
    getCourierSuggestions: ReturnType<typeof vi.fn>;
    assignCourier: ReturnType<typeof vi.fn>;
  };

  const mockOrders: Order[] = [
    {
      id: 'ord-1001',
      orderNumber: 'ORD-2026-1001',
      customerName: 'Bopha Vorn',
      customerPhone: '+855 12 887 766',
      deliveryAddress: '#45 St 214, Daun Penh, Phnom Penh',
      totalAmount: 48.5,
      status: 'PAYMENT_PENDING',
      items: [
        {
          id: 'item-1',
          orderId: 'ord-1001',
          variantId: 'var-101',
          productTitle: 'Classic Cotton Oversized Tee',
          colorName: 'Pure White',
          size: 'M',
          quantity: 2,
          unitPrice: 18.0,
        },
      ],
      createdAt: '2026-11-07T12:30:00Z',
      updatedAt: '2026-11-07T12:30:00Z',
    },
  ];

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: mockOrders,
        totalElements: 1,
        totalPages: 1,
        size: 50,
        number: 0,
      }),
      transition: vi.fn().mockResolvedValue(mockOrders[0]),
      getCourierSuggestions: vi.fn().mockResolvedValue([]),
      assignCourier: vi.fn().mockResolvedValue(mockOrders[0]),
    };

    TestBed.configureTestingModule({
      imports: [OrdersPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: OrdersApi, useValue: mockApi },
      ],
    });

    fixture = TestBed.createComponent(OrdersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and status filter tabs', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Orders');

    const tabs = el.querySelectorAll('nav button');
    expect(tabs.length).toBe(10); // ALL + 9 statuses
  });

  it('calls api.list on initialization', () => {
    expect(mockApi.list).toHaveBeenCalled();
  });

  it('updates selectedStatus when a tab is clicked', () => {
    component.onStatusTabSelected('PAID');
    expect(component['selectedStatus']()).toBe('PAID');
  });

  it('opens order details drawer when an order is selected', () => {
    expect(component['selectedOrder']()).toBeNull();

    component.onOrderSelect(mockOrders[0]);
    fixture.detectChanges();

    expect(component['selectedOrder']()).toEqual(mockOrders[0]);
    const drawerTitle = fixture.nativeElement.querySelector('#drawer-title');
    expect(drawerTitle.textContent).toContain('ORD-2026-1001');

    component.closeDrawer();
    fixture.detectChanges();
    expect(component['selectedOrder']()).toBeNull();
  });
});
