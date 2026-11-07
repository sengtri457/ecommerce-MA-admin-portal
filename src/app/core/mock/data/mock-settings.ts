import { ApiKey, StoreProfile, WebhookConfig } from '../../../models/settings';

export const INITIAL_MOCK_STORE_PROFILE: StoreProfile = {
  storeName: 'MA E-Commerce Flagship',
  contactEmail: 'operations@ma-store.com.kh',
  supportPhone: '+855 23 999 888',
  currency: 'USD',
  timezone: 'Asia/Phnom_Penh (GMT+7)',
  address: '#88 Preah Norodom Blvd, Daun Penh, Phnom Penh, Cambodia',
  deliveryRadiusKm: 25,
};

export const INITIAL_MOCK_API_KEYS: (ApiKey & { secretFull: string })[] = [
  {
    id: 'key-001',
    name: 'Production Mobile Client',
    prefix: 'ma_live_',
    secretMasked: 'ma_live_••••••••••••9a7b',
    secretFull: 'ma_live_sk_948fbc2948e71629a7b',
    createdAt: '2026-08-01T04:00:00Z',
    lastUsedAt: '2026-11-07T14:22:10Z',
  },
  {
    id: 'key-002',
    name: 'Fleet Dispatch Webhook Agent',
    prefix: 'ma_live_',
    secretMasked: 'ma_live_••••••••••••3c4d',
    secretFull: 'ma_live_sk_517ae00418c39913c4d',
    createdAt: '2026-09-15T09:30:00Z',
    lastUsedAt: '2026-11-07T15:10:04Z',
  },
  {
    id: 'key-003',
    name: 'Development Sandbox',
    prefix: 'ma_test_',
    secretMasked: 'ma_test_••••••••••••881e',
    secretFull: 'ma_test_sk_772df48831b1420881e',
    createdAt: '2026-10-10T11:00:00Z',
    lastUsedAt: '2026-11-06T18:45:00Z',
  },
];

export const INITIAL_MOCK_WEBHOOKS: WebhookConfig[] = [
  {
    id: 'wh-001',
    url: 'https://api.logistics-partner.com.kh/hooks/orders',
    events: ['order.dispatched', 'order.delivered'],
    active: true,
    createdAt: '2026-08-10T10:00:00Z',
  },
  {
    id: 'wh-002',
    url: 'https://notification-gateway.internal.ma/v1/sms',
    events: ['order.created', 'order.dispatched'],
    active: true,
    createdAt: '2026-09-01T14:30:00Z',
  },
];
