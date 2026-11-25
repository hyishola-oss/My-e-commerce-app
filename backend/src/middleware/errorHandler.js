import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export function notFound(req, res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
}

// Express recognises an error handler by its 4 parameters. Keep all four.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details;

  if (err instanceof AppError) {
    ({ statusCode: status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Some fields are invalid';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = 'UPLOAD_ERROR';
    message =
      err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller'
      : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
        ? 'Too many files, or wrong field name (use "images", max 8 per upload)'
        : 'Upload failed';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
  }

  // Only unexpected (5xx) errors are logged as errors; the client never sees internals.
  if (status >= 500) {
    logger.error(err.message, { path: req.originalUrl, method: req.method, stack: err.stack });
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
      // Development only: show the real cause. Supabase errors are plain objects with no
      // stack, which is why the browser used to show nothing but a generic message.
      ...(!env.isProd && status >= 500 && {
        debug: { message: err.message, code: err.code, details: err.details, hint: err.hint },
        stack: err.stack,
      }),
    },
  });
}
