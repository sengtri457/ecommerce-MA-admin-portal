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

/**
 * Mirrors Spring Boot `AdminUserRoleUpdateRequest` accepted by
 * `PATCH /api/v1/admin/users/{userId}/role`.
 */
export interface UpdateUserRoleRequest {
  role: UserRole;
  reason?: string;
}

/**
 * Mirrors Spring Boot `AdminUserStatusUpdateRequest` accepted by
 * `PATCH /api/v1/admin/users/{userId}/status`.
 */
export interface UpdateUserStatusRequest {
  active: boolean;
  reason?: string;
}

export const ALL_USER_ROLES: readonly UserRole[] = [
  'ROLE_CUSTOMER',
  'ROLE_STAFF',
  'ROLE_COURIER',
  'ROLE_ADMIN',
];

export function formatUserRole(role: string | null | undefined): string {
  switch ((role ?? '').trim().toUpperCase()) {
    case 'ROLE_ADMIN':
      return 'Admin';
    case 'ROLE_STAFF':
      return 'Staff';
    case 'ROLE_COURIER':
      return 'Courier';
    case 'ROLE_CUSTOMER':
      return 'Customer';
    default:
      return role || 'Unknown';
  }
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
