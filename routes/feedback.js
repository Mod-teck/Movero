'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/feedbackController');
const { requireCustomer } = require('../middleware/customerAuth');
const { verifyToken } = require('../middleware/auth');
const validate = require('../validators/validate');
const { feedbackSchema } = require('../validators/customerSchemas');
const { feedbackResponseSchema, feedbackStatusSchema } = require('../validators/schemas');
const { writeLimiter } = require('../middleware/rateLimiters');

router.post('/api/customer/feedback', writeLimiter, validate(feedbackSchema), ctrl.submitFeedback);

router.get('/', requireCustomer, ctrl.getCustomerFeedback);

router.get('/dashboard/feedback', verifyToken, ctrl.adminListFeedback);

router.get('/dashboard/feedback/:id', verifyToken, ctrl.adminViewFeedback);

router.post('/dashboard/feedback/:id/mark-read', verifyToken, ctrl.adminMarkRead);

router.post('/dashboard/feedback/:id/respond', verifyToken, validate(feedbackResponseSchema), ctrl.adminRespond);

router.post('/dashboard/feedback/:id/status', verifyToken, validate(feedbackStatusSchema), ctrl.adminUpdateStatus);

router.post('/dashboard/feedback/:id/note', verifyToken, ctrl.adminAddNote);

router.get('/api/admin/feedback/unread-count', verifyToken, ctrl.adminUnreadCount);

module.exports = router;
