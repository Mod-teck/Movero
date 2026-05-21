'use strict';

const ROLE_HIERARCHY = {
  superadmin: 4,
  admin: 3,
  manager: 2,
  employee: 1,
};

const ROLE_LABELS = {
  superadmin: 'Super Admin',
  admin: 'Admin',
  manager: 'مدير',
  employee: 'موظف',
};

const canAccess = (requiredLevel, userRole) => {
  const userLevel = ROLE_HIERARCHY[userRole] || 0;
  return userLevel >= requiredLevel;
};

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.admin || !req.admin.role) {
      if (req.path.startsWith('/api/')) {
        return res.status(403).json({ success: false, message: 'غير مصرح به.' });
      }
      return res.redirect('/dash-bord');
    }

    if (allowedRoles.length === 0) {
      return next();
    }

    if (!allowedRoles.includes(req.admin.role)) {
      if (req.path.startsWith('/api/')) {
        return res.status(403).json({ success: false, message: 'صلاحيات غير كافية.' });
      }
      return res.status(403).render('error', {
        title: 'صلاحيات غير كافية',
        statusCode: 403,
        message: 'ليس لديك صلاحية للوصول إلى هذه الصفحة.',
      });
    }

    next();
  };
};

module.exports = { authorize, canAccess, ROLE_HIERARCHY, ROLE_LABELS };
