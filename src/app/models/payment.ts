import { isCashOnDelivery, type OrderStatus } from './order';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

export type PaymentProvider = 'BAKONG_KHQR' | 'CASH_ON_DELIVERY' | (string & {});

/**
 * Mirrors Spring Boot `PaymentStatusHistoryResponse`.
 */
export interface PaymentStatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  source?: string | null;
  note?: string | null;
  changedAt: string;
}

/**
 * Mirrors Spring Boot `AdminPaymentSummaryResponse` returned by `GET /api/v1/admin/payments`.
 * Summary rows omit detail-only fields (`exchangeRate`, `merchantAccountId`, `billNumber`,
 * `failureReason`, `redactedProviderMetadata`, `updatedAt`, `statusHistory`).
 */
export interface AdminPaymentSummary {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  provider: PaymentProvider;
  amount: number;
  currency: string;
  md5?: string | null;
  providerTransactionId?: string | null;
  expiresAt?: string | null;
  verifiedAt?: string | null;
  failedAt?: string | null;
  createdAt: string;
}

/**
 * Mirrors Spring Boot `AdminPaymentDetailResponse` returned by
 * `GET /api/v1/admin/payments/{orderId}` and `POST /api/v1/admin/payments/{orderId}/reconcile`.
 */
export interface AdminPaymentDetail extends AdminPaymentSummary {
  exchangeRate?: number | null;
  merchantAccountId?: string | null;
  billNumber?: string | null;
  failureReason?: string | null;
  redactedProviderMetadata?: string | null;
  updatedAt: string;
  statusHistory?: PaymentStatusHistoryEntry[];
}

export interface AdminPaymentListParams {
  status?: PaymentStatus | 'ALL' | null;
  orderId?: string | null;
  orderNumber?: string | null;
  currency?: string | null;
  createdFrom?: string | null;
  createdTo?: string | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

export function isBakongPayment(provider: string | null | undefined): boolean {
  return (provider ?? '').trim().toUpperCase() === 'BAKONG_KHQR';
}

/**
 * Mirrors `BakongPaymentServiceImpl.verifyLockedBakongOrder` eligibility rules:
 * only `BAKONG_KHQR` payments that are not already `PAID` and whose order is
 * `PAYMENT_PENDING` or `CANCELLED` can be actively reconciled with Bakong.
 */
export function canReconcilePayment(
  payment: Pick<AdminPaymentSummary, 'provider' | 'paymentStatus' | 'orderStatus'>,
): boolean {
  if (!isBakongPayment(payment.provider)) {
    return false;
  }
  if (payment.paymentStatus === 'PAID') {
    return false;
  }
  return payment.orderStatus === 'PAYMENT_PENDING' || payment.orderStatus === 'CANCELLED';
}

export function formatPaymentProvider(provider: string | null | undefined): string {
  switch ((provider ?? '').trim().toUpperCase()) {
    case 'BAKONG_KHQR':
      return 'Bakong KHQR';
    case 'CASH_ON_DELIVERY':
      return 'Cash on delivery';
    default:
      return provider || 'Unknown';
  }
}

/** What the order drawer says about the money, before any payment details. */
export function paymentHeadline(
  order: { status: OrderStatus; paymentMethod: string },
  payment: Pick<AdminPaymentDetail, 'paymentStatus'> | null,
): string {
  const status = payment?.paymentStatus;
  if (!isCashOnDelivery(order.paymentMethod)) {
    return status ?? 'Customer has not started payment.';
  }
  if (status === 'PAID') return 'Cash collected';
  if (status === 'REFUNDED') return 'Refunded';
  return order.status === 'CANCELLED' ? 'No cash due' : 'Cash due on delivery';
}

export function formatPaymentAmount(
  amount: number | null | undefined,
  currency: string | null | undefined = 'USD',
): string {
  const safeAmount = Number(amount ?? 0);
  if ((currency ?? 'USD').trim().toUpperCase() === 'KHR') {
    return `${Math.round(safeAmount).toLocaleString('en-US')} KHR`;
  }
  return `$${safeAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRedactedMetadata(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return trimmed;
  }
}
