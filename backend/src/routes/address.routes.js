import { Router } from 'express';
import * as ctrl from '../controllers/address.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { addressParams, createAddressSchema, updateAddressSchema } from '../validators/shop.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', ctrl.list);
router.post('/', validate({ body: createAddressSchema }), ctrl.create);
router.put('/:id', validate({ params: addressParams, body: updateAddressSchema }), ctrl.update);
router.patch('/:id/default', validate({ params: addressParams }), ctrl.makeDefault);
router.delete('/:id', validate({ params: addressParams }), ctrl.remove);

export default router;
