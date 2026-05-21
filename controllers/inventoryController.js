"use strict";

const logger = require("../config/logger");
const inventoryService = require("../services/inventoryService");
const dashboardService = require("../services/dashboardService");


// Season label map
const SEASON_LABELS = {
  summer: "صيف",
  winter: "شتاء",
  autumn: "خريف",
  spring: "ربيع",
};

/**
 * GET /inventory
 * Inventory landing page — shows all sections (رجالي، حريمي، أطفال، عطور، رياضي)
 */
const getSections = async (req, res, next) => {
  try {
    const sections = await inventoryService.getSectionsWithCounts();

    res.render("inventory/index", {
      title: "MoVero Admin — المخزون",
      description: "إدارة المخزون",
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      sections,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /inventory/:sectionSlug
 * Shows categories (InventoryItems) within a section.
 */
const getCategories = async (req, res, next) => {
  try {
    const { sectionSlug } = req.params;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const { sectionLabel, items, total, pages } =
      await inventoryService.getCategoriesWithProductCounts(sectionSlug, page);

    res.render("inventory/categories", {
      title: `MoVero Admin — ${sectionLabel}`,
      description: `أصناف قسم ${sectionLabel}`,
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      sectionSlug,
      sectionLabel,
      items,
      total,
      page,
      pages,
      sections: await dashboardService.getInventoryCategories(),
    });
  } catch (error) {
    if (error.isOperational && error.statusCode === 404) {
      return res.status(404).render("error", {
        title: "الصفحة غير موجودة",
        statusCode: 404,
        message: error.message,
      });
    }
    next(error);
  }
};

/**
 * GET /inventory/:sectionSlug/:categorySlug
 * Shows products for a specific category (InventoryItem).
 */
const getProducts = async (req, res, next) => {
  try {
    const { sectionSlug, categorySlug } = req.params;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const { sectionLabel, item, products, total, pages } =
      await inventoryService.getCategoryProducts(sectionSlug, categorySlug, page);

    res.render("inventory/products", {
      title: `MoVero Admin — ${item.name}`,
      description: `منتجات صنف ${item.name}`,
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      sectionSlug,
      sectionLabel,
      item,
      products,
      total,
      page,
      pages,
    });
  } catch (error) {
    if (error.isOperational && error.statusCode === 404) {
      return res.status(404).render("error", {
        title: "الصفحة غير موجودة",
        statusCode: 404,
        message: error.message,
      });
    }
    next(error);
  }
};

const createSection = async (req, res, next) => {
  try {
    const { label } = req.body;
    if (!label) {
      req.flashError = 'اسم القسم مطلوب';
      return res.redirect('/inventory');
    }
    
    // Auto-generate slug from label (handling Arabic properly)
    const generateSlug = (str) => {
      return str.toLowerCase().replace(/\s+/g, '-').replace(/[^\u0600-\u06FFa-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    };
    
    let slug = generateSlug(label) || 'section-' + Date.now();
    
    const Section = require('../models/Section');
    
    // Check if exists
    let existing = await Section.findOne({ slug });
    if (existing) {
      slug = slug + '-' + Math.floor(Math.random() * 1000);
    }
    
    await Section.create({ slug, label });
    
    // Invalidate dashboard service cache
    dashboardService.clearCategoriesCache();
    
    res.redirect('/inventory');
  } catch (error) {
    next(error);
  }
};

const editSection = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { label } = req.body;

    if (!label || !label.trim()) {
      return res.redirect('/inventory');
    }

    const Section = require('../models/Section');
    const section = await Section.findOne({ slug });

    if (!section) {
      return res.status(404).render('error', {
        title: 'القسم غير موجود',
        statusCode: 404,
        message: 'القسم المطلوب غير موجود.',
      });
    }

    section.label = label.trim();
    await section.save();

    dashboardService.clearCategoriesCache();
    res.redirect('/inventory');
  } catch (error) {
    next(error);
  }
};

const deleteSection = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const Section = require('../models/Section');

    const section = await Section.findOne({ slug });
    if (!section) {
      return res.status(404).render('error', {
        title: 'القسم غير موجود',
        statusCode: 404,
        message: 'القسم المطلوب غير موجود.',
      });
    }

    await Section.deleteOne({ slug });

    dashboardService.clearCategoriesCache();
    res.redirect('/inventory');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSections,
  getCategories,
  getProducts,
  createSection,
  editSection,
  deleteSection,
  SEASON_LABELS,
};
