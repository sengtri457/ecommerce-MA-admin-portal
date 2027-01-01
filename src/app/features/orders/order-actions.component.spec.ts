import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrdersApi } from '../../api/orders.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminPaymentDetail, OrderDetail, OrderStatus } from '../../models/order';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { OrderActionsComponent } from './order-actions.component';

describe('OrderActionsComponent', () => {
  let fixture: ComponentFixture<OrderActionsComponent>;
  let component: OrderActionsComponent;
  let queryClient: QueryClient;

  let mockApi: {
    transition: ReturnType<typeof vi.fn>;
    markDelivered: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    reconcilePayment: ReturnType<typeof vi.fn>;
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

  const createOrder = (
    status: OrderStatus,
    paymentMethod: 'BAKONG_KHQR' | 'CASH_ON_DELIVERY' = 'BAKONG_KHQR',
  ): OrderDetail => ({
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'cust-1001',
    status,
    paymentMethod,
    currency: 'USD',
    subtotal: 45,
    shippingFee: 3.5,
    discountAmount: 0,
    totalAmount: 48.5,
    items: [],
    statusHistory: [],
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:30:00Z',
  });

  beforeEach(() => {
    mockApi = {
      transition: vi.fn().mockImplementation(async (_id: string, to: OrderStatus) =>
        createOrder(to),
      ),
      markDelivered: vi.fn().mockImplementation(async () => createOrder('DELIVERED')),
      getById: vi.fn(),
      reconcilePayment: vi.fn().mockResolvedValue({
        paymentId: 'pay-1',
        orderId: 'ord-1001',
        orderNumber: 'ORD-2026-1001',
        orderStatus: 'PAID',
        paymentStatus: 'PAID',
        provider: 'BAKONG_KHQR',
        amount: 48.5,
        currency: 'USD',
        createdAt: '2026-11-07T12:30:00Z',
        updatedAt: '2026-11-07T12:35:00Z',
      } satisfies AdminPaymentDetail),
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

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    TestBed.configureTestingModule({
      imports: [OrderActionsComponent],
      providers: [
        provideTanStackQuery(queryClient),
        { provide: OrdersApi, useValue: mockApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(OrderActionsComponent);
    component = fixture.componentInstance;
  });

  it('offers Check payment only when a KHQR payment exists, and reports the result', async () => {
    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING', 'BAKONG_KHQR'));
    fixture.detectChanges();
    const button = () =>
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="reconcile-payment-btn"]');
    expect(button()).toBeNull();

    const payment = {
      orderId: 'ord-1001',
      orderStatus: 'PAID',
      paymentStatus: 'PAID',
      provider: 'BAKONG_KHQR',
    } as AdminPaymentDetail;
    fixture.componentRef.setInput('payment', payment);
    fixture.detectChanges();
    expect(button()).toBeTruthy();

    await component.reconcilePayment();
    expect(mockToast.success).toHaveBeenCalledWith('Payment confirmed');

    mockApi.reconcilePayment.mockResolvedValueOnce({ ...payment, paymentStatus: 'PENDING' });
    await component.reconcilePayment();
    expect(mockToast.info).toHaveBeenCalledWith('No payment found yet');

    mockApi.reconcilePayment.mockRejectedValueOnce(
      new ApiError({ status: 503, code: 'PAYMENT_PROVIDER_ERROR', message: 'Bakong token missing' }),
    );
    await component.reconcilePayment();
    expect(mockToast.error).toHaveBeenCalledWith('Bakong token missing');

    fixture.componentRef.setInput('order', createOrder('PROCESSING', 'CASH_ON_DELIVERY'));
    fixture.detectChanges();
    expect(button()).toBeNull();
  });

  it('blocks pre-delivery refund button on CASH_ON_DELIVERY orders and permits refund after DELIVERED', () => {
    for (const status of ['PAID', 'PROCESSING', 'READY_FOR_PICKUP'] as OrderStatus[]) {
      fixture.componentRef.setInput('order', createOrder(status, 'CASH_ON_DELIVERY'));
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[data-testid="order-action-REFUNDED"]')).toBeNull();
      expect(el.querySelector('[data-testid="cod-refund-policy-note"]')).toBeTruthy();
    }

    fixture.componentRef.setInput('order', createOrder('DELIVERED', 'CASH_ON_DELIVERY'));
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="order-action-REFUNDED"]'),
    ).toBeTruthy();
  });

  it('asks about the cash before marking a cash order delivered', async () => {
    const order = createOrder('READY_FOR_PICKUP', 'CASH_ON_DELIVERY');
    mockApi.getById.mockResolvedValue(order);
    fixture.componentRef.setInput('order', order);
    fixture.detectChanges();

    mockConfirmDialog.open.mockResolvedValueOnce(false);
    await component.markDelivered();
    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Did you collect $48.50 in cash?' }),
    );
    expect(mockApi.markDelivered).not.toHaveBeenCalled();

    await component.markDelivered();
    expect(mockApi.markDelivered).toHaveBeenCalled();

    // Paid by KHQR in the meantime: no cash question.
    mockConfirmDialog.open.mockClear();
    mockApi.getById.mockResolvedValue(createOrder('READY_FOR_PICKUP', 'BAKONG_KHQR'));
    await component.markDelivered();
    expect(mockConfirmDialog.open).not.toHaveBeenCalled();
  });

  it('requires ConfirmDialog confirmation for Cancel and Refund and forwards optional admin note', async () => {
    fixture.componentRef.setInput('order', createOrder('PAID', 'BAKONG_KHQR'));
    component.actionNote.set('Customer cancelled before packing');
    fixture.detectChanges();

    await component.onDangerousAction({
      label: 'Cancel Order',
      to: 'CANCELLED',
      danger: true,
    });

    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Cancel Order', danger: true }),
    );
    expect(mockApi.transition).toHaveBeenCalledWith(
      'ord-1001',
      'CANCELLED',
      'Customer cancelled before packing',
    );

    mockApi.transition.mockClear();
    mockConfirmDialog.open.mockResolvedValueOnce(false);

    await component.onDangerousAction({
      label: 'Issue Refund',
      to: 'REFUNDED',
      danger: true,
    });

    expect(mockApi.transition).not.toHaveBeenCalled();
  });

  it('surfaces 409 Conflict error inline and via toast when backend rejects transition', async () => {
    mockApi.transition.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'CONFLICT',
        message: 'Cash on Delivery orders cannot be refunded before delivery.',
      }),
    );

    fixture.componentRef.setInput('order', createOrder('PROCESSING', 'BAKONG_KHQR'));
    fixture.detectChanges();

    await component.executeTransition('REFUNDED');
    fixture.detectChanges();

    const errEl = fixture.nativeElement.querySelector('[data-testid="order-action-error"]');
    expect(errEl?.textContent).toContain('cannot be refunded before delivery');
    expect(mockToast.error).toHaveBeenCalled();
  });

  it('renders terminal badges with no buttons', () => {
    fixture.componentRef.setInput('order', createOrder('CANCELLED'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Order Cancelled');
    expect(fixture.nativeElement.querySelectorAll('button').length).toBe(0);

    fixture.componentRef.setInput('order', createOrder('REFUNDED'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Order Refunded');
    expect(fixture.nativeElement.querySelectorAll('button').length).toBe(0);
  });
});
