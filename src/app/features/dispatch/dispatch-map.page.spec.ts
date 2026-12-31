import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrdersApi } from '../../api/orders.api';
import { DEFAULT_FEATURE_FLAGS, FEATURE_FLAGS } from '../../core/config/feature-flags';
import { OrderSummary } from '../../models/order';
import { DispatchMapPage } from './dispatch-map.page';
import { FleetRealtimeService } from './fleet-realtime.service';

describe('DispatchMapPage', () => {
  let fixture: ComponentFixture<DispatchMapPage>;
  let component: DispatchMapPage;
  let mockOrdersApi: {
    list: ReturnType<typeof vi.fn>;
    markDispatched: ReturnType<typeof vi.fn>;
  };
  let mockFleet: FleetRealtimeService;

  const mockOrder: OrderSummary = {
    orderId: 'ord-1005',
    orderNumber: 'ORD-2026-1005',
    customerId: 'cust-1005',
    status: 'READY_FOR_PICKUP',
    itemCount: 2,
    totalAmount: 42.0,
    currency: 'USD',
    paymentMethod: 'BAKONG_KHQR',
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
      markDispatched: vi.fn().mockResolvedValue({
        ...mockOrder,
        status: 'DISPATCHED',
        subtotal: 42,
        shippingFee: 0,
        discountAmount: 0,
        items: [],
        statusHistory: [],
      }),
    };

    TestBed.configureTestingModule({
      imports: [DispatchMapPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: OrdersApi, useValue: mockOrdersApi },
        {
          provide: FEATURE_FLAGS,
          useValue: { ...DEFAULT_FEATURE_FLAGS, dispatchMapEnabled: true },
        },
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

  it('dispatches ready order directly via OrdersApi.markDispatched', async () => {
    await component.autoDispatchOrder(mockOrder);

    expect(mockOrdersApi.markDispatched).toHaveBeenCalledWith('ord-1005');
  });

  it('renders deferred notice and avoids querying orders when dispatchMapEnabled is false (default)', async () => {
    TestBed.resetTestingModule();
    const listSpy = vi.fn();

    TestBed.configureTestingModule({
      imports: [DispatchMapPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        { provide: OrdersApi, useValue: { list: listSpy, markDispatched: vi.fn() } },
      ],
    });

    const gatedFixture = TestBed.createComponent(DispatchMapPage);
    gatedFixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));
    gatedFixture.detectChanges();

    expect(
      gatedFixture.nativeElement.querySelector('[data-testid="dispatch-feature-deferred"]'),
    ).not.toBeNull();
    expect(listSpy).not.toHaveBeenCalled();
  });
});
