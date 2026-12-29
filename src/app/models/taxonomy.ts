/**
 * Raw backend DTOs matching `com.ma.backend.modules.catalog.dto.response.*`.
 */
export interface SubcategoryResponseDto {
  id: string;
  slug: string;
  name: string;
  iconUrl?: string | null;
}

export interface CategoryResponseDto {
  id: string;
  slug: string;
  name: string;
  imageUrl?: string | null;
  iconUrl?: string | null;
  displayOrder?: number | null;
  subcategories?: SubcategoryResponseDto[] | null;
}

export interface DepartmentResponseDto {
  id: string;
  slug: string;
  name: string;
  iconUrl?: string | null;
  displayOrder?: number | null;
  categories?: CategoryResponseDto[] | null;
}

/**
 * Verified backend request DTOs matching `com.ma.backend.modules.catalog.dto.request.*`.
 */
export interface DepartmentRequest {
  name: string;
  slug?: string;
  iconUrl?: string;
}

export interface CategoryRequest {
  departmentId: string;
  name: string;
  slug?: string;
  imageUrl?: string;
  iconUrl?: string;
}

export interface SubcategoryRequest {
  categoryId: string;
  name: string;
  slug?: string;
  iconUrl?: string;
}

export interface ReorderRequest {
  orderedIds: string[];
}

/**
 * Client-assembled 3-tier taxonomy domain models with stitched parent FKs.
 */
export interface Subcategory {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  iconUrl?: string | null;
}

export interface Category {
  id: string;
  departmentId: string;
  slug: string;
  name: string;
  imageUrl?: string | null;
  iconUrl?: string | null;
  displayOrder?: number | null;
  subcategories: Subcategory[];
}

export interface Department {
  id: string;
  slug: string;
  name: string;
  iconUrl?: string | null;
  displayOrder?: number | null;
  categories: Category[];
}
