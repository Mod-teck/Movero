'use strict';
const customerAuthService = require('../services/customerAuthService');
const logger = require('../config/logger');

// ── Page Renderers ──────────────────────────────────────────
const renderLogin = (req, res) => {
  if (req.session?.customerId) return res.redirect('/');
  res.render('public/login', {
    title: 'VERO — تسجيل الدخول',
    redirect: req.query.redirect || '/',
  });
};

const renderSignup = (req, res) => {
  if (req.session?.customerId) return res.redirect('/');
  res.render('public/signup', {
    title: 'VERO — إنشاء حساب',
    redirect: req.query.redirect || '/',
  });
};

// ── POST /api/customer/register ─────────────────────────────
const register = async (req, res, next) => {
  try {
    const { fullName, email, password, phone, phones, redirect } = req.body;
    const customer = await customerAuthService.register({
      fullName, email, password, phone, phones
    });

    const oldSessionId = req.session.id;

    await new Promise((resolve, reject) => {
      req.session.regenerate(err => err ? reject(err) : resolve());
    });

    const newSessionId = req.session.id;
    const OrderSession = require('../models/OrderSession');
    await OrderSession.updateOne({ sessionId: oldSessionId }, { $set: { sessionId: newSessionId } });

    req.session.customerId   = customer._id.toString();
    req.session.customerName = customer.fullName;
    
    const safeRedirect = getSafeRedirect(redirect);

    return res.status(201).json({
      success: true,
      message: 'تم إنشاء حساباك بنجاح! جاري تحويلك...',
      redirect: safeRedirect,
    });
  } catch (err) {
    if (err.code === 'EMAIL_EXISTS') {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: err.message,
      });
    }
    next(err);
  }
};

// ── POST /api/customer/login ────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password, redirect } = req.body;
    const customer = await customerAuthService.login({ email, password });

    const oldSessionId = req.session.id;

    await new Promise((resolve, reject) => {
      req.session.regenerate(err => err ? reject(err) : resolve());
    });

    const newSessionId = req.session.id;
    const OrderSession = require('../models/OrderSession');
    await OrderSession.updateOne({ sessionId: oldSessionId }, { $set: { sessionId: newSessionId } });

    req.session.customerId   = customer._id.toString();
    req.session.customerName = customer.fullName;

    const safeRedirect = getSafeRedirect(redirect);

    return res.json({
      success: true,
      message: 'تم تسجيل الدخول بنجاح!',
      redirect: safeRedirect,
    });
  } catch (err) {
    if (err.code === 'INVALID_CREDENTIALS') {
      return res.status(401).json({ success: false, message: err.message });
    }
    next(err);
  }
};

// ── GET /logout ─────────────────────────────────────────────
const logout = (req, res) => {
  req.session.destroy(err => {
    if (err) logger.error('Session destroy failed', { error: err.message });
    res.clearCookie('vero.sid');
    res.clearCookie('__Host-vero.sid');
    res.redirect('/');
  });
};

// ── Helper: Open Redirect Protection ───────────────────────
const getSafeRedirect = (url) => {
  if (!url) return '/';
  try {
    const decoded = decodeURIComponent(url);
    if (decoded.startsWith('/') && !decoded.startsWith('//')) {
      return decoded;
    }
  } catch (_) { /* ignore */ }
  return '/';
};

module.exports = { renderLogin, renderSignup, register, login, logout };
