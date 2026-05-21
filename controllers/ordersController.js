"use strict";

const path = require("path");
const orderService = require("../services/orderService");
const CustomerOrder = require("../models/CustomerOrder");
const Customer = require("../models/Customer");
const STATUS_LABELS = {
  pending_review: "قيد المراجعة",
  pending_preparation: "قيد التحضير",
  pending_delivery: "قيد التوصيل",
  completed: "مكتملة",
  cancelled: "ملغاة",
};

const getOrders = async (req, res, next) => {
  try {
    const { status, from, to, page, q } = req.query;

    const activeStatus = orderService.VALID_STATUSES.includes(status)
      ? status
      : null;

    let activeFrom = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : null;
    let activeTo = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null;

    if (activeFrom && activeTo && new Date(activeFrom) > new Date(activeTo)) {
      const temp = activeFrom;
      activeFrom = activeTo;
      activeTo = temp;
    }

    const activeSearch = q
      ? q
           .replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, "")
          .trim()
          .slice(0, 100) || null
      : null;

    const result = await orderService.getOrdersByFilters({
      status: activeStatus,
      from: activeFrom,
      to: activeTo,
      search: activeSearch,
      page: page,
      limit: 20,
    });

    res.render("orders/index", {
      title: "MoVero Admin — الطلبات",
      description: "صفحة الطلبات",
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      orders: result.orders,
      total: result.total,
      currentPage: result.page,
      totalPages: result.pages,
      activeStatus,
      activeFrom,
      activeTo,
      activeSearch,
      VALID_STATUSES: orderService.VALID_STATUSES,
      STATUS_LABELS,
    });
  } catch (error) {
    next(error);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, shippingMethod, driverNumber, shippingCost } = req.body;

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return res
        .status(400)
        .json({ success: false, message: "معرّف الطلب غير صحيح" });
    }

    let shippingUpdate = null;
    if (status === "pending_delivery") {
      if (!shippingMethod) {
        return res
          .status(400)
          .json({ success: false, message: "طريقة التوصيل مطلوبة." });
      }
      const ALLOWED_METHODS = ["company", "private_courier", "pickup"];
      if (!ALLOWED_METHODS.includes(shippingMethod)) {
        return res
          .status(400)
          .json({ success: false, message: "طريقة توصيل غير صحيحة." });
      }

      let waybillPath = null;
      if (req.file) {
        const resolvedPath = path.resolve(req.file.path);
        const allowedDir = path.resolve(
          path.join(__dirname, "..", "uploads", "waybills"),
        );
        if (resolvedPath.startsWith(allowedDir)) {
          waybillPath = req.file.path;
        }
      }

      shippingUpdate = {
        method: shippingMethod,
        driverNumber: driverNumber ? String(driverNumber).slice(0, 20) : null,
        shippingCost: shippingCost
          ? Math.max(0, parseFloat(shippingCost) || 0)
          : 0,
        waybillPath,
      };
    }

    const updated = await orderService.updateOrderStatus(
      id,
      status,
      req.admin,
      shippingUpdate,
    );

    res.json({
      success: true,
      message: `تم تحديث حالة الطلب إلى "${STATUS_LABELS[status] || status}"`,
      order: {
        _id: updated._id,
        status: updated.status,
        label: STATUS_LABELS[updated.status],
      },
    });
  } catch (error) {
    if (
      error.statusCode === 400 ||
      error.statusCode === 403 ||
      error.statusCode === 404
    ) {
      return res
        .status(error.statusCode)
        .json({ success: false, message: error.message });
    }
    next(error);
  }
};

const getOrderDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return res.status(404).render("error", {
        title: "Order Not Found",
        statusCode: 404,
        message: "معرّف الطلب غير صحيح",
      });
    }

    const order = await orderService.getOrderById(id);

    if (!order) {
      return res.status(404).render("error", {
        title: "Order Not Found",
        statusCode: 404,
        message: "الطلب غير موجود",
      });
    }

    res.render("orders/details", {
      title: "MoVero Admin — تفاصيل الطلب",
      description: "Order Details",
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      order,
      STATUS_LABELS,
      STATUS_TRANSITIONS: orderService.STATUS_TRANSITIONS,
      VALID_STATUSES: orderService.VALID_STATUSES,
    });
  } catch (error) {
    next(error);
  }
};

const deletePaymentProof = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid order ID." });
    }

    await orderService.deletePaymentProof(id);

    return res.json({ success: true, message: "تم حذف إثبات الدفع بنجاح." });
  } catch (error) {
    if (error.isOperational) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

const getPaymentProof = async (req, res, next) => {
  try {
    const { token } = req.params;

    if (!token || typeof token !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Token required." });
    }

    const order = await CustomerOrder.findOne({ trackingToken: token })
      .select("payment.paymentProofPath")
      .lean();

    if (!order || !order.payment || !order.payment.paymentProofPath) {
      return res.status(404).json({ success: false, message: "غير موجود." });
    }

    const filePath = path.resolve(order.payment.paymentProofPath);
    const uploadsDir = path.resolve(
      __dirname,
      "..",
      "uploads",
      "payment-proofs",
    );

    if (!filePath.startsWith(uploadsDir)) {
      return res
        .status(403)
        .json({ success: false, message: "Access denied." });
    }

    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        res.status(err.status || 404).json({ success: false, message: 'ملف غير موجود.' });
      }
    });
  } catch (err) {
    next(err);
  }
};

const getCustomerAddressesForOrder = async (req, res, next) => {
  try {
    const { customerId } = req.params;
    const customer = await Customer.findById(customerId)
      .select('addresses fullName phones')
      .lean();

    if (!customer) {
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });
    }

    res.json({
      success: true,
      data: {
        fullName: customer.fullName,
        primaryPhone: customer.phones?.[0]?.number || customer.phone,
        addresses: customer.addresses || [],
      },
    });
  } catch (error) { next(error); }
};

const confirmOrderWithAddress = async (req, res, next) => {
  try {
    const { orderId, addressId } = req.body;

    const order = await CustomerOrder.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
    }

    const customer = await Customer.findById(order.customerId);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });
    }

    const address = customer.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({ success: false, message: 'العنوان غير موجود' });
    }

    order.address = {
      governorate: address.governorate,
      area: address.area,
      detailedAddress: address.detailedAddress,
      buildingName: address.buildingName,
      floorNumber: address.floorNumber,
      apartmentNumber: address.apartmentNumber,
      landmark: address.landmark || null,
    };

    await order.save();

    res.json({ success: true, message: 'تم حفظ العنوان للطلب', order });
  } catch (error) { next(error); }
};

const updateAdminNotes = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }

    const order = await CustomerOrder.findByIdAndUpdate(
      id,
      { $set: { adminNotes } },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.json({ success: true, message: 'تم حفظ الملاحظات بنجاح' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOrders,
  updateStatus,
  getOrderDetails,
  deletePaymentProof,
  getPaymentProof,
  getCustomerAddressesForOrder,
  confirmOrderWithAddress,
  updateAdminNotes,
};
