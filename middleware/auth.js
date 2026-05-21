const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

const verifyToken = (req, res, next) => {
  let token = null;

  if (req.cookies) {
    token = req.cookies.token;
  }

  if (!token) {
    if (!req.path.startsWith('/api/')) {
      return res.redirect('/dash-bord');
    }
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded;

    if (decoded._id) {
      Admin.findById(decoded._id).select('role permissions isActive username email').lean()
        .then(admin => {
          if (admin) {
            req.admin.role = admin.role;
            req.admin.permissions = admin.permissions;
            req.admin.email = admin.email;
            req.admin.isActive = admin.isActive;
          }
        })
        .catch(() => {});
    }

    next();
  } catch (error) {
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    if (!req.path.startsWith('/api/')) {
      return res.redirect('/dash-bord');
    }

    const message =
      error.name === 'TokenExpiredError'
        ? 'Token has expired. Please log in again.'
        : 'Invalid authentication token.';

    return res.status(401).json({
      success: false,
      message,
    });
  }
};

const redirectIfLoggedIn = (req, res, next) => {
  if (req.cookies && req.cookies.token) {
    try {
      jwt.verify(req.cookies.token, process.env.JWT_SECRET);
      return res.redirect('/dashboard');
    } catch (error) {
      return next();
    }
  }
  next();
};

module.exports = { verifyToken, redirectIfLoggedIn };
