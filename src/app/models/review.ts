/**
 * Mirrors Spring Boot `ReviewResponse` returned by `GET /api/v1/admin/reviews`.
 * Note: Reviews are published immediately; backend does not expose a moderation `status` field.
 */
export interface AdminReview {
  id: string;
  productId: number;
  productTitle: string | null;
  userId: string;
  reviewerName: string | null;
  rating: number;
  title: string | null;
  comment: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewListParams {
  productId?: number | null;
  userId?: string | null;
  minRating?: number | null;
  maxRating?: number | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

/** @deprecated Legacy mock-only type retained for MockDbService until Phase 11 cleanup. */
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'FLAGGED' | 'DELETED';

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface ProductReview {
  id: string;
  productId: string;
  productTitle: string;
  customerName: string;
  rating: number;
  title?: string;
  comment: string;
  status: ReviewStatus;
  verifiedPurchase: boolean;
  createdAt: string;
}
