// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

// On a server (Render) one DATABASE_URL replaces the five DB_ keys.
const databaseUrl = process.env.DATABASE_URL;

const REQUIRED = [
  ...(databaseUrl ? [] : ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']),
  'HUB_API_KEY',
  'JWT_SECRET',
  'CORS_ORIGINS',
];
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

const nodeEnv = process.env.NODE_ENV || 'development';

// postgres://user:password@host:5432/name  ->  the same five values the DB_ keys give.
function readDatabaseUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('DATABASE_URL is not a valid address. Expected postgres://user:password@host:5432/name');
  }
  return {
    host: parsed.hostname,
    port: Number(parsed.port) || 5432,
    name: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
  };
}

const db = databaseUrl
  ? readDatabaseUrl(databaseUrl)
  : {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      name: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };

// The tests run on their own database, <name>_test, never on your own data.
if (nodeEnv === 'test' && !/_test$/i.test(db.name)) db.name = `${db.name}_test`;

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3001,
  hubApiKey: process.env.HUB_API_KEY,
  bcryptRounds: 10,
  corsOrigins: process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  db: { ...db, ssl: process.env.DB_SSL === 'true' },
};
