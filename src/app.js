// Builds the Express app. Does NOT start listening - server.js does that.
const express = require('express');
const path = require('path');
const morgan = require('morgan');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const app = express();

// Behind Render's proxy: trust one hop so req.ip and https are right.
app.set('trust proxy', 1);

// Middleware runs in this order for every request.
if (env.nodeEnv !== 'test') app.use(morgan('dev'));   // 1. one log line per request
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // 2. safe headers (pictures may be shown by other sites)
// 3. CORS: a browser page may read our answers only if its origin is in CORS_ORIGINS.
//    curl and Postman ignore CORS; the Hub key (not CORS) protects /results.
app.use(cors({ origin: (origin, done) => done(null, !origin || env.corsOrigins.includes(origin)) }));
app.use(express.json());                              // 4. turn the JSON body into req.body

// Hub Contract: every endpoint lives under /api/v1
app.use('/api/v1', routes);                           // 5. the routes
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use(notFound);                                    // 6. no route matched
app.use(errorHandler);                                // 7. something was thrown

module.exports = app;
