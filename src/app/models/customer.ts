import { UserProfile, UserRole } from './user';

export type { UserProfile, UserRole } from './user';

/**
 * Mirrors Spring Boot `UserResponse` returned by `GET /api/v1/admin/users`
 * and `GET /api/v1/admin/users/{userId}`.
 */
export type AdminUser = UserProfile;

export interface AdminUserListParams {
  searchTerm?: string | null;
  role?: UserRole | null;
  active?: boolean | null;
  page?: number;
  size?: number;
  sort?: string | null;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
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

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface CustomerDetail extends Customer {
  recentOrders: {
    id: string;
    orderNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
}
