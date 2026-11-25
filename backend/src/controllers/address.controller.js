import * as addresses from '../services/address.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

export const list = asyncHandler(async (req, res) => ok(res, { addresses: await addresses.listAddresses(req.user.id) }));

export const create = asyncHandler(async (req, res) =>
  ok(res, { address: await addresses.createAddress(req.user.id, req.valid.body) }, 201));

export const update = asyncHandler(async (req, res) =>
  ok(res, { address: await addresses.updateAddress(req.user.id, req.valid.params.id, req.valid.body) }));

export const makeDefault = asyncHandler(async (req, res) =>
  ok(res, { address: await addresses.setDefault(req.user.id, req.valid.params.id) }));

export const remove = asyncHandler(async (req, res) => {
  await addresses.deleteAddress(req.user.id, req.valid.params.id);
  ok(res, { addresses: await addresses.listAddresses(req.user.id) });
});
