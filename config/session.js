'use strict';

const session = require('express-session');
const MongoStore = require('connect-mongo').default;

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Express Session Configuration
 *
 * Security hardening:
 *   - rolling: true        → Cookie TTL resets on every request (idle timeout)
 *   - maxAge: 30 minutes   → Session expires after 30 min of inactivity
 *   - sameSite: 'strict'   → Prevents cross-site cookie attachment (CSRF defense-in-depth)
 *   - ttl: 7 days          → Absolute maximum session lifetime in MongoDB store
 *   - autoRemove: 'native' → MongoDB TTL index handles garbage collection
 *
 * The combination of a short cookie maxAge with rolling=true gives us:
 *   - Idle timeout: 30 minutes of no activity → session dies
 *   - Absolute timeout: 7 days max even with continuous activity
 *
 * If a session cookie is stolen, the attacker has at most 30 minutes
 * of idle time before it expires, and the 7-day TTL prevents
 * indefinite session reuse.
 */
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true, // reset cookie expiration on every response
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    ttl: 7 * 24 * 60 * 60,    // 7 days — absolute maximum session lifetime
    autoRemove: 'native',      // use MongoDB TTL index for cleanup
    touchAfter: 60,            // update store at most every 60 seconds to reduce writes
  }),
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 30 * 60 * 1000,    // 30 minutes — idle timeout (resets with rolling)
  },
  name: isProduction ? '__Host-vero.sid' : 'vero.sid',
});

module.exports = sessionMiddleware;
