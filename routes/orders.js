"use strict";

const express = require("express");

const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const { authorize } = require("../middleware/authorize");
const { orderStatusSchema } = require("../validators/schemas");
const validate = require("../validators/validate");
const { uploadWaybill } = require("../middleware/upload");
const ordersController = require("../controllers/ordersController");
const { getWaybill } = require("../controllers/publicApiController");

router.get("/orders", verifyToken, authorize('superadmin', 'admin', 'manager', 'employee'), ordersController.getOrders);

router.get("/orders/:id", verifyToken, authorize('superadmin', 'admin', 'manager', 'employee'), ordersController.getOrderDetails);

router.post(
  "/orders/:id/status",
  verifyToken,
  authorize('superadmin', 'admin', 'manager', 'employee'),
  uploadWaybill.single("waybill"),
  validate(orderStatusSchema),
  ordersController.updateStatus,
);

router.patch(
  "/orders/:id/notes",
  verifyToken,
  authorize('superadmin', 'admin', 'manager', 'employee'),
  ordersController.updateAdminNotes
);

router.delete(
  "/orders/:id/payment-proof",
  verifyToken,
  authorize('superadmin', 'admin', 'manager'),
  ordersController.deletePaymentProof,
);

router.get(
  "/api/admin/orders/payment-proof/:token",
  verifyToken,
  authorize('superadmin', 'admin', 'manager', 'employee'),
  ordersController.getPaymentProof,
);

router.get("/api/admin/orders/waybill/:token", verifyToken, authorize('superadmin', 'admin', 'manager', 'employee'), getWaybill);

router.get(
  "/api/admin/orders/customer-addresses/:customerId",
  verifyToken,
  authorize('superadmin', 'admin', 'manager'),
  ordersController.getCustomerAddressesForOrder,
);

router.post(
  "/api/admin/orders/confirm-address",
  verifyToken,
  authorize('superadmin', 'admin', 'manager'),
  ordersController.confirmOrderWithAddress,
);

module.exports = router;
