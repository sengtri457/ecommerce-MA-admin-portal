import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { supabase } from '../../core/supabase.client';
import { CourierTelemetry, VehicleType } from '../../models/courier';
import { environment } from '../../../environments/environment';

interface SimulatedCourierState {
  courierId: string;
  latitude: number;
  longitude: number;
  bearing: number;
  speedKmh: number;
  batteryPercent: number;
  vehicleType: VehicleType;
  orderId?: string;
  latStep: number;
  lngStep: number;
}

@Injectable({ providedIn: 'root' })
export class FleetRealtimeService implements OnDestroy {
  private readonly flags = inject(FEATURE_FLAGS);
  private channel: RealtimeChannel | null = null;
  private mockTimer: ReturnType<typeof setInterval> | null = null;

  private readonly _couriers = signal<Record<string, CourierTelemetry>>({});
  readonly couriers = this._couriers.asReadonly();
  readonly onlineCount = computed(() => Object.keys(this._couriers()).length);

  // Initial simulated couriers located in central Phnom Penh
  private simulatedFleet: SimulatedCourierState[] = [
    {
      courierId: 'cour-001',
      latitude: 11.5585,
      longitude: 104.9255,
      bearing: 45,
      speedKmh: 28,
      batteryPercent: 88,
      vehicleType: 'SCOOTER',
      orderId: 'ord-1007',
      latStep: 0.0004,
      lngStep: 0.0003,
    },
    {
      courierId: 'cour-002',
      latitude: 11.552,
      longitude: 104.931,
      bearing: 180,
      speedKmh: 34,
      batteryPercent: 65,
      vehicleType: 'SCOOTER',
      orderId: 'ord-1008',
      latStep: -0.0003,
      lngStep: 0.0002,
    },
    {
      courierId: 'cour-003',
      latitude: 11.564,
      longitude: 104.918,
      bearing: 270,
      speedKmh: 42,
      batteryPercent: 92,
      vehicleType: 'VAN',
      orderId: 'ord-1009',
      latStep: 0.0002,
      lngStep: -0.0004,
    },
    {
      courierId: 'cour-005',
      latitude: 11.571,
      longitude: 104.908,
      bearing: 90,
      speedKmh: 30,
      batteryPercent: 78,
      vehicleType: 'VAN',
      latStep: -0.0002,
      lngStep: 0.0003,
    },
  ];

  connect(): void {
    if (!this.flags.dispatchMapEnabled) {
      return;
    }
    if (this.channel || this.mockTimer) return;

    if (environment.useMockData) {
      this.startMockTelemetry();
      return;
    }

    try {
      this.channel = supabase
        .channel('fleet:telemetry')
        .on('broadcast', { event: 'location_update' }, ({ payload }) => {
          const update = payload as CourierTelemetry;
          this.applyUpdate(update);
        })
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            // Never silently fall back to simulated couriers in live mode.
            this.disconnect();
          }
        });
    } catch {
      this.disconnect();
    }
  }

  applyUpdate(update: CourierTelemetry): void {
    this._couriers.update((prev) => ({
      ...prev,
      [update.courierId]: update,
    }));
  }

  private startMockTelemetry(): void {
    // Initial emission
    const initialMap: Record<string, CourierTelemetry> = {};
    const now = new Date().toISOString();

    for (const c of this.simulatedFleet) {
      initialMap[c.courierId] = {
        courierId: c.courierId,
        latitude: c.latitude,
        longitude: c.longitude,
        bearing: c.bearing,
        speedKmh: c.speedKmh,
        batteryPercent: c.batteryPercent,
        vehicleType: c.vehicleType,
        orderId: c.orderId,
        updatedAt: now,
      };
    }
    this._couriers.set(initialMap);

    // Periodic position updates every 2.5 seconds
    this.mockTimer = setInterval(() => {
      const timestamp = new Date().toISOString();
      const updatedMap: Record<string, CourierTelemetry> = { ...this._couriers() };

      for (const c of this.simulatedFleet) {
        // Bounce within Phnom Penh city bounds
        if (c.latitude > 11.585 || c.latitude < 11.535) c.latStep *= -1;
        if (c.longitude > 104.945 || c.longitude < 104.895) c.lngStep *= -1;

        c.latitude += c.latStep;
        c.longitude += c.lngStep;

        // Dynamic bearing calculation from step direction
        const angleRad = Math.atan2(c.latStep, c.lngStep);
        let angleDeg = Math.round((angleRad * 180) / Math.PI);
        if (angleDeg < 0) angleDeg += 360;
        c.bearing = (90 - angleDeg + 360) % 360;

        // Speed fluctuation +/- 3 km/h
        c.speedKmh = Math.max(15, Math.min(50, c.speedKmh + (Math.random() * 6 - 3)));

        updatedMap[c.courierId] = {
          courierId: c.courierId,
          latitude: Number(c.latitude.toFixed(6)),
          longitude: Number(c.longitude.toFixed(6)),
          bearing: c.bearing,
          speedKmh: Math.round(c.speedKmh),
          batteryPercent: c.batteryPercent,
          vehicleType: c.vehicleType,
          orderId: c.orderId,
          updatedAt: timestamp,
        };
      }

      this._couriers.set(updatedMap);
    }, 2500);
  }

  disconnect(): void {
    if (this.mockTimer) {
      clearInterval(this.mockTimer);
      this.mockTimer = null;
    }

    if (this.channel) {
      try {
        supabase.removeChannel(this.channel);
      } catch {
        // Supabase cleanup safeguard
      }
      this.channel = null;
    }

    this._couriers.set({});
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
