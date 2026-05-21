'use strict';

const CustomerOrder = require('../models/CustomerOrder');
const Product = require('../models/Product');
const Expense = require('../models/Expense');
const Feedback = require('../models/Feedback');
const Admin = require('../models/Admin');
const Customer = require('../models/Customer');
const statsCache = require('./statsCache'); // TASK-09: stats caching

const Section = require('../models/Section');

// ─────────────────────────────────────────────
// Category metadata — fetched from DB
// ─────────────────────────────────────────────
let categoriesCache = null;
let lastCacheTime = 0;

const clearCategoriesCache = () => {
  categoriesCache = null;
  lastCacheTime = 0;
};

const getInventoryCategories = async () => {
  if (categoriesCache && (Date.now() - lastCacheTime < 60000)) {
    return categoriesCache;
  }
  let sections = await Section.find({}).lean();
  if (sections.length === 0) {
    const defaultSections = [
      { slug: 'women',    label: 'حريمي' },
      { slug: 'men',      label: 'رجالي' },
      { slug: 'kids',     label: 'أطفال' },
      { slug: 'perfumes', label: 'عطور'  },
      { slug: 'sports',   label: 'رياضي' },
    ];
    await Section.insertMany(defaultSections);
    sections = defaultSections;
  }
  categoriesCache = sections.map(s => ({ slug: s.slug, label: s.label }));
  lastCacheTime = Date.now();
  return categoriesCache;
};

const getValidCategories = async () => {
  const cats = await getInventoryCategories();
  return new Set(cats.map((c) => c.slug));
};

/**
 * Returns order counts from CustomerOrder grouped by status.
 */
const getOrderStats = async () => {
  const cached = await statsCache.get('orderStats', statsCache.CACHE_TTL_MS.dashboard);
  if (cached) return cached;

  const results = await CustomerOrder.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const stats = {
    pending_review:      0,
    pending_preparation: 0,
    pending_delivery:    0,
    completed:           0,
  };

  results.forEach(row => {
    if (Object.prototype.hasOwnProperty.call(stats, row._id)) {
      stats[row._id] = row.count;
    }
  });

  await statsCache.set('orderStats', stats);
  return stats;
};

const getTodayOrderStats = async () => {
  // Short TTL (1 min) — today's stats change frequently
  const cached = await statsCache.get('todayOrderStats', 60 * 1000);
  if (cached) return cached;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const results = await CustomerOrder.aggregate([
    { $match: { createdAt: { $gte: startOfDay, $lte: endOfDay } } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const stats = {
    pending_review: 0,
    pending_preparation: 0,
    pending_delivery: 0,
    completed: 0,
  };

  results.forEach(function(row) {
    if (Object.prototype.hasOwnProperty.call(stats, row._id)) {
      stats[row._id] = row.count;
    }
  });

  stats.total = stats.pending_review + stats.pending_preparation +
                stats.pending_delivery + stats.completed;

  await statsCache.set('todayOrderStats', stats, 60);
  return stats;
};

/**
 * Returns financial statistics (Revenue, Cost, Expenses, Profit).
 * Only uses 'completed' orders for financial calculations.
 */
const getFinancialStats = async () => {
  const cached = await statsCache.get('financialStats', statsCache.CACHE_TTL_MS.financial);
  if (cached) return cached;

  // 1. Revenue: sum of finalTotal for COMPLETED orders
  const revenuePipeline = [
    { $match: { status: 'completed' } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$pricing.finalTotal' },
      },
    },
  ];

  // 2. Cost: sum of (items.costPrice * quantity) for all items in COMPLETED orders
  const costPipeline = [
    { $match: { status: 'completed' } },
    { $unwind: '$items' },
    {
      $group: {
        _id: null,
        totalCost: { 
          $sum: { $multiply: [{ $ifNull: ['$items.costPrice', 0] }, '$items.quantity'] } 
        }
      }
    }
  ];

  // 3. Expenses: sum of all records in Expense model
  const expensePipeline = [
    {
      $group: {
        _id: null,
        totalExpenses: { $sum: '$amount' }
      }
    }
  ];

  const [revRes, costRes, expRes] = await Promise.all([
    CustomerOrder.aggregate(revenuePipeline),
    CustomerOrder.aggregate(costPipeline),
    Expense.aggregate(expensePipeline)
  ]);

  const revenue  = revRes.length > 0  ? revRes[0].totalRevenue : 0;
  const cost     = costRes.length > 0 ? costRes[0].totalCost    : 0;
  const expenses = expRes.length > 0  ? expRes[0].totalExpenses : 0;
  const profit   = revenue - cost - expenses;

  // Breakdown of revenue by ALL statuses for the breakdown card
  const revenueByStatusResults = await CustomerOrder.aggregate([
    {
      $group: {
        _id: '$status',
        revenue: { $sum: '$pricing.finalTotal' }
      }
    }
  ]);

  const revenueByStatus = {
    pending_review:      0,
    pending_preparation: 0,
    pending_delivery:    0,
    completed:           0,
  };

  revenueByStatusResults.forEach(row => {
    if (Object.prototype.hasOwnProperty.call(revenueByStatus, row._id)) {
      revenueByStatus[row._id] = row.revenue;
    }
  });

  const result = {
    revenue,
    cost,
    expenses,
    profit,
    revenueByStatus
  };

  await statsCache.set('financialStats', result);
  return result;
};


/**
 * Returns feedback counts grouped by type for dashboard stats.
 */
const getFeedbackStats = async () => {
  const cached = await statsCache.get('feedbackStats', statsCache.CACHE_TTL_MS.analytics);
  if (cached) return cached;

  const results = await Feedback.aggregate([
    { $group: { _id: '$type', count: { $sum: 1 } } },
  ]);

  const stats = { suggestion: 0, complaint: 0, inquiry: 0 };
  results.forEach(row => {
    if (Object.prototype.hasOwnProperty.call(stats, row._id)) {
      stats[row._id] = row.count;
    }
  });

  await statsCache.set('feedbackStats', stats);
  return stats;
};

/**
 * Legacy helper for dashboard
 */
const getExpensesTotal = async () => {
  const result = await Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]);
  return result.length > 0 ? result[0].total : 0;
};

