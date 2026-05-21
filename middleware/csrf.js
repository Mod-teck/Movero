'use strict';

// تمت إزالة نظام حماية CSRF بناءً على طلبك

const conditionalCsrf = (req, res, next) => {
  return next();
};

const attachCsrfToken = (req, res, next) => {
  // نضع قيمة وهمية حتى لا تتعطل ملفات EJS التي تبحث عن csrfToken
  res.locals.csrfToken = 'csrf-disabled';
  next();
};

const csrfErrorHandler = (err, req, res, next) => {
  return next(err);
};

module.exports = { conditionalCsrf, attachCsrfToken, csrfErrorHandler };
