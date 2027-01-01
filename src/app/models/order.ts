export type OrderStatus =
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PROCESSING'
  | 'READY_FOR_PICKUP'
  | 'DISPATCHED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type OrderPaymentMethod = 'BAKONG_KHQR' | 'CASH_ON_DELIVERY' | (string & {});

/**
 * Mirrors Spring Boot `OrderSummaryResponse` returned by `GET /api/v1/admin/orders`.
 * Note: Summary rows omit `items`, `shippingAddress`, `statusHistory`, and customer contact details.
 */
export interface OrderSummary {
  orderId: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatus;
  itemCount: number;
  totalAmount: number;
  currency: string;
  paymentMethod: OrderPaymentMethod;
  estimatedShipDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Mirrors Spring Boot `ShippingAddressSnapshotResponse`.
 */
export interface OrderShippingAddress {
  shippingAddressId?: string | null;
  recipientName: string;
  recipientPhone: string;
  street: string;
  city: string;
  country: string;
}

/**
 * Mirrors Spring Boot `CheckoutItemSnapshotResponse`.
 */
export interface OrderDetailItem {
  variantId: string;
  productId?: number | null;
  sku: string;
  title: string;
  brand?: string | null;
  colorName: string;
  size: string;
  imageUrl?: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/**
 * Mirrors Spring Boot `OrderStatusHistoryResponse`.
 */
export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy?: string | null;
  note?: string | null;
  changedAt: string;
}

/**
 * Mirrors Spring Boot `OrderDetailResponse` returned by `GET /api/v1/admin/orders/{orderId}`
 * and dedicated admin transition endpoints.
 */
export interface OrderDetail {
  orderId: string;
  orderNumber: string;
  customerId: string;
  courierId?: string | null;
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  currency: string;
  exchangeRate?: number | null;
  paymentExpiresAt?: string | null;
  paymentTransactionId?: string | null;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  shippingAddress?: OrderShippingAddress | null;
  items: OrderDetailItem[];
  statusHistory: OrderStatusHistoryEntry[];
  notes?: string | null;
  estimatedShipDate?: string | null;
  refundWindowDays?: number | null;
  refundEligibleUntil?: string | null;
  dispatchedAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type {
  AdminPaymentDetail,
  AdminPaymentListParams,
  AdminPaymentSummary,
  PaymentProvider,
  PaymentStatus,
  PaymentStatusHistoryEntry,
} from './payment';

export interface OrderActionNoteRequest {
  note?: string;
}

export interface OrderListParams {
  status?: OrderStatus | 'ALL' | null;
  customerId?: string | null;
  orderNumber?: string | null;
  createdFrom?: string | null;
  createdTo?: string | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

export interface OrderTransitionAction {
  label: string;
  to: OrderStatus;
  danger?: boolean;
  /** Identifies actions that call `/admin/payments/{orderId}/reconcile` instead of an order transition endpoint. */
  kind?: 'transition' | 'reconcile';
}

export function isCashOnDelivery(paymentMethod: string | null | undefined): boolean {
  return (paymentMethod ?? '').trim().toUpperCase() === 'CASH_ON_DELIVERY';
}

export interface PaymentWarning {
  kind: 'no-cash' | 'refund';
  text: string;
  transactionId?: string | null;
}

// shortcut: matches the backend's note text, replace with `needsManualRefund` once backend #66 ships.
const PAYMENT_NOTES: readonly (PaymentWarning & { prefix: string })[] = [
  {
    prefix: 'KHQR payment confirmed after the switch to cash',
    kind: 'no-cash',
    text: 'Paid by KHQR. Do not collect cash.',
  },
  {
    prefix: 'This order was paid by KHQR and in cash',
    kind: 'refund',
    text: 'Refund needed: paid twice.',
  },
  {
    prefix: 'This cancelled order was paid by KHQR',
    kind: 'refund',
    text: 'Refund needed: this order was cancelled after payment.',
  },
];

/** Late KHQR payments that staff must act on. Returns at most one warning of each kind. */
export function getPaymentWarnings(
  order: Pick<OrderDetail, 'status' | 'statusHistory'>,
  payment?: { paymentStatus: string; providerTransactionId?: string | null } | null,
): PaymentWarning[] {
  const warnings: PaymentWarning[] = [];
  for (const { prefix, kind, text } of PAYMENT_NOTES) {
    // The backend writes these notes itself, so an admin's note with the same text never counts.
    const entry = order.statusHistory.find((h) => !h.changedBy && h.note?.startsWith(prefix));
    if (entry && !warnings.some((w) => w.kind === kind)) {
      const transactionId = /KHQR transaction:\s*(\S+)/.exec(entry.note ?? '')?.[1] ?? null;
      warnings.push({ kind, text, transactionId });
    }
  }
  // Not every late payment on a cancelled order writes a note.
  if (
    order.status === 'CANCELLED' &&
    payment?.paymentStatus === 'PAID' &&
    !warnings.some((w) => w.kind === 'refund')
  ) {
    warnings.push({
      kind: 'refund',
      text: 'Refund needed: this order was cancelled after payment.',
      transactionId: payment.providerTransactionId ?? null,
    });
  }
  return warnings;
}

export function formatOrderPaymentMethod(paymentMethod: string | null | undefined): string {
  switch ((paymentMethod ?? '').trim().toUpperCase()) {
    case 'BAKONG_KHQR':
      return 'Bakong KHQR';
    case 'CASH_ON_DELIVERY':
      return 'Cash on delivery';
    default:
      return paymentMethod || 'Unknown';
  }
}

export function formatOrderCurrency(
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

/**
 * Actions staff can take for an order, by status and payment method.
 * A paid KHQR order is refunded, never cancelled: the backend cancels without refunding the
 * payment or restoring stock. A cash order is cancelled before delivery and refunded after it.
 */
export function getAllowedOrderTransitions(
  status: OrderStatus,
  paymentMethod?: string | null,
): OrderTransitionAction[] {
  const cancel: OrderTransitionAction = { label: 'Cancel order', to: 'CANCELLED', danger: true };
  const refund: OrderTransitionAction = { label: 'Refund', to: 'REFUNDED', danger: true };
  const markDelivered: OrderTransitionAction = { label: 'Mark delivered', to: 'DELIVERED' };
  const cod = isCashOnDelivery(paymentMethod);
  const undo = cod ? cancel : refund;

  switch (status) {
    case 'PAYMENT_PENDING':
      return cod
        ? [cancel]
        : [{ label: 'Check payment', to: 'PAID', kind: 'reconcile' }, cancel];
    case 'PAID':
      return [{ label: 'Start processing', to: 'PROCESSING' }, undo];
    case 'PROCESSING':
      return [{ label: 'Mark ready', to: 'READY_FOR_PICKUP' }, undo];
    case 'READY_FOR_PICKUP':
      return [markDelivered, undo];
    case 'DISPATCHED':
    case 'OUT_FOR_DELIVERY':
      return [markDelivered];
    case 'DELIVERED':
      return [refund];
    default:
      return [];
  }
}

/**
 * Default (prepaid / Bakong KHQR) transition map.
 * Prefer `getAllowedOrderTransitions(status, paymentMethod)` whenever payment method is known.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderTransitionAction[]> = {
  PAYMENT_PENDING: getAllowedOrderTransitions('PAYMENT_PENDING', 'BAKONG_KHQR'),
  PAID: getAllowedOrderTransitions('PAID', 'BAKONG_KHQR'),
  PROCESSING: getAllowedOrderTransitions('PROCESSING', 'BAKONG_KHQR'),
  READY_FOR_PICKUP: getAllowedOrderTransitions('READY_FOR_PICKUP', 'BAKONG_KHQR'),
  DISPATCHED: getAllowedOrderTransitions('DISPATCHED', 'BAKONG_KHQR'),
  OUT_FOR_DELIVERY: getAllowedOrderTransitions('OUT_FOR_DELIVERY', 'BAKONG_KHQR'),
  DELIVERED: getAllowedOrderTransitions('DELIVERED', 'BAKONG_KHQR'),
  CANCELLED: getAllowedOrderTransitions('CANCELLED', 'BAKONG_KHQR'),
  REFUNDED: getAllowedOrderTransitions('REFUNDED', 'BAKONG_KHQR'),
};

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface OrderItem {
  id: string;
  orderId: string;
  variantId: string;
  productTitle: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  totalAmount: number;
  status: OrderStatus;
  courierId?: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}
