'use strict';
const mongoose = require('mongoose');
const bcrypt   = require('bcrypt');

const SALT_ROUNDS = 12;

const phoneSchema = new mongoose.Schema({
  number: {
    type: String,
    required: true,
    trim: true,
    match: [/^01[0125]\d{8}$/, 'رقم موبايل مصري غير صحيح'],
  },
  type: {
    type: String,
    enum: ['mobile', 'landline'],
    default: 'mobile',
  },
  isPrimary: { type: Boolean, default: false },
  label: { type: String, default: 'الهاتف الرئيسي' },
}, { _id: true });

const addressSchema = new mongoose.Schema({
  label:           { type: String, default: 'المنزل', maxlength: 50 },
  governorate:     { type: String, required: true, trim: true },
  area:            { type: String, required: true, trim: true },
  detailedAddress: { type: String, required: true, trim: true, maxlength: 500 },
  buildingName:    { type: String, required: true, trim: true },
  floorNumber:     { type: String, required: true, trim: true },
  apartmentNumber: { type: String, required: true, trim: true },
  landmark:        { type: String, default: null, trim: true },
  isDefault:       { type: Boolean, default: false },
}, { _id: true, timestamps: false });

const customerSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: [true, 'الاسم مطلوب'],
    trim: true,
    minlength: [2, 'الاسم يجب أن يكون حرفين على الأقل'],
    maxlength: [100, 'الاسم لا يتجاوز 100 حرف'],
  },
  email: {
    type: String,
    required: [true, 'البريد الإلكتروني مطلوب'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'صيغة البريد الإلكتروني غير صحيحة'],
    maxlength: [254, 'البريد الإلكتروني طويل جداً'],
  },
  password: {
    type: String,
    required: [true, 'كلمة المرور مطلوبة'],
    minlength: [8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'],
    select: false,
  },
  phones: {
    type: [phoneSchema],
    validate: {
      validator: function (arr) {
        return arr.length > 0 && arr.length <= 5;
      },
      message: 'يجب أن يكون هناك رقم واحد على الأقل وبحد أقصى 5 أرقام',
    },
  },
  phone: {
    type: String,
    trim: true,
    match: [/^01[0125]\d{8}$/, 'رقم هاتف مصري غير صحيح (01012345678)'],
  },
  addresses: {
    type: [addressSchema],
    default: [],
    validate: {
      validator: function (arr) { return arr.length <= 10; },
      message: 'لا يمكن إضافة أكثر من 10 عناوين.',
    },
  },
  isActive:  { type: Boolean, default: true },
  lastLogin: { type: Date, default: null },
}, {
  timestamps: true,
});

// NOTE: email index is created automatically via unique:true on the field above
customerSchema.index({ email: 1, isActive: 1 });
customerSchema.index({ phone: 1 });
customerSchema.index({ 'phones.number': 1 });

customerSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

customerSchema.methods.comparePassword = async function (candidate) {
  if (!this.password) throw new Error('Password not selected in query');
  return bcrypt.compare(candidate, this.password);
};

customerSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

customerSchema.methods.setDefaultAddress = async function (addressId) {
  let found = false;
  this.addresses.forEach(addr => {
    addr.isDefault = (addr._id.toString() === addressId.toString());
    if (addr.isDefault) found = true;
  });
  if (!found) throw new Error('العنوان غير موجود.');
  return this.save();
};

const Customer = mongoose.model('Customer', customerSchema, 'customers');
module.exports = Customer;
