// Environment variables are loaded in index.js entry point
// This file only exports configuration values

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || 'default-secret-key',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'default-refresh-secret-key',
  nodeEnv: process.env.NODE_ENV || 'development',
  email: {
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || ''
  },
  corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173', 'http://localhost:3000', 'http://localhost:8080'],
  rateLimit: {
    windowMs: 1 * 60 * 1000, // 1 phút
    max: 200, // 200 requests/phút - đủ cho CRUD bình thường
  },
  ai: {
    nineRouterBaseUrl:
      process.env.NINEROUTER_BASE_URL ||
      process.env.GROK_BASE_URL ||
      'http://host.docker.internal:20128/v1',
    nineRouterSocketPath: process.env.NINEROUTER_SOCKET_PATH || '',
    nineRouterApiKey:
      process.env.NINEROUTER_API_KEY ||
      process.env.GROK_API_KEY ||
      '',
    nineRouterModel:
      process.env.NINEROUTER_MODEL ||
      'minimax/minimax-m2.7',
    nineRouterFastModel:
      process.env.NINEROUTER_FAST_MODEL ||
      process.env.NINEROUTER_MODEL ||
      'minimax/minimax-m2.7',
    grokApiKey: process.env.GROK_API_KEY || process.env.NINEROUTER_API_KEY || '',
    grokBaseUrl:
      process.env.GROK_BASE_URL ||
      process.env.NINEROUTER_BASE_URL ||
      'http://host.docker.internal:20128/v1',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '1843465297-bbnnggqpe1s5r82gtvi2h0kli7fves7c.apps.googleusercontent.com'
  },
  supabase: {
    host: process.env.SUPABASE_HOST,
    port: process.env.SUPABASE_PORT || 5432,
    database: process.env.SUPABASE_DB || 'postgres',
    user: process.env.SUPABASE_USER || 'postgres',
    password: process.env.SUPABASE_PASSWORD,
  },
  openrouter: {
    embedKey: process.env.OPENROUTER_EMBED_KEY,
    embedModel: process.env.OPENROUTER_EMBED_MODEL || 'nvidia/nemotron-3-embed-1b:free',
  }
};
