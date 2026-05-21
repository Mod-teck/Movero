"use strict";

const dashboardService = require("../services/dashboardService");
/**
 * @desc  Render the main dashboard page
 *        (Orders section + Inventory categories + Sales summary)
 * @route GET /dashboard
 * @access Private
 */
const getDashboard = async (req, res, next) => {
  try {
    const dashboardService = require('../services/dashboardService');
    const inventoryReportService = require('../services/inventoryReportService');

    const [
      orderStats,
      monthStats,
      feedbackStats,
      adminCount,
      customerCount,
      inventorySummary
    ] = await Promise.all([
      dashboardService.getTodayOrderStats(),
      dashboardService.getCurrentMonthStats(),
      dashboardService.getFeedbackStats(),
      dashboardService.getAdminCount(),
      dashboardService.getCustomerCount(),
      inventoryReportService.getInventorySummary()
    ]);

    const categories = await dashboardService.getInventoryCategories();

    return res.render("dashboard/index", {
      title: "MoVero Admin — لوحة التحكم",
      description: "لوحة تحكم MoVero الرئيسية",
      admin: req.admin,
      orderStats,
      monthStats,
      salesTotal: monthStats.revenue,
      expenses: monthStats.expenses,
      profit: monthStats.profit,
      feedbackStats,
      adminCount,
      customerCount,
      categories,
      inventorySummary,
      csrfToken: req.csrfToken ? req.csrfToken() : '',
      nonce: res.locals.nonce,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /dashboard/settings
async function showSettings(req, res) {
  try {
    const settingsService = require('../services/settingsService');
    const settings = await settingsService.getSettings();

    return res.render('dashboard/settings', {
      title: 'MoVero Admin — إعدادات الموقع',
      settings,
      csrfToken: req.csrfToken ? req.csrfToken() : '',
      nonce: res.locals.nonce,
      query: req.query
    });
  } catch (err) {
    console.error('[showSettings]', err);
    return res.status(500).render('errors/500');
  }
}

// POST /dashboard/settings
async function updateSettings(req, res) {
  try {
    const settingsService = require('../services/settingsService');
    const adminId = req.admin._id;

    const {
      // Landing sections
      showBestSellers, showLatestProducts, showCategories,
      showTestimonials, showPromoBanner,
      // Payment methods
      paymentMethods,
      // Landing page custom texts
      heroTitle, heroSubtitle, promoText,
      // Payment details inputs
      instapay_account, mobile_wallet_account,
      // Contact
      phone, email, address, facebook, instagram, whatsapp
    } = req.body;

    // Build the dot-notation update object
    const updates = {
      'landingSections.showBestSellers':    showBestSellers    === 'on',
      'landingSections.showLatestProducts': showLatestProducts === 'on',
      'landingSections.showCategories':     showCategories     === 'on',
      'landingSections.showTestimonials':   showTestimonials   === 'on',
      'landingSections.showPromoBanner':    showPromoBanner    === 'on',

      'landingContent.heroTitle':    heroTitle || '',
      'landingContent.heroSubtitle': heroSubtitle || '',
      'landingContent.promoText':    promoText || '',

      'contact.phone':     phone || '',
      'contact.email':     email || '',
      'contact.address':   address || '',
      'contact.facebook':  facebook || '',
      'contact.instagram': instagram || '',
      'contact.whatsapp':  whatsapp || ''
    };

    // Handle payment methods
    const activeMethods = Array.isArray(paymentMethods)
      ? paymentMethods.filter(m => ['instapay','mobile_wallet','cash_on_delivery'].includes(m))
      : (paymentMethods ? [paymentMethods] : []);
    
    updates.paymentMethods = activeMethods;
    
    // Construct paymentMethodDetails array
    updates.paymentMethodDetails = [
      {
        key: 'instapay',
        label: 'إنستاباي',
        accountInfo: instapay_account || '',
        isActive: activeMethods.includes('instapay')
      },
      {
        key: 'mobile_wallet',
        label: 'محفظة موبايل',
        accountInfo: mobile_wallet_account || '',
        isActive: activeMethods.includes('mobile_wallet')
      },
      {
        key: 'cash_on_delivery',
        label: 'الدفع عند الاستلام',
        accountInfo: '',
        isActive: activeMethods.includes('cash_on_delivery')
      }
    ];

    // Handle background uploads and deletions
    const sectionNames = ['Hero', 'Features', 'BestSellers', 'LatestProducts', 'Categories', 'Testimonials', 'PromoBanner'];
    if (req.files) {
      for (const sec of sectionNames) {
        const fieldName = `bg${sec}`;
        const dbKey = sec.charAt(0).toLowerCase() + sec.slice(1);
        
        // If a new file is uploaded
        if (req.files[fieldName] && req.files[fieldName][0]) {
          updates[`sectionBackgrounds.${dbKey}`] = `/uploads/settings/${req.files[fieldName][0].filename}`;
        }
      }
    }
    
    // Handle explicitly deleted backgrounds (from checkboxes sent by the client)
    for (const sec of sectionNames) {
      const fieldName = `deleteBg${sec}`;
      const dbKey = sec.charAt(0).toLowerCase() + sec.slice(1);
      if (req.body[fieldName] === 'on') {
        updates[`sectionBackgrounds.${dbKey}`] = '';
      }
    }

    await settingsService.updateSettings(updates, adminId);

    return res.redirect('/dashboard/settings?saved=1');
  } catch (err) {
    console.error('[updateSettings]', err);
    return res.status(500).render('errors/500');
  }
}

// GET /dashboard/inventory/export
async function exportInventoryExcel(req, res) {
  try {
    const inventoryReportService = require('../services/inventoryReportService');
    const buffer = await inventoryReportService.generateInventoryExcel();

    const fileName = `inventory_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    res.send(buffer);
  } catch (err) {
    console.error('[exportInventoryExcel]', err);
    return res.status(500).send('حدث خطأ أثناء تصدير المخزون');
  }
}

// POST /dashboard/inventory/clear-old-orders
async function clearOldOrders(req, res) {
  try {
    const { days } = req.body;
    const daysInt = parseInt(days, 10);
    if (isNaN(daysInt) || daysInt < 30) {
      return res.status(400).json({ success: false, message: 'يجب ألا يقل العمر عن 30 يومًا' });
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysInt);

    const CustomerOrder = require('../models/CustomerOrder');
    
    // Only delete completed, cancelled, or returned orders older than cutoff
    const result = await CustomerOrder.deleteMany({
      createdAt: { $lte: cutoffDate },
      status: { $in: ['completed', 'cancelled', 'returned'] }
    });

    return res.json({ 
      success: true, 
      message: `تم مسح ${result.deletedCount} طلب قديم بنجاح.` 
    });
  } catch (err) {
    console.error('[clearOldOrders]', err);
    return res.status(500).json({ success: false, message: 'حدث خطأ أثناء مسح البيانات' });
  }
}

// POST /dashboard/system/execute
async function executeSystemActions(req, res) {
  try {
    const { action, tables, fromDate, toDate, password } = req.body;
    
    // 1. Password Verification
    const Admin = require('../models/Admin');
    const adminId = req.admin.id || req.admin._id;
    console.log('[executeSystemActions] adminId:', adminId);
    
    const adminUser = await Admin.findById(adminId);
    if (!adminUser) {
      console.log('[executeSystemActions] Admin user not found in DB!');
      return res.status(401).json({ success: false, message: 'غير مصرح.' });
    }
    
    const isValid = await adminUser.comparePassword(password);
    console.log('[executeSystemActions] Password valid?', isValid, 'Provided password length:', password ? password.length : 0);
    if (!isValid) return res.status(401).json({ success: false, message: 'كلمة المرور غير صحيحة.' });

    if (!tables || tables.length === 0) {
      return res.status(400).json({ success: false, message: 'يجب اختيار جدول واحد على الأقل.' });
    }

    const systemActionService = require('../services/systemActionService');
    
    let buffer = null;
    if (action === 'export' || action === 'both') {
      buffer = await systemActionService.generateMasterReport(tables, fromDate, toDate);
    }

    let deleteResults = null;
    if (action === 'delete' || action === 'both') {
      deleteResults = await systemActionService.executeBulkDelete(tables, fromDate, toDate);
    }

    // 3. Response handling
    if (action === 'export' || action === 'both') {
      const fileName = `SystemReport_${new Date().toISOString().slice(0, 10)}.xlsx`;
      
      if (deleteResults) {
        res.setHeader('X-Delete-Stats', Buffer.from(JSON.stringify(deleteResults)).toString('base64'));
      }
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } else {
      return res.json({ success: true, message: 'تم تنفيذ الحذف بنجاح.', results: deleteResults });
    }

  } catch (err) {
    console.error('[executeSystemActions]', err);
    return res.status(500).json({ success: false, message: err.message || 'حدث خطأ أثناء تنفيذ العمليات.' });
  }
}

module.exports = {
  getDashboard,
  showSettings,
  updateSettings,
  exportInventoryExcel,
  clearOldOrders,
  executeSystemActions,
};
