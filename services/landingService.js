'use strict';
const Product       = require('../models/Product');
const CustomerOrder = require('../models/CustomerOrder');
const logger        = require('../config/logger');

const CATEGORIES = ['women', 'men', 'kids', 'perfumes', 'sports'];
const CATEGORY_LABELS = {
  women: 'حريمي', men: 'رجالي', kids: 'أطفال',
  perfumes: 'عطور', sports: 'رياضي',
};

let _bestSellersCache = null;
let _bestSellersCacheAt = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const getBestSellerPerCategory = async () => {
  if (_bestSellersCache && Date.now() - _bestSellersCacheAt < CACHE_TTL) {
    return _bestSellersCache;
  }

  const salesAgg = await CustomerOrder.aggregate([
    { $match: { status: { $nin: ['cancelled'] } } },
    { $unwind: '$items' },
    { $group: {
        _id: '$items.productId',
        totalSold: { $sum: '$items.quantity' },
    }},
  ]);
  const salesMap = new Map(salesAgg.map(s => [s._id.toString(), s.totalSold]));

  const results = [];
  for (const cat of CATEGORIES) {
    const products = await Product.find({
      category: cat,
      isVisible: true,
      'sizes.quantity': { $gt: 0 },
    })
    .select('name category sizes price discount images createdAt')
    .lean();

    if (!products.length) continue;

    products.sort((a, b) => {
      const aSales = salesMap.get(a._id.toString()) || 0;
      const bSales = salesMap.get(b._id.toString()) || 0;
      return bSales - aSales;  // no createdAt tiebreaker
    });

    // Only include if the top product has actual sales
    const topProduct = products.find(p => (salesMap.get(p._id.toString()) || 0) > 0);
    if (!topProduct) continue;  // skip category if no real sales

    results.push({
      category: cat,
      label: CATEGORY_LABELS[cat],
      product: topProduct,
      totalSold: salesMap.get(topProduct._id.toString()) || 0,
    });
  }

  _bestSellersCache = results;
  _bestSellersCacheAt = Date.now();
  return results;
};

const getLandingData = async () => {
  const settingsService = require('./settingsService');
  const [bestSellers, latestProducts, settings] = await Promise.all([
    getBestSellerPerCategory(),
    getLatestProducts(),
    settingsService.getSettings()
  ]);

  return {
    bestSellers,
    latestProducts,
    landingSections: settings.landingSections || {},
    landingContent: settings.landingContent || {},
    sectionBackgrounds: settings.sectionBackgrounds || {},
    contact: settings.contact || {},
  };
};

const getLatestProducts = async (limit = 8) => {
  return Product.find({ isVisible: true, 'sizes.quantity': { $gt: 0 } })
    .select('name category sizes price discount images createdAt')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
};

const invalidateBestSellersCache = () => {
  _bestSellersCache  = null;
  _bestSellersCacheAt = 0;
};

module.exports = { getBestSellerPerCategory, getLatestProducts, invalidateBestSellersCache, getLandingData };
