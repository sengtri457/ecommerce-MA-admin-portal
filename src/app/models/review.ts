export type ReviewStatus = 'PENDING' | 'APPROVED' | 'FLAGGED' | 'DELETED';

export interface ProductReview {
  id: string;
  productId: string;
  productTitle: string;
  customerName: string;
  rating: number; // 1-5
  title?: string;
  comment: string;
  status: ReviewStatus;
  verifiedPurchase: boolean;
  createdAt: string;
}
