'use strict';
const express  = require('express');
const router   = express.Router();
const rateLimit = require('express-rate-limit');
const ctrl     = require('../controllers/customerAuthController');
const validate = require('../validators/validate');
const {
  customerRegisterSchema,
  customerLoginSchema,
} = require('../validators/customerSchemas');

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'محاولات تسجيل كثيرة. حاول بعد ساعة.' },
  skipSuccessfulRequests: true,
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'محاولات دخول كثيرة. حاول بعد 15 دقيقة.' },
  skipSuccessfulRequests: true,
});

// ── Pages ──────────────────────────────────────────────────
router.get('/login',  ctrl.renderLogin);
router.get('/signup', ctrl.renderSignup);
router.get('/logout', ctrl.logout);

// ── API ────────────────────────────────────────────────────
router.post('/api/customer/register',
  registerLimiter,
  validate(customerRegisterSchema),
  ctrl.register
);

router.post('/api/customer/login',
  loginLimiter,
  validate(customerLoginSchema),
  ctrl.login
);

module.exports = router;
