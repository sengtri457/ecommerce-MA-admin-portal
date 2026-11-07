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
  title: string;
  description: string;
  basePrice: number;
  category: string;
  images: string[];
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}
