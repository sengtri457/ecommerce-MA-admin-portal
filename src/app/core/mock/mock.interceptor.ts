import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthTokenProvider } from '../auth/auth-token.provider';
import { MockDbService } from './mock-db.service';
import {
  AdminPaymentDetail,
  AdminPaymentSummary,
  Order,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  PaymentStatus,
  PaymentStatusHistoryEntry,
} from '../../models/order';
import {
  AdminDeletedProduct,
  Product,
  ProductDetail,
  ProductImage,
  ProductRequest,
  ProductSummary,
  ProductVariant,
  ProductVariantRequest,
  StockAdjustmentRequest,
  UpdateProductVariantRequest,
} from '../../models/product';
import { Department, SubcategoryResponseDto } from '../../models/taxonomy';
import { VehicleType } from '../../models/courier';
import {
  AdminUser,
  UpdateUserRoleRequest,
  UpdateUserStatusRequest,
  UserRole,
} from '../../models/customer';
import { AdminPromotion, PromotionRequest } from '../../models/promotion';
import { AdminReview } from '../../models/review';
import {
  AdminRefund,
  AdminRefundApproveRequest,
  AdminRefundRejectRequest,
  CompleteRefundRequest,
} from '../../models/refund';
import {
  AdminBanner,
  BannerReorderRequest,
  BannerRequest,
} from '../../models/banner';
import {
  AdminStoreSettings,
  StoreProfile,
  UpdatePaymentMethodsRequest,
  UpdateStoreSettingsRequest,
} from '../../models/settings';

function shouldForwardToLiveBackendInDevTokenMode(
  method: string,
  path: string,
  hasSortParam: boolean,
): boolean {
  if (path === '/users/me') {
    return true;
  }
  if (path.startsWith('/admin/dashboard/')) {
    return true;
  }
  if (
    path.startsWith('/catalog/') ||
    path.startsWith('/admin/departments') ||
    path.startsWith('/admin/categories') ||
    path.startsWith('/admin/subcategories')
  ) {
    return true;
  }
  if (path.startsWith('/admin/products')) {
    return true;
  }
  if (
    path.startsWith('/admin/orders') ||
    path.startsWith('/admin/payments') ||
    path.startsWith('/admin/refunds')
  ) {
    return true;
  }
  if (
    path.startsWith('/admin/users') ||
    path.startsWith('/admin/promotions') ||
    path.startsWith('/admin/reviews') ||
    path.startsWith('/admin/settings') ||
    path.startsWith('/admin/banners')
  ) {
    return true;
  }
  return false;
}

let mockAdminRefunds: AdminRefund[] = [
  {
    refundId: 'ref-1001',
    orderId: 'ord-1002',
    orderNumber: 'ORD-2026-1002',
    paymentTransactionId: 'pay-ord-1002',
    customerId: 'cust-1002',
    status: 'REQUESTED',
    orderStatus: 'PAID',
    paymentStatus: 'PAID',
    amount: 72.0,
    currency: 'USD',
    reason: 'Ordered wrong size; requesting cancellation before dispatch.',
    customerRefundAccount: 'bopha.vorn@aba',
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    payoutReference: null,
    restockInventory: false,
    restockedAt: null,
    completedAt: null,
    createdAt: '2026-11-08T08:15:00Z',
    updatedAt: '2026-11-08T08:15:00Z',
  },
  {
    refundId: 'ref-1002',
    orderId: 'ord-1005',
    orderNumber: 'ORD-2026-1005',
    paymentTransactionId: 'pay-ord-1005',
    customerId: 'cust-1005',
    status: 'APPROVED',
    orderStatus: 'DELIVERED',
    paymentStatus: 'PAID',
    amount: 120.0,
    currency: 'USD',
    reason: 'Seam defect reported within 7-day return window.',
    customerRefundAccount: '012-889-112 (Bakong)',
    reviewedBy: 'admin-mock-uuid',
    reviewedAt: '2026-11-08T10:00:00Z',
    reviewNote: 'Photo evidence verified; approved for bank transfer.',
    payoutReference: null,
    restockInventory: false,
    restockedAt: null,
    completedAt: null,
    createdAt: '2026-11-07T16:40:00Z',
    updatedAt: '2026-11-08T10:00:00Z',
  },
];

let mockAdminBanners: AdminBanner[] = [
  {
    id: 'ban-1001',
    title: 'Autumn Linen Capsule',
    subtitle: 'Breathable tailored separates curated for Phnom Penh evenings.',
    imageUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80',
    linkType: 'COLLECTION',
    linkTarget: 'autumn-linen',
    displayOrder: 0,
    isActive: true,
    startsAt: null,
    expiresAt: null,
  },
  {
    id: 'ban-1002',
    title: 'Weekend Studio Accessories',
    subtitle: 'Complimentary delivery on leather goods over $75.',
    imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
    linkType: 'CATEGORY',
    linkTarget: 'accessories',
    displayOrder: 1,
    isActive: false,
    startsAt: null,
    expiresAt: null,
  },
];

let mockDeletedProducts: AdminDeletedProduct[] = [
  {
    id: 901,
    uuidId: '00000000-0000-0000-0000-000000000901',
    title: 'Archived Silk Resort Shirt',
    brand: 'MA Atelier',
    basePrice: 64.0,
    originalPrice: 80.0,
    discountPercent: 20,
    thumbnailUrl: null,
    departmentName: 'Men',
    categoryName: 'Tops',
    subcategoryName: 'Shirts',
    isActive: false,
    deletedAt: '2026-11-05T11:30:00Z',
  },
];

let mockDeletedVariants: ProductVariant[] = [
  {
    id: 'var-del-901',
    sku: 'SILK-NVY-XL',
    colorName: 'Midnight Navy',
    colorHex: '#1B2A4A',
    size: 'XL',
    stockQuantity: 4,
    priceOverride: null,
    createdAt: '2026-10-12T08:00:00Z',
  },
];

const mockUserOverrides = new Map<string, { role?: UserRole; active?: boolean }>();

let mockAdminStoreSettings: AdminStoreSettings = {
  id: '00000000-0000-0000-0000-000000000010',
  storeName: 'MA Atelier Phnom Penh',
  supportEmail: 'support@ma-atelier.com',
  supportPhone: '+855 23 888 999',
  currency: 'USD',
  exchangeRateKhr: 4100,
  vatNumber: 'K001-901234567',
  autoAssignCouriers: false,
  bakongKhqrEnabled: true,
  cashOnDeliveryEnabled: true,
  defaultPaymentMethod: 'BAKONG_KHQR',
  updatedAt: new Date().toISOString(),
};

