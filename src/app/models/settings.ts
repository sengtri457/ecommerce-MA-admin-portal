export type StoreCurrency = 'USD' | 'KHR';
export type StorePaymentMethodCode = 'BAKONG_KHQR' | 'CASH_ON_DELIVERY';

/**
 * Mirrors Spring Boot `PaymentMethodOptionResponse`.
 */
export interface PaymentMethodOption {
  code: string;
  label: string;
  description: string | null;
  enabled: boolean;
  isDefault: boolean | null;
  unavailableReason: string | null;
}

/**
 * Mirrors Spring Boot `AdminStoreSettingsResponse` returned by `GET/PUT /api/v1/admin/settings`
 * and `PATCH /api/v1/admin/settings/payment-methods`.
 */
export interface AdminStoreSettings {
  id: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currency: StoreCurrency;
  exchangeRateKhr: number;
  vatNumber: string | null;
  autoAssignCouriers: boolean;
  bakongKhqrEnabled: boolean;
  cashOnDeliveryEnabled: boolean;
  defaultPaymentMethod: StorePaymentMethodCode;
  availablePaymentMethods?: PaymentMethodOption[];
  updatedAt: string;
}

/**
 * Mirrors Spring Boot `UpdateStoreSettingsRequest` (`PUT /api/v1/admin/settings`).
 */
export interface UpdateStoreSettingsRequest {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currency: StoreCurrency;
  exchangeRateKhr: number;
  vatNumber?: string | null;
  autoAssignCouriers: boolean;
  bakongKhqrEnabled?: boolean;
  cashOnDeliveryEnabled?: boolean;
  defaultPaymentMethod?: StorePaymentMethodCode;
}

/**
 * Mirrors Spring Boot `UpdatePaymentMethodsRequest` (`PATCH /api/v1/admin/settings/payment-methods`).
 */
export interface UpdatePaymentMethodsRequest {
  bakongKhqrEnabled: boolean;
  cashOnDeliveryEnabled: boolean;
  defaultPaymentMethod: StorePaymentMethodCode;
}

/** @deprecated Legacy mock-only shape retained for MockDbService until Phase 11 cleanup. */
export interface StoreProfile {
  storeName: string;
  contactEmail: string;
  supportPhone: string;
  currency: string;
  timezone: string;
  address: string;
  deliveryRadiusKm: number;
}

/** @deprecated Unsupported in backend; retained only for legacy MockDbService tests until Phase 11. */
export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  secretMasked: string;
  createdAt: string;
  lastUsedAt?: string;
}

/** @deprecated Unsupported in backend; retained only for legacy MockDbService tests until Phase 11. */
export interface ApiKeySecretResponse {
  id: string;
  secret: string;
}

/** @deprecated Unsupported in backend; retained only for legacy MockDbService tests until Phase 11. */
export interface WebhookConfig {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
}