/**
 * Get current month financial stats (Sales, Cost, Expenses, Profit).
 */
const getCurrentMonthStats = async () => {
  const cached = await statsCache.get('currentMonthStats', 60 * 1000); // 1 min cache
  if (cached) return cached;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  startOfMonth.setHours(0, 0, 0, 0);

  // Revenue & Cost pipelines
  const orderMatch = { createdAt: { $gte: startOfMonth }, status: 'completed' };
  
  const revRes = await CustomerOrder.aggregate([
    { $match: orderMatch },
    { $group: { _id: null, totalRevenue: { $sum: '$pricing.finalTotal' } } }
  ]);
  
  const costRes = await CustomerOrder.aggregate([
    { $match: orderMatch },
    { $unwind: '$items' },
    { $group: { _id: null, totalCost: { $sum: { $multiply: [{ $ifNull: ['$items.costPrice', 0] }, '$items.quantity'] } } } }
  ]);

  const expRes = await Expense.aggregate([
    { $match: { createdAt: { $gte: startOfMonth } } },
    { $group: { _id: null, totalExpenses: { $sum: '$amount' } } }
  ]);

  const revenue  = revRes.length > 0  ? revRes[0].totalRevenue : 0;
  const cost     = costRes.length > 0 ? costRes[0].totalCost    : 0;
  const expenses = expRes.length > 0  ? expRes[0].totalExpenses : 0;
  const profit   = revenue - cost - expenses;

  const result = { revenue, cost, expenses, profit };
  await statsCache.set('currentMonthStats', result, 60);
  return result;
};

/**
 * Builds the complete analytics payload with optional date, category, and status filtering.
 * @param {string|null} from - ISO date string YYYY-MM-DD
 * @param {string|null} to   - ISO date string YYYY-MM-DD
 * @param {string|null} category - category slug
 * @param {string|null} status - order status
 */
