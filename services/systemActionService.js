'use strict';

const CustomerOrder = require('../models/CustomerOrder');
const Product = require('../models/Product');
const Expense = require('../models/Expense');
const Feedback = require('../models/Feedback');
const Customer = require('../models/Customer');

/**
 * Generate a master Excel report containing selected tables within a date range.
 * Requires the `exceljs` package: npm install exceljs
 */
async function generateMasterReport(tables, fromDate, toDate) {
  // Lazy-load exceljs — only this function fails if the package isn't installed,
  // the rest of the server (including the dashboard) continues to work normally.
  let ExcelJS;
  try {
    ExcelJS = require('exceljs');
  } catch {
    throw new Error('حزمة exceljs غير مثبتة. قم بتشغيل: npm install exceljs');
  }

  const workbook = new ExcelJS.Workbook();

  workbook.creator = 'MoVero System';
  workbook.created = new Date();

  // Date Filter logic
  const dateFilter = {};
  if (fromDate) dateFilter.$gte = new Date(fromDate);
  if (toDate) {
    const t = new Date(toDate);
    t.setHours(23, 59, 59, 999);
    dateFilter.$lte = t;
  }
  const hasDateFilter = Object.keys(dateFilter).length > 0;
  const matchClause = hasDateFilter ? { createdAt: dateFilter } : {};

  // Common Header Style
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D9488' } };
  const headerFont = { color: { argb: 'FFFFFFFF' }, bold: true };
  const allBorders = {
    top: { style: 'thin' }, left: { style: 'thin' },
    bottom: { style: 'thin' }, right: { style: 'thin' }
  };

  const createSheet = (name, columns) => {
    const sheet = workbook.addWorksheet(name, { views: [{ rightToLeft: true }] });
    sheet.columns = columns;
    const headerRow = sheet.getRow(1);
    headerRow.eachCell(cell => {
      cell.fill = headerFill;
      cell.font = headerFont;
      cell.border = allBorders;
      cell.alignment = { horizontal: 'center' };
    });
    return sheet;
  };

  // 1. ORDERS
  if (tables.includes('orders')) {
    const sheet = createSheet('الطلبات', [
      { header: 'رقم الطلب', key: 'orderCode', width: 15 },
      { header: 'العميل', key: 'customerName', width: 25 },
      { header: 'الهاتف', key: 'phone', width: 15 },
      { header: 'الحالة', key: 'status', width: 15 },
      { header: 'المنتجات', key: 'items', width: 40 },
      { header: 'الإجمالي (ج.م)', key: 'total', width: 15 },
      { header: 'التاريخ', key: 'date', width: 20 }
    ]);

    const orders = await CustomerOrder.find(matchClause).sort({ createdAt: -1 }).lean();
    orders.forEach(o => {
      const itemsStr = (o.items || []).map(i => `${i.productName} (${i.size}) x${i.quantity}`).join('\n');
      sheet.addRow({
        orderCode: o.orderCode,
        customerName: o.customer?.fullName || '',
        phone: o.customer?.phone || '',
        status: o.status,
        items: itemsStr,
        total: o.pricing?.finalTotal || 0,
        date: new Date(o.createdAt).toLocaleString('ar-EG')
      }).alignment = { wrapText: true, vertical: 'middle' };
    });
  }

  // 2. EXPENSES
  if (tables.includes('expenses')) {
    const sheet = createSheet('المصاريف', [
      { header: 'العنوان', key: 'title', width: 25 },
      { header: 'القسم', key: 'category', width: 15 },
      { header: 'القيمة (ج.م)', key: 'amount', width: 15 },
      { header: 'التاريخ المضاف', key: 'date', width: 20 }
    ]);
    const expenses = await Expense.find(matchClause).sort({ createdAt: -1 }).lean();
    expenses.forEach(e => {
      sheet.addRow({
        title: e.title,
        category: e.category,
        amount: e.amount,
        date: new Date(e.date || e.createdAt).toLocaleString('ar-EG')
      });
    });
  }

  // 3. FEEDBACK
  if (tables.includes('feedback')) {
    const sheet = createSheet('الرسائل', [
      { header: 'الاسم', key: 'name', width: 20 },
      { header: 'النوع', key: 'type', width: 15 },
      { header: 'المحتوى', key: 'content', width: 50 },
      { header: 'الحالة', key: 'status', width: 15 },
      { header: 'التاريخ', key: 'date', width: 20 }
    ]);
    const feedbacks = await Feedback.find(matchClause).sort({ createdAt: -1 }).lean();
    feedbacks.forEach(f => {
      sheet.addRow({
        name: f.customerName,
        type: f.type,
        content: f.content,
        status: f.status,
        date: new Date(f.createdAt).toLocaleString('ar-EG')
      });
    });
  }

  // 4. CUSTOMERS
  if (tables.includes('customers')) {
    const sheet = createSheet('العملاء', [
      { header: 'الاسم', key: 'name', width: 25 },
      { header: 'الهاتف', key: 'phone', width: 15 },
      { header: 'البريد', key: 'email', width: 25 },
      { header: 'الطلبات', key: 'ordersCount', width: 10 },
      { header: 'تاريخ التسجيل', key: 'date', width: 20 }
    ]);
    const customers = await Customer.find(matchClause).sort({ createdAt: -1 }).lean();
    customers.forEach(c => {
      sheet.addRow({
        name: c.fullName,
        phone: c.phone,
        email: c.email || '',
        ordersCount: c.ordersCount || 0,
        date: new Date(c.createdAt).toLocaleString('ar-EG')
      });
    });
  }

  // 5. INVENTORY (Does not use date filter typically, but we export full state)
  if (tables.includes('inventory')) {
    const sheet = createSheet('المخزون', [
      { header: 'المنتج', key: 'name', width: 30 },
      { header: 'القسم', key: 'category', width: 15 },
      { header: 'المقاس', key: 'size', width: 10 },
      { header: 'الكمية', key: 'qty', width: 10 },
      { header: 'السعر', key: 'price', width: 10 }
    ]);
    const products = await Product.find({}).sort({ createdAt: -1 }).lean();
    products.forEach(p => {
      if (p.sizes && p.sizes.length > 0) {
        p.sizes.forEach(s => {
          sheet.addRow({
            name: p.name,
            category: p.category,
            size: s.size,
            qty: s.quantity,
            price: p.price
          });
        });
      } else {
        sheet.addRow({
          name: p.name,
          category: p.category,
          size: '-',
          qty: 0,
          price: p.price
        });
      }
    });
  }

  return workbook.xlsx.writeBuffer();
}

