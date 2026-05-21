'use strict';

/**
 * requireCustomer — يحمي الـ routes المطلوب فيها تسجيل دخول.
 * - API routes: ترجع JSON 401
 * - Page routes: redirect لـ /login مع حفظ الـ redirect URL
 */
const requireCustomer = (req, res, next) => {
  if (req.session?.customerId) return next();

  if (req.path.startsWith('/api/')) {
    return res.status(401).json({
      success: false,
      message: 'يجب تسجيل الدخول أولاً.',
      redirect: '/login',
    });
  }
  const redirectTo = encodeURIComponent(req.originalUrl);
  return res.redirect(`/login?redirect=${redirectTo}`);
};

/**
 * attachCustomer — يُضيف بيانات العميل لـ res.locals على كل الـ requests.
 * يُستخدم في الـ header/navbar بدون DB call لكل request.
 * البيانات المخزّنة في Session محدودة (id + name فقط).
 */
const attachCustomer = (req, res, next) => {
  if (req.session?.customerId) {
    res.locals.customerName = req.session.customerName;
    res.locals.customer = {
      id:       req.session.customerId,
      fullName: req.session.customerName,
    };
  } else {
    res.locals.customerName = null;
    res.locals.customer = null;
  }
  next();
};

module.exports = { requireCustomer, attachCustomer };
