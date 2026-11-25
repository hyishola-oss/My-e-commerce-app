import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import healthRoutes from './routes/health.routes.js';
import routes from './routes/index.js';
import { AppError } from './utils/AppError.js';
import { logger } from './utils/logger.js';

const app = express();

// Railway sits behind a proxy. Without this every visitor appears to share one IP
// and the rate limiter would block everyone together.
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // No Origin header = server-to-server call (Paystack webhook, curl, health checks).
      if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
      callback(AppError.forbidden('Origin not allowed', 'CORS_BLOCKED'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);
app.use(compression());
app.use(
  morgan(env.isProd ? 'combined' : 'dev', {
    stream: { write: (line) => logger.info(line.trim()) },
    skip: (req) => req.originalUrl.startsWith('/health'),
  })
);

// Health checks sit before the rate limiter so monitoring never gets throttled.
app.use(['/health', '/api/health'], healthRoutes);

app.use('/api', apiLimiter);

// Keep the raw bytes: Paystack signs the exact raw body, and Phase 5 must hash
// those exact bytes. Re-serialising parsed JSON would change them.
app.use(
  express.json({
    limit: '1mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
