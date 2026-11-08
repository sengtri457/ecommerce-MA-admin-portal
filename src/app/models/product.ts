export interface ProductVariant {
  id: string;
  productId: string;
  colorName: string;
  colorHex: string; // e.g. "#1A1A1A"
  size: string;
  sku: string;
  stockQuantity: number;
}

export interface Product {
  id: string;
  legacyId?: number;
  title: string;
  brand?: string;
  subcategoryId?: string; // UUID FK to subcategories table
  category?: string; // Backwards compatibility for existing UI filters
  categoryName?: string; // Resolved for display in tables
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
