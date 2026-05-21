'use strict';
const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: { values: ['suggestion', 'complaint', 'inquiry'], message: 'نوع غير صحيح' },
  },
  message: {
    type: String,
    required: [true, 'الرسالة مطلوبة'],
    trim: true,
    minlength: [5, 'الرسالة قصيرة جداً'],
    maxlength: [1000, 'الرسالة لا تتجاوز 1000 حرف'],
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    default: null,
  },
  customerName: { type: String, default: 'زائر', trim: true },
  customerEmail: { type: String, trim: true },
  customerPhone: { type: String, trim: true },
  response: {
    message: { type: String, trim: true },
    respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    respondedAt: { type: Date },
  },
  status: {
    type: String,
    enum: ['new', 'read', 'in_progress', 'resolved', 'closed'],
    default: 'new',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium',
  },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }],
  readAt: { type: Date },
  category: {
    type: String,
    enum: ['product', 'service', 'delivery', 'website', 'payment', 'other'],
    default: 'other'
  },
  subject: { type: String, trim: true },
  rating: { type: Number, min: 1, max: 5 },
  relatedOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomerOrder' },
  internalNotes: [{
    note: { type: String, required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    addedAt: { type: Date, default: Date.now }
  }],
}, { timestamps: true });

feedbackSchema.index({ status: 1, priority: -1, createdAt: -1 });
feedbackSchema.index({ customerId: 1, createdAt: -1 });

const Feedback = mongoose.model('Feedback', feedbackSchema, 'feedbacks');
module.exports = Feedback;
