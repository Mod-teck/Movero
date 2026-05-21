'use strict';

const express = require('express');
const multer  = require('multer');

const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { uploadItem } = require('../middleware/upload');
const { expenseSchema } = require('../validators/schemas');
const validate = require('../validators/validate');
const analyticsController = require('../controllers/analyticsController');

// Multer error handler for invoice upload
const handleInvoiceUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    req.flashError = err.code === 'LIMIT_FILE_SIZE'
      ? 'حجم الصورة يجب أن يكون أقل من 1 ميجابايت'
      : 'خطأ في رفع الملف';
    return next();
  }
  if (err && err.message === 'Only image files are allowed!') {
    req.flashError = 'يجب أن يكون الملف المرفوع صورة';
    return next();
  }
  next(err);
};

/**
 * @route   GET /analytics
 * @desc    Analytics page — detailed sales, expenses, and profit breakdown
 * @access  Private
 */
router.get('/analytics', verifyToken, authorize('superadmin', 'admin', 'manager'), analyticsController.getAnalytics);

router.get('/analytics/expenses', verifyToken, authorize('superadmin', 'admin', 'manager'), analyticsController.getExpensesList);

router.get('/analytics/add-expense', verifyToken, authorize('superadmin', 'admin', 'manager'), analyticsController.getAddExpense);

router.post(
  '/analytics/add-expense',
  verifyToken,
  authorize('superadmin', 'admin', 'manager'),
  (req, res, next) => uploadItem.single('invoice')(req, res, (err) => handleInvoiceUploadError(err, req, res, next)),
  validate(expenseSchema),
  analyticsController.postAddExpense
);

// ── API Routes (as requested) ───────────────────────────────────

router.get('/api/admin/expenses', verifyToken, authorize('superadmin', 'admin', 'manager'), analyticsController.apiGetExpenses);

router.post('/api/admin/expenses', verifyToken, authorize('superadmin', 'admin', 'manager'), validate(expenseSchema), analyticsController.postAddExpense);

module.exports = router;
