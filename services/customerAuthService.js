'use strict';
const Customer = require('../models/Customer');
const AppError = require('../utils/AppError');
const logger   = require('../config/logger');

const register = async ({ fullName, email, password, phone, phones }) => {
  const exists = await Customer.findOne({ email: email.toLowerCase() })
    .select('_id').lean();

  if (exists) {
    throw new AppError(
      'هذا البريد الإلكتروني مرتبط بحساب موجود بالفعل.',
      409,
      'EMAIL_EXISTS'
    );
  }

  if (phone) {
    const phoneExists = await Customer.findOne({ phone }).select('_id').lean();
    if (phoneExists) {
      throw new AppError(
        'رقم الهاتف مستخدم بالفعل.',
        409,
        'PHONE_EXISTS'
      );
    }
  }

  if (phones) {
    for (const p of phones) {
      const phoneExists = await Customer.findOne({ 'phones.number': p.number }).select('_id').lean();
      if (phoneExists) {
        throw new AppError(
          `رقم الهاتف ${p.number} مستخدم بالفعل.`,
          409,
          'PHONE_EXISTS'
        );
      }
    }
  }

  const customerData = { fullName, email, password };

  if (phones && phones.length > 0) {
    if (!phones.some(p => p.isPrimary)) {
      phones[0].isPrimary = true;
    }
    customerData.phones = phones;
  } else if (phone) {
    customerData.phone = phone;
    customerData.phones = [{
      number: phone,
      type: 'mobile',
      isPrimary: true,
      label: 'الهاتف الرئيسي',
    }];
  }

  const customer = await Customer.create(customerData);
  logger.info('Customer registered', { customerId: customer._id });
  return customer;
};

const login = async ({ email, password }) => {
  const customer = await Customer.findOne({
    email: email.toLowerCase(),
    isActive: true,
  }).select('+password');

  const INVALID_MSG = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';

  if (!customer) {
    await require('bcrypt').compare(password, '$2b$12$invalidhashforsecurity00000000000000000000000000000000000000');
    throw new AppError(INVALID_MSG, 401, 'INVALID_CREDENTIALS');
  }

  const match = await customer.comparePassword(password);
  if (!match) {
    throw new AppError(INVALID_MSG, 401, 'INVALID_CREDENTIALS');
  }

  customer.lastLogin = new Date();
  await customer.save();

  logger.info('Customer logged in', { customerId: customer._id });
  return customer;
};

module.exports = { register, login };
