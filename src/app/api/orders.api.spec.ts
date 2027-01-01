import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import {
  AdminPaymentDetail,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  getAllowedOrderTransitions,
  getPaymentWarnings,
} from '../models/order';
import { OrdersApi } from './orders.api';

describe('OrdersApi', () => {
  let service: OrdersApi;
  let httpMock: HttpTestingController;

  const mockSummary: OrderSummary = {
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'cust-1001',
    status: 'PAYMENT_PENDING',
    itemCount: 2,
    totalAmount: 48.5,
    currency: 'USD',
    paymentMethod: 'BAKONG_KHQR',
    estimatedShipDate: '2026-11-10',
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:30:00Z',
  };

  const mockDetail: OrderDetail = {
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    customerId: 'cust-1001',
    courierId: null,
    status: 'PAID',
    paymentMethod: 'BAKONG_KHQR',
    currency: 'USD',
    exchangeRate: 4100,
    paymentTransactionId: 'KHQR-TX-991',
    subtotal: 45,
    shippingFee: 3.5,
    discountAmount: 0,
    totalAmount: 48.5,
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
        title: 'Classic Cotton Tee',
        brand: 'MA Atelier',
        colorName: 'White',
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
        note: 'Verified via Bakong KHQR',
        changedAt: '2026-11-07T12:35:00Z',
      },
    ],
    createdAt: '2026-11-07T12:30:00Z',
    updatedAt: '2026-11-07T12:35:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [OrdersApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(OrdersApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends verified backend filter params and normalizes 1-based PaginationResponse to 0-based PagedResponse', async () => {
    const promise = service.list({
      status: 'PAYMENT_PENDING',
      customerId: 'cust-1001',
      orderNumber: 'ORD-2026',
      createdFrom: '2026-11-01T00:00:00Z',
      createdTo: '2026-11-30T23:59:59.999Z',
      page: 1,
      size: 20,
      sort: 'createdAt,desc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/orders` &&
        r.params.get('status') === 'PAYMENT_PENDING' &&
        r.params.get('customerId') === 'cust-1001' &&
        r.params.get('orderNumber') === 'ORD-2026' &&
        r.params.get('createdFrom') === '2026-11-01T00:00:00Z' &&
        r.params.get('createdTo') === '2026-11-30T23:59:59.999Z' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '20' &&
        r.params.get('sort') === 'createdAt,desc',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Orders retrieved successfully',
      timestamp: '2026-11-07T12:35:00Z',
      page: 2,
      size: 20,
      totalElements: 25,
      totalPages: 2,
      first: false,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: true,
      payload: [mockSummary],
    });

    const res = await promise;
    expect(res.content).toEqual([mockSummary]);
    expect(res.number).toBe(1);
    expect(res.totalElements).toBe(25);
    expect(res.totalPages).toBe(2);
  });

  it('getById() unwraps SuccessResponse<OrderDetail>', async () => {
    const promise = service.getById('ord-1001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/orders/ord-1001`);
    expect(req.request.method).toBe('GET');
    req.flush({
      statusCode: 200,
      message: 'Order retrieved successfully',
      timestamp: '2026-11-07T12:35:00Z',
      payload: mockDetail,
    });

    const res = await promise;
    expect(res.orderId).toBe('ord-1001');
    expect(res.items.length).toBe(1);
    expect(res.shippingAddress?.recipientName).toBe('Bopha Vorn');
  });

  it('routes every dedicated transition status to its verified Spring Boot endpoint with optional note', async () => {
    const cases: Array<{ status: OrderStatus; segment: string; note?: string }> = [
      { status: 'PROCESSING', segment: 'process', note: 'Packing started' },
      { status: 'READY_FOR_PICKUP', segment: 'ready-for-pickup' },
      { status: 'DISPATCHED', segment: 'dispatch', note: 'Handed to driver' },
      { status: 'OUT_FOR_DELIVERY', segment: 'out-for-delivery' },
      { status: 'DELIVERED', segment: 'deliver', note: 'Signed at door' },
      { status: 'CANCELLED', segment: 'cancel', note: 'Customer request' },
      { status: 'REFUNDED', segment: 'refund', note: 'Damaged item' },
    ];

    for (const testCase of cases) {
      const promise = service.transition('ord-1001', testCase.status, testCase.note);

      const req = httpMock.expectOne(
        `${environment.apiBaseUrl}/admin/orders/ord-1001/${testCase.segment}`,
      );
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(testCase.note ? { note: testCase.note } : {});

      req.flush({
        statusCode: 200,
        message: 'OK',
        timestamp: '2026-11-07T12:40:00Z',
        payload: { ...mockDetail, status: testCase.status },
      });

      const updated = await promise;
      expect(updated.status).toBe(testCase.status);
    }
  });

  it('markDelivered() runs the remaining steps in order and stops when one fails', async () => {
    const tick = () => new Promise((r) => setTimeout(r));
    const url = (segment: string) => `${environment.apiBaseUrl}/admin/orders/o1/${segment}`;
    const ok = { statusCode: 200, message: 'ok', timestamp: 't', payload: {} };

    const result = service.markDelivered({ orderId: 'o1', status: 'READY_FOR_PICKUP' });
    const rejected = expect(result).rejects.toBeTruthy();
    httpMock.expectOne(url('dispatch')).flush(ok);
    await tick();
    httpMock.expectOne(url('out-for-delivery')).flush({}, { status: 409, statusText: 'Conflict' });
    await rejected;
    httpMock.expectNone(url('deliver'));

    const last = service.markDelivered({ orderId: 'o1', status: 'OUT_FOR_DELIVERY' });
    httpMock.expectOne(url('deliver')).flush(ok);
    await last;
  });

  it('rejects direct transition to PAID and directs callers to reconcilePayment()', async () => {
    await expect(service.transition('ord-1001', 'PAID')).rejects.toThrow(/reconcilePayment/);
  });

  it('reconcilePayment() posts to /admin/payments/{orderId}/reconcile and unwraps AdminPaymentDetail', async () => {
    const mockPayment: AdminPaymentDetail = {
      paymentId: 'pay-1001',
      orderId: 'ord-1001',
      orderNumber: 'ORD-2026-1001',
      orderStatus: 'PAID',
      paymentStatus: 'PAID',
      provider: 'BAKONG_KHQR',
      amount: 48.5,
      currency: 'USD',
      verifiedAt: '2026-11-07T12:35:00Z',
      createdAt: '2026-11-07T12:30:00Z',
      updatedAt: '2026-11-07T12:35:00Z',
    };

    const promise = service.reconcilePayment('ord-1001');

    const req = httpMock.expectOne(
      `${environment.apiBaseUrl}/admin/payments/ord-1001/reconcile`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush({
      statusCode: 200,
      message: 'Payment reconciled successfully',
      timestamp: '2026-11-07T12:35:00Z',
      payload: mockPayment,
    });

    const res = await promise;
    expect(res.paymentStatus).toBe('PAID');
    expect(res.orderStatus).toBe('PAID');
  });

  it('rejects immediately when passed an already-aborted AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(service.list({}, controller.signal)).rejects.toThrow('Request aborted');
  });
});

