'use strict';
const express  = require('express');
const router   = express.Router();
const rateLimit = require('express-rate-limit');
const { requireCustomer } = require('../middleware/customerAuth');
const ctrl     = require('../controllers/customerAccountController');
const validate = require('../validators/validate');
const { addAddressSchema } = require('../validators/customerSchemas');

router.use(requireCustomer);

router.get('/',        ctrl.renderAccount);

router.put('/profile', validate(require('../validators/customerSchemas').updateProfileSchema), ctrl.updateProfile);
router.put('/password', validate(require('../validators/customerSchemas').updatePasswordSchema), ctrl.updatePassword);

const addressLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { success: false, message: 'محاولات كثيرة. حاول لاحقاً.' },
});

router.post('/addresses',
  addressLimiter,
  validate(addAddressSchema),
  ctrl.addAddress
);

router.delete('/addresses/:addressId',
  addressLimiter,
  ctrl.deleteAddress
);

router.patch('/addresses/:addressId/default',
  addressLimiter,
  ctrl.setDefaultAddress
);

router.get('/orders',           ctrl.renderOrders);
router.get('/orders/:orderCode', ctrl.renderOrderDetail);

module.exports = router;
