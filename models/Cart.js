'use strict';

const mongoose = require('mongoose');

/**
 * Cart Schema
 *
 * Persistent server-side shopping cart for logged-in customers.
 * One cart per customer (unique constraint on customerId).
 *
 * Benefits over localStorage:
 *   - Persists across devices
 *   - Can be used for cart abandonment analytics
 *   - Stock validation happens server-side
 */
const cartSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required'],
      unique: true,
      index: true,
    },

    items: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true,
        },
        selectedSize: {
          type: String,
          required: true,
          trim: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: [1, 'الكمية يجب أن تكون 1 على الأقل'],
          default: 1,
        },
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    lastModified: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

// ── Indexes ───────────────────────────────────────────────
cartSchema.index({ 'items.productId': 1 });

// ── Pre-save: Update lastModified ─────────────────────────
cartSchema.pre('save', function (next) {
  this.lastModified = new Date();
  next();
});

const Cart = mongoose.model('Cart', cartSchema);

module.exports = Cart;
