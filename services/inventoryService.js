"use strict";

const InventoryItem = require("../models/InventoryItem");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const dashboardService = require("./dashboardService");
const statsCache = require("./statsCache");

const getSectionLabels = async () => {
  const cats = await dashboardService.getInventoryCategories();
  const map = {};
  cats.forEach(c => { map[c.slug] = c.label; });
  return map;
};

const getSectionsWithCounts = async () => {
  const [counts, productCounts] = await Promise.all([
    InventoryItem.aggregate([{ $group: { _id: "$gender", count: { $sum: 1 } } }]),
    Product.aggregate([
      {
        $lookup: {
          from: "inventoryitems",
          localField: "itemId",
          foreignField: "_id",
          as: "item",
        },
      },
      { $unwind: { path: "$item", preserveNullAndEmptyArrays: false } },
      { $group: { _id: "$item.gender", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = {};
  counts.forEach((r) => { countMap[r._id] = r.count; });

  const productCountMap = {};
  productCounts.forEach((r) => { productCountMap[r._id] = r.count; });

  const INVENTORY_CATEGORIES = await dashboardService.getInventoryCategories();
  
  return INVENTORY_CATEGORIES.map((c) => ({
    slug: c.slug,
    label: c.label,
    itemCount: countMap[c.slug] || 0,
    productCount: productCountMap[c.slug] || 0,
  }));
};

const getCategoriesWithProductCounts = async (sectionSlug, page = 1, limit = 20) => {
  const VALID_CATEGORIES = await dashboardService.getValidCategories();
  if (!VALID_CATEGORIES.has(sectionSlug)) {
    throw new AppError("القسم المطلوب غير موجود.", 404, "SECTION_NOT_FOUND");
  }

  const SECTION_LABELS = await getSectionLabels();
  const sectionLabel = SECTION_LABELS[sectionSlug] || sectionSlug;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    InventoryItem.find({ gender: sectionSlug })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    InventoryItem.countDocuments({ gender: sectionSlug }),
  ]);

  const itemIds = items.map((i) => i._id);
  const prodCounts = await Product.aggregate([
    { $match: { itemId: { $in: itemIds } } },
    { $group: { _id: "$itemId", count: { $sum: 1 } } },
  ]);
  const prodCountMap = {};
  prodCounts.forEach((r) => { prodCountMap[r._id.toString()] = r.count; });

  items.forEach((item) => {
    item.productCount = prodCountMap[item._id.toString()] || 0;
  });

  return {
    sectionLabel,
    items,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
};

const getCategoryProducts = async (sectionSlug, categorySlug, page = 1, limit = 20) => {
  const VALID_CATEGORIES = await dashboardService.getValidCategories();
  if (!VALID_CATEGORIES.has(sectionSlug)) {
    throw new AppError("القسم المطلوب غير موجود.", 404, "SECTION_NOT_FOUND");
  }

  const SECTION_LABELS = await getSectionLabels();
  const sectionLabel = SECTION_LABELS[sectionSlug] || sectionSlug;

  const item = await InventoryItem.findOne({
    slug: categorySlug,
    gender: sectionSlug,
  }).lean();
  if (!item) {
    throw new AppError("الصنف المطلوب غير موجود أو لا ينتمي لهذا القسم.", 404, "CATEGORY_NOT_FOUND");
  }

  const skip = (page - 1) * limit;
  const [products, total] = await Promise.all([
    Product.find({ itemId: item._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments({ itemId: item._id }),
  ]);

  return {
    sectionLabel,
    item,
    products,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
};

const getVisibleProducts = async (category, includeOutOfStock = false) => {
  const query = { category };
  if (!includeOutOfStock) {
    query.isVisible = true;
  }
  return Product.find(query).sort({ createdAt: -1 }).lean();
};

const getProductsWithStock = async (category) => {
  return Product.find({
    category,
    isVisible: true,
    'sizes.quantity': { $gt: 0 },
  }).sort({ createdAt: -1 }).lean();
};

const getLowStockProducts = async () => {
  return Product.find({
    sizes: { $elemMatch: { quantity: { $lte: 3, $gt: 0 } } },
  }).select('name sizes category price images').lean();
};

const getOutOfStockProducts = async () => {
  return Product.find({
    sizes: { $not: { $elemMatch: { quantity: { $gt: 0 } } } },
  }).select('name sizes category price images').lean();
};

const updateProductVisibility = async (productId, isVisible) => {
  const product = await Product.findByIdAndUpdate(
    productId,
    { isVisible },
    { new: true },
  ).lean();
  await statsCache.invalidate('lowStock');
  return product;
};

const bulkUpdateVisibility = async () => {
  const result = await Product.updateMany(
    { autoHideOnOutOfStock: true },
    [
      {
        $set: {
          isVisible: {
            $gt: [{ $size: { $filter: { input: '$sizes', as: 's', cond: { $gt: ['$$s.quantity', 0] } } } }, 0],
          },
        },
      },
    ],
  );
  return result;
};

const getStockBySizeForProduct = async (productId) => {
  const product = await Product.findById(productId).select('sizes name').lean();
  if (!product) throw new AppError('المنتج غير موجود', 404);
  return {
    productName: product.name,
    sizes: product.sizes,
  };
};

module.exports = {
  getSectionsWithCounts,
  getCategoriesWithProductCounts,
  getCategoryProducts,
  getVisibleProducts,
  getProductsWithStock,
  getLowStockProducts,
  getOutOfStockProducts,
  updateProductVisibility,
  bulkUpdateVisibility,
  getStockBySizeForProduct,
};
