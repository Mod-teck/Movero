'use strict';

const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');

/**
 * Request logger middleware.
 *
 * Attaches a unique requestId to every request and logs
 * method / path / status / duration on response finish.
 */
const requestLogger = (req, res, next) => {
  // Use the standardized req.id provided by the requestId middleware
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const data = {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
    };

    if (res.statusCode >= 500) {
      logger.error('Request failed', data);
    } else if (res.statusCode >= 400) {
      // Prevent noisy warnings for common harmless browser requests
      const isNoisy404 = res.statusCode === 404 && 
        (req.originalUrl.startsWith('/.well-known/') || req.originalUrl === '/favicon.ico');
        
      if (!isNoisy404) {
        logger.warn('Request error', data);
      }
    } else {
      // Prevent noisy info logs for same harmless requests
      const isNoisy = req.originalUrl.startsWith('/.well-known/') || req.originalUrl === '/favicon.ico';
      if (!isNoisy) {
        logger.info('Request OK', data);
      }
    }
  });

  next();
};

module.exports = { requestLogger };
