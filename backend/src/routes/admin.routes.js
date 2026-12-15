import { Router } from 'express';
import * as products from '../controllers/product.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as adminCustomers from '../services/adminCustomer.service.js';
import * as adminOrders from '../services/adminOrder.service.js';
import { dashboard } from '../services/adminStats.service.js';
import * as coupons from '../services/coupon.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import {
  adminOrderQuery, adminPaymentQuery, couponQuery, createCouponSchema, customerQuery,
  customerStatusBody, orderStatusBody, shippingBody, updateCouponSchema,
} from '../validators/admin.validators.js';
import { adminListProductsQuery, idParam } from '../validators/catalog.validators.js';

const router = Router();
router.use(requireAuth, requireAdmin); // everything under /api/admin needs a logged-in administrator

const h = (fn, status = 200) => asyncHandler(async (req, res) => ok(res, await fn(req), status));

router.get('/dashboard', h(async () => ({ stats: await dashboard() })));

router.get('/products', validate({ query: adminListProductsQuery }), products.adminList);
router.get('/products/:id', validate({ params: idParam }), products.adminGet);

router.get('/orders', validate({ query: adminOrderQuery }), h((req) => adminOrders.listOrders(req.valid.query)));
router.get('/orders/:id', validate({ params: idParam }), h(async (req) => ({ order: await adminOrders.getOrder(req.valid.params.id) })));
router.patch('/orders/:id/status', validate({ params: idParam, body: orderStatusBody }),
  h(async (req) => ({ order: await adminOrders.updateStatus(req.user.id, req.valid.params.id, req.valid.body) })));
router.patch('/orders/:id/shipping', validate({ params: idParam, body: shippingBody }),
  h(async (req) => ({ order: await adminOrders.updateShipping(req.valid.params.id, req.valid.body) })));
router.post('/orders/:id/refund', validate({ params: idParam }), h(async (req) => ({ order: await adminOrders.recordRefund(req.valid.params.id) })));

router.get('/payments', validate({ query: adminPaymentQuery }), h((req) => adminOrders.listPayments(req.valid.query)));

router.get('/customers', validate({ query: customerQuery }), h((req) => adminCustomers.listCustomers(req.valid.query)));
router.get('/customers/:id', validate({ params: idParam }), h(async (req) => ({ customer: await adminCustomers.getCustomer(req.valid.params.id) })));
router.patch('/customers/:id/status', validate({ params: idParam, body: customerStatusBody }),
  h(async (req) => ({ customer: await adminCustomers.setCustomerActive(req.user.id, req.valid.params.id, req.valid.body.isActive) })));

router.get('/coupons', validate({ query: couponQuery }), h((req) => coupons.listCoupons(req.valid.query)));
router.post('/coupons', validate({ body: createCouponSchema }), h(async (req) => ({ coupon: await coupons.createCoupon(req.valid.body) }), 201));
router.put('/coupons/:id', validate({ params: idParam, body: updateCouponSchema }),
  h(async (req) => ({ coupon: await coupons.updateCoupon(req.valid.params.id, req.valid.body) })));
router.delete('/coupons/:id', validate({ params: idParam }), h(async (req) => { await coupons.deleteCoupon(req.valid.params.id); return { message: 'Coupon deleted' }; }));

export default router;
