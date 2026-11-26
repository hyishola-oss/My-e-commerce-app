import { Router } from 'express';
import * as ctrl from '../controllers/order.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { checkoutLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { createOrderSchema, orderIdParam, orderListQuery, trackParam } from '../validators/order.validators.js';

const router = Router();
router.use(requireAuth);

router.post('/', checkoutLimiter, validate({ body: createOrderSchema }), ctrl.create);
router.get('/', validate({ query: orderListQuery }), ctrl.list);
// "track" must be declared BEFORE "/:id", otherwise "track" would be read as an id.
router.get('/track/:reference', validate({ params: trackParam }), ctrl.track);
router.get('/:id', validate({ params: orderIdParam }), ctrl.get);
router.post('/:id/cancel', validate({ params: orderIdParam }), ctrl.cancel);

export default router;
