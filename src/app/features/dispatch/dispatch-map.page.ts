import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
  injectQueryClient,
} from '@tanstack/angular-query-experimental';
import { FleetRealtimeService } from './fleet-realtime.service';
import { FleetTrackingMapComponent } from './fleet-tracking-map.component';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { CourierTelemetry } from '../../models/courier';
import { OrderSummary, formatOrderPaymentMethod } from '../../models/order';
import { OrdersApi } from '../../api/orders.api';

@Component({
  selector: 'app-dispatch-map-page',
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, FleetTrackingMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!flags.dispatchMapEnabled) {
      <div
        class="max-w-2xl mx-auto my-8 p-8 bg-white border border-neutral-200 rounded-2xl shadow-xs text-center space-y-4"
        data-testid="dispatch-feature-deferred"
      >
        <span class="inline-block px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
          Backend Support Pending
        </span>
        <h1 class="text-xl font-bold text-neutral-900">Live Dispatch Map Is Unavailable</h1>
        <p class="text-xs text-neutral-600 leading-relaxed">
          Real-time courier GPS broadcasting and courier assignment endpoints are not yet implemented in the Spring Boot backend. Dispatch orders directly from Orders Pipeline.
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
    <div class="relative space-y-4">
      <!-- Top Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Live Dispatch & Fleet Map</h1>
          <p class="text-sm text-neutral-500 mt-1">
            Live courier locations, battery status, and instant delivery dispatch.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <button
            type="button"
            (click)="toggleOrdersDock()"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border shadow-xs transition-colors cursor-pointer"
            [class.bg-neutral-900]="showOrdersDock()"
            [class.text-white]="showOrdersDock()"
            [class.border-neutral-900]="showOrdersDock()"
            [class.bg-white]="!showOrdersDock()"
            [class.text-neutral-700]="!showOrdersDock()"
            [class.border-neutral-300]="!showOrdersDock()"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            Pending Orders ({{ unassignedOrders().length }})
          </button>
        </div>
      </div>

      <!-- Map & Overlay Viewport -->
      <div class="relative">
        <app-fleet-tracking-map
          #mapComp
          [selectedCourierId]="selectedCourierId()"
          (courierSelected)="onCourierSelected($event)"
        />

        <!-- Side Drawer 1: Selected Courier Telemetry -->
        @if (selectedCourier(); as courier) {
          <div
            class="absolute top-4 right-4 z-20 w-80 bg-neutral-900/95 backdrop-blur-md rounded-2xl border border-neutral-700 shadow-2xl p-5 text-white animate-in slide-in-from-right duration-200"
          >
            <div class="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div class="flex items-center gap-2.5">
                <span class="text-2xl leading-none">
                  {{ courier.vehicleType === 'SCOOTER' ? '🛵' : '🚐' }}
                </span>
                <div>
                  <h3 class="font-bold text-sm text-white font-mono">{{ courier.courierId }}</h3>
                  <span class="text-[11px] text-neutral-400 uppercase tracking-wider">{{ courier.vehicleType }}</span>
                </div>
              </div>
              <button
                type="button"
                (click)="selectedCourierId.set(null)"
                class="text-neutral-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
                aria-label="Close telemetry drawer"
              >
                &times;
              </button>
            </div>

            <!-- Telemetry Metrics Grid -->
            <div class="grid grid-cols-2 gap-3 py-4 text-xs">
              <div class="bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60">
                <span class="text-neutral-400 block text-[10px] uppercase">Live Speed</span>
                <span class="text-lg font-bold font-mono text-emerald-400">{{ courier.speedKmh }}</span>
                <span class="text-[10px] text-neutral-400 ml-1">km/h</span>
              </div>

              <div class="bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60">
                <span class="text-neutral-400 block text-[10px] uppercase">Battery</span>
                <span
                  class="text-lg font-bold font-mono"
                  [class.text-emerald-400]="courier.batteryPercent >= 50"
                  [class.text-amber-400]="courier.batteryPercent < 50 && courier.batteryPercent >= 20"
                  [class.text-red-400]="courier.batteryPercent < 20"
                >
                  {{ courier.batteryPercent }}%
                </span>
              </div>

              <div class="col-span-2 bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60 flex items-center justify-between">
                <div>
                  <span class="text-neutral-400 block text-[10px] uppercase">Bearing / Heading</span>
                  <span class="font-mono text-xs">{{ courier.bearing }}&deg; heading</span>
                </div>
                <div
                  class="w-7 h-7 rounded-full bg-neutral-700 flex items-center justify-center text-xs"
                  [style.transform]="'rotate(' + courier.bearing + 'deg)'"
                >
                  &uarr;
                </div>
              </div>
            </div>

            <!-- Active Delivery Assignment -->
            @if (courier.orderId) {
              <div class="p-3 bg-blue-950/60 border border-blue-800/60 rounded-xl text-xs space-y-1.5">
                <div class="flex items-center justify-between text-blue-300 font-medium">
                  <span>Assigned Order:</span>
                  <span class="font-mono">{{ courier.orderId }}</span>
                </div>
                <p class="text-[11px] text-neutral-300">In transit to destination in Phnom Penh.</p>
                <a
                  [routerLink]="['/orders']"
                  class="text-blue-400 hover:underline text-[11px] font-medium block pt-1"
                >
                  View Order Details &rarr;
                </a>
              </div>
            } @else {
              <div class="p-3 bg-neutral-800/40 border border-neutral-700/40 rounded-xl text-xs text-neutral-400 text-center">
                Currently available for dispatch.
              </div>
            }

            <div class="mt-4 pt-3 border-t border-neutral-800">
              <button
                type="button"
                (click)="focusOnCourier(courier)"
                class="w-full py-2 bg-white text-neutral-900 rounded-xl text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                Track & Center Camera
              </button>
            </div>
          </div>
        }

        <!-- Side Drawer 2: Pending Orders Dispatch Dock -->
        @if (showOrdersDock()) {
          <div
            class="absolute top-4 left-4 z-20 w-96 max-h-[calc(100vh-170px)] overflow-hidden flex flex-col bg-white/95 backdrop-blur-md rounded-2xl border border-neutral-200 shadow-2xl animate-in slide-in-from-left duration-200"
          >
            <div class="p-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
              <div>
                <h3 class="font-bold text-sm text-neutral-900">Unassigned Orders Queue</h3>
                <p class="text-xs text-neutral-500">Orders ready for immediate courier dispatch</p>
              </div>
              <button
                type="button"
                (click)="showOrdersDock.set(false)"
                class="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg transition-colors cursor-pointer"
                aria-label="Close dock"
              >
                &times;
              </button>
            </div>

            <div class="p-4 space-y-3 overflow-y-auto flex-1">
              @if (unassignedOrders().length === 0) {
                <div class="py-8 text-center text-xs text-neutral-500">
                  No unassigned orders pending dispatch.
                </div>
              } @else {
                @for (order of unassignedOrders(); track order.orderId) {
                  <div
                    class="p-3 border rounded-xl space-y-2 transition-colors"
                    [class.border-neutral-900]="highlightOrderId() === order.orderId"
                    [class.bg-neutral-50]="highlightOrderId() === order.orderId"
                    [class.border-neutral-200]="highlightOrderId() !== order.orderId"
                  >
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold font-mono text-neutral-900">{{ order.orderNumber }}</span>
                      <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                        {{ order.status }}
                      </span>
                    </div>

                    <div class="text-xs text-neutral-600">
                      <div class="font-medium text-neutral-800">
                        {{ order.itemCount }} {{ order.itemCount === 1 ? 'item' : 'items' }}
                      </div>
                      <div class="text-[11px] text-neutral-500 truncate">
                        {{ formatPaymentMethod(order.paymentMethod) }}
                      </div>
                    </div>

                    <div class="flex items-center justify-between pt-2 border-t border-neutral-100">
                      <span class="font-mono text-xs font-semibold text-neutral-900">
                        {{ order.totalAmount | currency:'USD' }}
                      </span>
                      <button
                        type="button"
                        (click)="autoDispatchOrder(order)"
                        [disabled]="dispatchMutation.isPending()"
                        class="px-2.5 py-1 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                      >
                        @if (dispatchMutation.isPending()) {
                          Dispatching...
                        } @else {
                          Dispatch Order
                        }
                      </button>
                    </div>
                  </div>
                }
              }
            </div>
          </div>
        }
      </div>
    </div>
    }
  `,
})
export class DispatchMapPage {
  protected readonly flags = inject(FEATURE_FLAGS);
  protected readonly fleet = inject(FleetRealtimeService);
  private readonly ordersApi = inject(OrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly qc = injectQueryClient();

  protected readonly mapComponent = viewChild<FleetTrackingMapComponent>('mapComp');

  // Route query parameter orderId
  readonly orderId = input<string | undefined>();

  protected readonly selectedCourierId = signal<string | null>(null);
  protected readonly showOrdersDock = signal<boolean>(false);
  protected readonly highlightOrderId = signal<string | null>(null);

  // Computed selected courier object
  protected readonly selectedCourier = computed<CourierTelemetry | null>(() => {
    const id = this.selectedCourierId();
    if (!id) return null;
    return this.fleet.couriers()[id] ?? null;
  });

  protected readonly formatPaymentMethod = formatOrderPaymentMethod;

  // Query orders ready for pickup / dispatch
  protected readonly ordersQuery = injectQuery(() => ({
    queryKey: ['orders', 'unassigned'],
    queryFn: () => this.ordersApi.list({ status: 'READY_FOR_PICKUP', size: 50 }),
    enabled: this.flags.dispatchMapEnabled,
  }));

  protected readonly unassignedOrders = computed<OrderSummary[]>(() => {
    const list = this.ordersQuery.data()?.content ?? [];
    return list.filter(
      (o) =>
        o.status === 'READY_FOR_PICKUP' || o.status === 'PAID' || o.status === 'PROCESSING',
    );
  });

  // Direct backend dispatch mutation (courier assignment endpoints are unsupported)
  protected readonly dispatchMutation = injectMutation(() => ({
    mutationFn: (orderId: string) => this.ordersApi.markDispatched(orderId),
    onSuccess: () => {
      void this.qc.invalidateQueries({ queryKey: ['orders'] });
    },
  }));

  constructor() {
    // If orderId is in query params, open orders dock and highlight it
    effect(() => {
      const id = this.orderId();
      if (id) {
        this.highlightOrderId.set(id);
        this.showOrdersDock.set(true);
      }
    });

    // Also check ActivatedRoute queryParams
    this.route.queryParams.subscribe((params) => {
      if (params['orderId']) {
        this.highlightOrderId.set(params['orderId']);
        this.showOrdersDock.set(true);
      }
    });
  }

  toggleOrdersDock(): void {
    this.showOrdersDock.update((v) => !v);
  }

  onCourierSelected(courierId: string): void {
    this.selectedCourierId.set(courierId);
  }

  focusOnCourier(c: CourierTelemetry): void {
    this.mapComponent()?.flyToCourier(c);
  }

  async autoDispatchOrder(order: OrderSummary): Promise<void> {
    try {
      await this.dispatchMutation.mutateAsync(order.orderId);
    } catch {
      // Error handling
    }
  }
}
