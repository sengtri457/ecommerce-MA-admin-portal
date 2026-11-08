import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { SettingsApi } from '../../api/settings.api';
import { ApiKey, StoreProfile, WebhookConfig } from '../../models/settings';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';

type SettingsTab = 'profile' | 'keys' | 'webhooks';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Settings</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage store configuration, developer API keys, and webhook integrations.
          </p>
        </div>
      </div>

      <!-- Settings Navigation Tabs -->
      <div class="border-b border-neutral-200">
        <nav class="flex gap-6 -mb-px">
          <button
            type="button"
            (click)="activeTab.set('profile')"
            [class.border-[#944434]]="activeTab() === 'profile'"
            [class.text-[#944434]]="activeTab() === 'profile'"
            [class.border-transparent]="activeTab() !== 'profile'"
            [class.text-neutral-500]="activeTab() !== 'profile'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors"
            data-testid="tab-profile"
          >
            Store Profile
          </button>
          <button
            type="button"
            (click)="activeTab.set('keys')"
            [class.border-[#944434]]="activeTab() === 'keys'"
            [class.text-[#944434]]="activeTab() === 'keys'"
            [class.border-transparent]="activeTab() !== 'keys'"
            [class.text-neutral-500]="activeTab() !== 'keys'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors"
            data-testid="tab-keys"
          >
            API Keys & Security
          </button>
          <button
            type="button"
            (click)="activeTab.set('webhooks')"
            [class.border-[#944434]]="activeTab() === 'webhooks'"
            [class.text-[#944434]]="activeTab() === 'webhooks'"
            [class.border-transparent]="activeTab() !== 'webhooks'"
            [class.text-neutral-500]="activeTab() !== 'webhooks'"
            class="py-3 px-1 border-b-2 font-medium text-xs cursor-pointer hover:text-neutral-700 transition-colors"
            data-testid="tab-webhooks"
          >
            Webhooks
          </button>
        </nav>
      </div>

      <!-- TAB 1: Store Profile -->
      @if (activeTab() === 'profile') {
        <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-6 max-w-3xl space-y-6">
          <div>
            <h2 class="text-base font-semibold text-neutral-900">Store Profile Configuration</h2>
            <p class="text-xs text-neutral-500 mt-0.5">Store identity and dispatch settings</p>
          </div>

          @if (profileQuery.isLoading()) {
            <div class="space-y-4 animate-pulse">
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
              <div class="h-10 bg-neutral-100 rounded-lg"></div>
            </div>
          } @else {
            <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Store Name</label>
                  <input
                    type="text"
                    formControlName="storeName"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                    data-testid="store-name-input"
                  />
                </div>

                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Contact Email</label>
                  <input
                    type="email"
                    formControlName="contactEmail"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                    data-testid="store-email-input"
                  />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Support Phone</label>
                  <input
                    type="text"
                    formControlName="supportPhone"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                    data-testid="store-phone-input"
                  />
                </div>

                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Currency</label>
                  <select
                    formControlName="currency"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434] bg-white"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="KHR">KHR (៛)</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Delivery Radius (km)</label>
                  <input
                    type="number"
                    formControlName="deliveryRadiusKm"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                    data-testid="delivery-radius-input"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Dispatch Hub Address</label>
                <input
                  type="text"
                  formControlName="address"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                  data-testid="store-address-input"
                />
              </div>

              <div class="flex items-center justify-between pt-4 border-t border-neutral-100">
                @if (saveSuccess()) {
                  <span class="text-xs font-semibold text-emerald-600 flex items-center gap-1" data-testid="save-success-msg">
                    ✓ Profile settings saved successfully!
                  </span>
                } @else {
                  <span></span>
                }

                <button
                  type="submit"
                  [disabled]="profileForm.invalid || isSavingProfile()"
                  class="px-4 py-2 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                  data-testid="save-profile-btn"
                >
                  {{ isSavingProfile() ? 'Saving Changes...' : 'Save Profile' }}
                </button>
              </div>
            </form>
          }
        </div>
      }

      <!-- TAB 2: API Keys -->
      @if (activeTab() === 'keys') {
        <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-6 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 class="text-base font-semibold text-neutral-900">Developer API Keys</h2>
              <p class="text-xs text-neutral-500 mt-0.5">
                Manage secret keys for mobile applications and fleet telemetry integrations
              </p>
            </div>
            <button
              type="button"
              (click)="openKeyModal()"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 cursor-pointer shadow-xs transition-colors"
              data-testid="create-key-btn"
            >
              + Generate New Key
            </button>
          </div>

          <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            <span class="font-bold">Security Notice:</span> API keys carry administrative permissions. Keep secret keys safe and never commit them to client-side repositories.
          </div>

          @if (keysQuery.isLoading()) {
            <div class="space-y-3 animate-pulse">
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
            </div>
          } @else if ((keysQuery.data() ?? []).length === 0) {
            <p class="text-xs text-neutral-500 italic p-6 text-center">No active API keys found.</p>
          } @else {
            <div class="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
              @for (key of keysQuery.data(); track key.id) {
                <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/50 transition-colors" [attr.data-testid]="'key-row-' + key.id">
                  <div>
                    <div class="flex items-center gap-2">
                      <p class="text-xs font-bold text-neutral-900">{{ key.name }}</p>
                      <span class="px-2 py-0.5 text-[10px] font-mono bg-neutral-100 border border-neutral-200 rounded text-neutral-600">
                        {{ key.prefix }}
                      </span>
                    </div>

                    <!-- Secret display (masked by default or revealed) -->
                    <div class="flex items-center gap-2 mt-1">
                      <span class="text-xs font-mono font-medium text-neutral-600 bg-neutral-100/70 px-2 py-1 rounded" [attr.data-testid]="'secret-display-' + key.id">
                        {{ isRevealed(key.id) ? revealedSecrets()[key.id] : key.secretMasked }}
                      </span>

                      @if (!isRevealed(key.id)) {
                        <button
                          type="button"
                          (click)="revealKey(key.id)"
                          class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] cursor-pointer"
                          [attr.data-testid]="'reveal-key-btn-' + key.id"
                        >
                          Reveal
                        </button>
                      } @else {
                        <button
                          type="button"
                          (click)="copySecret(revealedSecrets()[key.id], key.id)"
                          class="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                          [attr.data-testid]="'copy-key-btn-' + key.id"
                        >
                          {{ copiedKeyId() === key.id ? 'Copied!' : 'Copy' }}
                        </button>
                      }
                    </div>

                    <p class="text-[11px] text-neutral-400 mt-1">
                      Created {{ key.createdAt | date: 'mediumDate' }}
                      @if (key.lastUsedAt) {
                        &bull; Last used {{ key.lastUsedAt | date: 'short' }}
                      }
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      (click)="revokeKey(key)"
                      class="px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer transition-colors"
                      [attr.data-testid]="'revoke-key-btn-' + key.id"
                    >
                      Revoke Key
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- TAB 3: Webhooks -->
      @if (activeTab() === 'webhooks') {
        <div class="bg-white border border-neutral-200/90 rounded-2xl shadow-xs p-6 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 class="text-base font-semibold text-neutral-900">Webhook Event Subscriptions</h2>
              <p class="text-xs text-neutral-500 mt-0.5">
                Send real-time HTTP payloads to external microservices on store lifecycle events
              </p>
            </div>
            <button
              type="button"
              (click)="openWebhookModal()"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 cursor-pointer shadow-xs transition-colors"
              data-testid="create-webhook-btn"
            >
              + Add Endpoint
            </button>
          </div>

          @if (webhooksQuery.isLoading()) {
            <div class="space-y-3 animate-pulse">
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
              <div class="h-14 bg-neutral-100 rounded-lg"></div>
            </div>
          } @else if ((webhooksQuery.data() ?? []).length === 0) {
            <p class="text-xs text-neutral-500 italic p-6 text-center">No webhook endpoints registered.</p>
          } @else {
            <div class="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
              @for (hook of webhooksQuery.data(); track hook.id) {
                <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/50 transition-colors" [attr.data-testid]="'webhook-row-' + hook.id">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="w-2 h-2 rounded-full" [class.bg-emerald-500]="hook.active" [class.bg-neutral-400]="!hook.active"></span>
                      <p class="text-xs font-mono font-bold text-neutral-900">{{ hook.url }}</p>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5 mt-2">
                      @for (ev of hook.events; track ev) {
                        <span class="px-2 py-0.5 text-[10px] font-semibold bg-neutral-100 border border-neutral-200 rounded text-neutral-700">
                          {{ ev }}
                        </span>
                      }
                    </div>
                  </div>

                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      (click)="toggleWebhook(hook)"
                      class="px-2.5 py-1 text-xs font-medium border rounded-md cursor-pointer transition-colors"
                      [class.bg-neutral-100]="hook.active"
                      [class.text-neutral-700]="hook.active"
                      [class.bg-emerald-50]="!hook.active"
                      [class.text-emerald-700]="!hook.active"
                      [attr.data-testid]="'toggle-webhook-btn-' + hook.id"
                    >
                      {{ hook.active ? 'Disable' : 'Enable' }}
                    </button>
                    <button
                      type="button"
                      (click)="deleteWebhook(hook.id)"
                      class="p-1 text-neutral-400 hover:text-rose-600 cursor-pointer"
                      [attr.data-testid]="'delete-webhook-btn-' + hook.id"
                      aria-label="Delete webhook"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- Create API Key Modal -->
      @if (showKeyModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-sm overflow-hidden p-6 space-y-4">
            <h3 class="text-base font-bold text-neutral-900">Generate New API Key</h3>
            <div>
              <label class="block text-xs font-semibold text-neutral-700 mb-1">Key Description / Name</label>
              <input
                type="text"
                [value]="newKeyName()"
                (input)="newKeyName.set($any($event.target).value)"
                placeholder="e.g. Analytics Exporter Service"
                class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                data-testid="new-key-name-input"
              />
            </div>
            <div class="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                (click)="showKeyModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="submitCreateKey()"
                [disabled]="!newKeyName().trim()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                data-testid="confirm-create-key-btn"
              >
                Generate Key
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add Webhook Modal -->
      @if (showWebhookModal()) {
        <div class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden p-6 space-y-4">
            <h3 class="text-base font-bold text-neutral-900">Add Webhook Endpoint</h3>
            <div>
              <label class="block text-xs font-semibold text-neutral-700 mb-1">Endpoint URL (HTTPS)</label>
              <input
                type="url"
                [value]="newWebhookUrl()"
                (input)="newWebhookUrl.set($any($event.target).value)"
                placeholder="https://your-service.com/webhook"
                class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                data-testid="new-webhook-url-input"
              />
            </div>
            <div>
              <label class="block text-xs font-semibold text-neutral-700 mb-2">Subscribe to Events</label>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked disabled class="rounded text-[#944434] focus:ring-[#944434]" />
                  <span>order.created</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked disabled class="rounded text-[#944434] focus:ring-[#944434]" />
                  <span>order.dispatched</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked disabled class="rounded text-[#944434] focus:ring-[#944434]" />
                  <span>order.delivered</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked disabled class="rounded text-[#944434] focus:ring-[#944434]" />
                  <span>stock.low</span>
                </label>
              </div>
            </div>
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                (click)="showWebhookModal.set(false)"
                class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="submitCreateWebhook()"
                [disabled]="!newWebhookUrl().trim()"
                class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                data-testid="confirm-create-webhook-btn"
              >
                Save Endpoint
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SettingsPage {
  private readonly settingsApi = inject(SettingsApi);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly qc = injectQueryClient();

  readonly activeTab = signal<SettingsTab>('profile');
  readonly isSavingProfile = signal<boolean>(false);
  readonly saveSuccess = signal<boolean>(false);

  // API Key state
  readonly showKeyModal = signal<boolean>(false);
  readonly newKeyName = signal<string>('');
  readonly revealedSecrets = signal<Record<string, string>>({});
  readonly copiedKeyId = signal<string | null>(null);

  // Webhook state
  readonly showWebhookModal = signal<boolean>(false);
  readonly newWebhookUrl = signal<string>('');

  readonly profileForm = this.fb.group({
    storeName: ['', Validators.required],
    contactEmail: ['', [Validators.required, Validators.email]],
    supportPhone: ['', Validators.required],
    currency: ['USD', Validators.required],
    timezone: ['Asia/Phnom_Penh (GMT+7)', Validators.required],
    address: ['', Validators.required],
    deliveryRadiusKm: [25, [Validators.required, Validators.min(1)]],
  });

  readonly profileQuery = injectQuery(() => ({
    queryKey: ['admin', 'settings', 'profile'],
    queryFn: () => this.settingsApi.getProfile(),
  }));

  readonly keysQuery = injectQuery(() => ({
    queryKey: ['admin', 'settings', 'api-keys'],
    queryFn: () => this.settingsApi.listApiKeys(),
    enabled: this.activeTab() === 'keys',
  }));

  readonly webhooksQuery = injectQuery(() => ({
    queryKey: ['admin', 'settings', 'webhooks'],
    queryFn: () => this.settingsApi.listWebhooks(),
    enabled: this.activeTab() === 'webhooks',
  }));

  constructor() {
    effect(() => {
      const p = this.profileQuery.data();
      if (p) {
        this.profileForm.patchValue({
          storeName: p.storeName,
          contactEmail: p.contactEmail,
          supportPhone: p.supportPhone,
          currency: p.currency,
          timezone: p.timezone,
          address: p.address,
          deliveryRadiusKm: p.deliveryRadiusKm,
        });
      }
    });
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;

    this.isSavingProfile.set(true);
    try {
      const formVal = this.profileForm.getRawValue();
      await this.settingsApi.updateProfile({
        storeName: formVal.storeName!,
        contactEmail: formVal.contactEmail!,
        supportPhone: formVal.supportPhone!,
        currency: formVal.currency!,
        timezone: formVal.timezone!,
        address: formVal.address!,
        deliveryRadiusKm: Number(formVal.deliveryRadiusKm!),
      });
      this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'profile'] });
      this.saveSuccess.set(true);
      setTimeout(() => this.saveSuccess.set(false), 3000);
    } finally {
      this.isSavingProfile.set(false);
    }
  }

  // --- API Key Handlers ---

  isRevealed(keyId: string): boolean {
    return !!this.revealedSecrets()[keyId];
  }

  async revealKey(keyId: string): Promise<void> {
    const res = await this.settingsApi.revealApiKey(keyId);
    this.revealedSecrets.update((map) => ({ ...map, [keyId]: res.secret }));
  }

  async copySecret(secret: string, keyId: string): Promise<void> {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(secret);
    }
    this.copiedKeyId.set(keyId);
    setTimeout(() => this.copiedKeyId.set(null), 2000);
  }

  openKeyModal(): void {
    this.newKeyName.set('');
    this.showKeyModal.set(true);
  }

  async submitCreateKey(): Promise<void> {
    if (!this.newKeyName().trim()) return;

    await this.settingsApi.createApiKey(this.newKeyName().trim());
    this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'api-keys'] });
    this.showKeyModal.set(false);
  }

  async revokeKey(key: ApiKey): Promise<void> {
    const confirmed = await this.confirmDialog.open({
      title: 'Revoke API Key',
      message: `Are you sure you want to permanently revoke "${key.name}"? Any active integrations using this key will immediately fail.`,
      confirmText: 'Revoke Key',
      danger: true,
    });

    if (confirmed) {
      await this.settingsApi.revokeApiKey(key.id);
      this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'api-keys'] });
    }
  }

  // --- Webhook Handlers ---

  openWebhookModal(): void {
    this.newWebhookUrl.set('');
    this.showWebhookModal.set(true);
  }

  async submitCreateWebhook(): Promise<void> {
    if (!this.newWebhookUrl().trim()) return;

    await this.settingsApi.createWebhook({
      url: this.newWebhookUrl().trim(),
      events: ['order.created', 'order.dispatched', 'order.delivered', 'stock.low'],
    });
    this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'webhooks'] });
    this.showWebhookModal.set(false);
  }

  async toggleWebhook(hook: WebhookConfig): Promise<void> {
    await this.settingsApi.toggleWebhookActive(hook.id, !hook.active);
    this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'webhooks'] });
  }

  async deleteWebhook(id: string): Promise<void> {
    await this.settingsApi.deleteWebhook(id);
    this.qc.invalidateQueries({ queryKey: ['admin', 'settings', 'webhooks'] });
  }
}
