'use strict';

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { canManageUsers } = require('../middleware/permissions');
const ctrl = require('../controllers/userAccountsController');

router.get('/dashboard/users', verifyToken, canManageUsers, ctrl.listCustomers);

router.get('/dashboard/users/:id', verifyToken, canManageUsers, ctrl.getCustomerDetails);

router.post('/dashboard/users/:id/block', verifyToken, canManageUsers, ctrl.blockCustomer);

router.post('/dashboard/users/:id/unblock', verifyToken, canManageUsers, ctrl.unblockCustomer);

module.exports = router;
