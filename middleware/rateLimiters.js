'use strict';

/**
 * Centralized Rate Limiters
 *
 * Provides tiered rate-limiting middleware for different endpoint risk levels.
 * Uses express-rate-limit (already a project dependency).
 *
 * Strategy:
 *   - authLimiter:   Strict — protects login/register from brute-force
 *   - writeLimiter:  Moderate — protects state-changing mutations
 *   - uploadLimiter: Conservative — protects file upload endpoints
 *   - readLimiter:   Relaxed — protects read-heavy public endpoints
 *
 * All limiters emit standard RateLimit-* headers (RFC draft 6585 §7.x)
 * so API consumers can self-throttle.
 */

const rateLimit = require('express-rate-limit');

// ── Shared defaults ──────────────────────────────────────────────────────
const SHARED_OPTIONS = {
  standardHeaders: true,
  legacyHeaders: false,
};

// ── Auth endpoints (login / register / password reset) ───────────────────
const authLimiter = rateLimit({
  ...SHARED_OPTIONS,
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 10,                     // 10 attempts per window
  skipSuccessfulRequests: true, // only count failures
  message: {
    success: false,
    message: 'محاولات كثيرة جدًا. حاول مرة أخرى بعد 15 دقيقة.',
  },
});

// ── State-changing write endpoints (orders, cart, feedback, etc.) ────────
const writeLimiter = rateLimit({
  ...SHARED_OPTIONS,
  windowMs: 60 * 1000,        // 1 minute
  max: 30,                     // 30 writes per minute per IP
  message: {
    success: false,
    message: 'طلبات كثيرة. حاول لاحقًا.',
  },
});

// ── File upload endpoints ────────────────────────────────────────────────
const uploadLimiter = rateLimit({
  ...SHARED_OPTIONS,
  windowMs: 60 * 60 * 1000,   // 1 hour
  max: 20,                     // 20 uploads per hour per IP
  message: {
    success: false,
    message: 'وصلت للحد الأقصى لرفع الملفات. حاول بعد ساعة.',
  },
});

// ── Read-heavy public endpoints ──────────────────────────────────────────
const readLimiter = rateLimit({
  ...SHARED_OPTIONS,
  windowMs: 60 * 1000,        // 1 minute
  max: 60,                     // 60 reads per minute per IP
  message: {
    success: false,
    message: 'طلبات كثيرة. حاول لاحقًا.',
  },
});

// ── Admin write endpoints (more lenient — behind JWT auth) ───────────────
const adminWriteLimiter = rateLimit({
  ...SHARED_OPTIONS,
  windowMs: 60 * 1000,        // 1 minute
  max: 40,                     // 40 writes per minute per IP
  message: {
    success: false,
    message: 'طلبات كثيرة. حاول لاحقًا.',
  },
});

module.exports = {
  authLimiter,
  writeLimiter,
  uploadLimiter,
  readLimiter,
  adminWriteLimiter,
};
