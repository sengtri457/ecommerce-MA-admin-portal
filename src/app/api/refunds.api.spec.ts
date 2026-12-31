import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../environments/environment';
import {
  AdminRefund,
  canApproveRefund,
  canCompleteRefund,
  canRejectRefund,
  defaultRestockForOrderStatus,
} from '../models/refund';
import { RefundsApi } from './refunds.api';

describe('RefundsApi', () => {
  let service: RefundsApi;
  let httpMock: HttpTestingController;

  const mockRefund: AdminRefund = {
    refundId: 'ref-1001',
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    paymentTransactionId: 'pay-1001',
    customerId: 'cust-1001',
    status: 'REQUESTED',
    orderStatus: 'PAID',
    paymentStatus: 'PAID',
    amount: 48.5,
    currency: 'USD',
    reason: 'Ordered wrong size',
    customerRefundAccount: 'bopha@aba',
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    payoutReference: null,
    restockInventory: false,
    restockedAt: null,
    completedAt: null,
    createdAt: '2026-11-08T08:00:00Z',
    updatedAt: '2026-11-08T08:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [RefundsApi, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(RefundsApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() sends verified filter params and normalizes 1-based PaginationResponse to 0-based PagedResponse', async () => {
    const promise = service.list({
      status: 'REQUESTED',
      orderId: 'ord-1001',
      customerId: 'cust-1001',
      orderNumber: 'ORD-2026',
      page: 1,
      size: 20,
      sort: 'createdAt,desc',
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/admin/refunds` &&
        r.params.get('status') === 'REQUESTED' &&
        r.params.get('orderId') === 'ord-1001' &&
        r.params.get('customerId') === 'cust-1001' &&
        r.params.get('orderNumber') === 'ORD-2026' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '20' &&
        r.params.get('sort') === 'createdAt,desc',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      statusCode: 200,
      message: 'Refund requests retrieved successfully',
      timestamp: '2026-11-08T08:05:00Z',
      page: 2,
      size: 20,
      totalElements: 22,
      totalPages: 2,
      first: false,
      last: true,
      empty: false,
      hasNext: false,
      hasPrevious: true,
      payload: [mockRefund],
    });

    const res = await promise;
    expect(res.content).toEqual([mockRefund]);
    expect(res.number).toBe(1);
    expect(res.totalElements).toBe(22);
  });

  it('getById() unwraps SuccessResponse<AdminRefund>', async () => {
    const promise = service.getById('ref-1001');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/refunds/ref-1001`);
    expect(req.request.method).toBe('GET');
    req.flush({
      statusCode: 200,
      message: 'Refund request retrieved successfully',
      timestamp: '2026-11-08T08:05:00Z',
      payload: mockRefund,
    });

    const res = await promise;
    expect(res.refundId).toBe('ref-1001');
    expect(res.reason).toBe('Ordered wrong size');
  });

  it('approve() posts optional trimmed note to /admin/refunds/{id}/approve', async () => {
    const approved: AdminRefund = { ...mockRefund, status: 'APPROVED', reviewNote: 'Verified' };
    const promise = service.approve('ref-1001', { note: '  Verified  ' });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/refunds/ref-1001/approve`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ note: 'Verified' });
    req.flush({
      statusCode: 200,
      message: 'Refund request approved',
      timestamp: '2026-11-08T08:10:00Z',
      payload: approved,
    });

    const res = await promise;
    expect(res.status).toBe('APPROVED');
  });

  it('reject() posts required trimmed note to /admin/refunds/{id}/reject', async () => {
    const rejected: AdminRefund = { ...mockRefund, status: 'REJECTED', reviewNote: 'Outside policy' };
    const promise = service.reject('ref-1001', { note: ' Outside policy ' });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/refunds/ref-1001/reject`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ note: 'Outside policy' });
    req.flush({
      statusCode: 200,
      message: 'Refund request rejected',
      timestamp: '2026-11-08T08:10:00Z',
      payload: rejected,
    });

    const res = await promise;
    expect(res.status).toBe('REJECTED');
  });

  it('complete() posts payoutReference, restockInventory, and optional note to /admin/refunds/{id}/complete', async () => {
    const completed: AdminRefund = {
      ...mockRefund,
      status: 'COMPLETED',
      orderStatus: 'REFUNDED',
      paymentStatus: 'REFUNDED',
      payoutReference: 'ABA-TX-001',
      restockInventory: true,
    };
    const promise = service.complete('ref-1001', {
      payoutReference: ' ABA-TX-001 ',
      restockInventory: true,
      note: ' Paid via ABA ',
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/admin/refunds/ref-1001/complete`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      payoutReference: 'ABA-TX-001',
      restockInventory: true,
      note: 'Paid via ABA',
    });
    req.flush({
      statusCode: 200,
      message: 'Refund completed',
      timestamp: '2026-11-08T08:15:00Z',
      payload: completed,
    });

    const res = await promise;
    expect(res.status).toBe('COMPLETED');
    expect(res.payoutReference).toBe('ABA-TX-001');
  });

  it('evaluates refund action eligibility and unshipped restock defaults accurately', () => {
    expect(canApproveRefund('REQUESTED')).toBe(true);
    expect(canApproveRefund('APPROVED')).toBe(false);
    expect(canRejectRefund('REQUESTED')).toBe(true);
    expect(canRejectRefund('APPROVED')).toBe(true);
    expect(canRejectRefund('COMPLETED')).toBe(false);
    expect(canCompleteRefund('APPROVED')).toBe(true);
    expect(canCompleteRefund('REQUESTED')).toBe(false);

    expect(defaultRestockForOrderStatus('PAID')).toBe(true);
    expect(defaultRestockForOrderStatus('PROCESSING')).toBe(true);
    expect(defaultRestockForOrderStatus('READY_FOR_PICKUP')).toBe(true);
    expect(defaultRestockForOrderStatus('DELIVERED')).toBe(false);
  });
});
