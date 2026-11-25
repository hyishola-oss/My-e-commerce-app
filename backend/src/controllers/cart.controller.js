import * as cart from '../services/cart.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

// Every endpoint returns the full, freshly priced cart so the UI never has to guess.
const respond = async (req, res, status = 200, extra = {}) => {
  const { coupon, state } = req.valid.query ?? {};
  ok(res, { cart: await cart.getCart(req.user.id, { couponCode: coupon, state }), ...extra }, status);
};

export const get = asyncHandler((req, res) => respond(req, res));

export const add = asyncHandler(async (req, res) => {
  await cart.addItem(req.user.id, req.valid.body.productId, req.valid.body.quantity);
  await respond(req, res, 201);
});

export const update = asyncHandler(async (req, res) => {
  await cart.updateItem(req.user.id, req.valid.params.itemId, req.valid.body.quantity);
  await respond(req, res);
});

export const remove = asyncHandler(async (req, res) => {
  await cart.removeItem(req.user.id, req.valid.params.itemId);
  await respond(req, res);
});

export const clear = asyncHandler(async (req, res) => {
  await cart.clearCart(req.user.id);
  await respond(req, res);
});

export const merge = asyncHandler(async (req, res) => {
  const report = await cart.mergeItems(req.user.id, req.valid.body.items);
  await respond(req, res, 200, { merge: report });
});
