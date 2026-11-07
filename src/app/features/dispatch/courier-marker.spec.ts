import { describe, it, expect, vi } from 'vitest';
import { createCourierMarkerElement } from './courier-marker';
import { CourierTelemetry } from '../../models/courier';

describe('createCourierMarkerElement', () => {
  const mockCourier: CourierTelemetry = {
    courierId: 'cour-001',
    latitude: 11.5585,
    longitude: 104.9255,
    bearing: 45,
    speedKmh: 28,
    batteryPercent: 88,
    vehicleType: 'SCOOTER',
    updatedAt: '2026-11-07T12:00:00Z',
  };

  it('creates DOM element with proper classes, accessibility, and scooter icon', () => {
    const el = createCourierMarkerElement(mockCourier);

    expect(el).toBeTruthy();
    expect(el.getAttribute('data-courier-id')).toBe('cour-001');
    expect(el.getAttribute('aria-label')).toContain('SCOOTER');
    expect(el.textContent).toContain('🛵');
    expect(el.textContent).toContain('28 km/h');
  });

  it('renders van icon when vehicleType is VAN', () => {
    const vanCourier: CourierTelemetry = {
      ...mockCourier,
      courierId: 'cour-003',
      vehicleType: 'VAN',
      speedKmh: 42,
    };
    const el = createCourierMarkerElement(vanCourier);

    expect(el.textContent).toContain('🚐');
    expect(el.textContent).toContain('42 km/h');
  });

  it('triggers onClick callback when clicked', () => {
    const onClickSpy = vi.fn();
    const el = createCourierMarkerElement(mockCourier, { onClick: onClickSpy });

    el.click();
    expect(onClickSpy).toHaveBeenCalledWith('cour-001');
  });
});
