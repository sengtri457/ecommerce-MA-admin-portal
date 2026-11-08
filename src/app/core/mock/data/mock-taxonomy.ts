import { Department } from '../../../models/taxonomy';

export const INITIAL_MOCK_TAXONOMY: Department[] = [
  {
    id: 'dept-1',
    slug: 'women',
    name: 'Women',
    displayOrder: 1,
    categories: [
      {
        id: 'cat-101',
        departmentId: 'dept-1',
        slug: 'clothing',
        name: 'Clothing',
        imageUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600',
        subcategories: [
          { id: 'subcat-1001', categoryId: 'cat-101', slug: 'tops', name: 'Tops & Tees' },
          { id: 'subcat-1002', categoryId: 'cat-101', slug: 'dresses', name: 'Dresses & Jumpsuits' },
          { id: 'subcat-1003', categoryId: 'cat-101', slug: 'bottoms', name: 'Pants & Trousers' },
          { id: 'subcat-1004', categoryId: 'cat-101', slug: 'outerwear', name: 'Coats & Trench' },
        ],
      },
      {
        id: 'cat-102',
        departmentId: 'dept-1',
        slug: 'shoes',
        name: 'Shoes',
        imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=600',
        subcategories: [
          { id: 'subcat-1005', categoryId: 'cat-102', slug: 'loafers', name: 'Loafers & Flats' },
          { id: 'subcat-1006', categoryId: 'cat-102', slug: 'heels', name: 'Heels & Mules' },
        ],
      },
    ],
  },
  {
    id: 'dept-2',
    slug: 'men',
    name: 'Men',
    displayOrder: 2,
    categories: [
      {
        id: 'cat-201',
        departmentId: 'dept-2',
        slug: 'clothing',
        name: 'Clothing',
        imageUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=600',
        subcategories: [
          { id: 'subcat-2001', categoryId: 'cat-201', slug: 'shirts', name: 'Linen & Casual Shirts' },
          { id: 'subcat-2002', categoryId: 'cat-201', slug: 'jackets', name: 'Blazers & Jackets' },
          { id: 'subcat-2003', categoryId: 'cat-201', slug: 'trousers', name: 'Chinos & Trousers' },
        ],
      },
    ],
  },
  {
    id: 'dept-3',
    slug: 'lifestyle-accessories',
    name: 'Lifestyle & Accessories',
    displayOrder: 3,
    categories: [
      {
        id: 'cat-301',
        departmentId: 'dept-3',
        slug: 'accessories',
        name: 'Accessories',
        imageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600',
        subcategories: [
          { id: 'subcat-3001', categoryId: 'cat-301', slug: 'bags', name: 'Bags & Totes' },
          { id: 'subcat-3002', categoryId: 'cat-301', slug: 'leather-goods', name: 'Small Leather Goods' },
        ],
      },
    ],
  },
];
