import { Router } from 'express';
import * as ctrl from '../controllers/cart.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addToCartSchema, cartItemParams, cartQuery, mergeCartSchema, updateCartItemSchema,
} from '../validators/shop.validators.js';

const router = Router();
router.use(requireAuth); // every cart belongs to a logged-in customer

router.get('/', validate({ query: cartQuery }), ctrl.get);
router.post('/', validate({ query: cartQuery, body: addToCartSchema }), ctrl.add);
router.post('/merge', validate({ query: cartQuery, body: mergeCartSchema }), ctrl.merge);
router.put('/:itemId', validate({ params: cartItemParams, query: cartQuery, body: updateCartItemSchema }), ctrl.update);
router.delete('/:itemId', validate({ params: cartItemParams, query: cartQuery }), ctrl.remove);
router.delete('/', validate({ query: cartQuery }), ctrl.clear);

export default router;
