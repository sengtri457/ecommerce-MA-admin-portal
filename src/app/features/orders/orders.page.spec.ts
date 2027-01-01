import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { BehaviorSubject } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsApi } from '../../api/analytics.api';
import { OrdersApi } from '../../api/orders.api';
import { PaymentsApi } from '../../api/payments.api';
import { AdminSalesAnalytics } from '../../models/analytics';
import { OrderDetail, OrderSummary } from '../../models/order';
import { OrdersPage } from './orders.page';

describe('OrdersPage', () => {
  let fixture: ComponentFixture<OrdersPage>;
  let component: OrdersPage;
  let queryParams$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  let mockOrdersApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    transition: ReturnType<typeof vi.fn>;
    reconcilePayment: ReturnType<typeof vi.fn>;
  };
  let mockAnalyticsApi: {
    getSalesAnalytics: ReturnType<typeof vi.fn>;
  };

  const mockSummary: OrderSummary = {
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'cust-1001',
    status: 'PAID',
    itemCount: 2,
    totalAmount: 48.5,
    currency: 'USD',
    paymentMethod: 'BAKONG_KHQR',
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:35:00Z',
  };

  const mockDetail: OrderDetail = {
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'cust-1001',
    status: 'PAID',
    paymentMethod: 'BAKONG_KHQR',
    currency: 'USD',
    paymentTransactionId: 'KHQR-TX-991',
    subtotal: 45,
    shippingFee: 3.5,
    discountAmount: 5,
    totalAmount: 43.5,
    shippingAddress: {
      recipientName: 'Bopha Vorn',
      recipientPhone: '+855 12 887 766',
      street: '#45 St 214, Daun Penh',
      city: 'Phnom Penh',
      country: 'Cambodia',
    },
    items: [
      {
        variantId: 'var-101',
        productId: 101,
        sku: 'TEE-WHT-M',
        title: 'Classic Cotton Oversized Tee',
        brand: 'MA Atelier',
        colorName: 'Pure White',
        size: 'M',
        unitPrice: 22.5,
        quantity: 2,
        lineTotal: 45,
      },
    ],
    statusHistory: [
      {
        id: 'hist-1',
        fromStatus: 'PAYMENT_PENDING',
        toStatus: 'PAID',
        note: 'Reconciled with Bakong',
        changedAt: '2026-11-07T12:35:00Z',
      },
    ],
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:35:00Z',
  };

  const mockAnalytics: AdminSalesAnalytics = {
    from: '2026-09-30',
    to: '2026-12-29',
    timezone: 'Asia/Phnom_Penh',
    grossSales: 1200,
    completedRefundAmount: 0,
    netSales: 1200,
    totalOrders: 14,
    paidOrders: 10,
    cancelledOrders: 2,
    refundedOrders: 1,
    averageOrderValue: 120,
    orderStatusCounts: {
      PAYMENT_PENDING: 1,
      PAID: 4,
      PROCESSING: 3,
      READY_FOR_PICKUP: 2,
      DISPATCHED: 1,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 2,
      REFUNDED: 1,
    },
    dailySales: [],
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  function createComponent(initialParams: Record<string, string> = {}): void {
    queryParams$ = new BehaviorSubject(convertToParamMap(initialParams));

    TestBed.configureTestingModule({
      imports: [OrdersPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: OrdersApi, useValue: mockOrdersApi },
        { provide: PaymentsApi, useValue: { get: vi.fn().mockResolvedValue(null) } },
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParams$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap(initialParams) },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(OrdersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockOrdersApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockSummary],
        totalElements: 25,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(mockDetail),
      transition: vi.fn().mockResolvedValue(mockDetail),
      reconcilePayment: vi.fn(),
    };

    mockAnalyticsApi = {
      getSalesAnalytics: vi.fn().mockResolvedValue(mockAnalytics),
    };
  });

  it('renders 10 status tabs with 365-day counts and OrderSummary table rows', async () => {
    createComponent();
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Orders');
    expect(el.querySelectorAll('nav button').length).toBe(10);
    expect(el.querySelector('[data-testid="orders-counts-scope"]')?.textContent).toContain('365 days');
    expect(el.querySelector('[data-testid="order-status-tab-ALL"]')?.textContent).toContain('14');
    expect(el.querySelector('[data-testid="order-status-tab-PAID"]')?.textContent).toContain('4');

    const row = el.querySelector('[data-testid="order-row-ord-1001"]');
    expect(row?.textContent).toContain('ORD-2026-1001');
    expect(row?.textContent).toContain('Bakong KHQR');
    expect(row?.textContent).toContain('2 items');
    expect(row?.textContent).toContain('$48.50');
  });

  it('supports status filter tabs, date filters, and server-side pagination', async () => {
    createComponent();
    await flush();

    component.nextPage();
    await flush();
    expect(mockOrdersApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, size: 20, sort: 'createdAt,desc' }),
      expect.any(AbortSignal),
    );

    component.onStatusTabSelected('PROCESSING');
    await flush();
    expect(component.pageIndex()).toBe(0);
    expect(mockOrdersApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'PROCESSING', page: 0 }),
      expect.any(AbortSignal),
    );

    component.onCreatedFromChange('2026-11-01');
    component.onCreatedToChange('2026-11-30');
    await flush();
    expect(mockOrdersApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        createdFrom: '2026-11-01T00:00:00Z',
        createdTo: '2026-11-30T23:59:59.999Z',
      }),
      expect.any(AbortSignal),
    );
  });

  it('fetches OrderDetail via getById when opening drawer and renders real totals, address, items, and status history', async () => {
    createComponent();
    await flush();

    component.onOrderSelect(mockSummary);
    await flush();

    expect(mockOrdersApi.getById).toHaveBeenCalledWith('ord-1001', expect.any(AbortSignal));

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#drawer-title')?.textContent).toContain('ORD-2026-1001');
    expect(el.querySelector('[data-testid="order-detail-shipping"]')?.textContent).toContain('Bopha Vorn');
    expect(el.querySelector('[data-testid="order-detail-items"]')?.textContent).toContain('Classic Cotton Oversized Tee');

    const totalsText = el.querySelector('[data-testid="order-detail-totals"]')?.textContent ?? '';
    expect(totalsText).toContain('Bakong KHQR');
    expect(totalsText).toContain('$45.00');
    expect(totalsText).toContain('-$5.00');
    expect(totalsText).toContain('$3.50');
    expect(totalsText).toContain('$43.50');
    expect(totalsText).not.toContain('FREE');
    expect(totalsText).not.toContain('Standard Direct Payment');

    const historyText = el.querySelector('[data-testid="order-detail-history"]')?.textContent ?? '';
    expect(historyText).toContain('PAYMENT_PENDING');
    expect(historyText).toContain('Reconciled with Bakong');

    component.closeDrawer();
    fixture.detectChanges();
    expect(el.querySelector('#drawer-title')).toBeNull();
  });

  it('honors customerId and orderId route query parameters', async () => {
    createComponent({ customerId: 'cust-999', orderId: 'ord-1001' });
    await flush();

    expect(mockOrdersApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'cust-999' }),
      expect.any(AbortSignal),
    );
    expect(mockOrdersApi.getById).toHaveBeenCalledWith('ord-1001', expect.any(AbortSignal));

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="orders-customer-filter-banner"]')?.textContent).toContain(
      'cust-999',
    );
  });

  it('renders error and empty states cleanly', async () => {
    mockOrdersApi.list.mockRejectedValueOnce(new Error('Orders service down'));
    createComponent();
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="orders-error"]')?.textContent).toContain(
      'Orders service down',
    );

    mockOrdersApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    component.onStatusTabSelected('CANCELLED');
    await flush();
    expect(el.querySelector('[data-testid="orders-empty"]')).toBeTruthy();
  });
});
