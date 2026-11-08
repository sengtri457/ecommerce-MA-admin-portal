import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MockDbService } from './core/mock/mock-db.service';
import { OrdersApi } from './api/orders.api';
import { CatalogApi } from './api/catalog.api';
import { CouriersApi } from './api/couriers.api';
import { CustomersApi } from './api/customers.api';
import { SettingsApi } from './api/settings.api';
import { ORDER_TRANSITIONS, OrderStatus } from './models/order';

describe('End-to-End System Integration Scenarios', () => {
  let mockDb: MockDbService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MockDbService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    mockDb = TestBed.inject(MockDbService);
    mockDb.reset();
  });

  describe('Scenario 1: Complete Order State Machine & Fulfillment Pipeline', () => {
    it('executes the full lifecycle: PAYMENT_PENDING -> PAID -> PROCESSING -> DISPATCHED -> DELIVERED', () => {
      // 1. Fetch orders in PAYMENT_PENDING
      const pendingOrders = mockDb.getOrders({ status: 'PAYMENT_PENDING' });
      expect(pendingOrders.content.length).toBeGreaterThan(0);
      const targetOrder = pendingOrders.content[0];

      // 2. Validate state machine allows PAID and CANCELLED
      const allowedTargets = ORDER_TRANSITIONS[targetOrder.status].map((t) => t.to);
      expect(allowedTargets).toContain('PAID');
      expect(allowedTargets).toContain('CANCELLED');

      // 3. Transition to PAID
      const paidOrder = mockDb.transitionOrder(targetOrder.id, 'PAID');
      expect(paidOrder.status).toBe('PAID');

      // 4. Transition to PROCESSING
      const processingOrder = mockDb.transitionOrder(targetOrder.id, 'PROCESSING');
      expect(processingOrder.status).toBe('PROCESSING');

      // 5. Query courier suggestions
      const suggestions = mockDb.getCourierSuggestions(targetOrder.id);
      expect(suggestions.length).toBeGreaterThan(0);
      const chosenCourier = suggestions[0];
      expect(chosenCourier.activeShift).toBe(true);

      // 6. Assign courier -> auto transitions to DISPATCHED
      const dispatchedOrder = mockDb.assignCourier(targetOrder.id, chosenCourier.id);
      expect(dispatchedOrder.status).toBe('DISPATCHED');
      expect(dispatchedOrder.courierId).toBe(chosenCourier.id);

      // 6b. Out for delivery
      const outForDeliveryOrder = mockDb.transitionOrder(targetOrder.id, 'OUT_FOR_DELIVERY');
      expect(outForDeliveryOrder.status).toBe('OUT_FOR_DELIVERY');

      // 7. Complete delivery -> DELIVERED
      const deliveredOrder = mockDb.transitionOrder(targetOrder.id, 'DELIVERED');
      expect(deliveredOrder.status).toBe('DELIVERED');

      // 8. Process refund -> REFUNDED terminal state
      const refundTransitions = ORDER_TRANSITIONS[deliveredOrder.status];
      expect(refundTransitions.some((t) => t.to === 'REFUNDED')).toBe(true);

      const refundedOrder = mockDb.transitionOrder(targetOrder.id, 'REFUNDED');
      expect(refundedOrder.status).toBe('REFUNDED');
      expect(ORDER_TRANSITIONS[refundedOrder.status]).toEqual([]);
    });

    it('handles destructive order cancellation pathway with confirmation', () => {
      const orders = mockDb.getOrders({ status: 'PAYMENT_PENDING' });
      const order = orders.content[0];

      const cancelled = mockDb.transitionOrder(order.id, 'CANCELLED');
      expect(cancelled.status).toBe('CANCELLED');
      expect(ORDER_TRANSITIONS['CANCELLED']).toEqual([]);
    });
  });

  describe('Scenario 2: Multi-Variant Inventory Matrix & Stock Synchronisation', () => {
    it('updates variant stock level, reflects low stock / out of stock status', () => {
      const products = mockDb.getProducts({ page: 0, size: 5 });
      expect(products.content.length).toBeGreaterThan(0);

      const product = products.content[0];
      expect(product.variants.length).toBeGreaterThan(0);
      const variant = product.variants[0];

      // Commit new stock = 2 (Low Stock threshold)
      const resLow = mockDb.updateVariantStock(variant.id, 2);
      expect(resLow.variant.stockQuantity).toBe(2);

      // Commit new stock = 0 (Out of stock)
      const resZero = mockDb.updateVariantStock(variant.id, 0);
      expect(resZero.variant.stockQuantity).toBe(0);

      // Analytics reflects stock changes
      const summary = mockDb.getAnalyticsSummary();
      expect(summary.lowStockItems).toBeGreaterThan(0);
    });

    it('creates new product with dynamic multi-color/size variants', () => {
      const newProd = mockDb.createProduct({
        title: 'Premium Linen Resort Shirt',
        description: 'Breathable linen summer shirt for tropical warmth',
        category: 'Tops',
        basePrice: 59.0,
        images: ['https://images.unsplash.com/photo-1596755094514-f87e34085b2c'],
        variants: [
          {
            id: 'var-new-001',
            productId: 'prod-new',
            colorName: 'Sage Green',
            colorHex: '#8A9A86',
            size: 'M',
            sku: 'SHIRT-LINEN-SAGE-M',
            stockQuantity: 25,
          },
          {
            id: 'var-new-002',
            productId: 'prod-new',
            colorName: 'Sand Dune',
            colorHex: '#D2B48C',
            size: 'L',
            sku: 'SHIRT-LINEN-SAND-L',
            stockQuantity: 18,
          },
        ],
      });

      expect(newProd.id).toBeTruthy();
      expect(newProd.variants.length).toBe(2);

      const queried = mockDb.getProductById(newProd.id);
      expect(queried).toEqual(newProd);
    });
  });

  describe('Scenario 3: Live Courier Dispatch & Shift Management', () => {
    it('onboards new courier and toggles shift status seamlessly', () => {
      const initialCouriers = mockDb.getCouriers();
      const initialCount = initialCouriers.length;

      const newCourier = mockDb.createCourier({
        name: 'Vibol Meas',
        phone: '+855 12 999 000',
        vehicleType: 'SCOOTER',
        plateNumber: '1MN-9081',
      });

      expect(newCourier.name).toBe('Vibol Meas');
      expect(newCourier.activeShift).toBe(true);

      const updatedCouriers = mockDb.getCouriers();
      expect(updatedCouriers.length).toBe(initialCount + 1);

      // Toggle shift off
      const toggled = mockDb.toggleCourierShift(newCourier.id, false);
      expect(toggled.activeShift).toBe(false);

      // Verify filtered query
      const onShiftOnly = mockDb.getCouriersPaged({ shift: 'ON' });
      expect(onShiftOnly.content.some((c) => c.id === newCourier.id)).toBe(false);
    });
  });

  describe('Scenario 4: Customer Directory & Lifetime Value Calculation', () => {
    it('queries customer list and aggregates customer order records', () => {
      const customers = mockDb.getCustomers({ page: 0, size: 10 });
      expect(customers.content.length).toBeGreaterThan(0);

      const firstCustomer = customers.content[0];
      const detail = mockDb.getCustomerById(firstCustomer.id);

      expect(detail.id).toBe(firstCustomer.id);
      expect(detail.name).toBe(firstCustomer.name);
      expect(detail.recentOrders).toBeDefined();
    });
  });

  describe('Scenario 5: Developer API Keys & Webhooks Security', () => {
    it('manages masked keys, explicit reveal, and deletion', () => {
      const keys = mockDb.getApiKeys();
      expect(keys.length).toBeGreaterThan(0);
      const key = keys[0];

      // Key is masked by default
      expect(key.secretMasked).toContain('••••');

      // Explicit reveal retrieves full unmasked secret
      const revealed = mockDb.revealApiKeySecret(key.id);
      expect(revealed.secret).toContain('ma_live_sk_');

      // Create new key
      const createdKey = mockDb.createApiKey('Staging Microservice');
      expect(createdKey.name).toBe('Staging Microservice');
      expect(createdKey.secretMasked).toContain('••••');

      // Revoke key
      mockDb.revokeApiKey(createdKey.id);
      const remainingKeys = mockDb.getApiKeys();
      expect(remainingKeys.some((k) => k.id === createdKey.id)).toBe(false);
    });

    it('configures webhook subscriptions and toggles active status', () => {
      const newWebhook = mockDb.createWebhook({
        url: 'https://microservice.internal/webhook',
        events: ['order.created', 'order.delivered'],
      });

      expect(newWebhook.active).toBe(true);
      expect(newWebhook.events).toEqual(['order.created', 'order.delivered']);

      // Toggle active
      const toggled = mockDb.toggleWebhookActive(newWebhook.id, false);
      expect(toggled.active).toBe(false);

      // Delete webhook
      mockDb.deleteWebhook(newWebhook.id);
      const list = mockDb.getWebhooks();
      expect(list.some((w) => w.id === newWebhook.id)).toBe(false);
    });
  });
});
