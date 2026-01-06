const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const helmet = require('helmet');
const winston = require('winston');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

const app = express();

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.simple()
    }),
    new winston.transports.File({ filename: 'security.log' })
  ]
});

// CORS Configuration - restrict to specific origins
const corsOptions = {
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  maxAge: 600 // Cache preflight requests for 10 minutes
};

app.use(cors(corsOptions));

const crypto = require('crypto');

// Middleware to generate nonce for CSP
app.use((req, res, next) => {
  res.locals.nonce = crypto.randomBytes(16).toString('base64');
  next();
});

// Enhanced Helmet configuration with strict CSP and HSTS
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", (req, res) => `'nonce-${res.locals.nonce}'`],
      styleSrc: ["'self'", "'unsafe-inline'"], // Inline styles for EJS templates
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  frameguard: {
    action: 'deny'
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin'
  }
}));

// Global rate limiter - 100 requests per 15 minutes
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn({
      event: 'RATE_LIMIT_EXCEEDED',
      ip: req.ip,
      path: req.path
    });
    res.status(429).json({
      error: 'Too many requests',
      message: 'Please try again later'
    });
  }
});

// Strict rate limiter for login endpoint - 5 attempts per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts, please try again later.',
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    logger.warn({
      event: 'LOGIN_RATE_LIMIT_EXCEEDED',
      ip: req.ip,
      email: req.body.email
    });
    res.status(429).json({
      error: 'Too many login attempts',
      message: 'Account temporarily locked. Please try again in 15 minutes.'
    });
  }
});

// Apply global rate limiter to all routes
app.use(globalLimiter);

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(
  session({
    secret: 'secret123',
    resave: false,
    saveUninitialized: true, // Changed to true to ensure session is created
    cookie: {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      sameSite: 'lax', // Changed to lax for better compatibility
      maxAge: 3600000 // 1 hour
    }
  })
);

// Serve static assets (JS, CSS) from /public
app.use(express.static(path.join(__dirname, 'public')));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(expressLayouts);
app.set('layout', 'layout');

// CSRF Protection
const { csrfProtection, verifyCsrfToken } = require('./middleware/csrfProtection');
app.use(csrfProtection); // Generate and attach CSRF token

// Apply login rate limiter to login route
app.use('/auth/login', loginLimiter);

app.use('/', require('./routes/pages'));
app.use('/auth', verifyCsrfToken, require('./routes/auth')); // Verify CSRF on auth routes
app.use('/api', require('./routes/api')); // API routes (no CSRF for API keys)

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info(`🚀 Application started on http://localhost:${PORT}`);
  logger.info(`🔒 Security features enabled:`);
  logger.info(`   - Rate limiting: Active`);
  logger.info(`   - CORS: Configured`);
  logger.info(`   - Helmet: Enhanced CSP + HSTS`);
  logger.info(`   - Login protection: 5 attempts per 15 min`);
});

module.exports = app;