export interface Subcategory {
  id: string; // UUID
  categoryId: string;
  slug: string;
  name: string;
}

export interface Category {
  id: string; // UUID
  departmentId: string;
  slug: string;
  name: string;
  imageUrl?: string;
  subcategories: Subcategory[];
}

export interface Department {
  id: string; // UUID
  slug: string;
  name: string;
  displayOrder?: number;
  categories: Category[];
}
