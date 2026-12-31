import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsApi } from '../../api/settings.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminStoreSettings } from '../../models/settings';
import { ToastService } from '../../shared/toast/toast.service';
import { SettingsPage } from './settings.page';

describe('SettingsPage', () => {
  let fixture: ComponentFixture<SettingsPage>;
  let component: SettingsPage;

  let mockSettingsApi: {
    getSettings: ReturnType<typeof vi.fn>;
    updateSettings: ReturnType<typeof vi.fn>;
    updatePaymentMethods: ReturnType<typeof vi.fn>;
  };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  const mockSettings: AdminStoreSettings = {
    id: 'settings-uuid-1',
    storeName: 'MA Atelier Phnom Penh',
    supportEmail: 'support@ma-atelier.com',
    supportPhone: '+855 23 888 999',
    currency: 'USD',
    exchangeRateKhr: 4100,
    vatNumber: 'K001-901234567',
    autoAssignCouriers: false,
    bakongKhqrEnabled: true,
    cashOnDeliveryEnabled: true,
    defaultPaymentMethod: 'BAKONG_KHQR',
    updatedAt: '2026-11-05T10:00:00Z',
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  beforeEach(() => {
    mockSettingsApi = {
      getSettings: vi.fn().mockResolvedValue(mockSettings),
      updateSettings: vi.fn().mockResolvedValue(mockSettings),
      updatePaymentMethods: vi.fn().mockResolvedValue(mockSettings),
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: SettingsApi, useValue: mockSettingsApi },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(SettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads store settings via GET /admin/settings and updates via PUT /admin/settings', async () => {
    await flush();

    expect(mockSettingsApi.getSettings).toHaveBeenCalledTimes(1);
    expect(component.settingsForm.controls.storeName.value).toBe('MA Atelier Phnom Penh');
    expect(component.settingsForm.controls.exchangeRateKhr.value).toBe(4100);

    component.settingsForm.patchValue({
      storeName: 'MA Boutique',
      exchangeRateKhr: 4050,
      autoAssignCouriers: true,
    });
    await component.saveSettings();

    expect(mockSettingsApi.updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        storeName: 'MA Boutique',
        supportEmail: 'support@ma-atelier.com',
        supportPhone: '+855 23 888 999',
        currency: 'USD',
        exchangeRateKhr: 4050,
        autoAssignCouriers: true,
      }),
    );
  });

  it('validates exchangeRateKhr >= 1 and maps backend 400 validation errors to controls', async () => {
    await flush();

    component.settingsForm.controls.exchangeRateKhr.setValue(0.5);
    expect(component.settingsForm.invalid).toBe(true);

    component.settingsForm.controls.exchangeRateKhr.setValue(4100);
    mockSettingsApi.updateSettings.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: { supportEmail: 'Support email must be valid' },
      }),
    );

    await component.saveSettings();
    fixture.detectChanges();

    expect(component.settingsForm.controls.supportEmail.errors?.['server']).toBe(
      'Support email must be valid',
    );
  });

  it('enforces payment method toggle invariants and saves via PATCH /payment-methods', async () => {
    await flush();
    component.activeTab.set('payments');
    fixture.detectChanges();

    // Disabling current default auto-switches to the other enabled method
    component.paymentMethodsForm.controls.bakongKhqrEnabled.setValue(false);
    component.onPaymentToggleChanged();
    expect(component.paymentMethodsForm.controls.defaultPaymentMethod.value).toBe(
      'CASH_ON_DELIVERY',
    );
    expect(component.paymentMethodsForm.valid).toBe(true);

    // Disabling both methods makes the form invalid
    component.paymentMethodsForm.controls.cashOnDeliveryEnabled.setValue(false);
    component.onPaymentToggleChanged();
    fixture.detectChanges();
    expect(component.paymentMethodsForm.invalid).toBe(true);
    expect(component.paymentMethodsForm.errors?.['noPaymentMethodEnabled']).toBe(true);

    // Re-enable COD and save
    component.paymentMethodsForm.controls.cashOnDeliveryEnabled.setValue(true);
    component.onPaymentToggleChanged();
    await component.savePaymentMethods();

    expect(mockSettingsApi.updatePaymentMethods).toHaveBeenCalledWith({
      bakongKhqrEnabled: false,
      cashOnDeliveryEnabled: true,
      defaultPaymentMethod: 'CASH_ON_DELIVERY',
    });
  });

  it('hides unsupported API Keys and Webhooks tabs by default and never makes 404 HTTP calls', async () => {
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="tab-keys"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="tab-webhooks"]')).toBeNull();

    component.activeTab.set('keys');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="api-keys-deferred"]')).toBeTruthy();

    component.activeTab.set('webhooks');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="webhooks-deferred"]')).toBeTruthy();

    // Only initial getSettings() was ever called
    expect(mockSettingsApi.getSettings).toHaveBeenCalledTimes(1);
  });
});
