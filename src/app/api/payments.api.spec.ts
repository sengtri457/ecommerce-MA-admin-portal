import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import {
  AdminPaymentDetail,
  AdminPaymentSummary,
  canReconcilePayment,
  formatPaymentAmount,
  formatPaymentProvider,
  paymentHeadline,
  formatRedactedMetadata,
} from '../models/payment';
import { PaymentsApi } from './payments.api';

describe('PaymentsApi', () => {
  let service: PaymentsApi;
  let httpMock: HttpTestingController;

  const mockSummary: AdminPaymentSummary = {
    paymentId: 'pay-1001',
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    orderStatus: 'PAYMENT_PENDING',
    paymentStatus: 'PENDING',
    provider: 'BAKONG_KHQR',
    amount: 48.5,
    currency: 'USD',
    md5: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4',
    providerTransactionId: null,
    expiresAt: '2026-11-07T12:45:00Z',
    verifiedAt: null,
    failedAt: null,
    createdAt: '2026-11-07T12:30:00Z',
  };

  const mockDetail: AdminPaymentDetail = {
    ...mockSummary,
    orderStatus: 'PAID',
    paymentStatus: 'PAID',
    exchangeRate: 4100,
    merchantAccountId: 'ma_atelier@aclb',
    billNumber: 'ORD-2026-1001',
    providerTransactionId: 'BK-TX-9988',
    verifiedAt: '2026-11-07T12:35:00Z',
    failureReason: null,
    redactedProviderMetadata: '{"responseCode":0,"amount":48.5}',
    updatedAt: '2026-11-07T12:35:00Z',
    statusHistory: [
      {
        id: 'phist-1',
        fromStatus: 'PENDING',
        toStatus: 'PAID',
        source: 'ADMIN_RECONCILE',
        note: 'Verified via Bakong check_transaction_by_md5',
        changedAt: '2026-11-07T12:35:00Z',
      },
    ],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PaymentsApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PaymentsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends verified filter params and normalizes 1-based PaginationResponse to 0-based PagedResponse', async () => {
    const promise = service.list({
      status: 'PENDING',
      orderId: 'ord-1001',
      orderNumber: 'ORD-2026',
      currency: 'USD',
      createdFrom: '2026-11-01T00:00:00Z',
      createdTo: '2026-11-30T23:59:59.999Z',
      page: 1,
      size: 20,
      sort: 'createdAt,desc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/payments` &&
        r.params.get('status') === 'PENDING' &&
        r.params.get('orderId') === 'ord-1001' &&
        r.params.get('orderNumber') === 'ORD-2026' &&
        r.params.get('currency') === 'USD' &&
        r.params.get('createdFrom') === '2026-11-01T00:00:00Z' &&
        r.params.get('createdTo') === '2026-11-30T23:59:59.999Z' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '20' &&
        r.params.get('sort') === 'createdAt,desc',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Payments retrieved successfully',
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

  it('list() omits ALL status and ALL currency query parameters', async () => {
    const promise = service.list({
      status: 'ALL',
      currency: 'ALL',
      page: 0,
      size: 20,
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/payments` &&
        !r.params.has('status') &&
        !r.params.has('currency'),
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Payments retrieved successfully',
      timestamp: '2026-11-07T12:35:00Z',
      page: 1,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
      empty: true,
      hasNext: false,
      hasPrevious: false,
      payload: [],
    });

    const res = await promise;
    expect(res.content).toEqual([]);
    expect(res.number).toBe(0);
  });

  it('getByOrderId() calls GET /admin/payments/{orderId} and unwraps AdminPaymentDetail', async () => {
    const promise = service.getByOrderId('ord-1001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/payments/ord-1001`);
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Payment details retrieved successfully',
      timestamp: '2026-11-07T12:35:00Z',
      payload: mockDetail,
    });

    const res = await promise;
    expect(res.paymentId).toBe('pay-1001');
    expect(res.merchantAccountId).toBe('ma_atelier@aclb');
    expect(res.statusHistory?.[0]?.source).toBe('ADMIN_RECONCILE');
  });

  it('reconcile() calls POST /admin/payments/{orderId}/reconcile with null body and unwraps AdminPaymentDetail', async () => {
    const promise = service.reconcile('ord-1001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/payments/ord-1001/reconcile`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush({
      statusCode: 200,
      message: 'Payment reconciled successfully',
      timestamp: '2026-11-07T12:35:00Z',
      payload: mockDetail,
    });

    const res = await promise;
    expect(res.paymentStatus).toBe('PAID');
    expect(res.providerTransactionId).toBe('BK-TX-9988');
  });

  describe('payment model helpers', () => {
    it('enforces Bakong reconciliation eligibility rules', () => {
      expect(
        canReconcilePayment({
          provider: 'BAKONG_KHQR',
          paymentStatus: 'PENDING',
          orderStatus: 'PAYMENT_PENDING',
        }),
      ).toBe(true);

      expect(
        canReconcilePayment({
          provider: 'BAKONG_KHQR',
          paymentStatus: 'EXPIRED',
          orderStatus: 'CANCELLED',
        }),
      ).toBe(true);

      expect(
        canReconcilePayment({
          provider: 'BAKONG_KHQR',
          paymentStatus: 'PAID',
          orderStatus: 'PAID',
        }),
      ).toBe(false);

      expect(
        canReconcilePayment({
          provider: 'CASH_ON_DELIVERY',
          paymentStatus: 'PENDING',
          orderStatus: 'PROCESSING',
        }),
      ).toBe(false);

      expect(
        canReconcilePayment({
          provider: 'BAKONG_KHQR',
          paymentStatus: 'FAILED',
          orderStatus: 'PROCESSING',
        }),
      ).toBe(false);
    });

    it('formats USD/KHR amounts, providers, and redacted metadata cleanly', () => {
      expect(formatPaymentAmount(48.5, 'USD')).toBe('$48.50');
      expect(formatPaymentAmount(198850, 'KHR')).toBe('198,850 KHR');
      expect(formatPaymentProvider('BAKONG_KHQR')).toBe('Bakong KHQR');
      const cash = { status: 'PROCESSING', paymentMethod: 'CASH_ON_DELIVERY' } as const;
      expect(paymentHeadline(cash, null)).toBe('Cash due on delivery');
      expect(paymentHeadline(cash, { paymentStatus: 'PAID' })).toBe('Cash collected');
      expect(paymentHeadline({ ...cash, status: 'CANCELLED' }, null)).toBe('No cash due');
      expect(paymentHeadline({ status: 'PAYMENT_PENDING', paymentMethod: 'BAKONG_KHQR' }, null)).toBe(
        'Customer has not started payment.',
      );
      expect(formatPaymentProvider('CASH_ON_DELIVERY')).toBe('Cash on delivery');
      expect(formatRedactedMetadata('{"ok":true}')).toBe('{\n  "ok": true\n}');
      expect(formatRedactedMetadata('plain-note')).toBe('plain-note');
      expect(formatRedactedMetadata('   ')).toBeNull();
    });
  });
});
