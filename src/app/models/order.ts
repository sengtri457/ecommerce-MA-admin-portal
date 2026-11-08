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

export interface OrderTransitionAction {
  label: string;
  to: OrderStatus;
  danger?: boolean;
}

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderTransitionAction[]> = {
  PAYMENT_PENDING: [
    { label: 'Verify Payment', to: 'PAID' },
    { label: 'Cancel Order', to: 'CANCELLED', danger: true },
  ],
  PAID: [
    { label: 'Start Fulfillment', to: 'PROCESSING' },
    { label: 'Issue Full Refund', to: 'REFUNDED', danger: true },
  ],
  PROCESSING: [
    { label: 'Mark Ready for Pickup', to: 'READY_FOR_PICKUP' },
    { label: 'Cancel Order', to: 'CANCELLED', danger: true },
  ],
  READY_FOR_PICKUP: [
    { label: 'Assign & Dispatch Courier', to: 'DISPATCHED' },
  ],
  DISPATCHED: [
    { label: 'Depart for Delivery', to: 'OUT_FOR_DELIVERY' },
  ],
  OUT_FOR_DELIVERY: [
    { label: 'Confirm Delivered', to: 'DELIVERED' },
  ],
  DELIVERED: [
    { label: 'Process Return/Refund', to: 'REFUNDED', danger: true },
  ],
  CANCELLED: [],
  REFUNDED: [],
};
