import { Router } from 'express';
import * as ctrl from '../controllers/category.controller.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCategorySchema, idParam, listCategoriesQuery, updateCategorySchema,
} from '../validators/catalog.validators.js';

const router = Router();
const admin = [requireAuth, requireAdmin];

router.get('/', optionalAuth, validate({ query: listCategoriesQuery }), ctrl.list);
router.post('/', ...admin, validate({ body: createCategorySchema }), ctrl.create);
router.put('/:id', ...admin, validate({ params: idParam, body: updateCategorySchema }), ctrl.update);
router.delete('/:id', ...admin, validate({ params: idParam }), ctrl.remove);

export default router;
