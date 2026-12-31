import type { OrderStatus } from './order';
import type { PaymentStatus } from './payment';

export type RefundStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED';

/**
 * Mirrors Spring Boot `RefundResponse` returned by `AdminRefundController`.
 */
export interface AdminRefund {
  refundId: string;
  orderId: string;
  orderNumber: string;
  paymentTransactionId?: string | null;
  customerId: string;
  status: RefundStatus;
  orderStatus: OrderStatus;
  paymentStatus?: PaymentStatus | null;
  amount: number;
  currency: string;
  reason: string;
  customerRefundAccount?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  payoutReference?: string | null;
  restockInventory: boolean;
  restockedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRefundListParams {
  status?: RefundStatus | 'ALL' | null;
  orderId?: string | null;
  customerId?: string | null;
  orderNumber?: string | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

/**
 * Mirrors Spring Boot `AdminRefundReviewRequest`.
 */
export interface AdminRefundApproveRequest {
  note?: string;
}

/**
 * Mirrors Spring Boot `AdminRefundRejectRequest`.
 */
export interface AdminRefundRejectRequest {
  note: string;
}

/**
 * Mirrors Spring Boot `CompleteRefundRequest`.
 */
export interface CompleteRefundRequest {
  payoutReference: string;
  restockInventory?: boolean | null;
  note?: string;
}

const UNSHIPPED_RESTOCK_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  'PAID',
  'PROCESSING',
  'READY_FOR_PICKUP',
]);

/**
 * Mirrors `RefundServiceImpl.UNSHIPPED_RESTOCK_STATUSES`:
 * defaults `restockInventory` to true for unshipped orders and false for delivered orders.
 */
export function defaultRestockForOrderStatus(orderStatus: OrderStatus): boolean {
  return UNSHIPPED_RESTOCK_ORDER_STATUSES.has(orderStatus);
}

export function canApproveRefund(status: RefundStatus): boolean {
  return status === 'REQUESTED';
}

export function canRejectRefund(status: RefundStatus): boolean {
  return status === 'REQUESTED' || status === 'APPROVED';
}

export function canCompleteRefund(status: RefundStatus): boolean {
  return status === 'APPROVED';
}
