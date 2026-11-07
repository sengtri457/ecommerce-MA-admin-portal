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

export interface RevenueDataPoint {
  date: string;
  revenue: number;
  orderCount: number;
}

export interface RevenueSeriesResponse {
  range: '7d' | '30d' | '90d';
  currency: string;
  points: RevenueDataPoint[];
}
