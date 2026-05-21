'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/customerAddressController');
const { verifyCustomerToken } = require('../middleware/customerAuth');
const validate = require('../validators/validate');
const { addressSchema } = require('../validators/customerSchemas');

// All routes require authentication
router.use(verifyCustomerToken);

router.get('/', ctrl.getAddresses);
router.get('/:id', ctrl.getAddress);
router.post('/', validate(addressSchema), ctrl.createAddress);
router.put('/:id', validate(addressSchema), ctrl.updateAddress);
router.delete('/:id', ctrl.deleteAddress);
router.put('/:id/set-default', ctrl.setDefaultAddress);

module.exports = router;
