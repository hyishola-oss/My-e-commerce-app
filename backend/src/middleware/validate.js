import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

// validate({ body, query, params }) with zod schemas.
// Parsed (cleaned) values land in req.valid.*. Unknown fields are stripped, so a
// client can't smuggle in extra fields like "role" or "price" (mass assignment).
export const validate = (schemas) => (req, res, next) => {
  try {
    req.valid = {};
    for (const key of ['params', 'query', 'body']) {
      if (schemas[key]) req.valid[key] = schemas[key].parse(req[key] ?? {});
    }
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      return next(
        AppError.validation(
          err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
        )
      );
    }
    next(err);
  }
};
