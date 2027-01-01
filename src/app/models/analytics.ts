export type AnalyticsRange = '7d' | '30d' | '90d' | '365d';

/**
 * Mirrors Spring Boot `AdminCommerceSummaryResponse` (`GET /api/v1/admin/dashboard/summary`).
 */
export interface AdminCommerceSummary {
  totalOrders: number;
  paymentPendingOrders: number;
  paidOrders: number;
  cancelledOrders: number;
  refundedOrders: number;
  grossPaidRevenue: number;
  completedRefundAmount: number;
  pendingRefundRequests: number;
  approvedRefundRequests: number;
  lowStockVariantCount: number;
  lowStockThreshold: number;
  totalUsers: number;
}

/**
 * Mirrors Spring Boot `DailySalesPointResponse`.
 */
export interface DailySalesPoint {
  date: string;
  paidOrderCount: number;
  grossSales: number;
}

/**
 * Mirrors Spring Boot `AdminSalesAnalyticsResponse` (`GET /api/v1/admin/dashboard/analytics`).
 */
export interface AdminSalesAnalytics {
  from: string;
  to: string;
  timezone: string;
  grossSales: number;
  completedRefundAmount: number;
  netSales: number;
  totalOrders: number;
  paidOrders: number;
  cancelledOrders: number;
  refundedOrders: number;
  averageOrderValue: number;
  orderStatusCounts: Record<string, number>;
  dailySales: DailySalesPoint[];
}

/**
 * Mirrors Spring Boot `TopProductSalesResponse` (`GET /api/v1/admin/dashboard/top-products`).
 */
export interface TopProductSales {
  productId: number;
  title: string | null;
  brand: string | null;
  unitsSold: number;
  grossRevenue: number;
  orderCount: number;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface AnalyticsSummary {
  totalRevenue: number;
  revenueChangePercent: number;
  totalOrders: number;
  ordersChangePercent: number;
  activeCouriers: number;
  couriersChangePercent: number;
  lowStockItems: number;
  lowStockChangePercent: number;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface RevenueDataPoint {
  date: string;
  revenue: number;
  orderCount: number;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface RevenueSeriesResponse {
  range: AnalyticsRange;
  currency: string;
  points: RevenueDataPoint[];
}
