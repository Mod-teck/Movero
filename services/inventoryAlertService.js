'use strict';

const Product = require('../models/Product');
const logger = require('../config/logger');
const statsCache = require('./statsCache');

const LOW_STOCK_THRESHOLD = 3;
const CACHE_KEY = 'lowStock';

const getCachedLowStockProducts = async () => {
  const cached = await statsCache.get(CACHE_KEY, statsCache.CACHE_TTL_MS.lowStock);
  if (cached) return cached;

  try {
    const items = await Product.find({
      $or: [
        { 'sizes.quantity': { $lte: LOW_STOCK_THRESHOLD, $gt: 0 } },
        { 'sizes.quantity': 0 },
      ],
    })
      .select('name sizes')
      .lean();

    const enriched = items.map((p) => {
      const lowStock = p.sizes.filter((s) => s.quantity <= LOW_STOCK_THRESHOLD && s.quantity > 0);
      const outOfStock = p.sizes.filter((s) => s.quantity === 0);
      return { ...p, lowStockSizes: lowStock, outOfStockSizes: outOfStock };
    });

    const filtered = enriched.filter((p) => p.lowStockSizes.length > 0 || p.outOfStockSizes.length > 0);

    await statsCache.set(CACHE_KEY, filtered);
    logger.info('inventoryAlertService: cache refreshed', { count: filtered.length });
    return filtered;
  } catch (err) {
    logger.error('inventoryAlertService: failed to fetch low-stock products', { error: err.message });
    const stale = await statsCache.get(CACHE_KEY, Infinity);
    return stale || [];
  }
};

const invalidateCache = () => statsCache.invalidate(CACHE_KEY);

module.exports = { getCachedLowStockProducts, invalidateCache };
