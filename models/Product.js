"use strict";

const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: [200, "Product name cannot exceed 200 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: ["men", "women", "kids", "perfumes", "sports"],
        message: "Invalid category: {VALUE}",
      },
    },
    sizes: [
      {
        size: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 0, default: 1 },
        lowStockThreshold: { type: Number, default: 3 },
        notifyOnLowStock: { type: Boolean, default: true },
      },
    ],
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"],
    },
    costPrice: {
      type: Number,
      default: 0,
      min: [0, "Cost price cannot be negative"],
    },
    images: {
      type: [String],
      default: [],
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryItem',
      default: null,
      index: true,
    },
    isVisible: { type: Boolean, default: true },
    autoHideOnOutOfStock: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

productSchema.virtual('hasStock').get(function () {
  return this.sizes.some(s => s.quantity > 0);
});

productSchema.virtual('isLowStock').get(function () {
  return this.sizes.some(s => s.quantity > 0 && s.quantity <= s.lowStockThreshold);
});

productSchema.pre('save', function (next) {
  if (this.autoHideOnOutOfStock && !this.hasStock) {
    this.isVisible = false;
  } else if (this.autoHideOnOutOfStock && this.hasStock && !this.isVisible) {
    this.isVisible = true;
  }
  next();
});

productSchema.pre('findOneAndUpdate', async function (next) {
  const update = this.getUpdate();
  let sizes = null;
  let autoHide = true;

  if (update.sizes) {
    sizes = update.sizes;
    autoHide = update.autoHideOnOutOfStock !== false;
  } else if (update.$set && update.$set.sizes) {
    sizes = update.$set.sizes;
    autoHide = update.$set.autoHideOnOutOfStock !== false;
  }

  if (sizes && Array.isArray(sizes)) {
    const hasStock = sizes.some(s => s.quantity > 0);
    if (!hasStock && autoHide) {
      this.set({ isVisible: false });
    } else if (hasStock) {
      this.set({ isVisible: true });
    }
  }
  next();
});

productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ category: 1, isVisible: 1, createdAt: -1 });
productSchema.index({ category: 1, _id: 1 });
productSchema.index({ isVisible: 1, category: 1 });

const Product = mongoose.model("Product", productSchema, "products");

module.exports = Product;
