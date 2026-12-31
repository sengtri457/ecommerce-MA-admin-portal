import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { BehaviorSubject } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PaymentsApi } from '../../api/payments.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminPaymentDetail, AdminPaymentSummary } from '../../models/payment';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { PaymentsPage } from './payments.page';

describe('PaymentsPage', () => {
  let fixture: ComponentFixture<PaymentsPage>;
  let component: PaymentsPage;
  let queryParams$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryClient: QueryClient;

  let mockPaymentsApi: {
    list: ReturnType<typeof vi.fn>;
    getByOrderId: ReturnType<typeof vi.fn>;
    reconcile: ReturnType<typeof vi.fn>;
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

  const pendingSummary: AdminPaymentSummary = {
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

  const pendingDetail: AdminPaymentDetail = {
    ...pendingSummary,
    exchangeRate: 4100,
    merchantAccountId: 'ma_atelier@aclb',
    billNumber: 'ORD-2026-1001',
    failureReason: null,
    redactedProviderMetadata: '{"responseCode":1}',
    updatedAt: '2026-11-07T12:31:00Z',
    statusHistory: [
      {
        id: 'phist-1',
        fromStatus: null,
        toStatus: 'PENDING',
        source: 'INITIATE',
        note: 'Generated dynamic Bakong KHQR payload',
        changedAt: '2026-11-07T12:30:00Z',
      },
    ],
  };

  const paidDetail: AdminPaymentDetail = {
    ...pendingDetail,
    orderStatus: 'PAID',
    paymentStatus: 'PAID',
    providerTransactionId: 'BK-TX-9988',
    verifiedAt: '2026-11-07T12:35:00Z',
    updatedAt: '2026-11-07T12:35:00Z',
    statusHistory: [
      {
        id: 'phist-2',
        fromStatus: 'PENDING',
        toStatus: 'PAID',
        source: 'ADMIN_RECONCILE',
        note: 'Verified via Bakong check_transaction_by_md5',
        changedAt: '2026-11-07T12:35:00Z',
      },
      ...pendingDetail.statusHistory!,
    ],
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  function createComponent(initialParams: Record<string, string> = {}): void {
    queryParams$ = new BehaviorSubject(convertToParamMap(initialParams));
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    TestBed.configureTestingModule({
      imports: [PaymentsPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(queryClient),
        { provide: PaymentsApi, useValue: mockPaymentsApi },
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

    fixture = TestBed.createComponent(PaymentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockPaymentsApi = {
      list: vi.fn().mockResolvedValue({
        content: [pendingSummary],
        totalElements: 25,
        totalPages: 2,
        size: 20,
        number: 0,
      }),
      getByOrderId: vi.fn().mockResolvedValue(pendingDetail),
      reconcile: vi.fn().mockResolvedValue(paidDetail),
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

  it('renders server-paginated payment summaries and pagination footer', async () => {
    createComponent();
    await flush();

    const el: HTMLElement = fixture.nativeElement;
    expect(mockPaymentsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ALL',
        page: 0,
        size: 20,
        sort: 'createdAt,desc',
      }),
      expect.any(AbortSignal),
    );
    expect(el.textContent).toContain('ORD-2026-1001');
    expect(el.textContent).toContain('Bakong KHQR');
    expect(el.textContent).toContain('$48.50');
    expect(el.querySelector('[data-testid="payments-pagination-summary"]')?.textContent).toContain(
      'Showing page 1 of 2 (25 payments)',
    );
  });

  it('filters by payment status tab, currency, and date range while resetting page to 0', async () => {
    createComponent();
    await flush();

    component.nextPage();
    await flush();
    expect(component.pageIndex()).toBe(1);

    component.onStatusTabSelected('FAILED');
    await flush();
    expect(component.pageIndex()).toBe(0);
    expect(mockPaymentsApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'FAILED', page: 0 }),
      expect.any(AbortSignal),
    );

    component.onCurrencyChange('KHR');
    component.onCreatedFromChange('2026-11-01');
    component.onCreatedToChange('2026-11-30');
    await flush();
    expect(mockPaymentsApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'FAILED',
        currency: 'KHR',
        createdFrom: '2026-11-01T00:00:00Z',
        createdTo: '2026-11-30T23:59:59.999Z',
        page: 0,
      }),
      expect.any(AbortSignal),
    );
  });

  it('reads ?orderId query param, renders filter banner, and opens the detail drawer', async () => {
    createComponent({ orderId: 'ord-1001' });
    await flush();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="payments-order-filter-banner"]')?.textContent).toContain(
      'ord-1001',
    );
    expect(mockPaymentsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ orderId: 'ord-1001' }),
      expect.any(AbortSignal),
    );
    expect(mockPaymentsApi.getByOrderId).toHaveBeenCalledWith('ord-1001', expect.any(AbortSignal));
    expect(el.querySelector('[data-testid="payment-detail-drawer"]')).not.toBeNull();
  });

  it('loads full AdminPaymentDetail on Inspect and displays metadata, status history, and Escape close', async () => {
    createComponent();
    await flush();

    const inspectBtn = fixture.nativeElement.querySelector(
      '[data-testid="inspect-payment-btn-pay-1001"]',
    ) as HTMLButtonElement;
    inspectBtn.click();
    await flush();

    const el: HTMLElement = fixture.nativeElement;
    expect(mockPaymentsApi.getByOrderId).toHaveBeenCalledWith('ord-1001', expect.any(AbortSignal));
    expect(el.textContent).toContain('ma_atelier@aclb');
    expect(el.textContent).toContain('4,100 KHR/USD');
    expect(el.querySelector('[data-testid="payment-redacted-metadata"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="payment-detail-history"]')?.textContent).toContain(
      'INITIATE',
    );

    component.onEscapeKey();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="payment-detail-drawer"]')).toBeNull();
  });

  it('reconciles a pending Bakong KHQR payment after confirmation and updates drawer + toasts', async () => {
    createComponent();
    await flush();

    component.onPaymentSelect(pendingSummary);
    await flush();

    const reconcileBtn = fixture.nativeElement.querySelector(
      '[data-testid="reconcile-payment-btn"]',
    ) as HTMLButtonElement;
    expect(reconcileBtn).not.toBeNull();
    reconcileBtn.click();
    await flush();

    expect(mockConfirmDialog.open).toHaveBeenCalledTimes(1);
    expect(mockPaymentsApi.reconcile).toHaveBeenCalledWith('ord-1001');
    expect(mockToast.success).toHaveBeenCalledWith(
      'Payment verified and order ORD-2026-1001 marked PAID.',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="payment-already-paid-note"]')).not.toBeNull();
  });

  it('warns admin when reconciling a CANCELLED order confirms payment (manual refund needed)', async () => {
    mockPaymentsApi.getByOrderId.mockResolvedValue({
      ...pendingDetail,
      orderStatus: 'CANCELLED',
      paymentStatus: 'EXPIRED',
      failureReason: 'KHQR payment expired',
    });
    mockPaymentsApi.reconcile.mockResolvedValue({
      ...paidDetail,
      orderStatus: 'CANCELLED',
      paymentStatus: 'PAID',
    });

    createComponent();
    await flush();
    component.onPaymentSelect({ ...pendingSummary, orderStatus: 'CANCELLED', paymentStatus: 'EXPIRED' });
    await flush();

    const reconcileBtn = fixture.nativeElement.querySelector(
      '[data-testid="reconcile-payment-btn"]',
    ) as HTMLButtonElement;
    reconcileBtn.click();
    await flush();

    expect(mockToast.warning).toHaveBeenCalledWith(
      'Payment ORD-2026-1001 is PAID, but the order was already cancelled. Issue a manual refund.',
    );
  });

  it('handles 503 Bakong provider unavailability cleanly without fallback', async () => {
    mockPaymentsApi.reconcile.mockRejectedValue(
      new ApiError({
        status: 503,
        code: 'PAYMENT_PROVIDER_ERROR',
        message: 'Bakong token missing',
        fieldErrors: {},
        isNetworkOrCorsError: false,
      }),
    );

    createComponent();
    await flush();
    component.onPaymentSelect(pendingSummary);
    await flush();

    const reconcileBtn = fixture.nativeElement.querySelector(
      '[data-testid="reconcile-payment-btn"]',
    ) as HTMLButtonElement;
    reconcileBtn.click();
    await flush();

    expect(mockToast.warning).toHaveBeenCalledWith(
      'Bakong KHQR service is unavailable or not configured on the backend (503).',
    );
  });

  it('hides reconcile button for Cash on Delivery payments', async () => {
    const codDetail: AdminPaymentDetail = {
      ...pendingDetail,
      provider: 'CASH_ON_DELIVERY',
      orderStatus: 'PROCESSING',
      md5: null,
      merchantAccountId: null,
    };
    mockPaymentsApi.getByOrderId.mockResolvedValue(codDetail);

    createComponent();
    await flush();
    component.onPaymentSelect({ ...pendingSummary, provider: 'CASH_ON_DELIVERY' });
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="reconcile-payment-btn"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="payment-non-bakong-note"]')).not.toBeNull();
  });

  it('renders error state with Retry button and empty state with Reset Filters button', async () => {
    mockPaymentsApi.list.mockRejectedValueOnce(new Error('Service unavailable'));
    createComponent();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="payments-error"]')?.textContent).toContain(
      'Service unavailable',
    );

    mockPaymentsApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    const retryBtn = fixture.nativeElement.querySelector(
      '[data-testid="payments-retry-btn"]',
    ) as HTMLButtonElement;
    retryBtn.click();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="payments-empty"]')).not.toBeNull();
  });
});
