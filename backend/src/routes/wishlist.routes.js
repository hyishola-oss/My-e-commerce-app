import { Router } from 'express';
import * as ctrl from '../controllers/wishlist.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { addToWishlistSchema, moveToCartSchema, wishlistParams } from '../validators/shop.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', ctrl.list);
router.post('/', validate({ body: addToWishlistSchema }), ctrl.add);
router.post('/:itemId/move-to-cart', validate({ params: wishlistParams, body: moveToCartSchema }), ctrl.moveToCart);
router.delete('/:itemId', validate({ params: wishlistParams }), ctrl.remove);

export default router;
