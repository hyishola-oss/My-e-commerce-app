import { Router } from 'express';
import { FREE_DELIVERY_THRESHOLD, listStatesWithFees } from '../config/delivery.js';
import { ok } from '../utils/response.js';

const router = Router();

// Public: powers the "State" dropdown and the delivery-fee hint before login.
router.get('/states', (req, res) =>
  ok(res, { states: listStatesWithFees(), free_delivery_threshold: FREE_DELIVERY_THRESHOLD }));

export default router;
