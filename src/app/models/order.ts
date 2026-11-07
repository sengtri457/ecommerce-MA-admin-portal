export type OrderStatus =
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PROCESSING'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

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

export const ORDER_TRANSITIONS: Record<OrderStatus, { label: string; to: OrderStatus }[]> = {
  PAYMENT_PENDING: [
    { label: 'Verify', to: 'PAID' },
    { label: 'Cancel', to: 'CANCELLED' },
  ],
  PAID: [{ label: 'Mark as Processing', to: 'PROCESSING' }],
  PROCESSING: [{ label: 'Assign Courier', to: 'DISPATCHED' }],
  DISPATCHED: [],
  DELIVERED: [],
  CANCELLED: [],
};
