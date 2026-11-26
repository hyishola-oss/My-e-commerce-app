import * as orders from '../services/order.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

export const create = asyncHandler(async (req, res) => {
  const { order, reused } = await orders.createOrder(req.user, req.valid.body);
  ok(res, { order, reused }, reused ? 200 : 201);
});

export const list = asyncHandler(async (req, res) => ok(res, await orders.listOrders(req.user.id, req.valid.query)));
export const get = asyncHandler(async (req, res) => ok(res, { order: await orders.getOrder(req.user.id, req.valid.params.id) }));
export const track = asyncHandler(async (req, res) =>
  ok(res, { order: await orders.trackOrder(req.user.id, req.valid.params.reference) }));
export const cancel = asyncHandler(async (req, res) =>
  ok(res, { order: await orders.cancelOrder(req.user.id, req.valid.params.id) }));
