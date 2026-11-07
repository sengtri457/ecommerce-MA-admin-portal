export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  totalOrders: number;
  lifetimeSpend: number;
  lastOrderDate?: string;
  createdAt: string;
}

export interface CustomerDetail extends Customer {
  recentOrders: {
    id: string;
    orderNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
}
