const Product = require('../models/Product');

/**
 * Generate a full inventory Excel report.
 * Requires the `exceljs` package: npm install exceljs
 * @returns {Promise<Buffer>} Excel file as a buffer
 */
async function generateInventoryExcel() {
  // Lazy-load exceljs so the module loads safely even if the package isn't installed.
  // Only this function will throw — it won't crash the entire server at startup.
  let ExcelJS;
  try {
    ExcelJS = require('exceljs');
  } catch {
    throw new Error('حزمة exceljs غير مثبتة. قم بتشغيل: npm install exceljs');
  }
  // 1. Fetch all products with full data
  const products = await Product.find({})
    .select('name category sizes price discount costPrice isVisible createdAt')
    .lean();

  // 2. Create workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MoVero System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('المخزون', {
    views: [{ rightToLeft: true }],
    properties: { defaultColWidth: 18 }
  });

  // 3. Styles
  const headerFill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0D9488' } // MoVero teal
  };
  const headerFont = { color: { argb: 'FFFFFFFF' }, bold: true, size: 12 };
  const borderStyle = { style: 'thin', color: { argb: 'FFE2E8F0' } };
  const allBorders = {
    top: borderStyle, left: borderStyle,
    bottom: borderStyle, right: borderStyle
  };

  // 4. Header row
  const headers = [
    { header: 'اسم المنتج',     key: 'name',       width: 30 },
    { header: 'القسم',          key: 'category',   width: 15 },
    { header: 'المقاس',         key: 'size',        width: 10 },
    { header: 'الكمية',         key: 'quantity',    width: 12 },
    { header: 'السعر (ج)',      key: 'price',       width: 14 },
    { header: 'الخصم (%)',      key: 'discount',    width: 12 },
    { header: 'سعر التكلفة (ج)', key: 'costPrice', width: 16 },
    { header: 'السعر النهائي',  key: 'finalPrice',  width: 16 },
    { header: 'ظاهر للعملاء',  key: 'isVisible',   width: 14 },
    { header: 'تاريخ الإضافة', key: 'createdAt',   width: 18 },
  ];

  sheet.columns = headers;

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.eachCell(cell => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = allBorders;
  });
  headerRow.height = 30;

  // 5. Data rows — one row per size per product
  let rowIndex = 2;
  const allCategories = ['men', 'women', 'kids', 'perfumes', 'sports'];
  const categoryLabel = { men: 'رجالي', women: 'نسائي', kids: 'أطفال', perfumes: 'عطور', sports: 'رياضي' };

  for (const product of products) {
    const finalPrice = product.price * (1 - (product.discount || 0) / 100);

    if (product.sizes && product.sizes.length > 0) {
      for (const sizeEntry of product.sizes) {
        const row = sheet.addRow({
          name:       product.name,
          category:   categoryLabel[product.category] || product.category,
          size:       sizeEntry.size,
          quantity:   sizeEntry.quantity,
          price:      product.price,
          discount:   product.discount || 0,
          costPrice:  product.costPrice || 0,
          finalPrice: Math.round(finalPrice),
          isVisible:  product.isVisible ? 'نعم' : 'لا',
          createdAt:  new Date(product.createdAt).toLocaleDateString('ar-EG'),
        });

        // Color low-stock rows
        if (sizeEntry.quantity === 0) {
          row.eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
          });
        } else if (sizeEntry.quantity <= 3) {
          row.eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } };
          });
        }

        row.eachCell(cell => {
          cell.border = allBorders;
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        });

        rowIndex++;
      }
    } else {
      // Product with no sizes
      const row = sheet.addRow({
        name:       product.name,
        category:   categoryLabel[product.category] || product.category,
        size:       '—',
        quantity:   0,
        price:      product.price,
        discount:   product.discount || 0,
        costPrice:  product.costPrice || 0,
        finalPrice: Math.round(finalPrice),
        isVisible:  product.isVisible ? 'نعم' : 'لا',
        createdAt:  new Date(product.createdAt).toLocaleDateString('ar-EG'),
      });
      row.eachCell(cell => {
        cell.border = allBorders;
        cell.alignment = { horizontal: 'center' };
      });
      rowIndex++;
    }
  }

  // 6. Summary row
  sheet.addRow([]);
  const summaryRow = sheet.addRow([
    `إجمالي المنتجات: ${products.length}`,
    '',
    '',
    `إجمالي الوحدات: ${products.reduce((acc, p) => acc + (p.sizes || []).reduce((a, s) => a + s.quantity, 0), 0)}`,
  ]);
  summaryRow.font = { bold: true };

  // 7. Auto-filter
  sheet.autoFilter = { from: 'A1', to: `J${rowIndex - 1}` };

  // 8. Return buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}

/**
 * Get inventory summary stats (for dashboard widget).
 */
async function getInventorySummary() {
  const products = await Product.find({}).select('name sizes isVisible').lean();

  const summary = {
    totalProducts: products.length,
    visibleProducts: products.filter(p => p.isVisible).length,
    outOfStock: 0,
    lowStock: 0,
    totalUnits: 0,
  };

  for (const product of products) {
    const sizes = product.sizes || [];
    const totalQty = sizes.reduce((acc, s) => acc + s.quantity, 0);
    summary.totalUnits += totalQty;

    if (totalQty === 0) summary.outOfStock++;
    else if (sizes.some(s => s.quantity > 0 && s.quantity <= 3)) summary.lowStock++;
  }

  return summary;
}

module.exports = {
  generateInventoryExcel,
  getInventorySummary,
};
