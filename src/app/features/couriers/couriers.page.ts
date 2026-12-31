import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { injectMutation, injectQuery, injectQueryClient } from '@tanstack/angular-query-experimental';
import { CouriersApi } from '../../api/couriers.api';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { Courier, VehicleType } from '../../models/courier';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-couriers-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!flags.couriersEnabled) {
      <div
        class="max-w-2xl mx-auto my-8 p-8 bg-white border border-neutral-200 rounded-2xl shadow-xs text-center space-y-4"
        data-testid="couriers-feature-deferred"
      >
        <span class="inline-block px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
          Backend Support Pending
        </span>
        <h1 class="text-xl font-bold text-neutral-900">Couriers Fleet Management Is Unavailable</h1>
        <p class="text-xs text-neutral-600 leading-relaxed">
          Courier onboarding, shift management, and fleet telemetry endpoints are not yet implemented in the Spring Boot backend. Use Orders Pipeline to track fulfillment transitions directly.
        </p>
        <div class="pt-2">
          <a
            routerLink="/orders"
            class="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#944434] hover:bg-[#7d382b] rounded-lg transition-colors cursor-pointer"
          >
            Go to Orders Pipeline
          </a>
        </div>
      </div>
    } @else {
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Couriers & Fleet</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Manage couriers, monitor active shifts, and view vehicle telemetry.
          </p>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <a
            routerLink="/dispatch"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 shadow-xs cursor-pointer transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-[#944434]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            Live Tracking Map
          </a>
          <button
            type="button"
            (click)="openOnboardModal()"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 shadow-xs cursor-pointer transition-colors"
            data-testid="onboard-courier-btn"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Onboard Courier
          </button>
        </div>
      </div>

      <!-- Quick Metrics -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Total Couriers</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-1.5" data-testid="total-couriers-metric">
            {{ couriersQuery.data()?.totalElements ?? 0 }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Active on Shift</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-emerald-600 mt-1.5" data-testid="active-shift-metric">
            {{ onShiftCount() }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Off Duty</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-neutral-600 mt-1.5" data-testid="off-shift-metric">
            {{ offShiftCount() }}
          </p>
        </div>
        <div class="p-4 sm:p-5 bg-white border border-neutral-200/90 rounded-2xl shadow-xs transition-all duration-200 hover:shadow-md hover:border-neutral-300/80">
          <p class="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Low Battery (&lt; 50%)</p>
          <p class="text-2xl font-bold font-mono tracking-tight text-amber-600 mt-1.5">
            {{ lowBatteryCount() }}
          </p>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="p-4 bg-white border border-neutral-200/90 rounded-xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <!-- Shift Filter Tabs -->
        <div class="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg border border-neutral-200 overflow-x-auto">
          <button
            type="button"
            (click)="setShiftFilter('ALL')"
            [class.bg-white]="shiftFilter() === 'ALL'"
            [class.text-neutral-900]="shiftFilter() === 'ALL'"
            [class.shadow-xs]="shiftFilter() === 'ALL'"
            [class.text-neutral-600]="shiftFilter() !== 'ALL'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900 whitespace-nowrap"
            data-testid="shift-filter-all"
          >
            All Fleet
          </button>
          <button
            type="button"
            (click)="setShiftFilter('ON')"
            [class.bg-white]="shiftFilter() === 'ON'"
            [class.text-neutral-900]="shiftFilter() === 'ON'"
            [class.shadow-xs]="shiftFilter() === 'ON'"
            [class.text-neutral-600]="shiftFilter() !== 'ON'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900 whitespace-nowrap"
            data-testid="shift-filter-on"
          >
            On Shift
          </button>
          <button
            type="button"
            (click)="setShiftFilter('OFF')"
            [class.bg-white]="shiftFilter() === 'OFF'"
            [class.text-neutral-900]="shiftFilter() === 'OFF'"
            [class.shadow-xs]="shiftFilter() === 'OFF'"
            [class.text-neutral-600]="shiftFilter() !== 'OFF'"
            class="px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer hover:text-neutral-900 whitespace-nowrap"
            data-testid="shift-filter-off"
          >
            Off Shift
          </button>
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <!-- Vehicle Type Selector -->
          <select
            [value]="vehicleFilter()"
            (change)="onVehicleFilterChange($event)"
            class="px-3 py-1.5 text-xs font-medium bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
            data-testid="vehicle-filter-select"
          >
            <option value="ALL">All Vehicles</option>
            <option value="SCOOTER">Scooters Only</option>
            <option value="VAN">Vans Only</option>
          </select>

          <!-- Search Input -->
          <div class="relative min-w-48">
            <svg class="w-4 h-4 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search courier, phone, plate..."
              [value]="searchQuery()"
              (input)="onSearchInput($event)"
              class="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
              data-testid="courier-search-input"
            />
          </div>
        </div>
      </div>

      <!-- Couriers Table -->
      <div class="bg-white border border-neutral-200/90 rounded-xl shadow-xs overflow-hidden">
        @if (couriersQuery.isLoading()) {
          <div class="p-8 space-y-4 animate-pulse" data-testid="couriers-loading">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-12 bg-neutral-100 rounded-lg"></div>
            }
          </div>
        } @else if (couriersQuery.isError()) {
          <div class="p-8 text-center text-rose-600 bg-rose-50" data-testid="couriers-error">
            Failed to load couriers. Please try again.
          </div>
        } @else if ((couriersQuery.data()?.content ?? []).length === 0) {
          <div class="p-12 text-center text-sm text-neutral-500" data-testid="couriers-empty">
            No couriers found matching your filters.
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs text-neutral-600">
              <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-500 uppercase font-semibold">
                <tr>
                  <th class="px-5 py-3.5">Courier</th>
                  <th class="px-5 py-3.5">Vehicle</th>
                  <th class="px-5 py-3.5">Battery</th>
                  <th class="px-5 py-3.5">Shift Status</th>
                  <th class="px-5 py-3.5 text-right">Shift Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @for (courier of couriersQuery.data()?.content; track courier.id) {
                  <tr class="hover:bg-neutral-50/60 transition-colors" [attr.data-testid]="'courier-row-' + courier.id">
                    <td class="px-5 py-4">
                      <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-full bg-[#FBF2EE] border border-[#FADAD6] flex items-center justify-center font-bold text-[#944434] text-xs shrink-0">
                          {{ courier.name.slice(0, 2).toUpperCase() }}
                        </div>
                        <div>
                          <p class="font-semibold text-neutral-900 text-xs">{{ courier.name }}</p>
                          <p class="text-[11px] text-neutral-500">{{ courier.phone }}</p>
                        </div>
                      </div>
                    </td>

                    <td class="px-5 py-4">
                      <div class="flex items-center gap-1.5 font-medium text-neutral-800">
                        <span>{{ courier.vehicleType === 'SCOOTER' ? '🛵 Scooter' : '🚐 Delivery Van' }}</span>
                        <span class="text-[10px] font-mono px-1.5 py-0.5 bg-neutral-100 border border-neutral-200 rounded text-neutral-600">
                          {{ courier.plateNumber }}
                        </span>
                      </div>
                    </td>

                    <td class="px-5 py-4">
                      <div class="flex items-center gap-2">
                        <div class="w-16 h-2 bg-neutral-200 rounded-full overflow-hidden">
                          <div
                            class="h-full rounded-full transition-all"
                            [style.width.%]="courier.batteryPercent"
                            [class.bg-emerald-500]="courier.batteryPercent >= 50"
                            [class.bg-amber-500]="courier.batteryPercent >= 20 && courier.batteryPercent < 50"
                            [class.bg-rose-500]="courier.batteryPercent < 20"
                          ></div>
                        </div>
                        <span class="text-xs font-semibold text-neutral-700 font-mono">{{ courier.batteryPercent }}%</span>
                      </div>
                    </td>

                    <td class="px-5 py-4 whitespace-nowrap">
                      <app-status-badge
                        [status]="courier.activeShift ? 'SHIFT_ACTIVE' : 'NEUTRAL'"
                        [label]="courier.activeShift ? 'On Shift' : 'Off Shift'"
                        size="sm"
                      />
                    </td>

                    <td class="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="toggleShift(courier)"
                        [class.bg-rose-50]="courier.activeShift"
                        [class.text-rose-700]="courier.activeShift"
                        [class.border-rose-200]="courier.activeShift"
                        [class.hover:bg-rose-100]="courier.activeShift"
                        [class.bg-emerald-50]="!courier.activeShift"
                        [class.text-emerald-700]="!courier.activeShift"
                        [class.border-emerald-200]="!courier.activeShift"
                        [class.hover:bg-emerald-100]="!courier.activeShift"
                        class="px-2.5 py-1 text-xs font-medium border rounded-md cursor-pointer transition-colors"
                        [attr.data-testid]="'toggle-shift-btn-' + courier.id"
                      >
                        {{ courier.activeShift ? 'End Shift' : 'Start Shift' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Onboard Courier Modal -->
      @if (showOnboardModal()) {
        <div
          class="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          (click)="closeOnboardModal()"
          role="dialog"
          aria-modal="true"
        >
          <div
            class="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-md overflow-hidden animate-in fade-in duration-200"
            (click)="$event.stopPropagation()"
          >
            <div class="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
              <h3 class="text-base font-bold text-neutral-900">Onboard New Courier</h3>
              <button
                type="button"
                (click)="closeOnboardModal()"
                class="text-neutral-400 hover:text-neutral-600 cursor-pointer p-1"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form [formGroup]="onboardForm" (ngSubmit)="submitOnboard()" class="p-6 space-y-4">
              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
                <input
                  type="text"
                  formControlName="name"
                  placeholder="e.g. Seyha Prom"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                  data-testid="onboard-name-input"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-neutral-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  formControlName="phone"
                  placeholder="+855 12 000 000"
                  class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                  data-testid="onboard-phone-input"
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Vehicle Type</label>
                  <select
                    formControlName="vehicleType"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434] bg-white"
                    data-testid="onboard-vehicle-select"
                  >
                    <option value="SCOOTER">Scooter</option>
                    <option value="VAN">Delivery Van</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-neutral-700 mb-1">Plate Number</label>
                  <input
                    type="text"
                    formControlName="plateNumber"
                    placeholder="1AB-1234"
                    class="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#944434]/20 focus:border-[#944434]"
                    data-testid="onboard-plate-input"
                  />
                </div>
              </div>

              <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  (click)="closeOnboardModal()"
                  class="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="onboardForm.invalid || isSubmitting()"
                  class="px-4 py-1.5 text-xs font-semibold text-white bg-[#0E0E12] rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                  data-testid="submit-onboard-btn"
                >
                  {{ isSubmitting() ? 'Saving...' : 'Add to Fleet' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
    }
  `,
})
export class CouriersPage {
  protected readonly flags = inject(FEATURE_FLAGS);
  private readonly couriersApi = inject(CouriersApi);
  private readonly fb = inject(FormBuilder);
  private readonly qc = injectQueryClient();
  private readonly toast = inject(ToastService);

  readonly shiftFilter = signal<'ALL' | 'ON' | 'OFF'>('ALL');
  readonly vehicleFilter = signal<VehicleType | 'ALL'>('ALL');
  readonly searchQuery = signal<string>('');
  readonly showOnboardModal = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);

  readonly onboardForm = this.fb.group({
    name: ['', Validators.required],
    phone: ['', Validators.required],
    vehicleType: ['SCOOTER' as VehicleType, Validators.required],
    plateNumber: ['', Validators.required],
  });

  readonly couriersQuery = injectQuery(() => ({
    queryKey: [
      'admin',
      'couriers',
      {
        shift: this.shiftFilter(),
        vehicle: this.vehicleFilter(),
        search: this.searchQuery(),
      },
    ],
    queryFn: () =>
      this.couriersApi.list({
        shift: this.shiftFilter(),
        vehicleType: this.vehicleFilter(),
        search: this.searchQuery(),
        page: 0,
        size: 50,
      }),
    enabled: this.flags.couriersEnabled,
  }));

  readonly onShiftCount = computed(() => {
    const list = this.couriersQuery.data()?.content ?? [];
    return list.filter((c) => c.activeShift).length;
  });

  readonly offShiftCount = computed(() => {
    const list = this.couriersQuery.data()?.content ?? [];
    return list.filter((c) => !c.activeShift).length;
  });

  readonly lowBatteryCount = computed(() => {
    const list = this.couriersQuery.data()?.content ?? [];
    return list.filter((c) => c.batteryPercent < 50).length;
  });

  setShiftFilter(filter: 'ALL' | 'ON' | 'OFF'): void {
    this.shiftFilter.set(filter);
  }

  onVehicleFilterChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as VehicleType | 'ALL';
    this.vehicleFilter.set(val);
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchQuery.set(val);
  }

  async toggleShift(courier: Courier): Promise<void> {
    const updated = await this.couriersApi.toggleShift(courier.id, !courier.activeShift);
    this.qc.invalidateQueries({ queryKey: ['admin', 'couriers'] });
    this.toast.success(
      `Courier ${courier.name} shift is now ${updated.activeShift ? 'ACTIVE' : 'OFF DUTY'}.`
    );
  }

  openOnboardModal(): void {
    this.onboardForm.reset({
      name: '',
      phone: '',
      vehicleType: 'SCOOTER',
      plateNumber: '',
    });
    this.showOnboardModal.set(true);
  }

  closeOnboardModal(): void {
    this.showOnboardModal.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showOnboardModal()) {
      this.closeOnboardModal();
    }
  }

  async submitOnboard(): Promise<void> {
    if (this.onboardForm.invalid) return;

    this.isSubmitting.set(true);
    try {
      const val = this.onboardForm.getRawValue();
      const created = await this.couriersApi.create({
        name: val.name!,
        phone: val.phone!,
        vehicleType: val.vehicleType!,
        plateNumber: val.plateNumber!,
      });
      this.qc.invalidateQueries({ queryKey: ['admin', 'couriers'] });
      this.toast.success(`Courier ${created.name} onboarded successfully.`);
      this.closeOnboardModal();
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
