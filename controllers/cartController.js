'use strict';

const Cart = require('../models/Cart');
const Product = require('../models/Product');

/**
 * Cart Controller — server-side persistent cart for logged-in customers.
 */

function calculateCartSummary(items) {
  let totalBeforeDiscount = 0, totalAfterDiscount = 0, itemCount = 0;
  items.forEach(item => {
    if (item.productId) {
      const price = item.productId.price;
      const discount = item.productId.discount || 0;
      const qty = item.quantity;
      totalBeforeDiscount += price * qty;
      totalAfterDiscount += price * (1 - discount / 100) * qty;
      itemCount += qty;
    }
  });
  return {
    itemCount,
    totalBeforeDiscount: Math.round(totalBeforeDiscount * 100) / 100,
    totalAfterDiscount: Math.round(totalAfterDiscount * 100) / 100,
    totalDiscount: Math.round((totalBeforeDiscount - totalAfterDiscount) * 100) / 100,
  };
}

exports.getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ customerId: req.customerId }).populate('items.productId').lean();
    if (!cart) cart = { items: [] };
    res.json({ success: true, data: { items: cart.items, summary: calculateCartSummary(cart.items) } });
  } catch (error) { next(error); }
};

exports.addToCart = async (req, res, next) => {
  try {
    const { productId, selectedSize, quantity = 1 } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
    const sizeInfo = product.sizes.find(s => s.size === selectedSize);
    if (!sizeInfo || sizeInfo.quantity < quantity)
      return res.status(400).json({ success: false, message: 'المقاس غير متوفر بالكمية المطلوبة' });

    let cart = await Cart.findOne({ customerId: req.customerId });
    if (!cart) cart = new Cart({ customerId: req.customerId, items: [] });

    const idx = cart.items.findIndex(i => i.productId.toString() === productId && i.selectedSize === selectedSize);
    if (idx > -1) cart.items[idx].quantity += quantity;
    else cart.items.push({ productId, selectedSize, quantity });
    await cart.save();

    cart = await Cart.findById(cart._id).populate('items.productId').lean();
    res.json({ success: true, message: 'تمت إضافة المنتج إلى السلة', data: { items: cart.items, summary: calculateCartSummary(cart.items) } });
  } catch (error) { next(error); }
};

exports.updateCartItem = async (req, res, next) => {
  try {
    const { productId, selectedSize, quantity } = req.body;
    const cart = await Cart.findOne({ customerId: req.customerId });
    if (!cart) return res.status(404).json({ success: false, message: 'السلة فارغة' });
    const idx = cart.items.findIndex(i => i.productId.toString() === productId && i.selectedSize === selectedSize);
    if (idx === -1) return res.status(404).json({ success: false, message: 'المنتج غير موجود في السلة' });
    if (quantity === 0) cart.items.splice(idx, 1);
    else cart.items[idx].quantity = quantity;
    await cart.save();
    const updated = await Cart.findById(cart._id).populate('items.productId').lean();
    res.json({ success: true, message: 'تم تحديث السلة', data: { items: updated.items, summary: calculateCartSummary(updated.items) } });
  } catch (error) { next(error); }
};

exports.removeFromCart = async (req, res, next) => {
  try {
    const { productId, selectedSize } = req.body;
    const cart = await Cart.findOne({ customerId: req.customerId });
    if (!cart) return res.status(404).json({ success: false, message: 'السلة فارغة' });
    cart.items = cart.items.filter(i => !(i.productId.toString() === productId && i.selectedSize === selectedSize));
    await cart.save();
    const updated = await Cart.findById(cart._id).populate('items.productId').lean();
    res.json({ success: true, message: 'تم حذف المنتج من السلة', data: { items: updated.items, summary: calculateCartSummary(updated.items) } });
  } catch (error) { next(error); }
};

exports.clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate({ customerId: req.customerId }, { items: [] });
    res.json({ success: true, message: 'تم تفريغ السلة' });
  } catch (error) { next(error); }
};
