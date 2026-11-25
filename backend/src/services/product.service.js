import { randomUUID } from 'node:crypto';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { isUniqueViolation, mapDbError } from '../utils/dbErrors.js';
import { sniffImageType } from '../utils/imageType.js';
import { randomSuffix, slugify } from '../utils/slugify.js';

const BUCKET = 'product-images';
const MAX_IMAGES_PER_PRODUCT = 10;
const LOW_STOCK_THRESHOLD = 5;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const IMAGES = 'images:product_images(id, url, alt_text, is_primary, sort_order)';
const CATEGORY = 'category:categories(id, name, slug)';
export const PUBLIC_LIST =
  'id, name, slug, description, price, discount_percent, sale_price, stock_quantity, ' +
  'is_featured, is_best_seller, avg_rating, review_count, sold_count, created_at, ' +
  `${CATEGORY}, ${IMAGES}`;
const PUBLIC_DETAIL = `${PUBLIC_LIST}, specifications, category_id`;
const ADMIN_LIST = `${PUBLIC_LIST}, sku, is_active, updated_at`;
const ADMIN_DETAIL = `${ADMIN_LIST}, specifications, category_id`;

// ---------- helpers ----------
export function shapeProduct(p) {
  const images = [...(p.images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
  );
  return {
    ...p,
    images,
    image: images[0]?.url ?? null, // handy for product cards
    in_stock: p.stock_quantity > 0,
    stock_status:
      p.stock_quantity <= 0 ? 'out_of_stock' : p.stock_quantity <= LOW_STOCK_THRESHOLD ? 'low_stock' : 'in_stock',
  };
}

// Keep letters, numbers, spaces and inner hyphens only (hyphens let "SKU-0003" match).
// This is what makes it safe to put the term inside PostgREST's or(...) filter string:
// no commas, dots or parentheses can get through. A hyphen at the START of a word is
// removed too, because full-text search would read "-phone" as "NOT phone".
const sanitizeSearch = (s = '') =>
  s
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/(^|\s)-+/g, '$1')
    .replace(/-+(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);

const SORTS = {
  newest: [['created_at', false]],
  price_asc: [['sale_price', true]],
  price_desc: [['sale_price', false]],
  popular: [['sold_count', false], ['created_at', false]],
  rating: [['avg_rating', false], ['review_count', false]],
};

// A category filter also matches its subcategories.
async function resolveCategoryIds(client, ref) {
  const { data: cat, error } = await client
    .from('categories').select('id').eq(UUID_RE.test(ref) ? 'id' : 'slug', ref).maybeSingle();
  if (error) throw error;
  if (!cat) return [];
  const { data: kids, error: kidsError } = await client.from('categories').select('id').eq('parent_id', cat.id);
  if (kidsError) throw kidsError;
  return [cat.id, ...kids.map((k) => k.id)];
}

// ---------- public + admin reads ----------
export async function listProducts(params, { admin = false } = {}) {
  // Public reads use the anon client, so RLS guarantees only active products come back.
  const client = admin ? supabaseAdmin : supabasePublic;
  const { page, limit, sort } = params;
  const empty = { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };

  let categoryIds;
  if (params.category) {
    categoryIds = await resolveCategoryIds(client, params.category);
    if (categoryIds.length === 0) return empty;
  }

  const build = (columns, options) => {
    let q = client.from('products').select(columns, options);
    if (!admin || params.status === 'active') q = q.eq('is_active', true);
    else if (params.status === 'inactive') q = q.eq('is_active', false);

    if (categoryIds) q = q.in('category_id', categoryIds);
    if (params.minPrice !== undefined) q = q.gte('sale_price', params.minPrice);
    if (params.maxPrice !== undefined) q = q.lte('sale_price', params.maxPrice);
    if (params.inStock) q = q.gt('stock_quantity', 0);
    if (params.minRating !== undefined) q = q.gte('avg_rating', params.minRating);
    if (params.featured !== undefined) q = q.eq('is_featured', params.featured);
    if (params.bestSeller !== undefined) q = q.eq('is_best_seller', params.bestSeller);
    if (params.onSale) q = q.gt('discount_percent', 0);

    const term = sanitizeSearch(params.search);
    if (term) q = q.or(`name.ilike.*${term}*,sku.ilike.*${term}*,search_vector.wfts(english).${term}`);
    return q;
  };

  let q = build(admin ? ADMIN_LIST : PUBLIC_LIST, { count: 'exact' });
  for (const [column, ascending] of SORTS[sort]) q = q.order(column, { ascending });
  q = q.order('id'); // tie-breaker: keeps pages stable when sort values are equal
  const from = (page - 1) * limit;
  const { data, error, count } = await q.range(from, from + limit - 1);

  if (error) {
    // Asking for a page past the end: return an empty page with the real total.
    if (error.code === 'PGRST103') {
      const { count: total, error: countError } = await build('id', { count: 'exact', head: true });
      if (countError) throw countError;
      return { items: [], pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    throw error;
  }

  return {
    items: data.map(shapeProduct),
    pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) },
  };
}

export async function getProduct(ref, { admin = false } = {}) {
  const client = admin ? supabaseAdmin : supabasePublic;
  let q = client.from('products').select(admin ? ADMIN_DETAIL : PUBLIC_DETAIL)
    .eq(UUID_RE.test(ref) ? 'id' : 'slug', ref);
  if (!admin) q = q.eq('is_active', true);
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');

  const product = shapeProduct(data);
  if (admin) return product;

  let related = [];
  if (data.category_id) {
    const { data: rows, error: relatedError } = await supabasePublic
      .from('products').select(PUBLIC_LIST)
      .eq('is_active', true).eq('category_id', data.category_id).neq('id', data.id)
      .order('sold_count', { ascending: false }).limit(4);
    if (relatedError) throw relatedError;
    related = rows.map(shapeProduct);
  }
  return { ...product, related };
}

// ---------- admin writes ----------
// An explicit allow-list maps API fields to columns. Generated/computed columns
// (sale_price, avg_rating, sold_count...) can never be written from outside.
const FIELD_TO_COLUMN = {
  name: 'name', slug: 'slug', sku: 'sku', description: 'description',
  categoryId: 'category_id', specifications: 'specifications', price: 'price',
  discountPercent: 'discount_percent', stockQuantity: 'stock_quantity',
  isActive: 'is_active', isFeatured: 'is_featured', isBestSeller: 'is_best_seller',
};
function toRow(input) {
  const row = {};
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  return row;
}

export async function createProduct(input) {
  const row = toRow(input);
  const explicitSlug = Boolean(row.slug);
  const base = row.slug ?? slugify(row.name);

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${randomSuffix()}`;
    const { data, error } = await supabaseAdmin.from('products').insert({ ...row, slug }).select(ADMIN_DETAIL).single();
    if (!error) return shapeProduct(data);
    // Auto-generated slug collided with another product: retry with a random suffix.
    if (!explicitSlug && isUniqueViolation(error, 'slug')) continue;
    throw mapDbError(error);
  }
  throw AppError.conflict('Could not generate a unique slug, please provide one', 'SLUG_TAKEN');
}

export async function updateProduct(id, input) {
  const { data, error } = await supabaseAdmin
    .from('products').update(toRow(input)).eq('id', id).select(ADMIN_DETAIL).maybeSingle();
  if (error) throw mapDbError(error);
  if (!data) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return shapeProduct(data);
}

export async function deleteProduct(id, { permanent }) {
  if (!permanent) {
    // Default: hide it from the shop but keep it (order history stays intact).
    const { data, error } = await supabaseAdmin
      .from('products').update({ is_active: false }).eq('id', id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    return { id, deactivated: true };
  }

  const { count, error: countError } = await supabaseAdmin
    .from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', id);
  if (countError) throw countError;
  if (count > 0) {
    throw AppError.conflict('This product appears in past orders. Deactivate it instead.', 'PRODUCT_HAS_ORDERS');
  }

  const { data: images, error: imagesError } = await supabaseAdmin
    .from('product_images').select('storage_path').eq('product_id', id);
  if (imagesError) throw imagesError;
  const paths = images.map((i) => i.storage_path).filter(Boolean);
  if (paths.length) await supabaseAdmin.storage.from(BUCKET).remove(paths);

  const { data, error } = await supabaseAdmin.from('products').delete().eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return { id, deleted: true };
}

// ---------- images ----------
async function assertProductExists(id) {
  const { data, error } = await supabaseAdmin.from('products').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
}

export async function addProductImages(productId, files) {
  if (!files?.length) throw AppError.badRequest('Attach at least one image (field name "images")', 'NO_FILES');
  await assertProductExists(productId);

  const { data: existing, error } = await supabaseAdmin
    .from('product_images').select('sort_order').eq('product_id', productId);
  if (error) throw error;
  if (existing.length + files.length > MAX_IMAGES_PER_PRODUCT) {
    throw AppError.badRequest(`A product can have at most ${MAX_IMAGES_PER_PRODUCT} images`, 'TOO_MANY_IMAGES');
  }

  // Check every file's real type BEFORE uploading anything.
  const typed = files.map((f) => {
    const type = sniffImageType(f.buffer);
    if (!type) throw AppError.badRequest(`"${f.originalname}" is not a JPEG, PNG or WebP image`, 'INVALID_IMAGE');
    return { file: f, type };
  });

  const uploaded = [];
  try {
    for (const { file, type } of typed) {
      const path = `products/${productId}/${randomUUID()}.${type.ext}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from(BUCKET).upload(path, file.buffer, { contentType: type.mime, cacheControl: '31536000', upsert: false });
      if (uploadError) throw uploadError;
      uploaded.push({ path, name: file.originalname });
    }

    const startOrder = existing.reduce((max, r) => Math.max(max, r.sort_order), -1) + 1;
    const rows = uploaded.map((u, i) => ({
      product_id: productId,
      url: supabaseAdmin.storage.from(BUCKET).getPublicUrl(u.path).data.publicUrl,
      storage_path: u.path,
      alt_text: u.name.replace(/\.[^.]+$/, '').slice(0, 120),
      sort_order: startOrder + i,
      is_primary: existing.length === 0 && i === 0, // first image ever becomes the cover
    }));
    const { data, error: insertError } = await supabaseAdmin
      .from('product_images').insert(rows).select('id, url, alt_text, is_primary, sort_order');
    if (insertError) throw insertError;
    return data;
  } catch (err) {
    // Don't leave orphaned files in storage if anything failed halfway.
    if (uploaded.length) await supabaseAdmin.storage.from(BUCKET).remove(uploaded.map((u) => u.path));
    throw mapDbError(err);
  }
}

