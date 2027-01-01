export type UserRole =
  | 'ROLE_ADMIN'
  | 'ROLE_STAFF'
  | 'ROLE_COURIER'
  | 'ROLE_CUSTOMER';

export type AuthProvider = 'EMAIL' | 'GOOGLE' | 'OTHER';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  tier: string | null;
  role: UserRole;
  active: boolean;
  authProvider?: AuthProvider;
  linkedProviders?: string[];
  ordersCount: number | null;
  wishlistCount: number | null;
  addressesCount: number | null;
  createdAt: string;
  updatedAt: string;
}
