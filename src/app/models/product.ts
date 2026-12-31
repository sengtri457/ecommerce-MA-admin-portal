import { SubcategoryResponseDto } from './taxonomy';

export interface ProductImage {
  id: string;
  imageUrl: string;
  displayOrder: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string; // e.g. "#1A1A1A"
  size: string;
  stockQuantity: number;
  priceOverride?: number | null;
  createdAt?: string;
  /** @deprecated Legacy mock-only FK retained until Phase 6/11 mock cleanup. */
  productId?: string;
}

/**
 * Mirrors Spring Boot `ProductResponse` returned by `GET /api/v1/admin/products` and `PUT /api/v1/admin/products/{id}`.
 * Note: `variants` and `isActive` are omitted by the backend on list responses.
 */
export interface ProductSummary {
  id: number;
  uuidId: string;
  title: string;
  brand: string;
  description: string | null;
  material: string | null;
  care: string | null;
  basePrice: number;
  originalPrice: number;
  discountPercent: number;
  rating: number | null;
  reviewCount: number | null;
  isNew: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
  images: ProductImage[];
  subcategory?: SubcategoryResponseDto | null;
}

/**
 * Mirrors Spring Boot `ProductResponse` returned by `GET /api/v1/admin/products/{id}` and `POST /api/v1/admin/products`.
 */
export interface ProductDetail extends ProductSummary {
  variants: ProductVariant[];
}

export interface ProductVariantRequest {
  sku: string;
  colorName: string;
  colorHex: string;
  size: string;
  stockQuantity: number;
  priceOverride?: number | null;
}

export interface UpdateProductVariantRequest {
  sku: string;
  colorName: string;
  colorHex: string;
  size: string;
  priceOverride?: number | null;
}

export interface ProductRequest {
  subcategoryId: string;
  title: string;
  brand: string;
  description?: string;
  material?: string;
  care?: string;
  originalPrice: number;
  discountPercent: number;
  isNew?: boolean;
  isFeatured?: boolean;
  variants?: ProductVariantRequest[];
}

export interface StockAdjustmentRequest {
  quantity: number;
}

export interface ProductListParams {
  page?: number;
  size?: number;
  sort?: string | null;
  searchTerm?: string | null;
  departmentId?: string | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  isNew?: boolean | null;
  isFeatured?: boolean | null;
  active?: boolean | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  sizes?: string[] | null;
}

/**
 * Mirrors Spring Boot `AdminDeletedProductResponse` returned by
 * `GET /api/v1/admin/products/deleted`.
 */
export interface AdminDeletedProduct {
  id: number;
  uuidId: string;
  title: string;
  brand: string;
  basePrice: number;
  originalPrice: number;
  discountPercent: number;
  thumbnailUrl: string | null;
  departmentName: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  isActive: boolean | null;
  deletedAt: string;
}

export interface DeletedProductListParams {
  page?: number;
  size?: number;
  sort?: string | null;
  searchTerm?: string | null;
  departmentId?: string | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  deletedFrom?: string | null;
  deletedTo?: string | null;
}

export interface DeletedVariantListParams {
  page?: number;
  size?: number;
  sort?: string | null;
  searchTerm?: string | null;
}

/**
 * Mirrors Spring Boot `DeletedCountResponse` returned by
 * `DELETE /api/v1/admin/products/deleted` and `DELETE /api/v1/admin/products/variants/deleted`.
 */
export interface DeletedCountResponse {
  deletedCount: number;
}

/** @deprecated Legacy mock-only shape retained for MockDbService & Phase 6 transition. */
export interface Product {
  id: string;
  legacyId?: number;
  title: string;
  brand?: string;
  subcategoryId?: string;
  category?: string;
  categoryName?: string;
  departmentName?: string;
  description: string;
  material?: string;
  care?: string;
  basePrice: number;
  originalPrice?: number;
  discountPercent?: number;
  isNew?: boolean;
  isFeatured?: boolean;
  images: string[];
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}
