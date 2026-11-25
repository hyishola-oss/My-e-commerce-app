import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { isUniqueViolation, mapDbError } from '../utils/dbErrors.js';
import { randomSuffix, slugify } from '../utils/slugify.js';

const COLUMNS = 'id, parent_id, name, slug, description, image_url, sort_order, is_active';

const FIELD_TO_COLUMN = {
  name: 'name', slug: 'slug', description: 'description', parentId: 'parent_id',
  imageUrl: 'image_url', sortOrder: 'sort_order', isActive: 'is_active',
};
const toRow = (input) => {
  const row = {};
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  return row;
};

function buildTree(rows) {
  const byId = new Map(rows.map((r) => [r.id, { ...r, children: [] }]));
  const roots = [];
  for (const node of byId.values()) {
    if (!node.parent_id) roots.push(node);
    else byId.get(node.parent_id)?.children.push(node); // child of a hidden parent is hidden too
  }
  return roots;
}

export async function listCategories({ flat, includeInactive }) {
  const client = includeInactive ? supabaseAdmin : supabasePublic;
  let q = client.from('categories').select(COLUMNS).order('sort_order').order('name');
  if (!includeInactive) q = q.eq('is_active', true);
  const { data, error } = await q;
  if (error) throw error;
  return flat ? data : buildTree(data);
}

// Rules: max two levels (category > subcategory), no self-parenting.
async function assertValidParent(parentId, selfId) {
  if (!parentId) return;
  if (selfId && parentId === selfId) throw AppError.badRequest('A category cannot be its own parent', 'INVALID_PARENT');

  const { data: parent, error } = await supabaseAdmin
    .from('categories').select('id, parent_id').eq('id', parentId).maybeSingle();
  if (error) throw error;
  if (!parent) throw AppError.badRequest('Parent category does not exist', 'INVALID_PARENT');
  if (parent.parent_id) throw AppError.badRequest('Subcategories can only be one level deep', 'INVALID_PARENT');

  if (selfId) {
    const { count, error: countError } = await supabaseAdmin
      .from('categories').select('id', { count: 'exact', head: true }).eq('parent_id', selfId);
    if (countError) throw countError;
    if (count > 0) {
      throw AppError.badRequest('This category has subcategories, so it cannot become one itself', 'INVALID_PARENT');
    }
  }
}

export async function createCategory(input) {
  await assertValidParent(input.parentId, null);
  const row = toRow(input);
  const explicitSlug = Boolean(row.slug);
  const base = row.slug ?? slugify(row.name);

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${randomSuffix()}`;
    const { data, error } = await supabaseAdmin.from('categories').insert({ ...row, slug }).select(COLUMNS).single();
    if (!error) return data;
    if (!explicitSlug && isUniqueViolation(error, 'slug')) continue;
    throw mapDbError(error);
  }
  throw AppError.conflict('Could not generate a unique slug, please provide one', 'SLUG_TAKEN');
}

export async function updateCategory(id, input) {
  if (input.parentId !== undefined) await assertValidParent(input.parentId, id);
  const { data, error } = await supabaseAdmin
    .from('categories').update(toRow(input)).eq('id', id).select(COLUMNS).maybeSingle();
  if (error) throw mapDbError(error);
  if (!data) throw AppError.notFound('Category not found', 'CATEGORY_NOT_FOUND');
  return data;
}

export async function deleteCategory(id) {
  const [{ count: children, error: e1 }, { count: products, error: e2 }] = await Promise.all([
    supabaseAdmin.from('categories').select('id', { count: 'exact', head: true }).eq('parent_id', id),
    supabaseAdmin.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id),
  ]);
  if (e1 || e2) throw e1 || e2;
  if (children > 0) throw AppError.conflict('Delete or move its subcategories first', 'CATEGORY_HAS_CHILDREN');
  if (products > 0) {
    throw AppError.conflict('Move or remove its products first, or deactivate the category instead', 'CATEGORY_HAS_PRODUCTS');
  }

  const { data, error } = await supabaseAdmin.from('categories').delete().eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Category not found', 'CATEGORY_NOT_FOUND');
}
