import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FleetRealtimeService } from './fleet-realtime.service';

describe('FleetRealtimeService', () => {
  let service: FleetRealtimeService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FleetRealtimeService],
    });
    service = TestBed.inject(FleetRealtimeService);
  });

  afterEach(() => {
    service.disconnect();
  });

  it('initializes with empty couriers and zero online count', () => {
    expect(service.couriers()).toEqual({});
    expect(service.onlineCount()).toBe(0);
  });

  it('connect() populates simulated fleet telemetry in mock mode', () => {
    service.connect();

    const fleet = service.couriers();
    expect(Object.keys(fleet).length).toBeGreaterThan(0);
    expect(service.onlineCount()).toBeGreaterThan(0);

    const firstCourier = Object.values(fleet)[0];
    expect(firstCourier.latitude).toBeDefined();
    expect(firstCourier.longitude).toBeDefined();
    expect(firstCourier.bearing).toBeDefined();
    expect(firstCourier.speedKmh).toBeGreaterThanOrEqual(15);
  });

  it('applyUpdate() merges new telemetry update into the signal', () => {
    service.applyUpdate({
      courierId: 'cour-test-999',
      latitude: 11.55,
      longitude: 104.92,
      bearing: 90,
      speedKmh: 35,
      batteryPercent: 85,
      vehicleType: 'SCOOTER',
      updatedAt: '2026-11-07T12:00:00Z',
    });

    const fleet = service.couriers();
    expect(fleet['cour-test-999']).toBeDefined();
    expect(fleet['cour-test-999'].speedKmh).toBe(35);
    expect(service.onlineCount()).toBe(1);
  });

  it('disconnect() resets couriers and clears timers', () => {
    service.connect();
    expect(service.onlineCount()).toBeGreaterThan(0);

    service.disconnect();
    expect(service.couriers()).toEqual({});
    expect(service.onlineCount()).toBe(0);
  });
});
