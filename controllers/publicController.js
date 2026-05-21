'use strict';

const { requireCustomer } = require('../middleware/customerAuth');

const Customer = require('../models/Customer');

exports.renderProductsPage = async (req, res, next) => {
  try {
    let customer = null;
    if (req.session?.customerId) {
      customer = await Customer.findById(req.session.customerId).select('addresses').lean();
    }

    const dashboardService = require('../services/dashboardService');
    const sections = await dashboardService.getInventoryCategories();

    res.render('customer/products', {
      title: 'المنتجات - VERO',
      csrfToken: req.csrfToken ? req.csrfToken() : '',
      sessionId: req.session.id,
      nonce: req.nonce,
      customer,
      sections,
    });
  } catch (err) { next(err); }
};

exports.renderPaymentPage = [
  requireCustomer,
  async (req, res, next) => {
    try {
      const settingsService = require('../services/settingsService');
      const paymentMethods = await settingsService.getActivePaymentMethods();

      res.render('customer/payment', {
        title: 'الدفع - VERO',
        csrfToken: req.csrfToken ? req.csrfToken() : '',
        sessionId: req.session.id,
        nonce: req.nonce,
        paymentMethods,
      });
    } catch (err) {
      next(err);
    }
  }
];

exports.renderConfirmPage = (req, res) => {
  res.render('customer/confirmation', {
    title: 'تأكيد الطلب - VERO',
    csrfToken: req.csrfToken ? req.csrfToken() : '',
    sessionId: req.session.id,
    nonce: req.nonce,
  });
};
