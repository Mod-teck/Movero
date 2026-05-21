'use strict';

const express = require('express');
const router = express.Router();
const publicController = require('../controllers/publicController');

router.get('/', (req, res) => res.redirect('/order/products'));
router.get('/products', publicController.renderProductsPage);
router.get('/payment', publicController.renderPaymentPage);
router.get('/confirm', publicController.renderConfirmPage);

module.exports = router;
