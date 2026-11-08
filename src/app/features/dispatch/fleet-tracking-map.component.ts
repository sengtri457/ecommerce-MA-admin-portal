import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import mapboxgl from 'mapbox-gl';
import { environment } from '../../../environments/environment';
import { FleetRealtimeService } from './fleet-realtime.service';
import { createCourierMarkerElement } from './courier-marker';
import { CourierTelemetry } from '../../models/courier';

mapboxgl.accessToken = environment.mapboxToken;

@Component({
  selector: 'app-fleet-tracking-map',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full h-[calc(100dvh-15rem)] min-h-[480px] rounded-2xl overflow-hidden border border-neutral-800 shadow-xl bg-neutral-950">
      <!-- Map Container Canvas -->
      <div #mapContainer class="w-full h-full"></div>

      <!-- Floating Telemetry HUD Card -->
      <div class="absolute top-4 left-4 z-10 bg-neutral-900/90 backdrop-blur-md p-4 rounded-xl border border-neutral-700 shadow-2xl text-white min-w-48">
        <div class="flex items-center justify-between gap-3 mb-1">
          <span class="text-xs font-semibold uppercase tracking-wider text-neutral-400">Dispatch Fleet</span>
          <span class="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            LIVE
          </span>
        </div>
        <div class="text-2xl font-bold font-mono tracking-tight">
          {{ fleet.onlineCount() }} <span class="text-xs font-normal text-neutral-400">Couriers Online</span>
        </div>
        <div class="text-xs text-neutral-400 mt-1 flex items-center justify-between">
          <span>Phnom Penh Hub</span>
          <button
            type="button"
            (click)="centerOnHub()"
            class="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
          >
            Reset View
          </button>
        </div>
      </div>
    </div>
  `,
})
export class FleetTrackingMapComponent {
  protected readonly fleet = inject(FleetRealtimeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  readonly selectedCourierId = input<string | null>(null);
  readonly courierSelected = output<string>();

  private map: mapboxgl.Map | null = null;
  private readonly markers = new Map<string, mapboxgl.Marker>();

  constructor() {
    afterNextRender(() => {
      if (!mapboxgl.supported()) {
        this.fleet.connect();
        return;
      }

      try {
        this.map = new mapboxgl.Map({
          container: this.container().nativeElement,
          style: 'mapbox://styles/mapbox/dark-v11',
          center: [104.9282, 11.5564], // Phnom Penh Central Hub
          zoom: 13,
        });

        this.map.addControl(new mapboxgl.NavigationControl(), 'top-right');

        this.map.on('load', () => {
          this.fleet.connect();
          this.syncAllMarkers(this.fleet.couriers());
        });
      } catch (err) {
        // Fallback for headless test environments without WebGL
        this.fleet.connect();
      }
    });

    // Re-sync markers whenever telemetry updates
    effect(() => {
      const couriers = this.fleet.couriers();
      if (!this.map) return;
      this.syncAllMarkers(couriers);
    });

    this.destroyRef.onDestroy(() => {
      this.fleet.disconnect();
      this.markers.forEach((m) => m.remove());
      this.markers.clear();
      this.map?.remove();
    });
  }

  private syncAllMarkers(couriers: Record<string, CourierTelemetry>): void {
    if (!this.map) return;

    for (const c of Object.values(couriers)) {
      this.upsertMarker(c);
    }

    // Clean up markers for couriers that went offline
    for (const [id, marker] of this.markers.entries()) {
      if (!couriers[id]) {
        marker.remove();
        this.markers.delete(id);
      }
    }
  }

  private upsertMarker(c: CourierTelemetry): void {
    if (!this.map) return;

    let marker = this.markers.get(c.courierId);
    if (!marker) {
      const el = createCourierMarkerElement(c, {
        onClick: (id) => this.courierSelected.emit(id),
      });

      marker = new mapboxgl.Marker({
        element: el,
        rotationAlignment: 'map',
      })
        .setLngLat([c.longitude, c.latitude])
        .setRotation(c.bearing)
        .addTo(this.map);

      this.markers.set(c.courierId, marker);
    } else {
      marker.setLngLat([c.longitude, c.latitude]).setRotation(c.bearing);
    }
  }

  centerOnHub(): void {
    if (!this.map) return;
    this.map.flyTo({
      center: [104.9282, 11.5564],
      zoom: 13,
      essential: true,
    });
  }

  flyToCourier(c: CourierTelemetry): void {
    if (!this.map) return;
    this.map.flyTo({
      center: [c.longitude, c.latitude],
      zoom: 15,
      essential: true,
    });
  }
}
