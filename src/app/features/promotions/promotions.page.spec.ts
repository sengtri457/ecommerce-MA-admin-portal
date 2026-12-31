import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PromotionsApi } from '../../api/promotions.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminPromotion } from '../../models/promotion';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { PromotionsPage } from './promotions.page';

describe('PromotionsPage', () => {
  let fixture: ComponentFixture<PromotionsPage>;
  let component: PromotionsPage;

  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: { open: ReturnType<typeof vi.fn> };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  const unusedPromo: AdminPromotion = {
    id: 'promo-1',
    code: 'WELCOME15',
    discountType: 'PERCENTAGE',
    discountValue: 15,
    minOrderAmount: 30,
    maxDiscountAmount: 20,
    maxUsage: 100,
    maxUsagePerUser: 1,
    timesUsed: 0,
    startsAt: '2026-06-01T00:00:00Z',
    expiresAt: '2026-12-31T23:59:59Z',
    isActive: true,
  };

  const usedPromo: AdminPromotion = {
    ...unusedPromo,
    id: 'promo-2',
    code: 'VIP50',
    discountType: 'FIXED_AMOUNT',
    discountValue: 50,
    timesUsed: 12,
    isActive: false,
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  beforeEach(() => {
    mockApi = {
      list: vi.fn().mockResolvedValue({
        content: [unusedPromo, usedPromo],
        totalElements: 2,
        totalPages: 1,
        size: 20,
        number: 0,
      }),
      create: vi.fn().mockResolvedValue(unusedPromo),
      update: vi.fn().mockResolvedValue(unusedPromo),
      updateStatus: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    mockConfirmDialog = {
      open: vi.fn().mockResolvedValue(true),
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [PromotionsPage],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: PromotionsApi, useValue: mockApi },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(PromotionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders paginated promotions without falling back to mock data when empty', async () => {
    await flush();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('WELCOME15');
    expect(el.textContent).toContain('VIP50');

    // Delete button is disabled for used promotions (timesUsed > 0)
    const usedDeleteBtn = el.querySelector(
      '[data-testid="delete-promo-promo-2"]',
    ) as HTMLButtonElement;
    expect(usedDeleteBtn.disabled).toBe(true);

    mockApi.list.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    component.onActiveFilterChange('ACTIVE');
    await flush();

    expect(component.promos()).toEqual([]);
    expect(el.querySelector('[data-testid="promotions-empty"]')).toBeTruthy();
  });

  it('toggles status via PATCH /status?isActive= and deletes unused promotions with confirmation', async () => {
    await flush();

    await component.toggleActive(unusedPromo);
    expect(mockApi.updateStatus).toHaveBeenCalledWith('promo-1', false);

    await component.confirmDelete(unusedPromo);
    expect(mockConfirmDialog.open).toHaveBeenCalled();
    expect(mockApi.delete).toHaveBeenCalledWith('promo-1');

    // Used promo cannot be deleted
    mockApi.delete.mockClear();
    await component.confirmDelete(usedPromo);
    expect(mockApi.delete).not.toHaveBeenCalled();
  });

  it('creates a promotion with normalized uppercase code and backend DTO fields', async () => {
    await flush();

    component.openCreateModal();
    component.promoForm.patchValue({
      code: 'newyear10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minOrderAmount: 25,
      maxDiscountAmount: 15,
      maxUsage: 50,
      maxUsagePerUser: 1,
      isActive: true,
    });
    await component.saveCoupon();

    expect(mockApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'NEWYEAR10',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        maxUsage: 50,
        maxUsagePerUser: 1,
      }),
    );
  });

  it('edits a promotion and maps backend 400 validation errors to form controls', async () => {
    await flush();

    mockApi.update.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: { code: 'Promotion code already exists' },
      }),
    );

    component.openEditModal(unusedPromo);
    fixture.detectChanges();
    await component.saveCoupon();
    fixture.detectChanges();

    expect(mockApi.update).toHaveBeenCalledWith(
      'promo-1',
      expect.objectContaining({ code: 'WELCOME15' }),
    );
    expect(component.promoForm.controls.code.errors?.['server']).toBe(
      'Promotion code already exists',
    );
    expect(
      fixture.nativeElement.querySelector('[data-testid="promo-error-code"]')?.textContent,
    ).toContain('Promotion code already exists');
  });

  it('shows clear 409 guidance if backend rejects deleting a used promotion', async () => {
    await flush();
    mockApi.delete.mockRejectedValueOnce(
      new ApiError({ status: 409, code: 'CONFLICT', message: 'Promotion in use' }),
    );

    await component.confirmDelete(unusedPromo);
    expect(mockToast.error).toHaveBeenCalledWith(expect.stringContaining('Deactivate it instead'));
  });
});
