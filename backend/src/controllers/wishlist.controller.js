import * as cart from '../services/cart.service.js';
import * as wishlist from '../services/wishlist.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

export const list = asyncHandler(async (req, res) => ok(res, { items: await wishlist.listWishlist(req.user.id) }));

export const add = asyncHandler(async (req, res) => {
  const result = await wishlist.addToWishlist(req.user.id, req.valid.body.productId);
  ok(res, { ...result, items: await wishlist.listWishlist(req.user.id) }, result.created ? 201 : 200);
});

export const remove = asyncHandler(async (req, res) => {
  await wishlist.removeFromWishlist(req.user.id, req.valid.params.itemId);
  ok(res, { items: await wishlist.listWishlist(req.user.id) });
});

export const moveToCart = asyncHandler(async (req, res) => {
  await wishlist.moveToCart(req.user.id, req.valid.params.itemId, req.valid.body.quantity);
  ok(res, { items: await wishlist.listWishlist(req.user.id), cart: await cart.getCart(req.user.id) });
});
