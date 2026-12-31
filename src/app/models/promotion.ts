export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';

/**
 * Mirrors Spring Boot `PromotionResponse` returned by `/api/v1/admin/promotions`.
 */
export interface AdminPromotion {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  maxUsage: number | null;
  maxUsagePerUser: number | null;
  timesUsed: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
}

/**
 * Mirrors Spring Boot `PromotionRequest` accepted by `POST` and `PUT /api/v1/admin/promotions`.
 */
export interface PromotionRequest {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  maxUsage?: number | null;
  maxUsagePerUser?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
}

export interface PromotionListParams {
  code?: string | null;
  isActive?: boolean | null;
  discountType?: DiscountType | 'ALL' | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface Promotion {
  id: string;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  startDate: string;
  endDate: string;
  usageLimit?: number;
  usageCount: number;
  isActive: boolean;
  createdAt: string;
}
