import * as products from '../services/product.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

// ----- public -----
export const list = asyncHandler(async (req, res) => ok(res, await products.listProducts(req.valid.query)));
export const get = asyncHandler(async (req, res) => ok(res, { product: await products.getProduct(req.valid.params.id) }));

// ----- admin -----
export const adminList = asyncHandler(async (req, res) =>
  ok(res, await products.listProducts(req.valid.query, { admin: true })));
export const adminGet = asyncHandler(async (req, res) =>
  ok(res, { product: await products.getProduct(req.valid.params.id, { admin: true }) }));

export const create = asyncHandler(async (req, res) =>
  ok(res, { product: await products.createProduct(req.valid.body) }, 201));

export const update = asyncHandler(async (req, res) =>
  ok(res, { product: await products.updateProduct(req.valid.params.id, req.valid.body) }));

export const remove = asyncHandler(async (req, res) =>
  ok(res, await products.deleteProduct(req.valid.params.id, { permanent: req.valid.query.permanent })));

export const addImages = asyncHandler(async (req, res) =>
  ok(res, { images: await products.addProductImages(req.valid.params.id, req.files) }, 201));

export const setPrimaryImage = asyncHandler(async (req, res) => {
  await products.setPrimaryImage(req.valid.params.id, req.valid.params.imageId);
  ok(res, { message: 'Primary image updated' });
});

export const deleteImage = asyncHandler(async (req, res) => {
  await products.deleteProductImage(req.valid.params.id, req.valid.params.imageId);
  ok(res, { message: 'Image deleted' });
});
