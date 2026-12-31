import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CouriersPage } from './couriers.page';
import { CouriersApi } from '../../api/couriers.api';
import { DEFAULT_FEATURE_FLAGS, FEATURE_FLAGS } from '../../core/config/feature-flags';
import { Courier } from '../../models/courier';
import { PagedResponse } from '../../models/pagination';

describe('CouriersPage', () => {
  let fixture: ComponentFixture<CouriersPage>;
  let component: CouriersPage;
  let mockCouriersApi: {
    list: ReturnType<typeof vi.fn>;
    toggleShift: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };

  const mockCourier: Courier = {
    id: 'cour-001',
    name: 'Sokha Chan',
    phone: '+855 12 345 678',
    vehicleType: 'SCOOTER',
    plateNumber: '1AB-2345',
    activeShift: true,
    batteryPercent: 88,
    currentLatitude: 11.5585,
    currentLongitude: 104.9255,
  };

  const mockPaged: PagedResponse<Courier> = {
    content: [mockCourier],
    totalElements: 1,
    totalPages: 1,
    size: 50,
    number: 0,
  };

  beforeEach(async () => {
    mockCouriersApi = {
      list: vi.fn().mockResolvedValue(mockPaged),
      toggleShift: vi.fn().mockResolvedValue({ ...mockCourier, activeShift: false }),
      create: vi.fn().mockResolvedValue({
        id: 'cour-002',
        name: 'Vireak Men',
        phone: '+855 17 889 900',
        vehicleType: 'VAN',
        plateNumber: '1FK-8891',
        activeShift: true,
        batteryPercent: 100,
        currentLatitude: 11.5,
        currentLongitude: 104.9,
      }),
    };

    await TestBed.configureTestingModule({
      imports: [CouriersPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
        ),
        { provide: CouriersApi, useValue: mockCouriersApi },
        {
          provide: FEATURE_FLAGS,
          useValue: { ...DEFAULT_FEATURE_FLAGS, couriersEnabled: true },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CouriersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and calls couriersApi.list', () => {
    expect(fixture.nativeElement.textContent).toContain('Couriers & Fleet');
    expect(mockCouriersApi.list).toHaveBeenCalled();
  });

  it('renders courier table row with name and plate number', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Sokha Chan');
    expect(el.textContent).toContain('1AB-2345');
    expect(el.textContent).toContain('88%');
  });

  it('toggles courier shift status when End Shift is clicked', async () => {
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    const toggleBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="toggle-shift-btn-cour-001"]');
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.textContent?.trim()).toBe('End Shift');

    await component.toggleShift(mockCourier);
    expect(mockCouriersApi.toggleShift).toHaveBeenCalledWith('cour-001', false);
  });

  it('opens onboard modal and submits new courier form', async () => {
    component.openOnboardModal();
    fixture.detectChanges();

    expect(component.showOnboardModal()).toBe(true);

    component.onboardForm.setValue({
      name: 'Vireak Men',
      phone: '+855 17 889 900',
      vehicleType: 'VAN',
      plateNumber: '1FK-8891',
    });

    await component.submitOnboard();

    expect(mockCouriersApi.create).toHaveBeenCalledWith({
      name: 'Vireak Men',
      phone: '+855 17 889 900',
      vehicleType: 'VAN',
      plateNumber: '1FK-8891',
    });
    expect(component.showOnboardModal()).toBe(false);
  });

  it('renders deferred notice and skips HTTP requests when couriersEnabled is false (default)', async () => {
    TestBed.resetTestingModule();
    const listSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [CouriersPage],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
        { provide: CouriersApi, useValue: { list: listSpy, toggleShift: vi.fn(), create: vi.fn() } },
      ],
    }).compileComponents();

    const gatedFixture = TestBed.createComponent(CouriersPage);
    gatedFixture.detectChanges();
    await new Promise((r) => setTimeout(r, 20));
    gatedFixture.detectChanges();

    expect(
      gatedFixture.nativeElement.querySelector('[data-testid="couriers-feature-deferred"]'),
    ).not.toBeNull();
    expect(listSpy).not.toHaveBeenCalled();
  });
});
