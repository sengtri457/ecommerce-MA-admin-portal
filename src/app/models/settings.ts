export interface StoreProfile {
  storeName: string;
  contactEmail: string;
  supportPhone: string;
  currency: string;
  timezone: string;
  address: string;
  deliveryRadiusKm: number;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  secretMasked: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface ApiKeySecretResponse {
  id: string;
  secret: string;
}

export interface WebhookConfig {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
}
