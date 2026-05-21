'use strict';

const customerService = require('../services/customerService');

const listCustomers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const filters = {};
    if (req.query.status) filters.isActive = req.query.status === 'active';
    if (req.query.q) filters.search = req.query.q;

    const result = await customerService.listCustomers(page, 50, filters);

    res.render('dashboard/users/index', {
      title: 'MoVero Admin — إدارة العملاء',
      description: 'عرض وإدارة حسابات العملاء',
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      customers: result.customers,
      total: result.total,
      currentPage: result.page,
      totalPages: result.pages,
      activeSearch: req.query.q || '',
    });
  } catch (error) { next(error); }
};

const getCustomerDetails = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customer = await customerService.getCustomerWithDetails(id);
    if (!customer) {
      return res.status(404).render('error', {
        title: 'العميل غير موجود', statusCode: 404,
        message: 'العميل المطلوب غير موجود',
      });
    }

    const ordersResult = await customerService.getCustomerOrders(id, 1, 10);

    res.render('dashboard/users/details', {
      title: `MoVero Admin — ${customer.fullName}`,
      description: 'تفاصيل العميل',
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      customer,
      orders: ordersResult.orders,
    });
  } catch (error) { next(error); }
};

const blockCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customer = await require('../models/Customer').findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true },
    );
    if (!customer) {
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });
    }
    res.json({ success: true, message: 'تم حظر العميل' });
  } catch (error) { next(error); }
};

const unblockCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customer = await require('../models/Customer').findByIdAndUpdate(
      id,
      { isActive: true },
      { new: true },
    );
    if (!customer) {
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });
    }
    res.json({ success: true, message: 'تم إلغاء حظر العميل' });
  } catch (error) { next(error); }
};

module.exports = {
  listCustomers,
  getCustomerDetails,
  blockCustomer,
  unblockCustomer,
};
