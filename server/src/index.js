// Load environment variables from .env file (development only)
// Production: env vars are set directly via hosting platform (Render)
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

const connectDB = require('./config/db');
const { prepareNoteTextIndex } = require('./migrate-note-text-index');
const { initDb } = require('./config/supabase');
const config = require('./config');
const routes = require('./routes');
const { errorHandler, limiter, sanitize } = require('./middlewares');

const app = express();

// Trust proxy for Reverse Proxy (Nginx / Cloudflare Tunnel)
app.set('trust proxy', 1);

// Security middleware
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const hasExplicitCors = Boolean(process.env.CORS_ORIGINS);
      const configured = (config.corsOrigins || []).map((o) => o.trim());
      if (configured.includes(origin) || configured.includes('*')) {
        return callback(null, true);
      }
      if (
        (!hasExplicitCors || process.env.ALLOW_VERCEL_PREVIEWS === 'true') &&
        /^https:\/\/[a-zA-Z0-9-.]+\.vercel\.app$/.test(origin)
      ) {
        return callback(null, true);
      }
      if (
        config.nodeEnv !== 'production' &&
        (/^http:\/\/localhost(:\d+)?$/.test(origin) ||
          /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    optionsSuccessStatus: 200,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiting
app.use('/api', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Sanitize input
app.use(sanitize);

// Compression
app.use(compression());

// Logging (development only)
if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// API routes
app.use('/api', routes);

// Root route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'NoteSYS API Server',
    version: '1.0.0',
    docs: '/api/health',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// Global error handler
app.use(errorHandler);

// Start server
const PORT = config.port;
async function start() {
  await prepareNoteTextIndex(config.mongoUri);
  await connectDB();
  initDb();
  app.listen(PORT, () => {
    console.log(`
🚀 Server running in ${config.nodeEnv} mode
📍 Port: ${PORT}
📁 API: http://localhost:${PORT}/api
❤️  Health: http://localhost:${PORT}/api/health
    `);
  });
}

start().catch((error) => {
  console.error('MemoStack startup failed:', error.message);
  process.exitCode = 1;
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error(`❌ Unhandled Rejection: ${err.message}`);
  // Close server & exit process
  process.exit(1);
});
