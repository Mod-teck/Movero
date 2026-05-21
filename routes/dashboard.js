"use strict";

const express = require("express");

const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");
const dashboardController = require("../controllers/dashboardController");
const promoController     = require("../controllers/promoController");
const { uploadSettingsBg } = require("../middleware/upload");

// ─────────────────────────────────────────────────────────────────────────────
// Dashboard Route (all /inventory routes moved to routes/inventory.js)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @route   GET /dashboard
 * @desc    Main dashboard: orders, inventory categories, sales summary
 * @access  Private
 */
router.get("/dashboard", verifyToken, authorize('superadmin', 'admin', 'manager', 'employee'), dashboardController.getDashboard);

router.get('/dashboard/settings',       verifyToken, authorize('superadmin', 'admin'), dashboardController.showSettings);
router.post('/dashboard/settings',      verifyToken, authorize('superadmin', 'admin'), uploadSettingsBg.fields([
  { name: 'bgHero', maxCount: 1 },
  { name: 'bgFeatures', maxCount: 1 },
  { name: 'bgBestSellers', maxCount: 1 },
  { name: 'bgLatestProducts', maxCount: 1 },
  { name: 'bgCategories', maxCount: 1 },
  { name: 'bgTestimonials', maxCount: 1 },
  { name: 'bgPromoBanner', maxCount: 1 }
]), dashboardController.updateSettings);

router.get('/dashboard/inventory/export', verifyToken, authorize('superadmin', 'admin', 'manager'), dashboardController.exportInventoryExcel);
router.post('/dashboard/inventory/clear-old-orders', verifyToken, authorize('superadmin', 'admin'), dashboardController.clearOldOrders);
router.post('/dashboard/system/execute', verifyToken, authorize('superadmin', 'admin'), dashboardController.executeSystemActions);

router.get("/promo-codes", verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.renderPage);

router.get("/api/admin/promo-codes",          verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.getAll);
router.post("/api/admin/promo-codes",         verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.create);
router.put("/api/admin/promo-codes/:id",      verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.update);
router.delete("/api/admin/promo-codes/:id",   verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.remove);
router.patch("/api/admin/promo-codes/:id/toggle", verifyToken, authorize('superadmin', 'admin', 'manager'), promoController.toggle);

module.exports = router;

