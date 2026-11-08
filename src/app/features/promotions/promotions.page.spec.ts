import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PromotionsPage } from './promotions.page';
import { PromotionsApi } from '../../api/promotions.api';
import { Promotion } from '../../models/promotion';

describe('PromotionsPage', () => {
  let fixture: ComponentFixture<PromotionsPage>;
  let component: PromotionsPage;
  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    toggleActive: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  const mockPromos: Promotion[] = [
    {
      id: 'promo-1',
      code: 'SUMMER26',
      description: 'Exclusive 20% markdown',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      minOrderAmount: 150,
      startDate: '2026-06-01',
      endDate: '2026-08-31',
      usageCount: 10,
      isActive: true,
      createdAt: '2026-05-01',
    },
  ];

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue(mockPromos),
      create: vi.fn().mockResolvedValue(mockPromos[0]),
      toggleActive: vi.fn().mockResolvedValue({ ...mockPromos[0], isActive: false }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      imports: [PromotionsPage],
      providers: [
        provideTanStackQuery(new QueryClient()),
        { provide: PromotionsApi, useValue: mockApi },
      ],
    });

    fixture = TestBed.createComponent(PromotionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders page header and promotion campaigns', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('h1').textContent).toContain('Discounts & Promotions');
    expect(component.promos().length).toBeGreaterThanOrEqual(1);
  });

  it('toggles promotion active state via mutation', async () => {
    const promo = component.promos()[0];
    await component.toggleActive(promo);
    expect(mockApi.toggleActive).toHaveBeenCalledWith(promo.id);
  });

  it('opens create modal and saves new coupon', async () => {
    component.showCreateModal.set(true);
    component.newCode = 'FALL26';
    component.newValue = 15;
    component.newMinSpend = 120;

    await component.saveCoupon();

    expect(mockApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'FALL26',
        discountValue: 15,
      })
    );
  });
});
