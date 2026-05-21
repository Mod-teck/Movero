const Admin = require('../models/Admin');

function checkPermission(requiredPermission) {
  return async (req, res, next) => {
    try {
      if (!req.admin || !req.admin.id) {
        if (req.path.startsWith('/api/')) {
          return res.status(401).json({ success: false, message: 'غير مصرح به.' });
        }
        return res.redirect('/dash-bord');
      }

      if (req.admin.role === 'superadmin') return next();

      const admin = await Admin.findById(req.admin.id).lean();
      if (!admin || !admin.isActive) {
        res.clearCookie('token', {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
        });
        if (req.path.startsWith('/api/')) {
          return res.status(403).json({ success: false, message: 'تم تعطيل الحساب.' });
        }
        return res.redirect('/dash-bord');
      }

      if (requiredPermission && !admin.permissions[requiredPermission]) {
        if (req.path.startsWith('/api/')) {
          return res.status(403).json({ success: false, message: 'ليس لديك صلاحية لهذا الإجراء.' });
        }
        return res.status(403).render('error', {
          title: 'غير مصرح',
          statusCode: 403,
          message: 'ليس لديك صلاحية للوصول إلى هذه الصفحة.',
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { checkPermission };
