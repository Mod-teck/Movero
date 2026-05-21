'use strict';
const Customer      = require('../models/Customer');
const CustomerOrder = require('../models/CustomerOrder');
const AppError      = require('../utils/AppError');
const logger        = require('../config/logger');
const mongoose      = require('mongoose');

// ── GET /account ────────────────────────────────────────
const renderAccount = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.session.customerId).lean();
    if (!customer) {
      req.session.destroy(() => {});
      return res.redirect('/login');
    }
    res.render('customer/account/index', {
      title: 'VERO — حسابي',
      customer,
      addAddressMode: req.query.addAddress === '1',
    });
  } catch (err) { next(err); }
};

// ── POST /account/addresses ─────────────────────────────
const addAddress = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.session.customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'الحساب غير موجود.' });

    if (customer.addresses.length >= 10) {
      return res.status(400).json({
        success: false, message: 'لا يمكن إضافة أكثر من 10 عناوين.',
      });
    }

    const { label, governorate, area, detailedAddress,
            buildingName, floorNumber, apartmentNumber, landmark } = req.body;

    const isDefault = customer.addresses.length === 0;

    customer.addresses.push({
      label, governorate, area, detailedAddress,
      buildingName, floorNumber, apartmentNumber,
      landmark: landmark || null, isDefault,
    });

    await customer.save();
    logger.info('Address added', { customerId: customer._id });

    const newAddress = customer.addresses[customer.addresses.length - 1];
    return res.status(201).json({
      success: true,
      message: 'تم إضافة العنوان بنجاح!',
      address: newAddress,
    });
  } catch (err) { next(err); }
};

// ── DELETE /account/addresses/:addressId ────────────────
const deleteAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({ success: false, message: 'معرّف العنوان غير صحيح.' });
    }

    const customer = await Customer.findById(req.session.customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'الحساب غير موجود.' });

    const idx = customer.addresses.findIndex(a => a._id.toString() === addressId);
    if (idx === -1) return res.status(404).json({ success: false, message: 'العنوان غير موجود.' });

    const wasDefault = customer.addresses[idx].isDefault;
    customer.addresses.splice(idx, 1);

    if (wasDefault && customer.addresses.length > 0) {
      customer.addresses[0].isDefault = true;
    }

    await customer.save();
    return res.json({ success: true, message: 'تم حذف العنوان.' });
  } catch (err) { next(err); }
};

// ── PATCH /account/addresses/:addressId/default ─────────
const setDefaultAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({ success: false, message: 'معرّف العنوان غير صحيح.' });
    }

    const customer = await Customer.findById(req.session.customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'الحساب غير موجود.' });

    await customer.setDefaultAddress(addressId);
    return res.json({ success: true, message: 'تم تعيين العنوان الافتراضي.' });
  } catch (err) { next(err); }
};

// ── PUT /account/profile ─────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { email, phones, fullName } = req.body;
    const customer = await Customer.findById(req.session.customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'الحساب غير موجود' });

    if (fullName) customer.fullName = fullName;

    if (email) {
      const existing = await Customer.findOne({ email, _id: { $ne: customer._id } }).lean();
      if (existing) return res.status(409).json({ success: false, message: 'البريد الإلكتروني مستخدم بالفعل' });
      customer.email = email;
    }

    if (phones && phones.length > 0) {
      if (!phones.some(p => p.isPrimary)) phones[0].isPrimary = true;
      customer.phones = phones;
      customer.phone = phones.find(p => p.isPrimary)?.number || phones[0].number;
    }

    await customer.save();
    return res.json({ success: true, message: 'تم تحديث الملف الشخصي بنجاح', customer });
  } catch (err) { next(err); }
};

// ── PUT /account/password ────────────────────────────────
const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const customer = await Customer.findById(req.session.customerId).select('+password');
    if (!customer) return res.status(404).json({ success: false, message: 'الحساب غير موجود' });

    const match = await require('bcrypt').compare(currentPassword, customer.password);
    if (!match) return res.status(401).json({ success: false, message: 'كلمة المرور الحالية غير صحيحة' });

    customer.password = newPassword; // will be hashed by pre-save hook
    await customer.save();
    return res.json({ success: true, message: 'تم تحديث كلمة المرور بنجاح' });
  } catch (err) { next(err); }
};

// ── GET /account/orders ─────────────────────────────────
const renderOrders = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.session.customerId)
      .select('phone fullName').lean();
    if (!customer) return res.redirect('/login');

    const orders = await CustomerOrder.find({
      'customer.primaryPhone': customer.phone
    })
    .select('orderCode status items pricing createdAt payment shipping')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

    res.render('customer/account/orders', {
      title: 'VERO — طلباتي',
      orders,
      customer,
    });
  } catch (err) { next(err); }
};

// ── GET /account/orders/:orderCode ──────────────────────
const renderOrderDetail = async (req, res, next) => {
  try {
    const { orderCode } = req.params;

    if (!/^ORD-\d{8}-\d+$/.test(orderCode)) {
      return res.status(400).render('error', {
        title: 'طلب غير صحيح', statusCode: 400,
        message: 'رمز الطلب غير صحيح.',
      });
    }

    const customer = await Customer.findById(req.session.customerId)
      .select('phone').lean();
    if (!customer) return res.redirect('/login');

    const order = await CustomerOrder.findOne({
      orderCode,
      'customer.primaryPhone': customer.phone,
    })
    .select('-items.costPrice -payment.paymentProofPath')
    .lean();

    if (!order) {
      return res.status(404).render('error', {
        title: 'الطلب غير موجود', statusCode: 404,
        message: 'لم يتم العثور على هذا الطلب في حسابك.',
      });
    }

    res.render('customer/account/order-detail', {
      title: `VERO — طلب ${orderCode}`,
      order,
    });
  } catch (err) { next(err); }
};

module.exports = {
  renderAccount, addAddress, deleteAddress,
  setDefaultAddress, renderOrders, renderOrderDetail,
  updateProfile, updatePassword
};