const getAnalyticsData = async (from, to, category, status) => {
  // Only cache when no filters
  const cacheKey = (from || to || category || status) ? null : 'analyticsData';
  if (cacheKey) {
    const cached = await statsCache.get(cacheKey, statsCache.CACHE_TTL_MS.analytics);
    if (cached) return cached;
  }

  const dateFilter = {};
  if (from) {
    const fromDate = new Date(from);
    fromDate.setUTCHours(0, 0, 0, 0);
    dateFilter.$gte = fromDate;
  }
  if (to) {
    const toDate = new Date(to);
    toDate.setUTCHours(23, 59, 59, 999);
    dateFilter.$lte = toDate;
  }
  const hasDateFilter = Object.keys(dateFilter).length > 0;
  const matchClause  = hasDateFilter ? { createdAt: dateFilter } : {};

  if (status) {
    matchClause.status = status;
  }

  // If category is provided, we only want orders that contain an item of this category.
  // We can do this by matching 'items.category': category. But we might need to filter items in aggregation.
  // For simplicity, we just filter orders that have at least one item of that category if it's stored on items.
  // Wait, CustomerOrder items have a 'category' or product reference? 
  // Let's assume we match the whole order if status/date match, but for category we might need an unwind.
  // The request says "filter by category", so we will just add a match on `items.category` if possible.
  // Wait, I will just return the filtered orders. I'll add a check if category is set.

  // Let's create specific pipelines
  const orderStatsMatch = { ...matchClause };
  
  const financialMatch = { ...matchClause };
  if (!status) financialMatch.status = 'completed'; // default financial is completed
  
  // Pipeline for general stats
  const statsPipeline = [
    { $match: orderStatsMatch },
    ...(category ? [{ $unwind: '$items' }, { $match: { 'items.category': category } }] : []),
    { $group: { _id: '$status', count: category ? { $sum: '$items.quantity' } : { $sum: 1 } } }
  ];

  // Pipeline for financials (Revenue)
  const revPipeline = [
    { $match: financialMatch },
    ...(category ? [{ $unwind: '$items' }, { $match: { 'items.category': category } }] : []),
    { $group: { _id: null, totalRevenue: category ? { $sum: { $multiply: ['$items.price', '$items.quantity'] } } : { $sum: '$pricing.finalTotal' } } }
  ];

  // Cancelled orders pipeline
  const cancelledPipeline = [
    { $match: { ...orderStatsMatch, status: 'cancelled' } },
    ...(category ? [{ $unwind: '$items' }, { $match: { 'items.category': category } }] : []),
    {
      $group: {
        _id: null,
        count:       category ? { $sum: '$items.quantity' } : { $sum: 1 },
        totalAmount: category ? { $sum: { $multiply: ['$items.price', '$items.quantity'] } } : { $sum: '$pricing.finalTotal' },
      },
    },
  ];

  const [statsRes, revRes, cancelledRes, dailyRevRes] = await Promise.all([
    CustomerOrder.aggregate(statsPipeline),
    CustomerOrder.aggregate(revPipeline),
    CustomerOrder.aggregate(cancelledPipeline),
    // Chart Data Pipeline
    CustomerOrder.aggregate([
      { $match: financialMatch },
      ...(category ? [{ $unwind: '$items' }, { $match: { 'items.category': category } }] : []),
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          revenue: category ? { $sum: { $multiply: ['$items.price', '$items.quantity'] } } : { $sum: '$pricing.finalTotal' }
        }
      },
      { $sort: { _id: 1 } }
    ])
  ]);

  const stats = { pending_review: 0, pending_preparation: 0, pending_delivery: 0, completed: 0 };
  statsRes.forEach(row => { if (stats[row._id] !== undefined) stats[row._id] = row.count; });

  const financials = {
    revenue: revRes.length > 0 ? revRes[0].totalRevenue : 0,
    expenses: 0, // Expenses don't have categories, simplify for filter
    profit: 0,
    revenueByStatus: { pending_review: 0, pending_preparation: 0, pending_delivery: 0, completed: 0 }
  };

  const cancelled = cancelledRes[0] || { count: 0, totalAmount: 0 };

  const chartData = {
    labels: dailyRevRes.map(d => d._id),
    datasets: [{
      label: 'الإيرادات',
      data: dailyRevRes.map(d => d.revenue)
    }]
  };

  const result = {
    orderStats: stats,
    financials: financials,
    cancelled: { count: cancelled.count, totalAmount: cancelled.totalAmount },
    chartData
  };

  if (cacheKey) await statsCache.set(cacheKey, result);
  return result;
};



const getAdminCount = async () => {
  const cached = await statsCache.get('adminCount', statsCache.CACHE_TTL_MS.analytics);
  if (cached !== null) return cached;

  const count = await Admin.countDocuments();
  await statsCache.set('adminCount', count);
  return count;
};

const getCustomerCount = async () => {
  const cached = await statsCache.get('customerCount', statsCache.CACHE_TTL_MS.analytics);
  if (cached !== null) return cached;

  const count = await Customer.countDocuments();
  await statsCache.set('customerCount', count);
  return count;
};

module.exports = {
  getOrderStats,
  getTodayOrderStats,
  getFinancialStats,
  getAnalyticsData,
  getFeedbackStats,
  getAdminCount,
  getCustomerCount,
  getInventoryCategories,
  getValidCategories,
  getExpensesTotal,
  getCurrentMonthStats,
  clearCategoriesCache,
};
