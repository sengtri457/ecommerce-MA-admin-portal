import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DispatchMapPage } from './dispatch-map.page';
import { FleetRealtimeService } from './fleet-realtime.service';
import { OrdersApi } from '../../api/orders.api';
import { Order } from '../../models/order';

describe('DispatchMapPage', () => {
  let fixture: ComponentFixture<DispatchMapPage>;
  let component: DispatchMapPage;
  let mockOrdersApi: {
    list: ReturnType<typeof vi.fn>;
    getCourierSuggestions: ReturnType<typeof vi.fn>;
    assignCourier: ReturnType<typeof vi.fn>;
  };
  let mockFleet: FleetRealtimeService;

  const mockOrder: Order = {
    id: 'ord-1005',
    orderNumber: 'ORD-2026-1005',
    customerName: 'Piseth Yun',
    customerPhone: '+855 85 221 144',
    deliveryAddress: '#88 Russian Federation Blvd, Toul Kork',
    totalAmount: 42.0,
    status: 'PROCESSING',
    items: [],
    createdAt: '2026-11-07T08:10:00Z',
    updatedAt: '2026-11-07T08:40:00Z',
  };

  beforeEach(() => {
    mockOrdersApi = {
      list: vi.fn().mockResolvedValue({
        content: [mockOrder],
        totalElements: 1,
        totalPages: 1,
        size: 50,
        number: 0,
      }),
      getCourierSuggestions: vi.fn().mockResolvedValue([
        {
          id: 'cour-001',
          name: 'Sokha Chan',
          phone: '+855 12 345 678',
          vehicleType: 'SCOOTER',
          plateNumber: '1AB-2345',
          activeShift: true,
          batteryPercent: 88,
          currentLatitude: 11.5585,
          currentLongitude: 104.9255,
          distanceKm: 1.4,
          estimatedArrivalMinutes: 6,
        },
      ]),
      assignCourier: vi.fn().mockResolvedValue({
        ...mockOrder,
        status: 'DISPATCHED',
        courierId: 'cour-001',
      }),
    };

    TestBed.configureTestingModule({
      imports: [DispatchMapPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: OrdersApi, useValue: mockOrdersApi },
      ],
    });

    fixture = TestBed.createComponent(DispatchMapPage);
    component = fixture.componentInstance;
    mockFleet = TestBed.inject(FleetRealtimeService);
    fixture.detectChanges();
  });

  it('renders page header and Pending Orders toggle button', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Live Dispatch & Fleet Map');

    const toggleBtn = el.querySelector('button');
    expect(toggleBtn.textContent).toContain('Pending Orders');
  });

  it('toggles pending orders dock when button is clicked', () => {
    expect(component['showOrdersDock']()).toBe(false);

    component.toggleOrdersDock();
    fixture.detectChanges();
    expect(component['showOrdersDock']()).toBe(true);

    component.toggleOrdersDock();
    fixture.detectChanges();
    expect(component['showOrdersDock']()).toBe(false);
  });

  it('shows telemetry drawer when courier is selected', () => {
    mockFleet.applyUpdate({
      courierId: 'cour-001',
      latitude: 11.5585,
      longitude: 104.9255,
      bearing: 45,
      speedKmh: 28,
      batteryPercent: 88,
      vehicleType: 'SCOOTER',
      updatedAt: '2026-11-07T12:00:00Z',
    });

    component.onCourierSelected('cour-001');
    fixture.detectChanges();

    expect(component['selectedCourier']()).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('cour-001');
    expect(fixture.nativeElement.textContent).toContain('28');
    expect(fixture.nativeElement.textContent).toContain('88%');
  });

  it('dispatches order to closest suggested courier', async () => {
    await component.autoDispatchOrder(mockOrder);

    expect(mockOrdersApi.getCourierSuggestions).toHaveBeenCalledWith('ord-1005');
    expect(mockOrdersApi.assignCourier).toHaveBeenCalledWith('ord-1005', 'cour-001');
  });
});
