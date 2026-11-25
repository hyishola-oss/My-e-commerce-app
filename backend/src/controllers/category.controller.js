import * as categories from '../services/category.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

export const list = asyncHandler(async (req, res) => {
  const { flat, includeInactive } = req.valid.query;
  // Only admins may see inactive categories; for everyone else the flag is ignored.
  const items = await categories.listCategories({ flat, includeInactive: includeInactive && req.user?.role === 'admin' });
  ok(res, { categories: items });
});

export const create = asyncHandler(async (req, res) =>
  ok(res, { category: await categories.createCategory(req.valid.body) }, 201));

export const update = asyncHandler(async (req, res) =>
  ok(res, { category: await categories.updateCategory(req.valid.params.id, req.valid.body) }));

export const remove = asyncHandler(async (req, res) => {
  await categories.deleteCategory(req.valid.params.id);
  ok(res, { message: 'Category deleted' });
});
