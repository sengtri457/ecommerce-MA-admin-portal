import { Injectable } from '@angular/core';
import { Order, OrderStatus } from '../../models/order';
import { Courier, CourierSuggestion, VehicleType } from '../../models/courier';
import { Product, ProductVariant } from '../../models/product';
import { PagedResponse } from '../../models/pagination';
import { AnalyticsSummary, RevenueDataPoint, RevenueSeriesResponse } from '../../models/analytics';
import { Customer, CustomerDetail } from '../../models/customer';
import { ApiKey, ApiKeySecretResponse, StoreProfile, WebhookConfig } from '../../models/settings';
import { INITIAL_MOCK_ORDERS } from './data/mock-orders';
import { INITIAL_MOCK_COURIERS } from './data/mock-couriers';
import { INITIAL_MOCK_PRODUCTS } from './data/mock-products';
import { INITIAL_MOCK_CUSTOMERS } from './data/mock-customers';
import { Department, Category, Subcategory } from '../../models/taxonomy';
import { INITIAL_MOCK_TAXONOMY } from './data/mock-taxonomy';
import { Promotion } from '../../models/promotion';
import { ProductReview, ReviewStatus } from '../../models/review';
import { INITIAL_MOCK_PROMOTIONS } from './data/mock-promotions';
import { INITIAL_MOCK_REVIEWS } from './data/mock-reviews';
import { INITIAL_MOCK_STORE_PROFILE, INITIAL_MOCK_API_KEYS, INITIAL_MOCK_WEBHOOKS } from './data/mock-settings';

@Injectable({
  providedIn: 'root',
})
export class MockDbService {
  private orders: Order[] = JSON.parse(JSON.stringify(INITIAL_MOCK_ORDERS));
  private couriers: Courier[] = JSON.parse(JSON.stringify(INITIAL_MOCK_COURIERS));
  private products: Product[] = JSON.parse(JSON.stringify(INITIAL_MOCK_PRODUCTS));
  private customers: Customer[] = JSON.parse(JSON.stringify(INITIAL_MOCK_CUSTOMERS));
  private storeProfile: StoreProfile = JSON.parse(JSON.stringify(INITIAL_MOCK_STORE_PROFILE));
  private apiKeys: (ApiKey & { secretFull: string })[] = JSON.parse(JSON.stringify(INITIAL_MOCK_API_KEYS));
  private webhooks: WebhookConfig[] = JSON.parse(JSON.stringify(INITIAL_MOCK_WEBHOOKS));
  private taxonomy: Department[] = JSON.parse(JSON.stringify(INITIAL_MOCK_TAXONOMY));
  private promotions: Promotion[] = JSON.parse(JSON.stringify(INITIAL_MOCK_PROMOTIONS));
  private reviews: ProductReview[] = JSON.parse(JSON.stringify(INITIAL_MOCK_REVIEWS));

  // --- Orders ---

  getOrders(params: {
    status?: string | null;
    page?: number;
    size?: number;
    search?: string | null;
  }): PagedResponse<Order> {
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const search = params.search?.trim().toLowerCase();
    const status = params.status;

    let filtered = [...this.orders];

    if (status && status !== 'ALL') {
      filtered = filtered.filter((o) => o.status === status);
    }

    if (search) {
      filtered = filtered.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerPhone.toLowerCase().includes(search)
      );
    }

    filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const start = page * size;
    const content = filtered.slice(start, start + size);

