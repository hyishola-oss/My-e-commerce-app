import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, loginLimiter, refreshLimiter, sensitiveActionLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  changeEmailSchema, changePasswordSchema, forgotPasswordSchema, loginSchema, refreshSchema,
  registerSchema, resetPasswordSchema, updateMeSchema,
} from '../validators/auth.validators.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register);
router.post('/login', loginLimiter, validate({ body: loginSchema }), auth.login);
router.post('/refresh', refreshLimiter, validate({ body: refreshSchema }), auth.refresh);
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), auth.forgotPassword);
router.post('/reset-password', authLimiter, requireAuth, validate({ body: resetPasswordSchema }), auth.resetPassword);
// Both ask for the current password, so wrong guesses are limited per logged-in user.
router.post('/change-password', requireAuth, sensitiveActionLimiter, validate({ body: changePasswordSchema }), auth.changePassword);
router.post('/change-email', requireAuth, sensitiveActionLimiter, validate({ body: changeEmailSchema }), auth.changeEmail);
router.post('/logout', requireAuth, auth.logout);
router.get('/me', requireAuth, auth.me);
router.patch('/me', requireAuth, validate({ body: updateMeSchema }), auth.updateMe);

export default router;
