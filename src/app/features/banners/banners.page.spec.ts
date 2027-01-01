import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BannersApi } from '../../api/banners.api';
import { TaxonomyApi } from '../../api/taxonomy.api';
import { ApiError } from '../../core/http/api-response.model';
import { AdminBanner } from '../../models/banner';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../shared/toast/toast.service';
import { BannersPage } from './banners.page';

describe('BannersPage', () => {
  let fixture: ComponentFixture<BannersPage>;
  let component: BannersPage;

  let mockApi: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
    reorder: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: {
    open: ReturnType<typeof vi.fn>;
  };
  let mockToast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  const bannerA: AdminBanner = {
    id: 'ban-1',
    title: 'Autumn Linen Capsule',
    subtitle: 'Tailored breathable layers',
    imageUrl: 'https://cdn.example.com/autumn.jpg',
    linkType: 'COLLECTION',
    linkTarget: 'autumn-linen',
    displayOrder: 0,
    isActive: true,
    startsAt: null,
    expiresAt: null,
  };

  const bannerB: AdminBanner = {
    id: 'ban-2',
    title: 'Leather Accessories',
    subtitle: 'Studio essentials',
    imageUrl: 'https://cdn.example.com/leather.jpg',
    linkType: 'CATEGORY',
    linkTarget: 'accessories',
    displayOrder: 1,
    isActive: false,
    startsAt: null,
    expiresAt: null,
  };

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
  }

  function createComponent(): void {
    TestBed.configureTestingModule({
      imports: [BannersPage],
      providers: [
        provideTanStackQuery(
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          }),
        ),
        { provide: BannersApi, useValue: mockApi },
        {
          provide: TaxonomyApi,
          useValue: {
            getDepartments: vi.fn().mockResolvedValue([{ id: 'd1', slug: 'women', name: 'Women' }]),
          },
        },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
        { provide: ToastService, useValue: mockToast },
      ],
    });

    fixture = TestBed.createComponent(BannersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockApi = {
      list: vi.fn().mockResolvedValue([bannerA, bannerB]),
      getById: vi.fn().mockResolvedValue(bannerA),
      create: vi.fn().mockResolvedValue({ ...bannerA, id: 'ban-3', title: 'Holiday Edit' }),
      update: vi.fn().mockResolvedValue({ ...bannerA, title: 'Autumn Updated' }),
      updateStatus: vi.fn().mockResolvedValue(undefined),
      reorder: vi.fn().mockResolvedValue(undefined),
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
  });

  it('renders ordered storefront banners and supports status filtering', async () => {
    createComponent();
    await flush();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Autumn Linen Capsule');
    expect(el.textContent).toContain('Leather Accessories');

    const inactiveFilter = el.querySelector(
      '[data-testid="banner-filter-INACTIVE"]',
    ) as HTMLButtonElement;
    inactiveFilter.click();
    fixture.detectChanges();

    expect(el.textContent).not.toContain('Autumn Linen Capsule');
    expect(el.textContent).toContain('Leather Accessories');
    expect(el.querySelector('[data-testid="banners-reorder-disabled-note"]')).not.toBeNull();
  });

  it('validates ^https?://.+ imageUrl, shows live preview, and creates a banner', async () => {
    createComponent();
    await flush();

    const createBtn = fixture.nativeElement.querySelector(
      '[data-testid="create-banner-btn"]',
    ) as HTMLButtonElement;
    createBtn.click();
    fixture.detectChanges();

    const titleInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-title-input"]',
    ) as HTMLInputElement;
    const urlInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-image-url-input"]',
    ) as HTMLInputElement;
    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-banner-btn"]',
    ) as HTMLButtonElement;

    titleInput.value = 'Holiday Edit';
    titleInput.dispatchEvent(new Event('input'));

    urlInput.value = 'ftp://invalid-scheme.example.com/a.jpg';
    urlInput.dispatchEvent(new Event('input'));
    urlInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-testid="banner-image-preview"]')).toBeNull();

    urlInput.value = 'https://cdn.example.com/holiday.jpg';
    urlInput.dispatchEvent(new Event('input'));
    const link = fixture.nativeElement.querySelector(
      '[data-testid="banner-link-input"]',
    ) as HTMLSelectElement;
    link.value = 'women';
    link.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="banner-image-preview"]')).not.toBeNull();

    submitBtn.click();
    await flush();

    expect(mockApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Holiday Edit',
        imageUrl: 'https://cdn.example.com/holiday.jpg',
        linkType: 'DEPARTMENT',
        linkTarget: 'women',
        displayOrder: 2,
        isActive: true,
      }),
    );
    expect(mockToast.success).toHaveBeenCalledWith('Banner "Holiday Edit" created.');
  });

  it('rejects invalid schedule windows where startsAt >= expiresAt', async () => {
    createComponent();
    await flush();

    component.openCreateDrawer();
    fixture.detectChanges();

    const titleInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-title-input"]',
    ) as HTMLInputElement;
    const urlInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-image-url-input"]',
    ) as HTMLInputElement;
    const startsInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-starts-at-input"]',
    ) as HTMLInputElement;
    const expiresInput = fixture.nativeElement.querySelector(
      '[data-testid="banner-expires-at-input"]',
    ) as HTMLInputElement;

    titleInput.value = 'Bad Window';
    titleInput.dispatchEvent(new Event('input'));
    urlInput.value = 'https://cdn.example.com/test.jpg';
    urlInput.dispatchEvent(new Event('input'));
    startsInput.value = '2026-12-20T10:00';
    startsInput.dispatchEvent(new Event('input'));
    expiresInput.value = '2026-12-19T10:00';
    expiresInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="banner-schedule-error"]')).not.toBeNull();
    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-banner-btn"]',
    ) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
  });

  it('toggles active status, reorders banners via Move Up/Down, and deletes after confirmation', async () => {
    createComponent();
    await flush();

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="toggle-banner-status-ban-1"]',
    ) as HTMLButtonElement;
    toggleBtn.click();
    await flush();
    expect(mockApi.updateStatus).toHaveBeenCalledWith('ban-1', false);

    const moveDownBtn = fixture.nativeElement.querySelector(
      '[data-testid="move-down-banner-ban-1"]',
    ) as HTMLButtonElement;
    moveDownBtn.click();
    await flush();
    expect(mockApi.reorder).toHaveBeenCalledWith(['ban-2', 'ban-1']);

    const deleteBtn = fixture.nativeElement.querySelector(
      '[data-testid="delete-banner-btn-ban-2"]',
    ) as HTMLButtonElement;
    deleteBtn.click();
    await flush();
    expect(mockConfirmDialog.open).toHaveBeenCalledTimes(1);
    expect(mockApi.delete).toHaveBeenCalledWith('ban-2');
  });

  it('binds backend 400 validation errors to form controls on save failure', async () => {
    mockApi.update.mockRejectedValue(
      new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors: { imageUrl: 'Banner image URL must start with http:// or https://' },
        isNetworkOrCorsError: false,
      }),
    );

    createComponent();
    await flush();
    component.openEditDrawer(bannerA);
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector(
      '[data-testid="submit-banner-btn"]',
    ) as HTMLButtonElement;
    submitBtn.click();
    await flush();

    expect(
      fixture.nativeElement.querySelector('[data-testid="banner-image-url-server-error"]')
        ?.textContent,
    ).toContain('Banner image URL must start with http:// or https://');
  });

  it('renders error state with Retry and empty state with Create First Banner CTA', async () => {
    mockApi.list.mockRejectedValueOnce(new Error('Banners API down'));
    createComponent();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="banners-error"]')?.textContent).toContain(
      'Banners API down',
    );

    mockApi.list.mockResolvedValueOnce([]);
    const retryBtn = fixture.nativeElement.querySelector(
      '[data-testid="banners-retry-btn"]',
    ) as HTMLButtonElement;
    retryBtn.click();
    await flush();

    expect(fixture.nativeElement.querySelector('[data-testid="empty-create-banner-btn"]')).not.toBeNull();
  });
});
