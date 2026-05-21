'use strict';

const mongoose = require('mongoose');

/**
 * Address Schema
 * Stores customer delivery addresses with soft delete and single-default enforcement.
 */
const addressSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required'],
      index: true,
    },
    type: {
      type: String,
      enum: ['home', 'work', 'other'],
      default: 'home',
    },
    isDefault: { type: Boolean, default: false },
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    governorate: { type: String, required: [true, 'المحافظة مطلوبة'], trim: true },
    area: { type: String, required: [true, 'المنطقة مطلوبة'], trim: true },
    detailedAddress: {
      type: String,
      required: [true, 'العنوان التفصيلي مطلوب'],
      trim: true,
      maxlength: [500, 'العنوان طويل جداً'],
    },
    landmark: { type: String, trim: true, default: null },
    buildingName: { type: String, required: [true, 'اسم المبنى مطلوب'], trim: true },
    floorNumber: { type: String, required: [true, 'رقم الطابق مطلوب'], trim: true },
    apartmentNumber: { type: String, required: [true, 'رقم الشقة مطلوب'], trim: true },
    recipientName: { type: String, trim: true, default: null },
    recipientPhone: { type: String, trim: true, default: null },
    deliveryInstructions: { type: String, maxlength: 500, trim: true, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

addressSchema.index({ customerId: 1, isDefault: 1 });
addressSchema.index({ customerId: 1, isActive: 1 });

// Ensure only one default address per customer
addressSchema.pre('save', async function (next) {
  if (this.isDefault && this.isModified('isDefault')) {
    await this.constructor.updateMany(
      { customerId: this.customerId, _id: { $ne: this._id } },
      { isDefault: false },
    );
  }
  next();
});

const Address = mongoose.model('Address', addressSchema);
module.exports = Address;
