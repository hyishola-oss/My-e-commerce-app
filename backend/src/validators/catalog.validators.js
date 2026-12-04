import { z } from 'zod';

const uuid = z.string().uuid('Invalid id');
const slug = z.string().trim().toLowerCase().max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');
const boolish = z.enum(['true', 'false']).transform((v) => v === 'true');
const money = z.number().min(0).max(999_999_999)
  .refine((v) => Math.round(v * 100) / 100 === v, 'Use at most 2 decimal places');

export const idParam = z.object({ id: uuid });
export const productRefParam = z.object({ id: z.string().trim().min(1).max(200) }); // uuid OR slug
export const imageParams = z.object({ id: uuid, imageId: uuid });

// ---------- products: query ----------
export const listProductsQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    search: z.string().trim().max(80).optional(),
    category: z.string().trim().max(100).optional(), // slug or uuid; includes subcategories
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    inStock: boolish.optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    featured: boolish.optional(),
    bestSeller: boolish.optional(),
    onSale: boolish.optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular', 'rating']).default('newest'),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  });

export const adminListProductsQuery = z
  .object({ status: z.enum(['all', 'active', 'inactive']).default('all') })
  .and(listProductsQuery);

export const deleteProductQuery = z.object({ permanent: boolish.default('false') });

// ---------- products: body ----------
const productFields = z.object({
  name: z.string().trim().min(2).max(200),
  slug: slug.optional(),
  sku: z.string().trim().min(1).max(64).nullable().optional(),
  description: z.string().trim().max(10_000).nullable().optional(),
  categoryId: uuid.nullable().optional(),
  specifications: z
    .record(z.string().max(100), z.union([z.string().max(500), z.number(), z.boolean()]))
    .refine((o) => Object.keys(o).length <= 50, 'Too many specifications')
    .optional(),
  price: money,
  discountPercent: z.number().min(0).max(100).optional(),
  stockQuantity: z.number().int().min(0).max(1_000_000).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
});

export const createProductSchema = productFields;
export const updateProductSchema = productFields
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

// ---------- categories ----------
const categoryFields = z.object({
  name: z.string().trim().min(2).max(100),
  slug: slug.optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  parentId: uuid.nullable().optional(),
  imageUrl: z.string().url().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});
export const createCategorySchema = categoryFields;
export const updateCategorySchema = categoryFields
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const listCategoriesQuery = z.object({
  flat: boolish.default('false'),
  includeInactive: boolish.default('false'),
});

// ---------- reviews ----------
export const reviewSchema = z.object({
  rating: z.number().int('Choose 1 to 5 stars').min(1, 'Choose 1 to 5 stars').max(5, 'Choose 1 to 5 stars'),
  title: z.string().trim().max(100).nullable().optional(),
  comment: z.string().trim().max(2000).nullable().optional(),
});
export const reviewListQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
