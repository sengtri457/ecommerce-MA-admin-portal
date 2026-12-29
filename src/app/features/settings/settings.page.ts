import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { SettingsApi } from '../../api/settings.api';
import { applyFieldErrorsToForm, normalizeApiError } from '../../core/http/api-adapter';
import {
  StoreCurrency,
  StorePaymentMethodCode,
  UpdatePaymentMethodsRequest,
  UpdateStoreSettingsRequest,
} from '../../models/settings';
import { ToastService } from '../../shared/toast/toast.service';

type SettingsTab = 'general' | 'payments' | 'keys' | 'webhooks';

function paymentMethodsValidator(group: AbstractControl): ValidationErrors | null {
  const khqr = Boolean(group.get('bakongKhqrEnabled')?.value);
  const cod = Boolean(group.get('cashOnDeliveryEnabled')?.value);
  const defaultMethod = group.get('defaultPaymentMethod')?.value as StorePaymentMethodCode | null;

  if (!khqr && !cod) {
    return { noPaymentMethodEnabled: true };
  }
  if (defaultMethod === 'BAKONG_KHQR' && !khqr) {
    return { defaultMethodDisabled: true };
  }
  if (defaultMethod === 'CASH_ON_DELIVERY' && !cod) {
    return { defaultMethodDisabled: true };
  }
  return null;
}

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Settings</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Configure store identity, currency exchange rates, and checkout payment methods.
          </p>
        </div>
      </div>

      <!-- Settings Navigation Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex flex-wrap gap-6 -mb-px" aria-label="Settings sections">
          <button
            type="button"
            (click)="activeTab.set('general')"
            [class.border-[#944434]]="activeTab() === 'general'"
            [class.text-[#944434]]="activeTab() === 'general'"
            [class.border-transparent]="activeTab() !== 'general'"
            [class.text-neutral-500]="activeTab() !== 'general'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors"
            data-testid="tab-general"
          >
            Store Settings
          </button>
          <button
            type="button"
            (click)="activeTab.set('payments')"
            [class.border-[#944434]]="activeTab() === 'payments'"
            [class.text-[#944434]]="activeTab() === 'payments'"
            [class.border-transparent]="activeTab() !== 'payments'"
            [class.text-neutral-500]="activeTab() !== 'payments'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors"
            data-testid="tab-payments"
          >
            Payment Methods
          </button>
          <button
            type="button"
            (click)="activeTab.set('keys')"
            [class.border-[#944434]]="activeTab() === 'keys'"
            [class.text-[#944434]]="activeTab() === 'keys'"
            [class.border-transparent]="activeTab() !== 'keys'"
            [class.text-neutral-500]="activeTab() !== 'keys'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors inline-flex items-center gap-1.5"
            data-testid="tab-keys"
          >
            <span>API Keys</span>
            <span class="px-1.5 py-0.5 text-[10px] rounded bg-neutral-100 text-neutral-500">Deferred</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('webhooks')"
            [class.border-[#944434]]="activeTab() === 'webhooks'"
            [class.text-[#944434]]="activeTab() === 'webhooks'"
            [class.border-transparent]="activeTab() !== 'webhooks'"
            [class.text-neutral-500]="activeTab() !== 'webhooks'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors inline-flex items-center gap-1.5"
            data-testid="tab-webhooks"
          >
            <span>Webhooks</span>
            <span class="px-1.5 py-0.5 text-[10px] rounded bg-neutral-100 text-neutral-500">Deferred</span>
          </button>
        </nav>
      </div>

      <!-- TAB 1: Store Settings -->
      @if (activeTab() === 'general') {
        <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-6 max-w-3xl space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-semibold text-neutral-900">Store Configuration</h2>
              <p class="text-xs text-neutral-500 mt-0.5">
                Store contact details, base currency, KHR exchange rate, and tax metadata
              </p>
            </div>
            @if (settingsQuery.data()?.updatedAt; as updatedAt) {
              <span class="text-[11px] text-neutral-400">
                Updated {{ updatedAt | date: 'medium' }}
              </span>
            }
          </div>

          @if (settingsQuery.isLoading()) {
            <div class="space-y-4 animate-pulse" data-testid="settings-loading">
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
            </div>
          } @else if (settingsQuery.isError()) {
            <div class="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3" data-testid="settings-error">
              <p class="text-xs font-semibold text-rose-900">Failed to load store settings.</p>
              <p class="text-xs text-rose-700">{{ settingsErrorMessage() }}</p>
              <button
                type="button"
                (click)="settingsQuery.refetch()"
                class="px-3.5 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
              >
                Retry
              </button>
            </div>
          } @else {
            @if (settingsFormError()) {
              <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800" data-testid="settings-form-error">
                {{ settingsFormError() }}
              </div>
            }

            <form [formGroup]="settingsForm" (ngSubmit)="saveSettings()" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="store-name" class="block text-xs font-semibold text-neutral-700 mb-1">Store Name *</label>
                  <input
                    id="store-name"
                    type="text"
                    formControlName="storeName"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    data-testid="store-name-input"
                  />
                  @if (settingsFieldError('storeName'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1" data-testid="error-storeName">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="support-email" class="block text-xs font-semibold text-neutral-700 mb-1">Support Email *</label>
                  <input
                    id="support-email"
                    type="email"
                    formControlName="supportEmail"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    data-testid="store-email-input"
                  />
                  @if (settingsFieldError('supportEmail'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1" data-testid="error-supportEmail">{{ err }}</p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label for="support-phone" class="block text-xs font-semibold text-neutral-700 mb-1">Support Phone *</label>
                  <input
                    id="support-phone"
                    type="text"
                    formControlName="supportPhone"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    data-testid="store-phone-input"
                  />
                  @if (settingsFieldError('supportPhone'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="store-currency" class="block text-xs font-semibold text-neutral-700 mb-1">Base Currency *</label>
                  <select
                    id="store-currency"
                    formControlName="currency"
                    data-testid="store-currency-select"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="KHR">KHR</option>
                  </select>
                </div>

                <div>
                  <label for="exchange-rate-khr" class="block text-xs font-semibold text-neutral-700 mb-1">Exchange Rate (KHR per USD) *</label>
                  <input
                    id="exchange-rate-khr"
                    type="number"
                    step="0.01"
                    min="1"
                    max="999999.99"
                    formControlName="exchangeRateKhr"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    data-testid="exchange-rate-input"
                  />
                  @if (settingsFieldError('exchangeRateKhr'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1" data-testid="error-exchangeRateKhr">{{ err }}</p>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label for="vat-number" class="block text-xs font-semibold text-neutral-700 mb-1">VAT Number (optional)</label>
                  <input
                    id="vat-number"
                    type="text"
                    formControlName="vatNumber"
                    placeholder="e.g. K001-901234567"
                    class="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900"
                    data-testid="vat-number-input"
                  />
                  @if (settingsFieldError('vatNumber'); as err) {
                    <p class="text-[11px] text-rose-600 mt-1">{{ err }}</p>
                  }
                </div>

                <label class="inline-flex items-center gap-2.5 text-xs font-medium text-neutral-700 cursor-pointer pt-5">
                  <input
                    type="checkbox"
                    formControlName="autoAssignCouriers"
                    data-testid="auto-assign-checkbox"
                    class="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                  />
                  <span>Auto-assign couriers when available</span>
                </label>
              </div>

              <div class="flex items-center justify-end pt-4 border-t border-neutral-100">
                <button
                  type="submit"
                  [disabled]="settingsForm.invalid || saveSettingsMutation.isPending()"
                  class="px-4 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
                  data-testid="save-settings-btn"
                >
                  {{ saveSettingsMutation.isPending() ? 'Saving Changes...' : 'Save Store Settings' }}
                </button>
              </div>
            </form>
          }
        </div>
      }

      <!-- TAB 2: Payment Methods -->
      @if (activeTab() === 'payments') {
        <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-6 max-w-3xl space-y-6">
          <div>
            <h2 class="text-base font-semibold text-neutral-900">Checkout Payment Methods</h2>
            <p class="text-xs text-neutral-500 mt-0.5">
              Enable or disable storefront payment options. At least one method must remain enabled and set as the default.
            </p>
          </div>

          @if (settingsQuery.isLoading()) {
            <div class="space-y-3 animate-pulse">
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
            </div>
          } @else {
            @if (paymentFormError()) {
              <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800" data-testid="payment-form-error">
                {{ paymentFormError() }}
              </div>
            }

            <form [formGroup]="paymentMethodsForm" (ngSubmit)="savePaymentMethods()" class="space-y-4">
              <div class="space-y-3">
                <label class="p-4 border border-neutral-200 rounded-xl flex items-start justify-between gap-4 cursor-pointer hover:bg-neutral-50/50">
                  <div>
                    <p class="text-xs font-bold text-neutral-900">Bakong KHQR</p>
                    <p class="text-[11px] text-neutral-500 mt-0.5">
                      Instant QR payment in USD or KHR verified through Bakong Open API.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    formControlName="bakongKhqrEnabled"
                    (change)="onPaymentToggleChanged()"
                    data-testid="toggle-bakong-khqr"
                    class="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                  />
                </label>

                <label class="p-4 border border-neutral-200 rounded-xl flex items-start justify-between gap-4 cursor-pointer hover:bg-neutral-50/50">
                  <div>
                    <p class="text-xs font-bold text-neutral-900">Cash on Delivery (COD)</p>
                    <p class="text-[11px] text-neutral-500 mt-0.5">
                      Collect cash upon delivery; payment settles automatically when marked Delivered.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    formControlName="cashOnDeliveryEnabled"
                    (change)="onPaymentToggleChanged()"
                    data-testid="toggle-cod"
                    class="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                  />
                </label>
              </div>

              <div>
                <label for="default-payment-method" class="block text-xs font-semibold text-neutral-700 mb-1">
                  Default Payment Method *
                </label>
                <select
                  id="default-payment-method"
                  formControlName="defaultPaymentMethod"
                  data-testid="default-payment-method-select"
                  class="w-full max-w-xs px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
                >
                  <option
                    value="BAKONG_KHQR"
                    [disabled]="!paymentMethodsForm.controls.bakongKhqrEnabled.value"
                  >
                    Bakong KHQR
                  </option>
                  <option
                    value="CASH_ON_DELIVERY"
                    [disabled]="!paymentMethodsForm.controls.cashOnDeliveryEnabled.value"
                  >
                    Cash on Delivery
                  </option>
                </select>
              </div>

              @if (paymentMethodsForm.errors?.['noPaymentMethodEnabled']) {
                <p class="text-xs font-medium text-rose-700" data-testid="payment-invariant-error">
                  At least one payment method must remain enabled.
                </p>
              } @else if (paymentMethodsForm.errors?.['defaultMethodDisabled']) {
                <p class="text-xs font-medium text-rose-700" data-testid="payment-invariant-error">
                  The default payment method must be enabled.
                </p>
              }

              <div class="flex items-center justify-end pt-4 border-t border-neutral-100">
                <button
                  type="submit"
                  [disabled]="paymentMethodsForm.invalid || savePaymentMethodsMutation.isPending()"
                  data-testid="save-payment-methods-btn"
                  class="px-4 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
                >
                  {{ savePaymentMethodsMutation.isPending() ? 'Saving...' : 'Save Payment Methods' }}
                </button>
              </div>
            </form>
          }
        </div>
      }

      <!-- TAB 3: API Keys (Unsupported in Backend — Deferred) -->
      @if (activeTab() === 'keys') {
        <div
          class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-8 max-w-2xl space-y-3"
          data-testid="api-keys-deferred"
        >
          <span class="inline-flex px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            Backend Support Pending
          </span>
          <h2 class="text-base font-semibold text-neutral-900">Developer API Keys</h2>
          <p class="text-xs text-neutral-600 leading-relaxed">
            API key provisioning and revocation endpoints are not yet available in the Spring Boot backend.
            This section is disabled to prevent invalid API calls and will be activated once backend support ships.
          </p>
        </div>
      }

      <!-- TAB 4: Webhooks (Unsupported in Backend — Deferred) -->
      @if (activeTab() === 'webhooks') {
        <div
          class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-8 max-w-2xl space-y-3"
          data-testid="webhooks-deferred"
        >
          <span class="inline-flex px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            Backend Support Pending
          </span>
          <h2 class="text-base font-semibold text-neutral-900">Webhook Subscriptions</h2>
          <p class="text-xs text-neutral-600 leading-relaxed">
            Webhook subscription management endpoints are not yet available in the Spring Boot backend.
            This section is disabled to prevent invalid API calls and will be activated once backend support ships.
          </p>
        </div>
      }
    </div>
  `,
})
export class SettingsPage {
  private readonly settingsApi = inject(SettingsApi);
  private readonly fb = inject(FormBuilder);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<SettingsTab>('general');
  readonly settingsFormError = signal<string | null>(null);
  readonly paymentFormError = signal<string | null>(null);

  readonly settingsForm = this.fb.group({
    storeName: ['', [Validators.required, Validators.maxLength(100)]],
    supportEmail: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    supportPhone: ['', [Validators.required, Validators.maxLength(30)]],
    currency: ['USD' as StoreCurrency, [Validators.required, Validators.pattern(/^(USD|KHR)$/)]],
    exchangeRateKhr: [
      4100 as number | null,
      [Validators.required, Validators.min(1), Validators.max(999999.99)],
    ],
    vatNumber: ['', [Validators.maxLength(50)]],
    autoAssignCouriers: [false],
  });

  readonly paymentMethodsForm = this.fb.group(
    {
      bakongKhqrEnabled: [true],
      cashOnDeliveryEnabled: [true],
      defaultPaymentMethod: ['BAKONG_KHQR' as StorePaymentMethodCode, Validators.required],
    },
    { validators: paymentMethodsValidator },
  );

  readonly settingsQuery = injectQuery(() => ({
    queryKey: ['admin', 'settings'],
    queryFn: () => this.settingsApi.getSettings(),
  }));

  protected readonly settingsErrorMessage = computed<string>(() => {
    const err = this.settingsQuery.error();
    return err instanceof Error && err.message ? err.message : 'Unable to fetch store settings.';
  });

  protected readonly saveSettingsMutation = injectMutation(() => ({
    mutationFn: (request: UpdateStoreSettingsRequest) => this.settingsApi.updateSettings(request),
    onSuccess: (updated) => {
      this.settingsFormError.set(null);
      this.qc.setQueryData(['admin', 'settings'], updated);
      this.toast.success('Store settings saved successfully.');
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.settingsForm, apiErr);
      this.settingsFormError.set(apiErr.message);
      this.toast.error(apiErr.message);
    },
  }));

  protected readonly savePaymentMethodsMutation = injectMutation(() => ({
    mutationFn: (request: UpdatePaymentMethodsRequest) =>
      this.settingsApi.updatePaymentMethods(request),
    onSuccess: (updated) => {
      this.paymentFormError.set(null);
      this.qc.setQueryData(['admin', 'settings'], updated);
      this.toast.success('Payment method settings updated.');
    },
    onError: (err: unknown) => {
      const apiErr = normalizeApiError(err);
      applyFieldErrorsToForm(this.paymentMethodsForm, apiErr);
      this.paymentFormError.set(apiErr.message);
      this.toast.error(apiErr.message);
    },
  }));

  constructor() {
    effect(() => {
      const s = this.settingsQuery.data();
      if (s) {
        this.settingsForm.patchValue({
          storeName: s.storeName,
          supportEmail: s.supportEmail,
          supportPhone: s.supportPhone,
          currency: s.currency,
          exchangeRateKhr: s.exchangeRateKhr,
          vatNumber: s.vatNumber ?? '',
          autoAssignCouriers: s.autoAssignCouriers,
        });
        this.paymentMethodsForm.patchValue({
          bakongKhqrEnabled: s.bakongKhqrEnabled,
          cashOnDeliveryEnabled: s.cashOnDeliveryEnabled,
          defaultPaymentMethod: s.defaultPaymentMethod,
        });
      }
    });
  }

  settingsFieldError(controlName: string): string | null {
    const ctrl = this.settingsForm.get(controlName);
    if (!ctrl || !ctrl.errors) return null;
    if (ctrl.errors['server']) return String(ctrl.errors['server']);
    if (!ctrl.touched && !ctrl.dirty) return null;
    if (ctrl.errors['required']) return 'This field is required.';
    if (ctrl.errors['email']) return 'Enter a valid email address.';
    if (ctrl.errors['min']) return `Value must be at least ${ctrl.errors['min'].min}.`;
    if (ctrl.errors['max']) return `Value must not exceed ${ctrl.errors['max'].max}.`;
    if (ctrl.errors['maxlength']) return 'Exceeds maximum length.';
    return 'Invalid value.';
  }

  onPaymentToggleChanged(): void {
    const khqr = Boolean(this.paymentMethodsForm.controls.bakongKhqrEnabled.value);
    const cod = Boolean(this.paymentMethodsForm.controls.cashOnDeliveryEnabled.value);
    const currentDefault = this.paymentMethodsForm.controls.defaultPaymentMethod.value;

    if (currentDefault === 'BAKONG_KHQR' && !khqr && cod) {
      this.paymentMethodsForm.controls.defaultPaymentMethod.setValue('CASH_ON_DELIVERY');
    } else if (currentDefault === 'CASH_ON_DELIVERY' && !cod && khqr) {
      this.paymentMethodsForm.controls.defaultPaymentMethod.setValue('BAKONG_KHQR');
    }
    this.paymentMethodsForm.updateValueAndValidity();
  }

  async saveSettings(): Promise<void> {
    if (this.settingsForm.invalid || this.saveSettingsMutation.isPending()) {
      this.settingsForm.markAllAsTouched();
      return;
    }

    const raw = this.settingsForm.getRawValue();
    const request: UpdateStoreSettingsRequest = {
      storeName: (raw.storeName ?? '').trim(),
      supportEmail: (raw.supportEmail ?? '').trim(),
      supportPhone: (raw.supportPhone ?? '').trim(),
      currency: (raw.currency ?? 'USD') as StoreCurrency,
      exchangeRateKhr: Number(raw.exchangeRateKhr),
      vatNumber: raw.vatNumber?.trim() ? raw.vatNumber.trim() : null,
      autoAssignCouriers: Boolean(raw.autoAssignCouriers),
    };

    this.settingsFormError.set(null);
    try {
      await this.saveSettingsMutation.mutateAsync(request);
    } catch {
      // Handled in mutation onError
    }
  }

  async savePaymentMethods(): Promise<void> {
    if (this.paymentMethodsForm.invalid || this.savePaymentMethodsMutation.isPending()) {
      this.paymentMethodsForm.markAllAsTouched();
      return;
    }

    const raw = this.paymentMethodsForm.getRawValue();
    const request: UpdatePaymentMethodsRequest = {
      bakongKhqrEnabled: Boolean(raw.bakongKhqrEnabled),
      cashOnDeliveryEnabled: Boolean(raw.cashOnDeliveryEnabled),
      defaultPaymentMethod: (raw.defaultPaymentMethod ?? 'BAKONG_KHQR') as StorePaymentMethodCode,
    };

    this.paymentFormError.set(null);
    try {
      await this.savePaymentMethodsMutation.mutateAsync(request);
    } catch {
      // Handled in mutation onError
    }
  }
}