async function getImage(productId, imageId) {
  const { data, error } = await supabaseAdmin
    .from('product_images').select('id, storage_path, is_primary').eq('id', imageId).eq('product_id', productId).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Image not found', 'IMAGE_NOT_FOUND');
  return data;
}

export async function setPrimaryImage(productId, imageId) {
  await getImage(productId, imageId);
  const { error: clearError } = await supabaseAdmin
    .from('product_images').update({ is_primary: false }).eq('product_id', productId);
  if (clearError) throw clearError;
  const { error } = await supabaseAdmin.from('product_images').update({ is_primary: true }).eq('id', imageId);
  if (error) throw error;
}

export async function deleteProductImage(productId, imageId) {
  const image = await getImage(productId, imageId);
  if (image.storage_path) await supabaseAdmin.storage.from(BUCKET).remove([image.storage_path]);
  const { error } = await supabaseAdmin.from('product_images').delete().eq('id', imageId);
  if (error) throw error;

  if (image.is_primary) {
    // Promote the next image so the product never ends up with no cover photo.
    const { data: next } = await supabaseAdmin
      .from('product_images').select('id').eq('product_id', productId).order('sort_order').limit(1).maybeSingle();
    if (next) await supabaseAdmin.from('product_images').update({ is_primary: true }).eq('id', next.id);
  }
}
