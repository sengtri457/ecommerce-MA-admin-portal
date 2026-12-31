import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../environments/environment';
import { BannersApi } from './api/banners.api';
import { CatalogApi } from './api/catalog.api';
import { CustomersApi } from './api/customers.api';
import { OrdersApi } from './api/orders.api';
import { PaymentsApi } from './api/payments.api';
import { RefundsApi } from './api/refunds.api';
import { SettingsApi } from './api/settings.api';
import { FEATURE_FLAGS } from './core/config/feature-flags';
import { getAllowedOrderTransitions } from './models/order';

function wrapSuccess<T>(payload: T, statusCode = 200) {
  return {
    statusCode,
    message: 'OK',
    timestamp: '2026-12-31T10:00:00Z',
    payload,
  };
}

function wrapPagination<T>(payload: T[], page = 1, size = 20, totalElements = payload.length) {
  const totalPages = Math.ceil(totalElements / size);
  return {
    statusCode: 200,
    message: 'OK',
    timestamp: '2026-12-31T10:00:00Z',
    page,
    size,
    totalElements,
    totalPages,
    first: page === 1,
    last: page >= totalPages,
    empty: payload.length === 0,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
    payload,
  };
}

describe('End-to-End Spring Boot Contract Integration Scenarios', () => {
  let httpMock: HttpTestingController;
  let ordersApi: OrdersApi;
  let paymentsApi: PaymentsApi;
  let refundsApi: RefundsApi;
  let catalogApi: CatalogApi;
  let bannersApi: BannersApi;
  let customersApi: CustomersApi;
  let settingsApi: SettingsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        OrdersApi,
        PaymentsApi,
        RefundsApi,
        CatalogApi,
        BannersApi,
        CustomersApi,
        SettingsApi,
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    ordersApi = TestBed.inject(OrdersApi);
    paymentsApi = TestBed.inject(PaymentsApi);
    refundsApi = TestBed.inject(RefundsApi);
    catalogApi = TestBed.inject(CatalogApi);
    bannersApi = TestBed.inject(BannersApi);
    customersApi = TestBed.inject(CustomersApi);
    settingsApi = TestBed.inject(SettingsApi);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('Scenario 1: Order Pipeline, Bakong KHQR Reconciliation & COD Guardrails', () => {
    it('reconciles a KHQR payment and advances an order through dedicated endpoints to DELIVERED and REFUNDED', async () => {
      // 1. Reconcile Bakong KHQR payment
      const reconcilePromise = paymentsApi.reconcile('ord-uuid-1');
      const reconcileReq = httpMock.expectOne(
        `${environment.apiBaseUrl}/admin/payments/ord-uuid-1/reconcile`,
      );
      expect(reconcileReq.request.method).toBe('POST');
      reconcileReq.flush(
        wrapSuccess({
          paymentId: 'pay-1',
          orderId: 'ord-uuid-1',
          orderNumber: 'ORD-2026-001',
          orderStatus: 'PAID',
          paymentStatus: 'PAID',
          provider: 'BAKONG_KHQR',
          amount: 55,
          currency: 'USD',
          createdAt: '2026-12-31T08:00:00Z',
          updatedAt: '2026-12-31T08:05:00Z',
        }),
      );
      const reconciled = await reconcilePromise;
      expect(reconciled.paymentStatus).toBe('PAID');

      // 2. Step through dedicated transition endpoints
      const transitions: Array<[string, Parameters<OrdersApi['transition']>[1]]> = [
        ['process', 'PROCESSING'],
        ['ready-for-pickup', 'READY_FOR_PICKUP'],
        ['dispatch', 'DISPATCHED'],
        ['out-for-delivery', 'OUT_FOR_DELIVERY'],
        ['deliver', 'DELIVERED'],
        ['refund', 'REFUNDED'],
      ];

      for (const [segment, status] of transitions) {
        const p = ordersApi.transition('ord-uuid-1', status, 'E2E step');
        const req = httpMock.expectOne(
          `${environment.apiBaseUrl}/admin/orders/ord-uuid-1/${segment}`,
        );
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ note: 'E2E step' });
        req.flush(
          wrapSuccess({
            orderId: 'ord-uuid-1',
            orderNumber: 'ORD-2026-001',
            customerId: 'cust-1',
            status,
            paymentMethod: 'BAKONG_KHQR',
            currency: 'USD',
            subtotal: 55,
            shippingFee: 0,
            discountAmount: 0,
            totalAmount: 55,
            items: [],
            statusHistory: [],
            createdAt: '2026-12-31T08:00:00Z',
            updatedAt: '2026-12-31T09:00:00Z',
          }),
        );
        const detail = await p;
        expect(detail.status).toBe(status);
      }

      // 3. Verify COD business rule: no refund allowed before DELIVERED
      expect(
        getAllowedOrderTransitions('PROCESSING', 'CASH_ON_DELIVERY').some(
          (a) => a.to === 'REFUNDED',
        ),
      ).toBe(false);
      expect(
        getAllowedOrderTransitions('DELIVERED', 'CASH_ON_DELIVERY').some(
          (a) => a.to === 'REFUNDED',
        ),
      ).toBe(true);
    });
  });

  describe('Scenario 2: Multipart Product Creation, Delta Stock Adjustment & Trash Restore', () => {
    it('creates product via FormData, adjusts stock via signed delta (204), soft-deletes, lists trash, and restores', async () => {
      const file = new File([new Uint8Array([1, 2, 3])], 'linen.jpg', { type: 'image/jpeg' });
      const createPromise = catalogApi.create(
        {
          subcategoryId: 'sub-1',
          title: 'Linen Resort Shirt',
          brand: 'MA Atelier',
          originalPrice: 60,
          discountPercent: 10,
          variants: [
            {
              sku: 'LIN-WHT-M',
              colorName: 'White',
              colorHex: '#FFFFFF',
              size: 'M',
              stockQuantity: 10,
            },
          ],
        },
        [file],
      );

      const createReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/products`);
      expect(createReq.request.method).toBe('POST');
      expect(createReq.request.body instanceof FormData).toBe(true);
      createReq.flush(
        wrapSuccess(
          {
            id: 501,
            uuidId: 'prod-uuid-501',
            title: 'Linen Resort Shirt',
            brand: 'MA Atelier',
            description: null,
            material: null,
            care: null,
            basePrice: 54,
            originalPrice: 60,
            discountPercent: 10,
            rating: null,
            reviewCount: 0,
            isNew: true,
            isFeatured: false,
            createdAt: '2026-12-31T08:00:00Z',
            updatedAt: '2026-12-31T08:00:00Z',
            images: [],
            variants: [
              {
                id: 'var-501',
                sku: 'LIN-WHT-M',
                colorName: 'White',
                colorHex: '#FFFFFF',
                size: 'M',
                stockQuantity: 10,
              },
            ],
          },
          201,
        ),
      );
      const created = await createPromise;
      expect(created.id).toBe(501);

      // Signed delta stock adjustment (-3 -> 204)
      const stockPromise = catalogApi.adjustVariantStock('var-501', -3);
      const stockReq = httpMock.expectOne(
        `${environment.apiBaseUrl}/admin/products/variants/var-501/stock`,
      );
      expect(stockReq.request.method).toBe('PATCH');
      expect(stockReq.request.body).toEqual({ quantity: -3 });
      stockReq.flush(null, { status: 204, statusText: 'No Content' });
      await expect(stockPromise).resolves.toBeUndefined();

      // Soft-delete -> List Trash -> Restore
      const delPromise = catalogApi.delete(501);
      httpMock
        .expectOne(`${environment.apiBaseUrl}/admin/products/501`)
        .flush(null, { status: 204, statusText: 'No Content' });
      await delPromise;

      const trashPromise = catalogApi.listDeleted({ page: 0, size: 20 });
      const trashReq = httpMock.expectOne(
        (r) => r.url === `${environment.apiBaseUrl}/admin/products/deleted`,
      );
      trashReq.flush(
        wrapPagination([
          {
            id: 501,
            uuidId: 'prod-uuid-501',
            title: 'Linen Resort Shirt',
            brand: 'MA Atelier',
            basePrice: 54,
            originalPrice: 60,
            discountPercent: 10,
            thumbnailUrl: null,
            departmentName: 'Men',
            categoryName: 'Tops',
            subcategoryName: 'Shirts',
            isActive: false,
            deletedAt: '2026-12-31T08:10:00Z',
          },
        ]),
      );
      const trashRes = await trashPromise;
      expect(trashRes.number).toBe(0);
      expect(trashRes.content[0].id).toBe(501);

      const restorePromise = catalogApi.restoreProduct(501);
      httpMock
        .expectOne(`${environment.apiBaseUrl}/admin/products/501/restore`)
        .flush(null, { status: 204, statusText: 'No Content' });
      await restorePromise;
    });
  });

  describe('Scenario 3: Refund Requests Approval & Payout Settlement', () => {
    it('lists paginated refunds (1-based -> 0-based), approves, and completes payout', async () => {
      const listPromise = refundsApi.list({ status: 'REQUESTED', page: 0, size: 20 });
      const listReq = httpMock.expectOne(
        (r) =>
          r.url === `${environment.apiBaseUrl}/admin/refunds` &&
          r.params.get('status') === 'REQUESTED',
      );
      listReq.flush(
        wrapPagination([
          {
            refundId: 'ref-1',
            orderId: 'ord-uuid-1',
            orderNumber: 'ORD-2026-001',
            customerId: 'cust-1',
            status: 'REQUESTED',
            orderStatus: 'PAID',
            paymentStatus: 'PAID',
            amount: 55,
            currency: 'USD',
            reason: 'Wrong size',
            restockInventory: false,
            createdAt: '2026-12-31T09:00:00Z',
            updatedAt: '2026-12-31T09:00:00Z',
          },
        ]),
      );
      const page = await listPromise;
      expect(page.number).toBe(0);
      expect(page.content[0].refundId).toBe('ref-1');

      const approvePromise = refundsApi.approve('ref-1', { note: 'Approved' });
      httpMock
        .expectOne(`${environment.apiBaseUrl}/admin/refunds/ref-1/approve`)
        .flush(wrapSuccess({ ...page.content[0], status: 'APPROVED' }));
      expect((await approvePromise).status).toBe('APPROVED');

      const completePromise = refundsApi.complete('ref-1', {
        payoutReference: 'ABA-REF-001',
        restockInventory: true,
      });
      const completeReq = httpMock.expectOne(
        `${environment.apiBaseUrl}/admin/refunds/ref-1/complete`,
      );
      expect(completeReq.request.body).toEqual({
        payoutReference: 'ABA-REF-001',
        restockInventory: true,
      });
      completeReq.flush(
        wrapSuccess({
          ...page.content[0],
          status: 'COMPLETED',
          orderStatus: 'REFUNDED',
          paymentStatus: 'REFUNDED',
          payoutReference: 'ABA-REF-001',
          restockInventory: true,
        }),
      );
      expect((await completePromise).status).toBe('COMPLETED');
    });
  });

  describe('Scenario 4: Storefront Banners CMS, User Access, Settings & Feature Flags', () => {
    it('executes banner normalization/reorder, user role/status updates, settings updates, and keeps unsupported flags disabled', async () => {
      const bannersPromise = bannersApi.list();
      httpMock.expectOne(`${environment.apiBaseUrl}/admin/banners`).flush(
        wrapSuccess([
          {
            id: 'ban-1',
            title: 'Hero 1',
            imageUrl: 'https://cdn.example.com/1.jpg',
            displayOrder: 0,
            active: true,
          },
        ]),
      );
      const banners = await bannersPromise;
      expect(banners[0].isActive).toBe(true);

      const rolePromise = customersApi.updateRole('user-1', { role: 'ROLE_STAFF' });
      httpMock
        .expectOne(`${environment.apiBaseUrl}/admin/users/user-1/role`)
        .flush(
          wrapSuccess({
            id: 'user-1',
            email: 'staff@example.com',
            fullName: 'Staff User',
            phoneNumber: null,
            avatarUrl: null,
            tier: 'STANDARD',
            role: 'ROLE_STAFF',
            active: true,
            ordersCount: null,
            wishlistCount: null,
            addressesCount: null,
            createdAt: '2026-12-01T00:00:00Z',
            updatedAt: '2026-12-31T00:00:00Z',
          }),
        );
      expect((await rolePromise).role).toBe('ROLE_STAFF');

      const pmPromise = settingsApi.updatePaymentMethods({
        bakongKhqrEnabled: true,
        cashOnDeliveryEnabled: true,
        defaultPaymentMethod: 'BAKONG_KHQR',
      });
      httpMock.expectOne(`${environment.apiBaseUrl}/admin/settings/payment-methods`).flush(
        wrapSuccess({
          id: 'settings-1',
          storeName: 'MA Atelier',
          supportEmail: 'support@ma-atelier.com',
          supportPhone: '+855 12 000 000',
          currency: 'USD',
          exchangeRateKhr: 4100,
          vatNumber: null,
          autoAssignCouriers: false,
          bakongKhqrEnabled: true,
          cashOnDeliveryEnabled: true,
          defaultPaymentMethod: 'BAKONG_KHQR',
          updatedAt: '2026-12-31T00:00:00Z',
        }),
      );
      expect((await pmPromise).defaultPaymentMethod).toBe('BAKONG_KHQR');

      const flags = TestBed.inject(FEATURE_FLAGS);
      expect(flags.couriersEnabled).toBe(false);
      expect(flags.dispatchMapEnabled).toBe(false);
      expect(flags.apiKeysEnabled).toBe(false);
      expect(flags.webhooksEnabled).toBe(false);
      expect(flags.reviewModerationEnabled).toBe(false);
    });
  });
});
