'use strict';

/**
 * Pagination Utility
 *
 * Provides reusable, safe pagination helpers for all list endpoints.
 * Input sanitization prevents negative pages, excessive limits,
 * and NaN injection.
 *
 * @example
 *   const { paginate, paginatedResponse } = require('../utils/paginate');
 *   const { skip, limit, page } = paginate(req.query);
 *   const [data, total] = await Promise.all([
 *     Model.find(filter).skip(skip).limit(limit).lean(),
 *     Model.countDocuments(filter),
 *   ]);
 *   return res.json(paginatedResponse(data, total, { page, limit }));
 */

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Parse and sanitize pagination parameters from a query object.
 *
 * @param {object} query - Express req.query (or any { page, limit } object)
 * @param {object} [options]
 * @param {number} [options.defaultLimit=20] - Default items per page
 * @param {number} [options.maxLimit=100]    - Hard ceiling on items per page
 * @returns {{ skip: number, limit: number, page: number }}
 */
const paginate = (query = {}, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(
    Math.max(1, parseInt(query.limit, 10) || defaultLimit),
    maxLimit,
  );
  const skip = (page - 1) * limit;

  return { skip, limit, page };
};

/**
 * Build a standardized paginated response envelope.
 *
 * @param {Array} data     - The page of results
 * @param {number} total   - Total matching documents (from countDocuments)
 * @param {object} params  - { page, limit } from paginate()
 * @returns {object} Standardized response with pagination metadata
 */
const paginatedResponse = (data, total, { page, limit }) => ({
  success: true,
  data,
  pagination: {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit) || 1,
    hasNext: page * limit < total,
    hasPrev: page > 1,
  },
});

module.exports = { paginate, paginatedResponse, DEFAULT_LIMIT, MAX_LIMIT };
