import { Router } from 'express';
import * as ctrl from '../controllers/payment.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { checkoutLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { initializePaymentSchema, verifyPaymentSchema } from '../validators/order.validators.js';

const router = Router();

router.post('/initialize', requireAuth, checkoutLimiter, validate({ body: initializePaymentSchema }), ctrl.initialize);
router.post('/verify', requireAuth, validate({ body: verifyPaymentSchema }), ctrl.verify);
// No login here: Paystack calls this. The signature check inside is the protection.
router.post('/webhook', ctrl.webhook);

export default router;
