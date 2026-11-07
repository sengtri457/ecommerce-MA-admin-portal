import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsPage } from './settings.page';
import { SettingsApi } from '../../api/settings.api';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ApiKey, StoreProfile, WebhookConfig } from '../../models/settings';

describe('SettingsPage', () => {
  let fixture: ComponentFixture<SettingsPage>;
  let component: SettingsPage;
  let mockSettingsApi: {
    getProfile: ReturnType<typeof vi.fn>;
    updateProfile: ReturnType<typeof vi.fn>;
    listApiKeys: ReturnType<typeof vi.fn>;
    revealApiKey: ReturnType<typeof vi.fn>;
    createApiKey: ReturnType<typeof vi.fn>;
    revokeApiKey: ReturnType<typeof vi.fn>;
    listWebhooks: ReturnType<typeof vi.fn>;
    createWebhook: ReturnType<typeof vi.fn>;
    toggleWebhookActive: ReturnType<typeof vi.fn>;
    deleteWebhook: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: { open: ReturnType<typeof vi.fn> };

  const mockProfile: StoreProfile = {
    storeName: 'MA E-Commerce Flagship',
    contactEmail: 'operations@ma-store.com.kh',
    supportPhone: '+855 23 999 888',
    currency: 'USD',
    timezone: 'Asia/Phnom_Penh (GMT+7)',
    address: '#88 Preah Norodom Blvd, Phnom Penh',
    deliveryRadiusKm: 25,
  };

  const mockKeys: ApiKey[] = [
    {
      id: 'key-001',
      name: 'Production Mobile Client',
      prefix: 'ma_live_',
      secretMasked: 'ma_live_••••••••••••9a7b',
      createdAt: '2026-08-01T04:00:00Z',
    },
  ];

  const mockWebhooks: WebhookConfig[] = [
    {
      id: 'wh-001',
      url: 'https://api.logistics.com/hooks',
      events: ['order.dispatched'],
      active: true,
      createdAt: '2026-08-10T10:00:00Z',
    },
  ];

  beforeEach(async () => {
    mockSettingsApi = {
      getProfile: vi.fn().mockResolvedValue(mockProfile),
      updateProfile: vi.fn().mockResolvedValue({ ...mockProfile, storeName: 'Updated Name' }),
      listApiKeys: vi.fn().mockResolvedValue(mockKeys),
      revealApiKey: vi.fn().mockResolvedValue({ id: 'key-001', secret: 'ma_live_sk_unmasked_secret_123' }),
      createApiKey: vi.fn().mockResolvedValue(mockKeys[0]),
      revokeApiKey: vi.fn().mockResolvedValue(undefined),
      listWebhooks: vi.fn().mockResolvedValue(mockWebhooks),
      createWebhook: vi.fn().mockResolvedValue(mockWebhooks[0]),
      toggleWebhookActive: vi.fn().mockResolvedValue({ ...mockWebhooks[0], active: false }),
      deleteWebhook: vi.fn().mockResolvedValue(undefined),
    };

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
        ),
        { provide: SettingsApi, useValue: mockSettingsApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and loads profile form', async () => {
    expect(fixture.nativeElement.textContent).toContain('Settings');
    expect(mockSettingsApi.getProfile).toHaveBeenCalled();

    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(component.profileForm.value.storeName).toBe('MA E-Commerce Flagship');
  });

  it('submits updated profile form when Save Profile is clicked', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    component.profileForm.patchValue({ storeName: 'Updated Name' });
    await component.saveProfile();

    expect(mockSettingsApi.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ storeName: 'Updated Name' })
    );
  });

  it('switches to API Keys tab, reveals secret and revokes key with confirmation', async () => {
    component.activeTab.set('keys');
    fixture.detectChanges();

    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(mockSettingsApi.listApiKeys).toHaveBeenCalled();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Production Mobile Client');
    expect(el.textContent).toContain('ma_live_••••••••••••9a7b');

    // Reveal secret
    await component.revealKey('key-001');
    fixture.detectChanges();
    expect(mockSettingsApi.revealApiKey).toHaveBeenCalledWith('key-001');
    expect(component.revealedSecrets()['key-001']).toBe('ma_live_sk_unmasked_secret_123');

    // Revoke key
    await component.revokeKey(mockKeys[0]);
    expect(mockConfirmDialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ danger: true, title: 'Revoke API Key' })
    );
    expect(mockSettingsApi.revokeApiKey).toHaveBeenCalledWith('key-001');
  });

  it('switches to Webhooks tab, toggles active state and deletes webhook', async () => {
    component.activeTab.set('webhooks');
    fixture.detectChanges();

    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(mockSettingsApi.listWebhooks).toHaveBeenCalled();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('https://api.logistics.com/hooks');

    // Toggle active
    await component.toggleWebhook(mockWebhooks[0]);
    expect(mockSettingsApi.toggleWebhookActive).toHaveBeenCalledWith('wh-001', false);

    // Delete webhook
    await component.deleteWebhook('wh-001');
    expect(mockSettingsApi.deleteWebhook).toHaveBeenCalledWith('wh-001');
  });
});
