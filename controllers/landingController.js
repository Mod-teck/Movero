'use strict';
const landingService = require('../services/landingService');
const logger = require('../config/logger');

/**
 * GET /
 * يخدم landing page مختلفة بناءً على req.session.customerId
 */
const renderLanding = async (req, res, next) => {
  try {
    const landingData = await landingService.getLandingData();

    const isLoggedIn = Boolean(req.session?.customerId);
    const view = 'public/landing';
    const customerName = isLoggedIn ? req.session.customerName : null;

    res.render(view, {
      title: 'VERO — أزياء وستايل',
      description: 'اكتشف أحدث صيحات الموضة واطلب منتجاتك بسهولة',
      bestSellers: landingData.bestSellers,
      latestProducts: landingData.latestProducts,
      landingSections: landingData.landingSections,
      landingContent: landingData.landingContent,
      sectionBackgrounds: landingData.sectionBackgrounds,
      contact: landingData.contact,
      customerName,
      nonce: res.locals.nonce || '',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { renderLanding };
