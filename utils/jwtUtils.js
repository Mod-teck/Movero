'use strict';

const jwt = require('jsonwebtoken');

/**
 * JWT utility functions for customer authentication.
 * Separate from admin JWT (admin uses authService.js).
 */

/**
 * Generate a JWT token for a customer.
 * @param {Object} payload - Data to encode in the token.
 * @param {string} payload.customerId - Customer's MongoDB _id.
 * @param {string} payload.email - Customer's email.
 * @returns {string} Signed JWT token.
 */
const generateToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.CUSTOMER_JWT_EXPIRES_IN || '7d',
  });
};

/**
 * Verify a JWT token.
 * @param {string} token - JWT token to verify.
 * @returns {Object} Decoded payload.
 * @throws {JsonWebTokenError|TokenExpiredError}
 */
const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

module.exports = { generateToken, verifyToken };
