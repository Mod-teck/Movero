'use strict';

const adminAccountService = require('../services/adminAccountService');

const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.admin) {
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'غير مصرح' });
      }
      return res.redirect('/dash-bord');
    }

    if (adminAccountService.canPerformAction(req.admin, permission)) {
      return next();
    }

    if (req.path.startsWith('/api/')) {
      return res.status(403).json({
        success: false,
        message: 'ليس لديك صلاحية للقيام بهذا الإجراء',
      });
    }

    return res.status(403).render('error', {
      title: 'صلاحية محدودة',
      statusCode: 403,
      message: 'ليس لديك صلاحية للوصول إلى هذه الصفحة',
    });
  };
};

const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.admin) {
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'غير مصرح' });
      }
      return res.redirect('/dash-bord');
    }

    if (req.admin.role === role || req.admin.role === 'superadmin') {
      return next();
    }

    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'غير مصرح' });
    }

    return res.status(403).render('error', {
      title: 'صلاحية محدودة',
      statusCode: 403,
      message: 'ليس لديك صلاحية للوصول إلى هذه الصفحة',
    });
  };
};

const requireSuperAdmin = (req, res, next) => {
  if (!req.admin) {
    return res.redirect('/dash-bord');
  }
  if (req.admin.role !== 'superadmin') {
    return res.status(403).render('error', {
      title: 'صلاحية محدودة',
      statusCode: 403,
      message: 'هذه الصفحة مخصصة للسوبر أدمن فقط',
    });
  }
  next();
};

const canManageUsers = requirePermission('canManageUsers');
const canViewFinancials = requirePermission('canViewFinancials');
const canReviewOrders = requirePermission('canReviewOrders');
const canUpdateOrderStatus = requirePermission('canUpdateOrderStatus');
const canCancelOrders = requirePermission('canCancelOrders');

module.exports = {
  requirePermission,
  requireRole,
  requireSuperAdmin,
  canManageUsers,
  canViewFinancials,
  canReviewOrders,
  canUpdateOrderStatus,
  canCancelOrders,
};
