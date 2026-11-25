import { Router } from 'express';
import multer from 'multer';
import * as ctrl from '../controllers/product.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createProductSchema, deleteProductQuery, idParam, imageParams,
  listProductsQuery, productRefParam, updateProductSchema,
} from '../validators/catalog.validators.js';

const router = Router();
const admin = [requireAuth, requireAdmin];

// Images are held in memory (max 8 files x 5 MB), checked, then sent to Supabase Storage.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
});

// Public
router.get('/', validate({ query: listProductsQuery }), ctrl.list);
router.get('/:id', validate({ params: productRefParam }), ctrl.get); // id OR slug

// Admin
router.post('/', ...admin, validate({ body: createProductSchema }), ctrl.create);
router.put('/:id', ...admin, validate({ params: idParam, body: updateProductSchema }), ctrl.update);
router.delete('/:id', ...admin, validate({ params: idParam, query: deleteProductQuery }), ctrl.remove);

// Auth runs BEFORE multer so anonymous users can't make the server buffer big uploads.
router.post('/:id/images', ...admin, validate({ params: idParam }), upload.array('images', 8), ctrl.addImages);
router.patch('/:id/images/:imageId/primary', ...admin, validate({ params: imageParams }), ctrl.setPrimaryImage);
router.delete('/:id/images/:imageId', ...admin, validate({ params: imageParams }), ctrl.deleteImage);

export default router;
