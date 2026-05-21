"use strict";

const express = require("express");
const router = express.Router();

const { enforceJson } = require("../middleware/enforceJson");
const { checkIdempotency } = require("../middleware/idempotency");
const { checkHoneypot } = require("../middleware/honeypot");
const { validateAndSanitizeUpload } = require("../middleware/fileValidator");
const { uploadPaymentProof } = require("../middleware/upload");
const { whitelistBody } = require("../middleware/sanitize");
const { readLimiter, writeLimiter, uploadLimiter } = require("../middleware/rateLimiters");
const ctrl = require("../controllers/publicApiController");
const {
  customerInfoSchema,
  cartUpdateSchema,
  promoValidateSchema,
  orderSubmitSchema,
} = require("../validators/schemas");
const validate = require("../validators/validate");

// ──────────────────────────────────────────────────────────
// Apply Content-Type enforcement + general rate limit
// ──────────────────────────────────────────────────────────

router.use(enforceJson);
router.use(readLimiter);

// ──────────────────────────────────────────────────────────
// Session start (no CSRF yet — this IS where we create it)
// ──────────────────────────────────────────────────────────

router.post("/session/start", writeLimiter, ctrl.startSession);

// ──────────────────────────────────────────────────────────
// Read-only endpoints (no CSRF needed for GETs)
// ──────────────────────────────────────────────────────────

router.get("/products", ctrl.getProducts);
router.get("/governorates", ctrl.getGovernorates);
router.get("/areas/:governorate", ctrl.getAreas);
router.get("/session/:sessionId", ctrl.getSessionData);

// ──────────────────────────────────────────────────────────
// Write endpoints (CSRF + validation required)
// ──────────────────────────────────────────────────────────

router.put(
  "/session/customer-info",
  writeLimiter,
  whitelistBody(["sessionId", "customer", "address"]),
  validate(customerInfoSchema),
  ctrl.updateCustomerInfo,
);

router.put(
  "/session/cart",
  writeLimiter,
  whitelistBody(["sessionId", "items"]),
  validate(cartUpdateSchema),
  ctrl.updateCart,
);

router.post(
  "/promo/validate",
  writeLimiter,
  whitelistBody(["sessionId", "code"]),
  validate(promoValidateSchema),
  ctrl.validatePromoCode,
);

router.post(
  "/upload/payment-proof",
  uploadLimiter,
  uploadPaymentProof.single("paymentProof"),
  validateAndSanitizeUpload,
  ctrl.uploadPaymentProof,
);

router.post(
  "/orders",
  writeLimiter,
  checkHoneypot,
  checkIdempotency,
  whitelistBody(["sessionId", "paymentMethod", "_hp_email"]),
  validate(orderSubmitSchema),
  ctrl.submitOrder,
);

module.exports = router;
