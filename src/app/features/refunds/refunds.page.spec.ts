import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { BehaviorSubject } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsApi } from '../../api/analytics.api';
import { RefundsApi } from '../../api/refunds.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminCommerceSummary } from '../../models/analytics';
import { AdminRefund } from '../../models/refund';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { RefundsPage } from './refunds.page';

describe('RefundsPage', () => {
  let fixture: ComponentFixture<RefundsPage>;
  let component: RefundsPage;
  let queryParams$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryClient: QueryClient;

  let mockRefundsApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    approve: ReturnType<typeof vi.fn>;
    reject: ReturnType<typeof vi.fn>;
    complete: ReturnType<typeof vi.fn>;
  };
  let mockAnalyticsApi: {
    getSummary: ReturnType<typeof vi.fn>;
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

  const requestedRefund: AdminRefund = {
    refundId: 'ref-1001',
    orderId: 'ord-1001',
    orderNumber: 'ORD-2026-1001',
    paymentTransactionId: 'pay-1001',
    customerId: 'cust-1001',
    status: 'REQUESTED',
    orderStatus: 'PAID',
    paymentStatus: 'PAID',
    amount: 72,
    currency: 'USD',
    reason: 'Ordered wrong size before shipment',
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

  const approvedRefund: AdminRefund = {
    ...requestedRefund,
    status: 'APPROVED',
    reviewedBy: 'admin-1',
    reviewedAt: '2026-11-08T09:00:00Z',
    reviewNote: 'Verified unshipped order',
    updatedAt: '2026-11-08T09:00:00Z',
  };

  const completedRefund: AdminRefund = {
    ...approvedRefund,
    status: 'COMPLETED',
    orderStatus: 'REFUNDED',
    paymentStatus: 'REFUNDED',
    payoutReference: 'ABA-TX-9901',
    restockInventory: true,
    restockedAt: '2026-11-08T09:30:00Z',
    completedAt: '2026-11-08T09:30:00Z',
    updatedAt: '2026-11-08T09:30:00Z',
  };

  const mockSummary: AdminCommerceSummary = {
    totalOrders: 50,
    paymentPendingOrders: 2,
    paidOrders: 35,
    cancelledOrders: 5,
    refundedOrders: 3,
    grossPaidRevenue: 4500,
    completedRefundAmount: 180,
    pendingRefundRequests: 4,
    approvedRefundRequests: 2,
    lowStockVariantCount: 6,
    lowStockThreshold: 5,
    totalUsers: 120,
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(queryClient.isFetching()).toBe(0);
      },
      { timeout: 4000 },
    );
    // Query results reach the signals one tick after the fetch ends.
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();
  }

  function createComponent(initialParams: Record<string, string> = {}): void {
    queryParams$ = new BehaviorSubject(convertToParamMap(initialParams));
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    TestBed.configureTestingModule({
      imports: [RefundsPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(queryClient),
        { provide: RefundsApi, useValue: mockRefundsApi },
        { provide: AnalyticsApi, useValue: mockAnalyticsApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParams$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap(initialParams) },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(RefundsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockRefundsApi = {
      list: vi.fn().mockResolvedValue({
        content: [requestedRefund],
        totalElements: 22,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getById: vi.fn().mockResolvedValue(requestedRefund),
      approve: vi.fn(),
      reject: vi.fn(),
      complete: vi.fn(),
    };
    // Like the server, later reads return the refund the last action changed.
    const actionResults = {
      approve: approvedRefund,
      reject: { ...requestedRefund, status: 'REJECTED', reviewNote: 'Item already used' },
      complete: completedRefund,
    };
    for (const action of ['approve', 'reject', 'complete'] as const) {
      mockRefundsApi[action].mockImplementation(async () => {
        mockRefundsApi.getById.mockResolvedValue(actionResults[action]);
        return actionResults[action];
      });
    }

    mockAnalyticsApi = {
      getSummary: vi.fn().mockResolvedValue(mockSummary),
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
  });

  it('renders paginated refund rows and live Requested/Approved counts from dashboard summary', async () => {
    createComponent();
    await flush();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('ORD-2026-1001');
    expect(el.textContent).toContain('$72.00');
    expect(el.querySelector('[data-testid="refund-status-tab-REQUESTED"]')?.textContent).toContain('4');
    expect(el.querySelector('[data-testid="refund-status-tab-APPROVED"]')?.textContent).toContain('2');
    expect(el.querySelector('[data-testid="refunds-pagination-summary"]')?.textContent).toContain(
      'Showing page 1 of 2 (22 requests)',
    );
  });

  it('switches status tabs and resets pagination to page 0', async () => {
    createComponent();
    await flush();

    component.nextPage();
    await flush();
    expect(component.pageIndex()).toBe(1);

    component.onStatusTabSelected('APPROVED');
    await flush();
    expect(component.pageIndex()).toBe(0);
    expect(mockRefundsApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'APPROVED', page: 0 }),
      expect.any(AbortSignal),
    );
  });

  it('approves a REQUESTED refund with optional note and updates the drawer to APPROVED', async () => {
    createComponent();
    await flush();

    component.onRefundSelect(requestedRefund);
    await flush();

    const noteInput = fixture.nativeElement.querySelector(
      '[data-testid="approve-note-input"]',
    ) as HTMLTextAreaElement;
    noteInput.value = 'Verified unshipped order';
    noteInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-approve-btn"]',
    ) as HTMLButtonElement;
    submitBtn.click();
    await flush();

    expect(mockRefundsApi.approve).toHaveBeenCalledWith('ref-1001', {
      note: 'Verified unshipped order',
    });
    expect(mockToast.success).toHaveBeenCalledWith('Refund request for ORD-2026-1001 approved.');
    expect(fixture.nativeElement.querySelector('[data-testid="complete-refund-form"]')).not.toBeNull();
  });

  it('requires a non-blank rejection note and submits rejection after confirmation', async () => {
    createComponent();
    await flush();

    component.onRefundSelect(requestedRefund);
    await flush();

    const rejectModeBtn = fixture.nativeElement.querySelector(
      '[data-testid="mode-reject-btn"]',
    ) as HTMLButtonElement;
    rejectModeBtn.click();
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-reject-btn"]',
    ) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const noteInput = fixture.nativeElement.querySelector(
      '[data-testid="reject-note-input"]',
    ) as HTMLTextAreaElement;
    noteInput.value = 'Item already used';
    noteInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);
    submitBtn.click();
    await flush();

    expect(mockConfirmDialog.open).toHaveBeenCalledTimes(1);
    expect(mockRefundsApi.reject).toHaveBeenCalledWith('ref-1001', { note: 'Item already used' });
    expect(fixture.nativeElement.querySelector('[data-testid="refund-rejected-banner"]')).not.toBeNull();
  });

  it('completes an APPROVED refund with payout reference, defaults restock true for unshipped PAID order, and invalidates order/analytics caches', async () => {
    mockRefundsApi.getById.mockResolvedValue(approvedRefund);
    createComponent();
    await flush();

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    component.onRefundSelect(approvedRefund);
    await flush();

    const checkbox = fixture.nativeElement.querySelector(
      '[data-testid="complete-restock-checkbox"]',
    ) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    const payoutInput = fixture.nativeElement.querySelector(
      '[data-testid="complete-payout-ref-input"]',
    ) as HTMLInputElement;
    payoutInput.value = 'ABA-TX-9901';
    payoutInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-complete-btn"]',
    ) as HTMLButtonElement;
    submitBtn.click();
    await flush();

    expect(mockConfirmDialog.open).toHaveBeenCalledTimes(1);
    expect(mockRefundsApi.complete).toHaveBeenCalledWith('ref-1001', {
      payoutReference: 'ABA-TX-9901',
    });
    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('It does not send money') }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'analytics'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin', 'inventory'] });
    expect(fixture.nativeElement.querySelector('[data-testid="refund-completed-banner"]')).not.toBeNull();
  });

  it('binds backend 400 validation errors onto the complete payout form field', async () => {
    mockRefundsApi.getById.mockResolvedValue(approvedRefund);
    mockRefundsApi.complete.mockRejectedValue(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: { payoutReference: 'Payout reference is already assigned to another refund.' },
        isNetworkOrCorsError: false,
      }),
    );

    createComponent();
    await flush();
    component.onRefundSelect(approvedRefund);
    await flush();

    const payoutInput = fixture.nativeElement.querySelector(
      '[data-testid="complete-payout-ref-input"]',
    ) as HTMLInputElement;
    payoutInput.value = 'DUP-REF-1';
    payoutInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-complete-btn"]',
    ) as HTMLButtonElement;
    submitBtn.click();
    await flush();

    expect(
      fixture.nativeElement.querySelector('[data-testid="complete-payout-ref-server-error"]')
        ?.textContent,
    ).toContain('Payout reference is already assigned to another refund.');
    expect(mockToast.error).toHaveBeenCalledWith('Validation failed');
  });

  it('renders error state with Retry and empty state cleanly', async () => {
    mockRefundsApi.list.mockRejectedValueOnce(new Error('Refund service unreachable'));
    createComponent();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="refunds-error"]')?.textContent).toContain(
      'Refund service unreachable',
    );

    mockRefundsApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    const retryBtn = fixture.nativeElement.querySelector(
      '[data-testid="refunds-retry-btn"]',
    ) as HTMLButtonElement;
    retryBtn.click();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="refunds-empty"]')).not.toBeNull();
  });

  it('truncates long payoutReference values with ellipsis in the table while keeping full value in title', async () => {
    const longRef = 'ADMIN-DIRECT-ORD-2026-LONG-PAYOUT-REFERENCE-99887766';
    mockRefundsApi.list.mockResolvedValueOnce({
      content: [{ ...completedRefund, payoutReference: longRef }],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
    });

    createComponent();
    await flush();

    const refEl = fixture.nativeElement.querySelector(
      '[data-testid="refund-payout-ref-ref-1001"]',
    ) as HTMLElement;
    expect(refEl.textContent?.trim()).toBe('ADMIN-DIRECT...');
    expect(refEl.getAttribute('title')).toBe(longRef);
  });
});
