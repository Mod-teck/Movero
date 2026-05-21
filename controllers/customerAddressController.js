'use strict';

const Address = require('../models/Address');
const logger = require('../config/logger');

/**
 * Customer Address Controller
 * CRUD for customer delivery addresses.
 */

exports.getAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({
      customerId: req.customerId,
      isActive: true,
    }).sort({ isDefault: -1, createdAt: -1 });
    res.json({ success: true, data: addresses });
  } catch (error) { next(error); }
};

exports.getAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id, customerId: req.customerId, isActive: true,
    });
    if (!address) return res.status(404).json({ success: false, message: 'العنوان غير موجود' });
    res.json({ success: true, data: address });
  } catch (error) { next(error); }
};

exports.createAddress = async (req, res, next) => {
  try {
    const addressData = { ...req.body, customerId: req.customerId };
    const count = await Address.countDocuments({ customerId: req.customerId, isActive: true });
    if (count === 0) addressData.isDefault = true;
    const address = new Address(addressData);
    await address.save();
    logger.info('Address created', { customerId: req.customerId, addressId: address._id });
    res.status(201).json({ success: true, message: 'تم إضافة العنوان بنجاح', data: address });
  } catch (error) { next(error); }
};

exports.updateAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({ _id: req.params.id, customerId: req.customerId, isActive: true });
    if (!address) return res.status(404).json({ success: false, message: 'العنوان غير موجود' });
    Object.assign(address, req.body);
    await address.save();
    res.json({ success: true, message: 'تم تحديث العنوان بنجاح', data: address });
  } catch (error) { next(error); }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({ _id: req.params.id, customerId: req.customerId, isActive: true });
    if (!address) return res.status(404).json({ success: false, message: 'العنوان غير موجود' });
    const others = await Address.find({ customerId: req.customerId, _id: { $ne: address._id }, isActive: true });
    if (others.length === 0) return res.status(400).json({ success: false, message: 'يجب أن يكون لديك عنوان واحد على الأقل' });
    address.isActive = false;
    await address.save();
    if (address.isDefault && others.length > 0) { others[0].isDefault = true; await others[0].save(); }
    res.json({ success: true, message: 'تم حذف العنوان بنجاح' });
  } catch (error) { next(error); }
};

exports.setDefaultAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({ _id: req.params.id, customerId: req.customerId, isActive: true });
    if (!address) return res.status(404).json({ success: false, message: 'العنوان غير موجود' });
    await Address.updateMany({ customerId: req.customerId, _id: { $ne: address._id } }, { isDefault: false });
    address.isDefault = true;
    await address.save();
    res.json({ success: true, message: 'تم تعيين العنوان الافتراضي بنجاح', data: address });
  } catch (error) { next(error); }
};
