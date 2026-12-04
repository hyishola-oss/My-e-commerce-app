import { Router } from 'express';
import * as reviews from '../services/review.service.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { productRefParam, reviewListQuery, reviewSchema } from '../validators/catalog.validators.js';

// Mounted at /api/products/:id/reviews  (":id" may be a product id or slug)
const router = Router({ mergeParams: true });

router.get('/', optionalAuth, validate({ params: productRefParam, query: reviewListQuery }),
  asyncHandler(async (req, res) => ok(res, await reviews.listReviews(req.valid.params.id, req.valid.query, req.user))));

// Creates your review, or updates it if you already wrote one (one review per customer per product).
router.post('/', requireAuth, validate({ params: productRefParam, body: reviewSchema }),
  asyncHandler(async (req, res) => {
    const { review, created } = await reviews.saveReview(req.valid.params.id, req.user, req.valid.body);
    ok(res, { review, created }, created ? 201 : 200);
  }));

router.delete('/mine', requireAuth, validate({ params: productRefParam }),
  asyncHandler(async (req, res) => {
    await reviews.deleteMyReview(req.valid.params.id, req.user);
    ok(res, { message: 'Review deleted' });
  }));

export default router;