describe('getAllowedOrderTransitions (COD & KHQR rules)', () => {
  it('never offers REFUNDED for CASH_ON_DELIVERY orders before DELIVERED', () => {
    const preDeliveryStatuses: OrderStatus[] = [
      'PAYMENT_PENDING',
      'PAID',
      'PROCESSING',
      'READY_FOR_PICKUP',
      'DISPATCHED',
      'OUT_FOR_DELIVERY',
    ];

    for (const status of preDeliveryStatuses) {
      const actions = getAllowedOrderTransitions(status, 'CASH_ON_DELIVERY');
      expect(actions.some((a) => a.to === 'REFUNDED')).toBe(false);
    }

    const deliveredActions = getAllowedOrderTransitions('DELIVERED', 'CASH_ON_DELIVERY');
    expect(deliveredActions.some((a) => a.to === 'REFUNDED')).toBe(true);
  });

  it('warns about late KHQR payments, but never because of a note an admin typed', () => {
    const order = (note: string, changedBy: string | null = null, status: OrderStatus = 'PROCESSING') => ({
      status,
      statusHistory: [{ id: 'h', fromStatus: status, toStatus: status, changedAt: 't', note, changedBy }],
    });
    const noCash = 'KHQR payment confirmed after the switch to cash: do not collect cash';
    const twice = 'This order was paid by KHQR and in cash. Must be refunded. KHQR transaction: tx9';
    const cancelled = 'This cancelled order was paid by KHQR. KHQR transaction: tx7';
    const paid = { paymentStatus: 'PAID', providerTransactionId: 'tx7' };

    expect(getPaymentWarnings(order(noCash))[0].text).toBe('Paid by KHQR. Do not collect cash.');
    expect(getPaymentWarnings(order(twice))[0]).toMatchObject({ kind: 'refund', transactionId: 'tx9' });
    expect(getPaymentWarnings(order(twice, 'admin-1'))).toEqual([]);
    expect(getPaymentWarnings(order('', null, 'CANCELLED'), paid)).toHaveLength(1);
    expect(getPaymentWarnings(order(cancelled, null, 'CANCELLED'), paid)).toHaveLength(1);
  });

  it('never offers Cancel on a paid KHQR order', () => {
    for (const status of ['PAID', 'PROCESSING', 'READY_FOR_PICKUP'] as const) {
      const targets = getAllowedOrderTransitions(status, 'BAKONG_KHQR').map((a) => a.to);
      expect(targets).not.toContain('CANCELLED');
      expect(targets).toContain('REFUNDED');
    }
  });

  it('offers KHQR reconciliation on PAYMENT_PENDING and pre-delivery refunds for BAKONG_KHQR orders', () => {
    const pendingActions = getAllowedOrderTransitions('PAYMENT_PENDING', 'BAKONG_KHQR');
    expect(pendingActions.some((a) => a.kind === 'reconcile' && a.to === 'PAID')).toBe(true);

    expect(getAllowedOrderTransitions('PAID', 'BAKONG_KHQR').some((a) => a.to === 'REFUNDED')).toBe(true);
    expect(getAllowedOrderTransitions('PROCESSING', 'BAKONG_KHQR').some((a) => a.to === 'REFUNDED')).toBe(true);
    expect(getAllowedOrderTransitions('READY_FOR_PICKUP', 'BAKONG_KHQR').some((a) => a.to === 'REFUNDED')).toBe(true);
    expect(getAllowedOrderTransitions('DELIVERED', 'BAKONG_KHQR').some((a) => a.to === 'REFUNDED')).toBe(true);
  });
});
