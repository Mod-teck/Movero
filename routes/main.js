'use strict';

const express = require('express');
const router = express.Router();
const { optionalCustomerAuth } = require('../middleware/customerAuth');

/**
 * Main Public Routes
 * Mounted at / in server.js
 */

// Landing page
router.get('/', optionalCustomerAuth, (req, res) => {
  res.render('customer/landing', {
    title: 'VERO — الصفحة الرئيسية',
    description: 'تسوق أفضل المنتجات مع VERO',
    customer: req.customer || null
  });
});

module.exports = router;
