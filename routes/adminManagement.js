'use strict';

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { canManageUsers } = require('../middleware/permissions');
const validate = require('../validators/validate');
const { adminAccountCreateSchema, adminAccountUpdateSchema } = require('../validators/schemas');
const ctrl = require('../controllers/adminManagementController');

router.get('/dashboard/accounts', verifyToken, canManageUsers, ctrl.getList);

router.get('/dashboard/accounts/new', verifyToken, canManageUsers, ctrl.getAddForm);

router.post('/dashboard/accounts/new', verifyToken, canManageUsers, validate(adminAccountCreateSchema), ctrl.create);

router.get('/dashboard/accounts/:id/edit', verifyToken, canManageUsers, ctrl.getEditForm);

router.post('/dashboard/accounts/:id/edit', verifyToken, canManageUsers, validate(adminAccountUpdateSchema), ctrl.update);

router.post('/dashboard/accounts/:id/toggle-status', verifyToken, canManageUsers, ctrl.toggleBlock);

router.delete('/dashboard/accounts/:id', verifyToken, canManageUsers, ctrl.remove);

module.exports = router;
