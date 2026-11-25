import { Router } from 'express';
import * as products from '../controllers/product.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminListProductsQuery, idParam } from '../validators/catalog.validators.js';

const router = Router();

// Everything under /api/admin requires an authenticated administrator.
router.use(requireAuth, requireAdmin);

router.get('/products', validate({ query: adminListProductsQuery }), products.adminList);
router.get('/products/:id', validate({ params: idParam }), products.adminGet);
// Later phases add: /dashboard, /orders, /customers, /coupons

export default router;