/**
 * Delete data within a specific date range.
 * Safety: Only 'orders' (completed/cancelled), 'expenses', and 'feedback' can be deleted.
 */
async function executeBulkDelete(tables, fromDate, toDate) {
  if (!fromDate || !toDate) {
    throw new Error('يجب تحديد تاريخ البداية والنهاية لعملية الحذف لضمان الأمان.');
  }

  const start = new Date(fromDate);
  const end = new Date(toDate);
  end.setHours(23, 59, 59, 999);

  const matchClause = { createdAt: { $gte: start, $lte: end } };
  const results = {};

  if (tables.includes('orders')) {
    // Only delete terminated orders
    const orderMatch = { ...matchClause, status: { $in: ['completed', 'cancelled', 'returned'] } };
    const r = await CustomerOrder.deleteMany(orderMatch);
    results.orders = r.deletedCount;
  }

  if (tables.includes('expenses')) {
    const expenseMatch = { date: { $gte: start, $lte: end } };
    const r = await Expense.deleteMany(expenseMatch);
    results.expenses = r.deletedCount;
  }

  if (tables.includes('feedback')) {
    const r = await Feedback.deleteMany(matchClause);
    results.feedback = r.deletedCount;
  }

  // Customers and Inventory are IGNORED for deletion for safety reasons.

  return results;
}

module.exports = {
  generateMasterReport,
  executeBulkDelete
};
