'use strict';

const Customer = require('../models/Customer');
const CustomerOrder = require('../models/CustomerOrder');
const AppError = require('../utils/AppError');

const getCustomerWithDetails = async (customerId) => {
  return Customer.findById(customerId).lean();
};

const updateCustomerPhones = async (customerId, phones) => {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError('الحساب غير موجود', 404);

  if (!phones || phones.length === 0) {
    throw new AppError('يجب أن يكون هناك رقم واحد على الأقل', 400);
  }

  for (const phone of phones) {
    if (phone.number && !/^01[0125]\d{8}$/.test(phone.number)) {
      throw new AppError('رقم الهاتف غير صحيح: ' + phone.number, 400);
    }
  }

  const hasPrimary = phones.some(p => p.isPrimary);
  if (!hasPrimary) {
    phones[0].isPrimary = true;
  }

  customer.phones = phones;
  await customer.save();
  return customer;
};

const addPhone = async (customerId, phoneData) => {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError('الحساب غير موجود', 404);

  if (customer.phones.length >= 5) {
    throw new AppError('لا يمكن إضافة أكثر من 5 أرقام', 400);
  }

  const isFirst = customer.phones.length === 0;
  customer.phones.push({
    number: phoneData.number,
    type: phoneData.type || 'mobile',
    isPrimary: isFirst || phoneData.isPrimary || false,
    label: phoneData.label || 'هاتف',
  });

  if (phoneData.isPrimary || isFirst) {
    customer.phones.forEach(p => { p.isPrimary = false; });
    customer.phones[customer.phones.length - 1].isPrimary = true;
  }

  await customer.save();
  return customer;
};

const removePhone = async (customerId, phoneId) => {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError('الحساب غير موجود', 404);

  if (customer.phones.length <= 1) {
    throw new AppError('لا يمكن حذف الرقم الوحيد', 400);
  }

  const removedPhone = customer.phones.id(phoneId);
  if (!removedPhone) throw new AppError('رقم الهاتف غير موجود', 404);

  const wasPrimary = removedPhone.isPrimary;
  customer.phones.pull(phoneId);

  if (wasPrimary && customer.phones.length > 0) {
    customer.phones[0].isPrimary = true;
  }

  await customer.save();
  return customer;
};

const setPrimaryPhone = async (customerId, phoneId) => {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError('الحساب غير موجود', 404);

  const phone = customer.phones.id(phoneId);
  if (!phone) throw new AppError('رقم الهاتف غير موجود', 404);

  customer.phones.forEach(p => { p.isPrimary = false; });
  phone.isPrimary = true;
  await customer.save();
  return customer;
};

const validatePhoneUniqueness = async (phoneNumber, excludeCustomerId) => {
  const filter = { 'phones.number': phoneNumber };
  if (excludeCustomerId) {
    filter._id = { $ne: excludeCustomerId };
  }
  const existing = await Customer.findOne(filter).select('_id').lean();
  return !existing;
};

const getCustomerOrders = async (customerId, page = 1, limit = 20) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [orders, total] = await Promise.all([
    CustomerOrder.find({ customerId })
      .select('orderCode status items pricing createdAt shipping')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    CustomerOrder.countDocuments({ customerId }),
  ]);

  return { orders, total, page: safePage, pages: Math.ceil(total / safeLimit) };
};

const getCustomerAddresses = async (customerId) => {
  const customer = await Customer.findById(customerId).select('addresses').lean();
  return customer?.addresses || [];
};

const listCustomers = async (page = 1, limit = 50, filters = {}) => {
  const query = {};
  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.search) {
    query.$or = [
      { fullName: { $regex: filters.search, $options: 'i' } },
      { email: { $regex: filters.search, $options: 'i' } },
      { 'phones.number': { $regex: filters.search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (safePage - 1) * safeLimit;

  const [customers, total] = await Promise.all([
    Customer.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Customer.countDocuments(query),
  ]);

  return { customers, total, page: safePage, pages: Math.ceil(total / safeLimit) };
};

module.exports = {
  getCustomerWithDetails,
  updateCustomerPhones,
  addPhone,
  removePhone,
  setPrimaryPhone,
  validatePhoneUniqueness,
  getCustomerOrders,
  getCustomerAddresses,
  listCustomers,
};
