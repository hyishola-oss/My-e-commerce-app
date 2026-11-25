import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { PUBLIC_LIST, shapeProduct } from './product.service.js';
import { addItem as addToCart } from './cart.service.js';

async function getWishlistId(userId) {
  const { data, error } = await supabaseAdmin
    .from('wishlists').upsert({ user_id: userId }, { onConflict: 'user_id' }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function listWishlist(userId) {
  const wishlistId = await getWishlistId(userId);
  const { data, error } = await supabaseAdmin
    .from('wishlist_items')
    .select(`id, created_at, product:products(${PUBLIC_LIST}, is_active)`)
    .eq('wishlist_id', wishlistId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  // Deactivated products silently disappear from the list (they stay saved in case they return).
  return data
    .filter((row) => row.product?.is_active)
    .map(({ id, created_at, product }) => {
      const { is_active, ...rest } = product; // eslint-disable-line no-unused-vars
      return { id, added_at: created_at, product: shapeProduct(rest) };
    });
}

export async function addToWishlist(userId, productId) {
  const wishlistId = await getWishlistId(userId);

  const { data: product, error: productError } = await supabaseAdmin
    .from('products').select('id, is_active').eq('id', productId).maybeSingle();
  if (productError) throw productError;
  if (!product || !product.is_active) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');

  const { data: existing, error } = await supabaseAdmin
    .from('wishlist_items').select('id').eq('wishlist_id', wishlistId).eq('product_id', productId).maybeSingle();
  if (error) throw error;
  if (existing) return { id: existing.id, created: false }; // adding twice is harmless

  const { data, error: insertError } = await supabaseAdmin
    .from('wishlist_items').insert({ wishlist_id: wishlistId, product_id: productId }).select('id').single();
  if (insertError) {
    if (insertError.code === '23505') return { id: null, created: false }; // lost a race with ourselves
    throw insertError;
  }
  return { id: data.id, created: true };
}

// The heart icon on a product page knows the PRODUCT id, the wishlist page knows the ITEM id.
// Accepting either keeps the frontend simple.
async function findItem(wishlistId, ref) {
  const byItem = await supabaseAdmin
    .from('wishlist_items').select('id, product_id').eq('wishlist_id', wishlistId).eq('id', ref).maybeSingle();
  if (byItem.error) throw byItem.error;
  if (byItem.data) return byItem.data;

  const byProduct = await supabaseAdmin
    .from('wishlist_items').select('id, product_id').eq('wishlist_id', wishlistId).eq('product_id', ref).maybeSingle();
  if (byProduct.error) throw byProduct.error;
  if (!byProduct.data) throw AppError.notFound('Wishlist item not found', 'WISHLIST_ITEM_NOT_FOUND');
  return byProduct.data;
}

export async function removeFromWishlist(userId, ref) {
  const item = await findItem(await getWishlistId(userId), ref);
  const { error } = await supabaseAdmin.from('wishlist_items').delete().eq('id', item.id);
  if (error) throw error;
}

export async function moveToCart(userId, ref, quantity) {
  const item = await findItem(await getWishlistId(userId), ref);
  // Add first: if there's a stock problem this throws and the item stays in the wishlist.
  await addToCart(userId, item.product_id, quantity);
  const { error } = await supabaseAdmin.from('wishlist_items').delete().eq('id', item.id);
  if (error) throw error;
}