function toMockOrderSummary(order: Order): OrderSummary {
  const isCod = order.orderNumber.endsWith('2') || order.orderNumber.endsWith('4');
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerId: '00000000-0000-0000-0000-000000000001',
    status: order.status,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0) || order.items.length,
    totalAmount: order.totalAmount,
    currency: 'USD',
    paymentMethod: isCod ? 'CASH_ON_DELIVERY' : 'BAKONG_KHQR',
    estimatedShipDate: null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function toMockOrderDetail(order: Order, note?: string): OrderDetail {
  const summary = toMockOrderSummary(order);
  const subtotal = order.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shippingFee = Math.max(0, Number((order.totalAmount - subtotal).toFixed(2)));
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerId: summary.customerId,
    courierId: order.courierId ?? null,
    status: order.status,
    paymentMethod: summary.paymentMethod,
    currency: summary.currency,
    exchangeRate: 4100,
    paymentExpiresAt: null,
    paymentTransactionId:
      summary.paymentMethod === 'BAKONG_KHQR' && order.status !== 'PAYMENT_PENDING'
        ? `KHQR-${order.orderNumber}`
        : null,
    subtotal: Number(subtotal.toFixed(2)),
    shippingFee,
    discountAmount: 0,
    totalAmount: order.totalAmount,
    shippingAddress: {
      shippingAddressId: null,
      recipientName: order.customerName,
      recipientPhone: order.customerPhone,
      street: order.deliveryAddress,
      city: 'Phnom Penh',
      country: 'Cambodia',
    },
    items: order.items.map((item) => ({
      variantId: item.variantId,
      productId: null,
      sku: item.variantId.toUpperCase(),
      title: item.productTitle,
      brand: 'MA Atelier',
      colorName: item.colorName,
      size: item.size,
      imageUrl: null,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: Number((item.unitPrice * item.quantity).toFixed(2)),
    })),
    statusHistory: [
      {
        id: `hist-${order.id}-created`,
        fromStatus: null,
        toStatus: order.status,
        changedBy: null,
        note: note?.trim() || 'Current order state',
        changedAt: order.updatedAt,
      },
    ],
    notes: null,
    estimatedShipDate: null,
    refundWindowDays: 7,
    refundEligibleUntil: null,
    dispatchedAt: order.status === 'DISPATCHED' ? order.updatedAt : null,
    deliveredAt: order.status === 'DELIVERED' ? order.updatedAt : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function deriveMockPaymentStatus(order: Order, isCod: boolean): PaymentStatus {
  if (order.status === 'REFUNDED') return 'REFUNDED';
  if (order.status === 'CANCELLED') return 'EXPIRED';
  if (order.status === 'PAYMENT_PENDING') return 'PENDING';
  if (isCod && order.status !== 'DELIVERED') return 'PENDING';
  return 'PAID';
}

function toMockPaymentSummary(order: Order): AdminPaymentSummary {
  const summary = toMockOrderSummary(order);
  const isCod = summary.paymentMethod === 'CASH_ON_DELIVERY';
  const paymentStatus = deriveMockPaymentStatus(order, isCod);
  const normalizedHex = order.id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().padEnd(32, '0').slice(0, 32);

  return {
    paymentId: `pay-${order.id}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderStatus: order.status,
    paymentStatus,
    provider: summary.paymentMethod,
    amount: order.totalAmount,
    currency: 'USD',
    md5: isCod ? null : normalizedHex,
    providerTransactionId: paymentStatus === 'PAID' && !isCod ? `BK-${order.orderNumber}` : null,
    expiresAt: !isCod ? new Date(Date.parse(order.createdAt) + 15 * 60_000).toISOString() : null,
    verifiedAt: paymentStatus === 'PAID' ? order.updatedAt : null,
    failedAt: paymentStatus === 'EXPIRED' || paymentStatus === 'FAILED' ? order.updatedAt : null,
    createdAt: order.createdAt,
  };
}

function toMockPaymentDetail(order: Order, source = 'INITIATE'): AdminPaymentDetail {
  const base = toMockPaymentSummary(order);
  const isCod = base.provider === 'CASH_ON_DELIVERY';

  const history: PaymentStatusHistoryEntry[] = [
    {
      id: `phist-${order.id}-1`,
      fromStatus: null,
      toStatus: 'PENDING',
      source: 'INITIATE',
      note: isCod ? 'Cash on delivery payment recorded' : 'Generated dynamic Bakong KHQR payload',
      changedAt: order.createdAt,
    },
  ];

  if (base.paymentStatus !== 'PENDING') {
    history.unshift({
      id: `phist-${order.id}-2`,
      fromStatus: 'PENDING',
      toStatus: base.paymentStatus,
      source: source === 'INITIATE' ? 'CUSTOMER_VERIFY' : source,
      note:
        base.paymentStatus === 'PAID'
          ? 'Verified via Bakong check_transaction_by_md5'
          : base.paymentStatus === 'EXPIRED'
            ? 'KHQR payment expired'
            : `Payment transitioned to ${base.paymentStatus}`,
      changedAt: order.updatedAt,
    });
  }

  return {
    ...base,
    exchangeRate: 4100,
    merchantAccountId: isCod ? null : 'ma_atelier@aclb',
    billNumber: order.orderNumber,
    failureReason: base.paymentStatus === 'EXPIRED' ? 'KHQR payment expired' : null,
    redactedProviderMetadata:
      base.paymentStatus === 'PAID' && !isCod
        ? JSON.stringify({ responseCode: 0, currency: base.currency, amount: base.amount })
        : null,
    updatedAt: order.updatedAt,
    statusHistory: history,
  };
}

function getNumericMockProductId(p: Product, fallbackIndex: number): number {
  if (typeof p.legacyId === 'number' && Number.isFinite(p.legacyId)) {
    return p.legacyId;
  }
  const digits = parseInt(p.id.replace(/\D/g, ''), 10);
  return Number.isFinite(digits) && digits > 0 ? digits : fallbackIndex + 1;
}

function resolveMockSubcategory(
  p: Product,
  taxonomy: Department[],
): SubcategoryResponseDto | null {
  for (const dept of taxonomy) {
    for (const cat of dept.categories) {
      const sub =
        cat.subcategories.find((s) => s.id === p.subcategoryId) ??
        (p.category
          ? cat.subcategories.find((s) =>
              s.name.toLowerCase().includes(p.category!.toLowerCase()),
            )
          : undefined);
      if (sub) {
        return {
          id: sub.id,
          name: sub.name,
          slug: sub.slug,
          iconUrl: sub.iconUrl ?? null,
        };
      }
    }
  }
  const firstSub = taxonomy[0]?.categories[0]?.subcategories[0];
  return firstSub
    ? {
        id: firstSub.id,
        name: firstSub.name,
        slug: firstSub.slug,
        iconUrl: firstSub.iconUrl ?? null,
      }
    : null;
}

const mockProductActiveMap = new Map<string, boolean>();
const mockDeletedProductIds = new Set<string>();

function resolveMockHierarchyIds(
  p: Product,
  taxonomy: Department[],
): { departmentId: string | null; categoryId: string | null; subcategoryId: string | null } {
  const sub = resolveMockSubcategory(p, taxonomy);
  if (!sub) {
    return { departmentId: null, categoryId: null, subcategoryId: null };
  }
  for (const dept of taxonomy) {
    for (const cat of dept.categories) {
      if (cat.subcategories.some((s) => s.id === sub.id)) {
        return { departmentId: dept.id, categoryId: cat.id, subcategoryId: sub.id };
      }
    }
  }
  return { departmentId: null, categoryId: null, subcategoryId: sub.id };
}

function toMockProductSummary(
  p: Product,
  idx: number,
  taxonomy: Department[],
): ProductSummary {
  const numericId = getNumericMockProductId(p, idx);
  const images: ProductImage[] = (p.images ?? []).map((url, i) => ({
    id: `img-${numericId}-${i + 1}`,
    imageUrl: url,
    displayOrder: i,
  }));
  const originalPrice = p.originalPrice ?? p.basePrice;
  const discountPercent = p.discountPercent ?? 0;

  return {
    id: numericId,
    uuidId: p.id,
    title: p.title,
    brand: p.brand || 'MA Atelier',
    description: p.description ?? null,
    material: p.material ?? null,
    care: p.care ?? null,
    basePrice: p.basePrice,
    originalPrice,
    discountPercent,
    rating: 4.7,
    reviewCount: 12,
    isNew: Boolean(p.isNew),
    isFeatured: Boolean(p.isFeatured),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    images,
    subcategory: resolveMockSubcategory(p, taxonomy),
  };
}

function toMockProductDetail(
  p: Product,
  idx: number,
  taxonomy: Department[],
): ProductDetail {
  return {
    ...toMockProductSummary(p, idx, taxonomy),
    variants: p.variants ?? [],
  };
}

export const mockInterceptor: HttpInterceptorFn = (req, next) => {
  // If mock mode is turned off, forward directly to real backend
  if (!environment.useMockData) {
    return next(req);
  }

  // Only intercept requests directed to our Admin API base URL
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  const tokenProvider = inject(AuthTokenProvider);
  const method = req.method;
  const path = req.url.slice(environment.apiBaseUrl.length);

  // In dev mode, when the user explicitly pasted a live Supabase JWT, forward already-migrated
  // real-backend endpoints (Auth, Dashboard, Recent Orders, Categories) directly to localhost:8080.
  if (
    !environment.production &&
    tokenProvider.isDevLiveMode() &&
    shouldForwardToLiveBackendInDevTokenMode(method, path, req.params.has('sort'))
  ) {
    return next(req);
  }

  const mockDb = inject(MockDbService);

  // --- ORDERS & PAYMENTS (Phase 7 Verified Contracts) ---

  // 1. GET /admin/orders -> BackendPaginationResponse<OrderSummary>
  if (method === 'GET' && path === '/admin/orders') {
    const status = req.params.get('status') || undefined;
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const orderNumber = req.params.get('orderNumber') || req.params.get('search') || undefined;
    const createdFrom = req.params.get('createdFrom');
    const createdTo = req.params.get('createdTo');

    const all = mockDb.getOrders({ status, page: 0, size: 500, search: orderNumber }).content;
    const filtered = all.filter((o) => {
      const ts = Date.parse(o.createdAt);
      if (createdFrom && Number.isFinite(ts) && ts < Date.parse(createdFrom)) return false;
      if (createdTo && Number.isFinite(ts) && ts > Date.parse(createdTo)) return false;
      return true;
    });
    const summaries = filtered.map(toMockOrderSummary);
    const totalElements = summaries.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = summaries.slice(page * size, page * size + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Orders retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  // 2. POST /admin/orders/:id/{process,ready-for-pickup,dispatch,out-for-delivery,deliver,cancel,refund}
  const orderActionMatch = path.match(
    /^\/admin\/orders\/([^/]+)\/(process|ready-for-pickup|dispatch|out-for-delivery|deliver|cancel|refund)$/,
  );
  if (method === 'POST' && orderActionMatch) {
    const orderId = orderActionMatch[1];
    const action = orderActionMatch[2];
    const body = (req.body as { note?: string } | null) ?? {};
    const statusMap: Record<string, OrderStatus> = {
      process: 'PROCESSING',
      'ready-for-pickup': 'READY_FOR_PICKUP',
      dispatch: 'DISPATCHED',
      'out-for-delivery': 'OUT_FOR_DELIVERY',
      deliver: 'DELIVERED',
      cancel: 'CANCELLED',
      refund: 'REFUNDED',
    };
    try {
      const updated = mockDb.transitionOrder(orderId, statusMap[action]);
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Order updated successfully',
            timestamp: new Date().toISOString(),
            payload: toMockOrderDetail(updated, body.note),
          },
        }),
      ).pipe(delay(150));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Order transition failed';
      return of(
        new HttpResponse({
          status: 409,
          body: {
            statusCode: 409,
            error: 'CONFLICT',
            message: msg,
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(150));
    }
  }

  // 3. GET /admin/payments -> BackendPaginationResponse<AdminPaymentSummary>
  if (method === 'GET' && path === '/admin/payments') {
    const status = req.params.get('status') || undefined;
    const orderId = req.params.get('orderId') || undefined;
    const orderNumber = req.params.get('orderNumber')?.trim().toLowerCase() || undefined;
    const currency = req.params.get('currency')?.trim().toUpperCase() || undefined;
    const createdFrom = req.params.get('createdFrom');
    const createdTo = req.params.get('createdTo');
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;

    const allOrders = mockDb.getOrders({ page: 0, size: 500 }).content;
    const allPayments = allOrders.map(toMockPaymentSummary).filter((p) => {
      if (status && p.paymentStatus !== status) return false;
      if (orderId && p.orderId !== orderId) return false;
      if (orderNumber && !p.orderNumber.toLowerCase().includes(orderNumber)) return false;
      if (currency && p.currency.toUpperCase() !== currency) return false;
      const ts = Date.parse(p.createdAt);
      if (createdFrom && Number.isFinite(ts) && ts < Date.parse(createdFrom)) return false;
      if (createdTo && Number.isFinite(ts) && ts > Date.parse(createdTo)) return false;
      return true;
    });

    const totalElements = allPayments.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = allPayments.slice(page * size, page * size + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Payments retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  // 3b. POST /admin/payments/:orderId/reconcile
  const reconcileMatch = path.match(/^\/admin\/payments\/([^/]+)\/reconcile$/);
  if (method === 'POST' && reconcileMatch) {
    const orderId = reconcileMatch[1];
    try {
      const updated = mockDb.transitionOrder(orderId, 'PAID');
      const payment = toMockPaymentDetail(updated, 'ADMIN_RECONCILE');
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Payment reconciled successfully',
            timestamp: new Date().toISOString(),
            payload: payment,
          },
        }),
      ).pipe(delay(150));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Reconciliation failed';
      return of(
        new HttpResponse({
          status: 404,
          body: {
            statusCode: 404,
            error: 'NOT_FOUND',
            message: msg,
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(150));
    }
  }

  // 3c. GET /admin/payments/:orderId -> BackendSuccessResponse<AdminPaymentDetail>
  const paymentByOrderIdMatch = path.match(/^\/admin\/payments\/([^/]+)$/);
  if (method === 'GET' && paymentByOrderIdMatch) {
    const orderId = paymentByOrderIdMatch[1];
    const order = mockDb.getOrderById(orderId);
    if (!order) {
      return of(
        new HttpResponse({
          status: 404,
          body: {
            statusCode: 404,
            error: 'NOT_FOUND',
            message: 'Payment not found for order.',
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(150));
    }
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Payment details retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: toMockPaymentDetail(order),
        },
      }),
    ).pipe(delay(150));
  }

  // 3d. GET /admin/refunds -> BackendPaginationResponse<AdminRefund>
  if (method === 'GET' && path === '/admin/refunds') {
    const status = req.params.get('status') || undefined;
    const orderId = req.params.get('orderId') || undefined;
    const customerId = req.params.get('customerId') || undefined;
    const orderNumber = req.params.get('orderNumber')?.trim().toLowerCase() || undefined;
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;

    const filtered = mockAdminRefunds.filter((r) => {
      if (status && r.status !== status) return false;
      if (orderId && r.orderId !== orderId) return false;
      if (customerId && r.customerId !== customerId) return false;
      if (orderNumber && !r.orderNumber.toLowerCase().includes(orderNumber)) return false;
      return true;
    });

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = filtered.slice(page * size, page * size + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Refund requests retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  // 3e. POST /admin/refunds/:refundId/{approve,reject,complete}
  const refundActionMatch = path.match(/^\/admin\/refunds\/([^/]+)\/(approve|reject|complete)$/);
  if (method === 'POST' && refundActionMatch) {
    const refundId = refundActionMatch[1];
    const action = refundActionMatch[2];
    const idx = mockAdminRefunds.findIndex((r) => r.refundId === refundId);
    if (idx === -1) {
      return of(
        new HttpResponse({
          status: 404,
          body: {
            statusCode: 404,
            error: 'NOT_FOUND',
            message: 'Refund request not found.',
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(120));
    }

    const current = mockAdminRefunds[idx];
    const now = new Date().toISOString();

    if (action === 'approve') {
      const body = (req.body as AdminRefundApproveRequest | null) ?? {};
      const updated: AdminRefund = {
        ...current,
        status: 'APPROVED',
        reviewedBy: 'admin-mock-uuid',
        reviewedAt: now,
        reviewNote: body.note?.trim() || current.reviewNote || null,
        updatedAt: now,
      };
      mockAdminRefunds[idx] = updated;
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Refund request approved',
            timestamp: now,
            payload: updated,
          },
        }),
      ).pipe(delay(120));
    }

    if (action === 'reject') {
      const body = (req.body as AdminRefundRejectRequest | null) ?? { note: '' };
      const updated: AdminRefund = {
        ...current,
        status: 'REJECTED',
        reviewedBy: 'admin-mock-uuid',
        reviewedAt: now,
        reviewNote: body.note?.trim() || 'Rejected by admin',
        updatedAt: now,
      };
      mockAdminRefunds[idx] = updated;
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Refund request rejected',
            timestamp: now,
            payload: updated,
          },
        }),
      ).pipe(delay(120));
    }

    const body = (req.body as CompleteRefundRequest | null) ?? { payoutReference: '' };
    const shouldRestock = Boolean(body.restockInventory);
    const updated: AdminRefund = {
      ...current,
      status: 'COMPLETED',
      orderStatus: 'REFUNDED',
      paymentStatus: 'REFUNDED',
      payoutReference: body.payoutReference.trim(),
      restockInventory: shouldRestock,
      restockedAt: shouldRestock ? now : null,
      completedAt: now,
      reviewedBy: 'admin-mock-uuid',
      reviewedAt: now,
      reviewNote: body.note?.trim() || current.reviewNote || null,
      updatedAt: now,
    };
    mockAdminRefunds[idx] = updated;
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Refund completed',
          timestamp: now,
          payload: updated,
        },
      }),
    ).pipe(delay(120));
  }

  // 3f. GET /admin/refunds/:refundId -> BackendSuccessResponse<AdminRefund>
  const refundByIdMatch = path.match(/^\/admin\/refunds\/([^/]+)$/);
  if (method === 'GET' && refundByIdMatch) {
    const refundId = refundByIdMatch[1];
    const found = mockAdminRefunds.find((r) => r.refundId === refundId);
    if (!found) {
      return of(
        new HttpResponse({
          status: 404,
          body: {
            statusCode: 404,
            error: 'NOT_FOUND',
            message: 'Refund request not found.',
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(120));
    }
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Refund request retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: found,
        },
      }),
    ).pipe(delay(120));
  }

  // 4. GET /admin/orders/:id -> BackendSuccessResponse<OrderDetail>
  const orderByIdMatch = path.match(/^\/admin\/orders\/([^/]+)$/);
  if (method === 'GET' && orderByIdMatch) {
    const orderId = orderByIdMatch[1];
    const order = mockDb.getOrderById(orderId);
    if (!order) {
      return of(
        new HttpResponse({
          status: 404,
          body: {
            statusCode: 404,
            error: 'NOT_FOUND',
            message: 'Order not found',
            timestamp: new Date().toISOString(),
            path,
          },
        }),
      ).pipe(delay(150));
    }
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Order retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: toMockOrderDetail(order),
        },
      }),
    ).pipe(delay(150));
  }

  // --- PRODUCTS & VARIANTS ---

  // 6. Legacy PATCH /admin/variants/:id/stock (retained for InventoryPage until Phase 6)
  const variantStockMatch = path.match(/^\/admin\/variants\/([^/]+)\/stock$/);
  if (method === 'PATCH' && variantStockMatch) {
    const variantId = variantStockMatch[1];
    const body = req.body as { stockQuantity: number };
    try {
      const result = mockDb.updateVariantStock(variantId, body.stockQuantity);
      return of(new HttpResponse({ status: 200, body: result.variant })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 6a. Phase 9D Soft-Delete Trash & Restore (must precede generic /variants/:id and /products/:id)
  if (method === 'GET' && path === '/admin/products/deleted') {
    const search = req.params.get('searchTerm')?.trim().toLowerCase() || '';
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const filtered = mockDeletedProducts.filter(
      (p) =>
        !search ||
        p.title.toLowerCase().includes(search) ||
        p.brand.toLowerCase().includes(search),
    );
    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = filtered.slice(page * size, page * size + size);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Deleted products retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'DELETE' && path === '/admin/products/deleted') {
    const deletedCount = mockDeletedProducts.length;
    mockDeletedProducts = [];
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Deleted products cleared successfully',
          timestamp: new Date().toISOString(),
          payload: { deletedCount },
        },
      }),
    ).pipe(delay(120));
  }

  const productRestoreMatch = path.match(/^\/admin\/products\/([^/]+)\/restore$/);
  if (method === 'PATCH' && productRestoreMatch) {
    const idNum = Number(productRestoreMatch[1]);
    mockDeletedProducts = mockDeletedProducts.filter((p) => p.id !== idNum);
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  const productPermanentMatch = path.match(/^\/admin\/products\/([^/]+)\/permanent$/);
  if (method === 'DELETE' && productPermanentMatch) {
    const idNum = Number(productPermanentMatch[1]);
    mockDeletedProducts = mockDeletedProducts.filter((p) => p.id !== idNum);
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  if (method === 'GET' && path === '/admin/products/variants/deleted') {
    const search = req.params.get('searchTerm')?.trim().toLowerCase() || '';
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const filtered = mockDeletedVariants.filter(
      (v) =>
        !search ||
        v.sku.toLowerCase().includes(search) ||
        v.colorName.toLowerCase().includes(search) ||
        v.size.toLowerCase().includes(search),
    );
    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = filtered.slice(page * size, page * size + size);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Deleted product variants retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'DELETE' && path === '/admin/products/variants/deleted') {
    const deletedCount = mockDeletedVariants.length;
    mockDeletedVariants = [];
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Deleted product variants cleared successfully',
          timestamp: new Date().toISOString(),
          payload: { deletedCount },
        },
      }),
    ).pipe(delay(120));
  }

  const variantRestoreMatch = path.match(/^\/admin\/products\/variants\/([^/]+)\/restore$/);
  if (method === 'PATCH' && variantRestoreMatch) {
    const variantId = variantRestoreMatch[1];
    mockDeletedVariants = mockDeletedVariants.filter((v) => v.id !== variantId);
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  const variantPermanentMatch = path.match(/^\/admin\/products\/variants\/([^/]+)\/permanent$/);
  if (method === 'DELETE' && variantPermanentMatch) {
    const variantId = variantPermanentMatch[1];
    mockDeletedVariants = mockDeletedVariants.filter((v) => v.id !== variantId);
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  // 6b. Phase 5 PATCH /admin/products/variants/:variantId/stock (delta adjustment -> 204)
  const adminVariantStockMatch = path.match(/^\/admin\/products\/variants\/([^/]+)\/stock$/);
  if (method === 'PATCH' && adminVariantStockMatch) {
    const variantId = adminVariantStockMatch[1];
    const body = req.body as StockAdjustmentRequest;
    const allProducts = mockDb.getProducts({ page: 0, size: 500 }).content;
    const targetVariant = allProducts
      .flatMap((p) => p.variants)
      .find((v) => v.id === variantId);
    if (!targetVariant) {
      return of(new HttpResponse({ status: 404, body: { message: 'Variant not found' } })).pipe(
        delay(100),
      );
    }
    const nextQty = Math.max(0, targetVariant.stockQuantity + Number(body?.quantity ?? 0));
    mockDb.updateVariantStock(variantId, nextQty);
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // 6c. Phase 5 PUT /admin/products/variants/:variantId
  const adminVariantByIdMatch = path.match(/^\/admin\/products\/variants\/([^/]+)$/);
  if (method === 'PUT' && adminVariantByIdMatch) {
    const variantId = adminVariantByIdMatch[1];
    const body = req.body as UpdateProductVariantRequest;
    const allProducts = mockDb.getProducts({ page: 0, size: 500 }).content;
    const found = allProducts.flatMap((p) => p.variants).find((v) => v.id === variantId);
    if (!found) {
      return of(new HttpResponse({ status: 404, body: { message: 'Variant not found' } })).pipe(
        delay(100),
      );
    }
    Object.assign(found, body);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Variant updated successfully',
          timestamp: new Date().toISOString(),
          payload: found,
        },
      }),
    ).pipe(delay(120));
  }

  // 6d. Phase 5 DELETE /admin/products/variants/:variantId -> 204
  if (method === 'DELETE' && adminVariantByIdMatch) {
    const variantId = adminVariantByIdMatch[1];
    const allProducts = mockDb.getProducts({ page: 0, size: 500 }).content;
    for (const p of allProducts) {
      const idx = p.variants.findIndex((v) => v.id === variantId);
      if (idx !== -1) {
        p.variants.splice(idx, 1);
        break;
      }
    }
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // 6e. Phase 5 DELETE /admin/products/images/:imageId -> 204
  const adminImageDeleteMatch = path.match(/^\/admin\/products\/images\/([^/]+)$/);
  if (method === 'DELETE' && adminImageDeleteMatch) {
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // 6f. Phase 5 POST /admin/products/:id/images
  const productImagesMatch = path.match(/^\/admin\/products\/([^/]+)\/images$/);
  if (method === 'POST' && productImagesMatch) {
    const uploaded: ProductImage[] = [
      {
        id: `img-${Date.now()}`,
        imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=60',
        displayOrder: 0,
      },
    ];
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Images uploaded successfully',
          timestamp: new Date().toISOString(),
          payload: uploaded,
        },
      }),
    ).pipe(delay(150));
  }

  // 6g. Phase 5 PATCH /admin/products/:id/images/reorder -> 204
  const productImagesReorderMatch = path.match(/^\/admin\/products\/([^/]+)\/images\/reorder$/);
  if (method === 'PATCH' && productImagesReorderMatch) {
    return of(new HttpResponse({ status: 204 })).pipe(delay(100));
  }

  // 6h. Phase 5 POST /admin/products/:id/variants
  const productAddVariantMatch = path.match(/^\/admin\/products\/([^/]+)\/variants$/);
  if (method === 'POST' && productAddVariantMatch) {
    const rawId = productAddVariantMatch[1];
    const body = req.body as ProductVariantRequest;
    const allProducts = mockDb.getProducts({ page: 0, size: 500 }).content;
    const target = allProducts.find(
      (p, i) => p.id === rawId || String(getNumericMockProductId(p, i)) === rawId,
    );
    if (!target) {
      return of(new HttpResponse({ status: 404, body: { message: 'Product not found' } })).pipe(
        delay(100),
      );
    }
    const created: ProductVariant = {
      id: `var-${Date.now()}`,
      productId: target.id,
      sku: body.sku,
      colorName: body.colorName,
      colorHex: body.colorHex,
      size: body.size,
      stockQuantity: body.stockQuantity,
      priceOverride: body.priceOverride ?? null,
    };
    target.variants.push(created);
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Variant added successfully',
          timestamp: new Date().toISOString(),
          payload: created,
        },
      }),
    ).pipe(delay(120));
  }

  // 6i. Phase 5 PATCH /admin/products/:id/status -> 204
  const productStatusMatch = path.match(/^\/admin\/products\/([^/]+)\/status$/);
  if (method === 'PATCH' && productStatusMatch) {
    const rawId = productStatusMatch[1];
    const isActive = req.params.get('isActive') !== 'false';
    const allRaw = mockDb.getProducts({ page: 0, size: 500 }).content;
    const target = allRaw.find(
      (p, i) => p.id === rawId || String(getNumericMockProductId(p, i)) === rawId,
    );
    if (target) {
      mockProductActiveMap.set(target.id, isActive);
    }
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // 7. GET /admin/products (Phase 5 BackendPaginationResponse<ProductSummary>)
  if (method === 'GET' && path === '/admin/products') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const search = req.params.get('searchTerm') || req.params.get('search') || undefined;
    const departmentId = req.params.get('departmentId') || undefined;
    const categoryId = req.params.get('categoryId') || undefined;
    const subcategoryId = req.params.get('subcategoryId') || undefined;
    const activeParam = req.params.get('active');
    const taxonomy = mockDb.getTaxonomyTree();
    const allRaw = mockDb.getProducts({ page: 0, size: 500, search }).content;
    const filtered = allRaw
      .map((p, idx) => ({ raw: p, idx, hierarchy: resolveMockHierarchyIds(p, taxonomy) }))
      .filter(({ raw, hierarchy }) => {
        if (mockDeletedProductIds.has(raw.id)) return false;
        const isActive = mockProductActiveMap.get(raw.id) ?? true;
        if (activeParam === 'true' && !isActive) return false;
        if (activeParam === 'false' && isActive) return false;
        if (departmentId && hierarchy.departmentId !== departmentId) return false;
        if (categoryId && hierarchy.categoryId !== categoryId) return false;
        if (subcategoryId && hierarchy.subcategoryId !== subcategoryId) return false;
        return true;
      });
    const mapped = filtered.map(({ raw, idx }) => toMockProductSummary(raw, idx, taxonomy));
    const totalElements = mapped.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const start = page * size;
    const slice = mapped.slice(start, start + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Products retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1, // 1-based backend convention
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  // 8. POST /admin/products (supports multipart FormData & JSON)
  if (method === 'POST' && path === '/admin/products') {
    let parsed: ProductRequest;
    if (typeof FormData !== 'undefined' && req.body instanceof FormData) {
      const rawJson = req.body.get('product');
      parsed =
        typeof rawJson === 'string'
          ? (JSON.parse(rawJson) as ProductRequest)
          : ({ title: 'Untitled', brand: 'MA Atelier', subcategoryId: '', originalPrice: 1, discountPercent: 0 } as ProductRequest);
    } else {
      parsed = req.body as ProductRequest;
    }

    const basePrice =
      Math.round(parsed.originalPrice * (100 - (parsed.discountPercent ?? 0))) / 100;
    const created = mockDb.createProduct({
      title: parsed.title,
      brand: parsed.brand,
      subcategoryId: parsed.subcategoryId,
      description: parsed.description ?? '',
      material: parsed.material,
      care: parsed.care,
      basePrice,
      originalPrice: parsed.originalPrice,
      discountPercent: parsed.discountPercent ?? 0,
      isNew: parsed.isNew,
      isFeatured: parsed.isFeatured,
      images: [],
      variants: (parsed.variants ?? []).map((v, i) => ({
        id: `var-${Date.now()}-${i}`,
        sku: v.sku,
        colorName: v.colorName,
        colorHex: v.colorHex,
        size: v.size,
        stockQuantity: v.stockQuantity,
        priceOverride: v.priceOverride ?? null,
      })),
    });

    const taxonomy = mockDb.getTaxonomyTree();
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Product created successfully',
          timestamp: new Date().toISOString(),
          payload: toMockProductDetail(created, 0, taxonomy),
        },
      }),
    ).pipe(delay(150));
  }

  // 9. GET /admin/products/:id
  const productByIdMatch = path.match(/^\/admin\/products\/([^/]+)$/);
  if (method === 'GET' && productByIdMatch) {
    const rawId = productByIdMatch[1];
    const allRaw = mockDb.getProducts({ page: 0, size: 500 }).content;
    const idx = allRaw.findIndex(
      (p, i) => p.id === rawId || String(getNumericMockProductId(p, i)) === rawId,
    );
    if (idx === -1) {
      return of(new HttpResponse({ status: 404, body: { message: 'Product not found' } })).pipe(
        delay(150),
      );
    }
    const taxonomy = mockDb.getTaxonomyTree();
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Product retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: toMockProductDetail(allRaw[idx], idx, taxonomy),
        },
      }),
    ).pipe(delay(150));
  }

  // 10. PUT /admin/products/:id
  if (method === 'PUT' && productByIdMatch) {
    const rawId = productByIdMatch[1];
    const body = req.body as ProductRequest;
    const allRaw = mockDb.getProducts({ page: 0, size: 500 }).content;
    const idx = allRaw.findIndex(
      (p, i) => p.id === rawId || String(getNumericMockProductId(p, i)) === rawId,
    );
    if (idx === -1) {
      return of(new HttpResponse({ status: 404, body: { message: 'Product not found' } })).pipe(
        delay(150),
      );
    }
    const basePrice =
      Math.round(body.originalPrice * (100 - (body.discountPercent ?? 0))) / 100;
    const updated = mockDb.updateProduct(allRaw[idx].id, {
      title: body.title,
      brand: body.brand,
      subcategoryId: body.subcategoryId,
      description: body.description ?? '',
      material: body.material,
      care: body.care,
      originalPrice: body.originalPrice,
      discountPercent: body.discountPercent ?? 0,
      basePrice,
      isNew: body.isNew,
      isFeatured: body.isFeatured,
    });
    const taxonomy = mockDb.getTaxonomyTree();
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Product updated successfully',
          timestamp: new Date().toISOString(),
          payload: toMockProductSummary(updated, idx, taxonomy),
        },
      }),
    ).pipe(delay(150));
  }

  // 10b. DELETE /admin/products/:id -> 204
  if (method === 'DELETE' && productByIdMatch) {
    const rawId = productByIdMatch[1];
    const allRaw = mockDb.getProducts({ page: 0, size: 500 }).content;
    const target = allRaw.find(
      (p, i) => p.id === rawId || String(getNumericMockProductId(p, i)) === rawId,
    );
    if (target) {
      mockDeletedProductIds.add(target.id);
    }
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // --- ANALYTICS & DASHBOARD ---

  // 11. GET /admin/dashboard/summary (Phase 3 verified backend path)
  if (method === 'GET' && path === '/admin/dashboard/summary') {
    const legacy = mockDb.getAnalyticsSummary();
    const threshold = req.params.get('lowStockThreshold')
      ? parseInt(req.params.get('lowStockThreshold')!, 10)
      : 5;
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Commerce summary retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: {
            totalOrders: legacy.totalOrders,
            paymentPendingOrders: mockDb.getOrders({ status: 'PAYMENT_PENDING', size: 100 }).totalElements,
            paidOrders: mockDb.getOrders({ status: 'PAID', size: 100 }).totalElements,
            cancelledOrders: mockDb.getOrders({ status: 'CANCELLED', size: 100 }).totalElements,
            refundedOrders: mockDb.getOrders({ status: 'REFUNDED', size: 100 }).totalElements,
            grossPaidRevenue: legacy.totalRevenue,
            completedRefundAmount: 0,
            pendingRefundRequests: 0,
            approvedRefundRequests: 0,
            lowStockVariantCount: legacy.lowStockItems,
            lowStockThreshold: Number.isFinite(threshold) ? threshold : 5,
            totalUsers: mockDb.getCustomers({ size: 100 }).totalElements,
          },
        },
      }),
    ).pipe(delay(150));
  }

  // 11b. GET /admin/dashboard/analytics (Phase 3 verified backend path)
  if (method === 'GET' && path === '/admin/dashboard/analytics') {
    const from = req.params.get('from') || new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const to = req.params.get('to') || new Date().toISOString().slice(0, 10);
    const timezone = req.params.get('timezone') || 'Asia/Phnom_Penh';
    const daySpan = Math.max(
      1,
      Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1,
    );
    const range: '7d' | '30d' | '90d' = daySpan <= 10 ? '7d' : daySpan <= 45 ? '30d' : '90d';
    const series = mockDb.getRevenueSeries(range);
    const grossSales = Number(
      series.points.reduce((sum, p) => sum + p.revenue, 0).toFixed(2),
    );
    const paidOrders = series.points.reduce((sum, p) => sum + p.orderCount, 0);
    const averageOrderValue = paidOrders > 0 ? Number((grossSales / paidOrders).toFixed(2)) : 0;

    const allMockOrders = mockDb.getOrders({ size: 500 }).content;
    const orderStatusCounts: Record<string, number> = {
      PAYMENT_PENDING: 0,
      PAID: 0,
      PROCESSING: 0,
      READY_FOR_PICKUP: 0,
      DISPATCHED: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      REFUNDED: 0,
    };
    for (const o of allMockOrders) {
      orderStatusCounts[o.status] = (orderStatusCounts[o.status] ?? 0) + 1;
    }

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Sales analytics retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: {
            from,
            to,
            timezone,
            grossSales,
            completedRefundAmount: 0,
            netSales: grossSales,
            totalOrders: allMockOrders.length,
            paidOrders,
            cancelledOrders: orderStatusCounts['CANCELLED'],
            refundedOrders: orderStatusCounts['REFUNDED'],
            averageOrderValue,
            orderStatusCounts,
            dailySales: series.points.map((p) => ({
              date: p.date,
              paidOrderCount: p.orderCount,
              grossSales: p.revenue,
            })),
          },
        },
      }),
    ).pipe(delay(150));
  }

  // 11c. GET /admin/dashboard/top-products
  if (method === 'GET' && path === '/admin/dashboard/top-products') {
    const limit = req.params.get('limit') ? parseInt(req.params.get('limit')!, 10) : 10;
    const products = mockDb.getProducts({ page: 0, size: Math.max(1, limit) }).content;
    const topProducts = products.slice(0, limit).map((p, idx) => ({
      productId: getNumericMockProductId(p, idx),
      title: p.title,
      brand: p.brand ?? 'MA Atelier',
      unitsSold: Math.max(3, 28 - idx * 4),
      grossRevenue: Number((p.basePrice * Math.max(3, 28 - idx * 4)).toFixed(2)),
      orderCount: Math.max(2, 18 - idx * 3),
    }));
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Top-selling products retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: topProducts,
        },
      }),
    ).pipe(delay(150));
  }

  // 11d. Legacy GET /admin/analytics/summary
  if (method === 'GET' && path === '/admin/analytics/summary') {
    const summary = mockDb.getAnalyticsSummary();
    return of(new HttpResponse({ status: 200, body: summary })).pipe(delay(150));
  }

  // 12. Legacy GET /admin/analytics/revenue
  if (method === 'GET' && path === '/admin/analytics/revenue') {
    const rawRange = req.params.get('range') || '30d';
    const range = (rawRange === '7d' || rawRange === '90d' ? rawRange : '30d') as '7d' | '30d' | '90d';
    const series = mockDb.getRevenueSeries(range);
    return of(new HttpResponse({ status: 200, body: series })).pipe(delay(150));
  }

  // --- TAXONOMY (Verified Backend Paths + Legacy Mock Paths) ---
  if (method === 'GET' && path === '/catalog/departments') {
    const depts = mockDb.getTaxonomyTree().map(({ categories: _cats, ...d }) => d);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Departments retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: depts,
        },
      }),
    ).pipe(delay(80));
  }

  const catalogDeptCatsMatch = path.match(/^\/catalog\/departments\/([^/]+)\/categories$/);
  if (method === 'GET' && catalogDeptCatsMatch) {
    const deptId = catalogDeptCatsMatch[1];
    const dept = mockDb.getTaxonomyTree().find((d) => d.id === deptId);
    const cats = (dept?.categories ?? []).map(({ subcategories: _subs, ...c }) => c);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Categories retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: cats,
        },
      }),
    ).pipe(delay(80));
  }

  const catalogCatSubsMatch = path.match(/^\/catalog\/categories\/([^/]+)\/subcategories$/);
  if (method === 'GET' && catalogCatSubsMatch) {
    const catId = catalogCatSubsMatch[1];
    const subs =
      mockDb
        .getTaxonomyTree()
        .flatMap((d) => d.categories)
        .find((c) => c.id === catId)?.subcategories ?? [];
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Subcategories retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: subs,
        },
      }),
    ).pipe(delay(80));
  }

  if (method === 'POST' && path === '/admin/categories') {
    const body = req.body as { departmentId: string; name: string };
    const created = mockDb.createCategory(body.departmentId, body.name);
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Category created successfully',
          timestamp: new Date().toISOString(),
          payload: created,
        },
      }),
    ).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/subcategories') {
    const body = req.body as { categoryId: string; name: string };
    const created = mockDb.createSubcategory(body.categoryId, body.name);
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Subcategory created successfully',
          timestamp: new Date().toISOString(),
          payload: created,
        },
      }),
    ).pipe(delay(150));
  }

  if (method === 'GET' && path === '/admin/taxonomy/tree') {
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Taxonomy tree retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: mockDb.getTaxonomyTree(),
        },
      }),
    ).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/taxonomy/categories') {
    const body = req.body as { deptId: string; name: string };
    const created = mockDb.createCategory(body.deptId, body.name);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/taxonomy/subcategories') {
    const body = req.body as { catId: string; name: string };
    const created = mockDb.createSubcategory(body.catId, body.name);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // --- PROMOTIONS (Phase 8 Verified Contracts) ---
  if (method === 'GET' && path === '/admin/promotions') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const codeFilter = (req.params.get('code') || '').trim().toUpperCase();
    const isActiveParam = req.params.get('isActive');
    const typeFilter = req.params.get('discountType');

    const mapped: AdminPromotion[] = mockDb.getPromotions().map((p) => ({
      id: p.id,
      code: p.code,
      discountType: p.discountType,
      discountValue: p.discountValue,
      minOrderAmount: p.minOrderAmount ?? null,
      maxDiscountAmount: p.maxDiscountAmount ?? null,
      maxUsage: p.usageLimit ?? null,
      maxUsagePerUser: 1,
      timesUsed: p.usageCount ?? 0,
      startsAt: p.startDate ?? null,
      expiresAt: p.endDate ?? null,
      isActive: p.isActive,
    }));

    const filtered = mapped.filter((p) => {
      if (codeFilter && !p.code.toUpperCase().includes(codeFilter)) return false;
      if (isActiveParam === 'true' && !p.isActive) return false;
      if (isActiveParam === 'false' && p.isActive) return false;
      if (typeFilter && p.discountType !== typeFilter) return false;
      return true;
    });

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = filtered.slice(page * size, page * size + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Promotions retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  if (method === 'POST' && path === '/admin/promotions') {
    const body = req.body as PromotionRequest;
    const created = mockDb.createPromotion({
      code: body.code,
      description: '',
      discountType: body.discountType,
      discountValue: body.discountValue,
      minOrderAmount: body.minOrderAmount ?? 0,
      maxDiscountAmount: body.maxDiscountAmount ?? undefined,
      startDate: body.startsAt ?? new Date().toISOString(),
      endDate: body.expiresAt ?? new Date(Date.now() + 30 * 86_400_000).toISOString(),
      usageLimit: body.maxUsage ?? undefined,
      isActive: body.isActive ?? true,
    });
    const dto: AdminPromotion = {
      id: created.id,
      code: created.code,
      discountType: created.discountType,
      discountValue: created.discountValue,
      minOrderAmount: created.minOrderAmount ?? null,
      maxDiscountAmount: created.maxDiscountAmount ?? null,
      maxUsage: created.usageLimit ?? null,
      maxUsagePerUser: body.maxUsagePerUser ?? null,
      timesUsed: 0,
      startsAt: body.startsAt ?? created.startDate,
      expiresAt: body.expiresAt ?? created.endDate,
      isActive: created.isActive,
    };
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Promotion created successfully',
          timestamp: new Date().toISOString(),
          payload: dto,
        },
      }),
    ).pipe(delay(150));
  }

  const promoStatusMatch = path.match(/^\/admin\/promotions\/([^/]+)\/status$/);
  if (method === 'PATCH' && promoStatusMatch) {
    const promoId = promoStatusMatch[1];
    const desired = req.params.get('isActive') === 'true';
    const existing = mockDb.getPromotions().find((p) => p.id === promoId);
    if (existing && existing.isActive !== desired) {
      mockDb.togglePromotion(promoId);
    }
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  const promoIdMatch = path.match(/^\/admin\/promotions\/([^/]+)$/);
  if (method === 'PUT' && promoIdMatch) {
    const promoId = promoIdMatch[1];
    const body = req.body as PromotionRequest;
    const existing = mockDb.getPromotions().find((p) => p.id === promoId);
    if (existing) {
      existing.code = body.code;
      existing.discountType = body.discountType;
      existing.discountValue = body.discountValue;
      existing.minOrderAmount = body.minOrderAmount ?? 0;
      existing.maxDiscountAmount = body.maxDiscountAmount ?? undefined;
      existing.usageLimit = body.maxUsage ?? undefined;
      if (body.startsAt) existing.startDate = body.startsAt;
      if (body.expiresAt) existing.endDate = body.expiresAt;
      if (body.isActive !== undefined) existing.isActive = body.isActive;
    }
    const dto: AdminPromotion = {
      id: promoId,
      code: body.code,
      discountType: body.discountType,
      discountValue: body.discountValue,
      minOrderAmount: body.minOrderAmount ?? null,
      maxDiscountAmount: body.maxDiscountAmount ?? null,
      maxUsage: body.maxUsage ?? null,
      maxUsagePerUser: body.maxUsagePerUser ?? null,
      timesUsed: existing?.usageCount ?? 0,
      startsAt: body.startsAt ?? null,
      expiresAt: body.expiresAt ?? null,
      isActive: body.isActive ?? existing?.isActive ?? true,
    };
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Promotion updated successfully',
          timestamp: new Date().toISOString(),
          payload: dto,
        },
      }),
    ).pipe(delay(150));
  }

  if (method === 'DELETE' && promoIdMatch) {
    const promoId = promoIdMatch[1];
    mockDb.deletePromotion(promoId);
    return of(new HttpResponse({ status: 204 })).pipe(delay(150));
  }

  // --- REVIEWS (Phase 8 Verified Contracts) ---
  if (method === 'GET' && path === '/admin/reviews') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const minRating = req.params.get('minRating') ? Number(req.params.get('minRating')) : null;
    const maxRating = req.params.get('maxRating') ? Number(req.params.get('maxRating')) : null;
    const productId = req.params.get('productId') ? parseInt(req.params.get('productId')!, 10) : null;

    const mapped: AdminReview[] = mockDb.getReviews().map((r, idx) => ({
      id: r.id,
      productId: parseInt(r.productId.replace(/\D/g, ''), 10) || idx + 1,
      productTitle: r.productTitle,
      userId: `00000000-0000-0000-0000-00000000010${idx + 1}`,
      reviewerName: r.customerName,
      rating: r.rating,
      title: r.title ?? null,
      comment: r.comment,
      verifiedPurchase: r.verifiedPurchase,
      createdAt: r.createdAt,
      updatedAt: r.createdAt,
    }));

    const filtered = mapped.filter((r) => {
      if (minRating !== null && r.rating < minRating) return false;
      if (maxRating !== null && r.rating > maxRating) return false;
      if (productId !== null && r.productId !== productId) return false;
      return true;
    });

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = filtered.slice(page * size, page * size + size);

    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Reviews retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  const reviewDeleteMatch = path.match(/^\/admin\/reviews\/([^/]+)$/);
  if (method === 'DELETE' && reviewDeleteMatch) {
    return of(new HttpResponse({ status: 204 })).pipe(delay(120));
  }

  // --- COURIERS ---

  // 13. PATCH /admin/couriers/:id/shift
  const courierShiftMatch = path.match(/^\/admin\/couriers\/([^/]+)\/shift$/);
  if (method === 'PATCH' && courierShiftMatch) {
    const courierId = courierShiftMatch[1];
    const body = req.body as { activeShift: boolean };
    try {
      const updated = mockDb.toggleCourierShift(courierId, body.activeShift);
      return of(new HttpResponse({ status: 200, body: updated })).pipe(delay(150));
    } catch (e: any) {
      return of(new HttpResponse({ status: 404, body: { message: e.message } })).pipe(delay(150));
    }
  }

  // 14. GET /admin/couriers
  if (method === 'GET' && path === '/admin/couriers') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 10;
    const search = req.params.get('search') || undefined;
    const shift = (req.params.get('shift') as 'ON' | 'OFF' | 'ALL') || 'ALL';
    const vehicleType = (req.params.get('vehicleType') as VehicleType | 'ALL') || 'ALL';

    const result = mockDb.getCouriersPaged({ page, size, search, shift, vehicleType });
    return of(new HttpResponse({ status: 200, body: result })).pipe(delay(150));
  }

  // 15. POST /admin/couriers
  if (method === 'POST' && path === '/admin/couriers') {
    const body = req.body as { name: string; phone: string; vehicleType: VehicleType; plateNumber: string };
    const created = mockDb.createCourier(body);
    return of(new HttpResponse({ status: 201, body: created })).pipe(delay(150));
  }

  // --- USERS / CUSTOMERS (Phase 8 Verified Contracts) ---

  const adminUserByIdMatch = path.match(/^\/admin\/users\/([^/]+)$/);
  if (method === 'GET' && adminUserByIdMatch) {
    const userId = adminUserByIdMatch[1];
    try {
      const cust = mockDb.getCustomerById(userId);
      const user: AdminUser = {
        id: cust.id,
        email: cust.email,
        fullName: cust.name,
        phoneNumber: cust.phone,
        avatarUrl: cust.avatarUrl ?? null,
        tier: 'SILVER',
        role: 'ROLE_CUSTOMER',
        active: true,
        ordersCount: null,
        wishlistCount: null,
        addressesCount: null,
        createdAt: cust.createdAt,
        updatedAt: cust.createdAt,
      };
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'User retrieved successfully',
            timestamp: new Date().toISOString(),
            payload: user,
          },
        }),
      ).pipe(delay(120));
    } catch {
      return of(new HttpResponse({ status: 404, body: { message: 'User not found' } })).pipe(
        delay(120),
      );
    }
  }

  const userRoleMatch = path.match(/^\/admin\/users\/([^/]+)\/role$/);
  if (method === 'PATCH' && userRoleMatch) {
    const userId = userRoleMatch[1];
    const body = req.body as UpdateUserRoleRequest;
    const prev = mockUserOverrides.get(userId) ?? {};
    mockUserOverrides.set(userId, { ...prev, role: body.role });
    const found = mockDb.getCustomers({ page: 0, size: 500 }).content.find((c) => c.id === userId);
    const updated: AdminUser = {
      id: userId,
      email: found?.email ?? `${userId}@example.com`,
      fullName: found?.name ?? 'User Account',
      phoneNumber: found?.phone ?? null,
      avatarUrl: found?.avatarUrl ?? null,
      tier: 'SILVER',
      role: body.role,
      active: prev.active ?? true,
      ordersCount: null,
      wishlistCount: null,
      addressesCount: null,
      createdAt: found?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'User role updated successfully',
          timestamp: new Date().toISOString(),
          payload: updated,
        },
      }),
    ).pipe(delay(120));
  }

  const userStatusMatch = path.match(/^\/admin\/users\/([^/]+)\/status$/);
  if (method === 'PATCH' && userStatusMatch) {
    const userId = userStatusMatch[1];
    const body = req.body as UpdateUserStatusRequest;
    const prev = mockUserOverrides.get(userId) ?? {};
    mockUserOverrides.set(userId, { ...prev, active: body.active });
    const found = mockDb.getCustomers({ page: 0, size: 500 }).content.find((c) => c.id === userId);
    const updated: AdminUser = {
      id: userId,
      email: found?.email ?? `${userId}@example.com`,
      fullName: found?.name ?? 'User Account',
      phoneNumber: found?.phone ?? null,
      avatarUrl: found?.avatarUrl ?? null,
      tier: 'SILVER',
      role: prev.role ?? 'ROLE_CUSTOMER',
      active: body.active,
      ordersCount: null,
      wishlistCount: null,
      addressesCount: null,
      createdAt: found?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'User status updated successfully',
          timestamp: new Date().toISOString(),
          payload: updated,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'GET' && path === '/admin/users') {
    const page = req.params.get('page') ? parseInt(req.params.get('page')!, 10) : 0;
    const size = req.params.get('size') ? parseInt(req.params.get('size')!, 10) : 20;
    const searchTerm = req.params.get('searchTerm') || undefined;
    const roleFilter = req.params.get('role') || undefined;
    const activeFilter = req.params.get('active');
    const res = mockDb.getCustomers({ page: 0, size: 500, search: searchTerm });
    const users: AdminUser[] = res.content
      .map((c) => {
        const ov = mockUserOverrides.get(c.id);
        return {
          id: c.id,
          email: c.email,
          fullName: c.name,
          phoneNumber: c.phone,
          avatarUrl: c.avatarUrl ?? null,
          tier: 'SILVER',
          role: ov?.role ?? ('ROLE_CUSTOMER' as UserRole),
          active: ov?.active ?? true,
          ordersCount: null,
          wishlistCount: null,
          addressesCount: null,
          createdAt: c.createdAt,
          updatedAt: c.createdAt,
        };
      })
      .filter((u) => {
        if (roleFilter && u.role !== roleFilter) return false;
        if (activeFilter === 'true' && !u.active) return false;
        if (activeFilter === 'false' && u.active) return false;
        return true;
      });
    const totalElements = users.length;
    const totalPages = Math.ceil(totalElements / size) || 0;
    const slice = users.slice(page * size, page * size + size);
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Users retrieved successfully',
          timestamp: new Date().toISOString(),
          page: page + 1,
          size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
          empty: slice.length === 0,
          hasNext: page + 1 < totalPages,
          hasPrevious: page > 0,
          payload: slice,
        },
      }),
    ).pipe(delay(150));
  }

  // --- SETTINGS (Phase 8 Verified Contracts) ---

  if (method === 'GET' && path === '/admin/settings') {
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Store settings retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: mockAdminStoreSettings,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'PUT' && path === '/admin/settings') {
    const body = req.body as UpdateStoreSettingsRequest;
    mockAdminStoreSettings = {
      ...mockAdminStoreSettings,
      ...body,
      vatNumber: body.vatNumber ?? null,
      updatedAt: new Date().toISOString(),
    };
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Store settings updated successfully',
          timestamp: new Date().toISOString(),
          payload: mockAdminStoreSettings,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'PATCH' && path === '/admin/settings/payment-methods') {
    const body = req.body as UpdatePaymentMethodsRequest;
    mockAdminStoreSettings = {
      ...mockAdminStoreSettings,
      ...body,
      updatedAt: new Date().toISOString(),
    };
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Payment methods updated successfully',
          timestamp: new Date().toISOString(),
          payload: mockAdminStoreSettings,
        },
      }),
    ).pipe(delay(120));
  }

  // --- STOREFRONT BANNERS CMS (Phase 9C Verified Contracts) ---
  if (method === 'GET' && path === '/admin/banners') {
    const ordered = [...mockAdminBanners].sort(
      (a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id),
    );
    return of(
      new HttpResponse({
        status: 200,
        body: {
          statusCode: 200,
          message: 'Banners retrieved successfully',
          timestamp: new Date().toISOString(),
          payload: ordered,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'POST' && path === '/admin/banners') {
    const body = req.body as BannerRequest;
    const created: AdminBanner = {
      id: `ban-${Date.now()}`,
      title: body.title.trim(),
      subtitle: body.subtitle?.trim() || null,
      imageUrl: body.imageUrl.trim(),
      linkType: body.linkType?.trim() || null,
      linkTarget: body.linkTarget?.trim() || null,
      displayOrder: body.displayOrder ?? mockAdminBanners.length,
      isActive: body.isActive ?? true,
      startsAt: body.startsAt ?? null,
      expiresAt: body.expiresAt ?? null,
    };
    mockAdminBanners = [...mockAdminBanners, created];
    return of(
      new HttpResponse({
        status: 201,
        body: {
          statusCode: 201,
          message: 'Banner created successfully',
          timestamp: new Date().toISOString(),
          payload: created,
        },
      }),
    ).pipe(delay(120));
  }

  if (method === 'PATCH' && path === '/admin/banners/reorder') {
    const body = req.body as BannerReorderRequest;
    const indexById = new Map(body.orderedIds.map((id, i) => [id, i]));
    mockAdminBanners = mockAdminBanners.map((b) =>
      indexById.has(b.id) ? { ...b, displayOrder: indexById.get(b.id)! } : b,
    );
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  const bannerStatusMatch = path.match(/^\/admin\/banners\/([^/]+)\/status$/);
  if (method === 'PATCH' && bannerStatusMatch) {
    const bannerId = bannerStatusMatch[1];
    const isActive = req.params.get('isActive') === 'true';
    mockAdminBanners = mockAdminBanners.map((b) =>
      b.id === bannerId ? { ...b, isActive } : b,
    );
    return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
  }

  const bannerByIdMatch = path.match(/^\/admin\/banners\/([^/]+)$/);
  if (bannerByIdMatch) {
    const bannerId = bannerByIdMatch[1];
    const existing = mockAdminBanners.find((b) => b.id === bannerId);

    if (method === 'GET') {
      if (!existing) {
        return of(
          new HttpResponse({
            status: 404,
            body: {
              statusCode: 404,
              error: 'NOT_FOUND',
              message: 'Banner not found.',
              timestamp: new Date().toISOString(),
              path,
            },
          }),
        ).pipe(delay(120));
      }
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Banner retrieved successfully',
            timestamp: new Date().toISOString(),
            payload: existing,
          },
        }),
      ).pipe(delay(120));
    }

    if (method === 'PUT' && existing) {
      const body = req.body as BannerRequest;
      const updated: AdminBanner = {
        ...existing,
        title: body.title.trim(),
        subtitle: body.subtitle?.trim() || null,
        imageUrl: body.imageUrl.trim(),
        linkType: body.linkType?.trim() || null,
        linkTarget: body.linkTarget?.trim() || null,
        displayOrder: body.displayOrder ?? existing.displayOrder,
        isActive: body.isActive ?? existing.isActive,
        startsAt: body.startsAt ?? null,
        expiresAt: body.expiresAt ?? null,
      };
      mockAdminBanners = mockAdminBanners.map((b) => (b.id === bannerId ? updated : b));
      return of(
        new HttpResponse({
          status: 200,
          body: {
            statusCode: 200,
            message: 'Banner updated successfully',
            timestamp: new Date().toISOString(),
            payload: updated,
          },
        }),
      ).pipe(delay(120));
    }

    if (method === 'DELETE' && existing) {
      mockAdminBanners = mockAdminBanners.filter((b) => b.id !== bannerId);
      return of(new HttpResponse({ status: 204, body: null })).pipe(delay(120));
    }
  }

  // Default passthrough if endpoint not handled in mock
  return next(req);
};
