import { Router } from 'express';
import addressRoutes from './address.routes.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import cartRoutes from './cart.routes.js';
import categoryRoutes from './category.routes.js';
import deliveryRoutes from './delivery.routes.js';
import productRoutes from './product.routes.js';
import wishlistRoutes from './wishlist.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/addresses', addressRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/admin', adminRoutes);
// Later phases mount here: /orders, /payments

export default router;
