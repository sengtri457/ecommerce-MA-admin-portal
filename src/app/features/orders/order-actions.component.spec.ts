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

  it('reconciles BAKONG_KHQR payment on PAYMENT_PENDING and invalidates caches', async () => {
    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING', 'BAKONG_KHQR'));
    fixture.detectChanges();

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="reconcile-payment-btn"]')).toBeTruthy();

    await component.reconcilePayment();

    expect(mockApi.reconcilePayment).toHaveBeenCalledWith('ord-1001');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['orders', 'ord-1001'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'analytics'] });
    expect(mockToast.success).toHaveBeenCalled();
  });

  it('shows clear 503 unavailability notice when Bakong reconciliation is unconfigured', async () => {
    mockApi.reconcilePayment.mockRejectedValueOnce(
      new ApiError({
        status: 503,
        code: 'PAYMENT_PROVIDER_ERROR',
        message: 'Bakong token missing',
      }),
    );

    fixture.componentRef.setInput('order', createOrder('PAYMENT_PENDING', 'BAKONG_KHQR'));
    fixture.detectChanges();

    await component.reconcilePayment();
    fixture.detectChanges();

    const errEl = fixture.nativeElement.querySelector('[data-testid="order-action-error"]');
    expect(errEl?.textContent).toContain('BAKONG_API_TOKEN');
    expect(mockToast.error).toHaveBeenCalledWith(expect.stringContaining('503'));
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

  it('dispatches READY_FOR_PICKUP directly via POST /dispatch without any courier picker modal', async () => {
    fixture.componentRef.setInput('order', createOrder('READY_FOR_PICKUP', 'BAKONG_KHQR'));
    component.actionNote.set('Dispatched via express');
    fixture.detectChanges();

    const dispatchBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector(
      '[data-testid="order-action-DISPATCHED"]',
    );
    expect(dispatchBtn?.textContent).toContain('Dispatch Order');

    await component.executeTransition('DISPATCHED');

    expect(mockApi.transition).toHaveBeenCalledWith(
      'ord-1001',
      'DISPATCHED',
      'Dispatched via express',
    );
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

  it('shows COD settlement hint on OUT_FOR_DELIVERY and renders terminal badges with no buttons', () => {
    fixture.componentRef.setInput('order', createOrder('OUT_FOR_DELIVERY', 'CASH_ON_DELIVERY'));
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="cod-delivery-settlement-note"]'),
    ).toBeTruthy();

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
