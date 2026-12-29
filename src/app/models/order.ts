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

/**
 * Mirrors Spring Boot `PaymentStatusHistoryResponse`.
 */
export interface PaymentStatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy?: string | null;
  note?: string | null;
  changedAt: string;
}

/**
 * Mirrors Spring Boot `AdminPaymentDetailResponse` returned by
 * `POST /api/v1/admin/payments/{orderId}/reconcile`.
 */
export interface AdminPaymentDetail {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  provider: string;
  amount: number;
  currency: string;
  exchangeRate?: number | null;
  merchantAccountId?: string | null;
  billNumber?: string | null;
  md5?: string | null;
  providerTransactionId?: string | null;
  expiresAt?: string | null;
  verifiedAt?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  redactedProviderMetadata?: string | null;
  createdAt: string;
  updatedAt: string;
  statusHistory?: PaymentStatusHistoryEntry[];
}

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

export function formatOrderPaymentMethod(paymentMethod: string | null | undefined): string {
  switch ((paymentMethod ?? '').trim().toUpperCase()) {
    case 'BAKONG_KHQR':
      return 'Bakong KHQR';
    case 'CASH_ON_DELIVERY':
      return 'Cash on Delivery';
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
 * Payment-method-aware order transition resolver mirroring `OrderStatusTransitionPolicy`
 * and `OrderServiceImpl.refundOrder` (COD orders cannot be refunded before `DELIVERED`).
 */
export function getAllowedOrderTransitions(
  status: OrderStatus,
  paymentMethod?: string | null,
): OrderTransitionAction[] {
  const cod = isCashOnDelivery(paymentMethod);

  switch (status) {
    case 'PAYMENT_PENDING':
      return cod
        ? [{ label: 'Cancel Order', to: 'CANCELLED', danger: true, kind: 'transition' }]
        : [
            { label: 'Reconcile KHQR Payment', to: 'PAID', kind: 'reconcile' },
            { label: 'Cancel Order', to: 'CANCELLED', danger: true, kind: 'transition' },
          ];

    case 'PAID': {
      const actions: OrderTransitionAction[] = [
        { label: 'Start Fulfillment', to: 'PROCESSING', kind: 'transition' },
        { label: 'Cancel Order', to: 'CANCELLED', danger: true, kind: 'transition' },
      ];
      if (!cod) {
        actions.push({ label: 'Issue Refund', to: 'REFUNDED', danger: true, kind: 'transition' });
      }
      return actions;
    }

    case 'PROCESSING': {
      const actions: OrderTransitionAction[] = [
        { label: 'Mark Ready for Pickup', to: 'READY_FOR_PICKUP', kind: 'transition' },
        { label: 'Cancel Order', to: 'CANCELLED', danger: true, kind: 'transition' },
      ];
      if (!cod) {
        actions.push({ label: 'Issue Refund', to: 'REFUNDED', danger: true, kind: 'transition' });
      }
      return actions;
    }

    case 'READY_FOR_PICKUP': {
      const actions: OrderTransitionAction[] = [
        { label: 'Dispatch Order', to: 'DISPATCHED', kind: 'transition' },
        { label: 'Cancel Order', to: 'CANCELLED', danger: true, kind: 'transition' },
      ];
      if (!cod) {
        actions.push({ label: 'Issue Refund', to: 'REFUNDED', danger: true, kind: 'transition' });
      }
      return actions;
    }

    case 'DISPATCHED':
      return [{ label: 'Mark Out for Delivery', to: 'OUT_FOR_DELIVERY', kind: 'transition' }];

    case 'OUT_FOR_DELIVERY':
      return [{ label: 'Confirm Delivered', to: 'DELIVERED', kind: 'transition' }];

    case 'DELIVERED':
      return [{ label: 'Process Return / Refund', to: 'REFUNDED', danger: true, kind: 'transition' }];

    case 'CANCELLED':
    case 'REFUNDED':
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
