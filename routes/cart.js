'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/cartController');
const { verifyCustomerToken } = require('../middleware/customerAuth');
const validate = require('../validators/validate');
const { cartAddSchema, cartUpdateSchema, cartRemoveSchema } = require('../validators/customerSchemas');
const { writeLimiter } = require('../middleware/rateLimiters');

// All routes require authentication
router.use(verifyCustomerToken);

router.get('/', ctrl.getCart);
router.post('/add', writeLimiter, validate(cartAddSchema), ctrl.addToCart);
router.put('/update', writeLimiter, validate(cartUpdateSchema), ctrl.updateCartItem);
router.delete('/remove', writeLimiter, validate(cartRemoveSchema), ctrl.removeFromCart);
router.delete('/clear', writeLimiter, ctrl.clearCart);

module.exports = router;