    return {
      content,
      totalElements,
      totalPages,
      size,
      number: page,
    };
  }

  getOrderById(id: string): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  transitionOrder(id: string, nextStatus: OrderStatus): Order {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index === -1) {
      throw new Error(`Order not found: ${id}`);
    }

    const current = this.orders[index];
    const updated: Order = {
      ...current,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    this.orders[index] = updated;
    return updated;
  }

  getCourierSuggestions(orderId: string): CourierSuggestion[] {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    const active = this.couriers.filter((c) => c.activeShift);
    return active.map((c, index) => ({
      ...c,
      distanceKm: parseFloat((1.2 + index * 0.8).toFixed(1)),
      estimatedArrivalMinutes: 5 + index * 3,
    }));
  }

  assignCourier(orderId: string, courierId: string): Order {
    const orderIndex = this.orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) {
      throw new Error(`Order not found: ${orderId}`);
    }

    const courier = this.couriers.find((c) => c.id === courierId);
    if (!courier) {
      throw new Error(`Courier not found: ${courierId}`);
    }

    const current = this.orders[orderIndex];
    const updated: Order = {
      ...current,
      courierId,
      status: 'DISPATCHED',
      updatedAt: new Date().toISOString(),
    };

    this.orders[orderIndex] = updated;
    return updated;
  }

  getCouriers(): Courier[] {
    return [...this.couriers];
  }

  // --- Couriers Management ---

  getCouriersPaged(params: {
    page?: number;
    size?: number;
    search?: string | null;
    shift?: 'ON' | 'OFF' | 'ALL';
    vehicleType?: VehicleType | 'ALL';
  }): PagedResponse<Courier> {
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const search = params.search?.trim().toLowerCase();
    const shift = params.shift ?? 'ALL';
    const vehicleType = params.vehicleType ?? 'ALL';

    let filtered = [...this.couriers];

    if (shift === 'ON') {
      filtered = filtered.filter((c) => c.activeShift);
    } else if (shift === 'OFF') {
      filtered = filtered.filter((c) => !c.activeShift);
    }

    if (vehicleType && vehicleType !== 'ALL') {
      filtered = filtered.filter((c) => c.vehicleType === vehicleType);
    }

    if (search) {
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search) ||
          c.plateNumber.toLowerCase().includes(search)
      );
    }

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const start = page * size;
    const content = filtered.slice(start, start + size);

    return {
      content,
      totalElements,
      totalPages,
      size,
      number: page,
    };
  }

  toggleCourierShift(id: string, activeShift: boolean): Courier {
    const index = this.couriers.findIndex((c) => c.id === id);
    if (index === -1) {
      throw new Error(`Courier not found: ${id}`);
    }

    const updated = {
      ...this.couriers[index],
      activeShift,
    };
    this.couriers[index] = updated;
    return updated;
  }

  createCourier(payload: {
    name: string;
    phone: string;
    vehicleType: VehicleType;
    plateNumber: string;
  }): Courier {
    const newCourier: Courier = {
      id: `cour-${Date.now().toString().slice(-4)}`,
      name: payload.name,
      phone: payload.phone,
      vehicleType: payload.vehicleType,
      plateNumber: payload.plateNumber,
      activeShift: true,
      batteryPercent: 100,
      currentLatitude: 11.5564,
      currentLongitude: 104.9282,
    };

    this.couriers.unshift(newCourier);
    return newCourier;
  }

  // --- Customers Management ---

  getCustomers(params: {
    page?: number;
    size?: number;
    search?: string | null;
  }): PagedResponse<Customer> {
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const search = params.search?.trim().toLowerCase();

    let filtered = [...this.customers];

    if (search) {
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search)
      );
    }

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const start = page * size;
    const content = filtered.slice(start, start + size);

    return {
      content,
      totalElements,
      totalPages,
      size,
      number: page,
    };
  }

  getCustomerById(id: string): CustomerDetail {
    const cust = this.customers.find((c) => c.id === id);
    if (!cust) {
      throw new Error(`Customer not found: ${id}`);
    }

    const customerOrders = this.orders
      .filter((o) => o.customerName.toLowerCase() === cust.name.toLowerCase())
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        totalAmount: o.totalAmount,
        status: o.status,
        createdAt: o.createdAt,
      }));

    return {
      ...cust,
      recentOrders: customerOrders,
    };
  }

  // --- Settings Management ---

  getStoreProfile(): StoreProfile {
    return { ...this.storeProfile };
  }

  updateStoreProfile(updates: Partial<StoreProfile>): StoreProfile {
    this.storeProfile = {
      ...this.storeProfile,
      ...updates,
    };
    return { ...this.storeProfile };
  }

  getApiKeys(): ApiKey[] {
    return this.apiKeys.map(({ secretFull, ...rest }) => rest);
  }

  revealApiKeySecret(id: string): ApiKeySecretResponse {
    const key = this.apiKeys.find((k) => k.id === id);
    if (!key) {
      throw new Error(`API key not found: ${id}`);
    }
    return { id: key.id, secret: key.secretFull };
  }

  createApiKey(name: string): ApiKey {
    const randomHex = Math.random().toString(16).substring(2, 10) + Math.random().toString(16).substring(2, 10);
    const suffix = randomHex.slice(-4);
    const secretFull = `ma_live_sk_${randomHex}`;
    const newKey = {
      id: `key-${Date.now().toString().slice(-4)}`,
      name,
      prefix: 'ma_live_',
      secretMasked: `ma_live_••••••••••••${suffix}`,
      secretFull,
      createdAt: new Date().toISOString(),
    };
    this.apiKeys.push(newKey);
    const { secretFull: _, ...safeKey } = newKey;
    return safeKey;
  }

  revokeApiKey(id: string): void {
    const idx = this.apiKeys.findIndex((k) => k.id === id);
    if (idx !== -1) {
      this.apiKeys.splice(idx, 1);
    }
  }

  getWebhooks(): WebhookConfig[] {
    return [...this.webhooks];
  }

  createWebhook(payload: { url: string; events: string[] }): WebhookConfig {
    const newHook: WebhookConfig = {
      id: `wh-${Date.now().toString().slice(-4)}`,
      url: payload.url,
      events: payload.events,
      active: true,
      createdAt: new Date().toISOString(),
    };
    this.webhooks.push(newHook);
    return newHook;
  }

  toggleWebhookActive(id: string, active: boolean): WebhookConfig {
    const hook = this.webhooks.find((w) => w.id === id);
    if (!hook) {
      throw new Error(`Webhook not found: ${id}`);
    }
    hook.active = active;
    return { ...hook };
  }

  deleteWebhook(id: string): void {
    const idx = this.webhooks.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.webhooks.splice(idx, 1);
    }
  }

  // --- Products & Variants ---

  getProducts(params: {
    page?: number;
    size?: number;
    search?: string | null;
    category?: string | null;
  }): PagedResponse<Product> {
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const search = params.search?.trim().toLowerCase();
    const category = params.category;

    let filtered = [...this.products];

    if (category && category !== 'ALL') {
      filtered = filtered.filter((p) => p.category === category);
    }

    if (search) {
      filtered = filtered.filter((p) =>
        p.title.toLowerCase().includes(search)
      );
    }

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const start = page * size;
    const content = filtered.slice(start, start + size);

    return {
      content,
      totalElements,
      totalPages,
      size,
      number: page,
    };
  }

  getProductById(id: string): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  createProduct(
    productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>
  ): Product {
    const now = new Date().toISOString();
    const newProduct: Product = {
      ...productData,
      id: `prod-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };

    this.products.unshift(newProduct);
    return newProduct;
  }

  updateProduct(id: string, updates: Partial<Product>): Product {
    const index = this.products.findIndex((p) => p.id === id);
    if (index === -1) {
      throw new Error(`Product not found: ${id}`);
    }

    const updated: Product = {
      ...this.products[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.products[index] = updated;
    return updated;
  }

  updateVariantStock(
    variantId: string,
    newStock: number
  ): { product: Product; variant: ProductVariant } {
    for (const prod of this.products) {
      const vIndex = prod.variants.findIndex((v) => v.id === variantId);
      if (vIndex !== -1) {
        prod.variants[vIndex] = {
          ...prod.variants[vIndex],
          stockQuantity: newStock,
        };
        prod.updatedAt = new Date().toISOString();
        return { product: prod, variant: prod.variants[vIndex] };
      }
    }
    throw new Error(`Variant not found: ${variantId}`);
  }

  // --- Analytics ---

  getAnalyticsSummary(): AnalyticsSummary {
    const validOrders = this.orders.filter((o) => o.status !== 'CANCELLED');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    let lowStockCount = 0;
    for (const p of this.products) {
      for (const v of p.variants) {
        if (v.stockQuantity < 5) {
          lowStockCount++;
        }
      }
    }

    const activeCouriersCount = this.couriers.filter((c) => c.activeShift).length;

    return {
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      revenueChangePercent: 14.8,
      totalOrders: validOrders.length,
      ordersChangePercent: 9.2,
      activeCouriers: activeCouriersCount,
      couriersChangePercent: 0.0,
      lowStockItems: lowStockCount,
      lowStockChangePercent: -4.5,
    };
  }

  getRevenueSeries(range: '7d' | '30d' | '90d'): RevenueSeriesResponse {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const points: RevenueDataPoint[] = [];

    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];

      // Simulated sinusoidal daily fluctuation with weekend bumps
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const base = isWeekend ? 850 : 520;
      const variance = Math.sin(i * 0.8) * 180 + (i % 3) * 60;
      const dailyRev = parseFloat(Math.max(150, base + variance).toFixed(2));
      const orders = Math.round(dailyRev / 38);

      points.push({
        date: dateStr,
        revenue: dailyRev,
        orderCount: orders,
      });
    }

    return {
      range,
      currency: 'USD',
      points,
    };
  }

  // --- Taxonomy & Catalog Hierarchy ---

  getTaxonomyTree(): Department[] {
    return JSON.parse(JSON.stringify(this.taxonomy));
  }

  createCategory(deptId: string, name: string): Category {
    const dept = this.taxonomy.find((d) => d.id === deptId) || this.taxonomy[0];
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      departmentId: dept.id,
      slug: name.trim().toLowerCase().replace(/\s+/g, '-'),
      name: name.trim(),
      subcategories: [],
    };
    dept.categories.push(newCat);
    return newCat;
  }

  createSubcategory(catId: string, name: string): Subcategory {
    let targetCat: Category | undefined;
    for (const d of this.taxonomy) {
      const found = d.categories.find((c) => c.id === catId);
      if (found) {
        targetCat = found;
        break;
      }
    }
    if (!targetCat) {
      targetCat = this.taxonomy[0].categories[0];
    }
    const newSub: Subcategory = {
      id: `subcat-${Date.now()}`,
      categoryId: targetCat.id,
      slug: name.trim().toLowerCase().replace(/\s+/g, '-'),
      name: name.trim(),
    };
    targetCat.subcategories.push(newSub);
    return newSub;
  }

  // --- Promotions (Coupons) ---

  getPromotions(): Promotion[] {
    return JSON.parse(JSON.stringify(this.promotions));
  }

  createPromotion(promo: Omit<Promotion, 'id' | 'usageCount' | 'createdAt'>): Promotion {
    const created: Promotion = {
      ...promo,
      id: `promo-${Date.now()}`,
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.promotions.unshift(created);
    return created;
  }

  togglePromotion(id: string): Promotion {
    const index = this.promotions.findIndex((p) => p.id === id);
    if (index === -1) {
      throw new Error(`Promotion not found: ${id}`);
    }
    const current = this.promotions[index];
    const updated: Promotion = { ...current, isActive: !current.isActive };
    this.promotions[index] = updated;
    return updated;
  }

  deletePromotion(id: string): void {
    this.promotions = this.promotions.filter((p) => p.id !== id);
  }

  // --- Reviews Moderation ---

  getReviews(status?: string): ProductReview[] {
    if (!status || status === 'ALL') {
      return JSON.parse(JSON.stringify(this.reviews));
    }
    return JSON.parse(JSON.stringify(this.reviews.filter((r) => r.status === status)));
  }

  moderateReview(id: string, status: ReviewStatus): ProductReview {
    const index = this.reviews.findIndex((r) => r.id === id);
    if (index === -1) {
      throw new Error(`Review not found: ${id}`);
    }
    const current = this.reviews[index];
    const updated: ProductReview = { ...current, status };
    this.reviews[index] = updated;
    return updated;
  }

  reset(): void {
    this.orders = JSON.parse(JSON.stringify(INITIAL_MOCK_ORDERS));
    this.couriers = JSON.parse(JSON.stringify(INITIAL_MOCK_COURIERS));
    this.products = JSON.parse(JSON.stringify(INITIAL_MOCK_PRODUCTS));
    this.customers = JSON.parse(JSON.stringify(INITIAL_MOCK_CUSTOMERS));
    this.storeProfile = JSON.parse(JSON.stringify(INITIAL_MOCK_STORE_PROFILE));
    this.apiKeys = JSON.parse(JSON.stringify(INITIAL_MOCK_API_KEYS));
    this.webhooks = JSON.parse(JSON.stringify(INITIAL_MOCK_WEBHOOKS));
    this.taxonomy = JSON.parse(JSON.stringify(INITIAL_MOCK_TAXONOMY));
    this.promotions = JSON.parse(JSON.stringify(INITIAL_MOCK_PROMOTIONS));
    this.reviews = JSON.parse(JSON.stringify(INITIAL_MOCK_REVIEWS));
  }
}
