'use strict';

const Admin = require('../models/Admin');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');

const ROLE_PERMISSIONS_MAP = {
  superadmin: {
    canViewFinancials: true,
    canManageExpenses: true,
    canReviewOrders: true,
    canUpdateOrderStatus: true,
    canCancelOrders: true,
    canManageUsers: true,
    canBlockUsers: true,
    canResetOwnPassword: true,
  },
  manager: {
    canViewFinancials: true,
    canManageExpenses: false,
    canReviewOrders: true,
    canUpdateOrderStatus: true,
    canCancelOrders: false,
    canManageUsers: false,
    canBlockUsers: false,
    canResetOwnPassword: true,
  },
  employee: {
    canViewFinancials: false,
    canManageExpenses: false,
    canReviewOrders: true,
    canUpdateOrderStatus: false,
    canCancelOrders: false,
    canManageUsers: false,
    canBlockUsers: false,
    canResetOwnPassword: true,
  },
};

const getRolePermissions = (role) => ROLE_PERMISSIONS_MAP[role] || ROLE_PERMISSIONS_MAP.employee;

const createAdminAccount = async (data, createdBy) => {
  const existing = await Admin.findOne({
    $or: [{ username: data.username }, { email: data.email }],
  }).lean();

  if (existing) {
    throw new AppError(
      existing.username === data.username
        ? 'اسم المستخدم موجود بالفعل'
        : 'البريد الإلكتروني موجود بالفعل',
      409,
    );
  }

  const permissions = data.permissions || getRolePermissions(data.role || 'employee');

  const admin = await Admin.create({
    username: data.username,
    email: data.email,
    password: data.password,
    role: data.role || 'employee',
    permissions,
    createdBy: createdBy?._id,
  });

  logger.info('Admin account created', { adminId: admin._id, role: admin.role, createdBy: createdBy?.username });
  return admin;
};

const updateAdminPermissions = async (adminId, permissions, updatedBy) => {
  const admin = await Admin.findById(adminId);
  if (!admin) throw new AppError('الحساب غير موجود', 404);

  if (admin.role === 'superadmin' && updatedBy.role !== 'superadmin') {
    throw new AppError('فقط السوبر أدمن يمكنه تعديل صلاحيات سوبر أدمن آخر', 403);
  }

  Object.assign(admin.permissions, permissions);
  await admin.save();

  logger.info('Admin permissions updated', { adminId, updatedBy: updatedBy?.username });
  return admin;
};

const toggleAdminStatus = async (adminId, isActive, modifiedBy) => {
  if (modifiedBy?._id?.toString() === adminId) {
    throw new AppError('لا يمكنك حظر نفسك', 400);
  }

  const admin = await Admin.findById(adminId);
  if (!admin) throw new AppError('الحساب غير موجود', 404);

  if (admin.role === 'superadmin' && modifiedBy.role !== 'superadmin') {
    throw new AppError('فقط السوبر أدمن يمكنه حظر سوبر أدمن آخر', 403);
  }

  admin.isActive = isActive;
  admin.blockedAt = isActive ? null : new Date();
  admin.blockedBy = isActive ? null : modifiedBy?._id;
  await admin.save();

  logger.info('Admin status toggled', { adminId, isActive, modifiedBy: modifiedBy?.username });
  return admin;
};

const listAdmins = async (page = 1, limit = 50, filters = {}) => {
  const query = {};
  if (filters.role) query.role = filters.role;
  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.search) {
    query.$or = [
      { username: { $regex: filters.search, $options: 'i' } },
      { email: { $regex: filters.search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (safePage - 1) * safeLimit;

  const [admins, total] = await Promise.all([
    Admin.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Admin.countDocuments(query),
  ]);

  return {
    admins,
    total,
    page: safePage,
    pages: Math.ceil(total / safeLimit),
    limit: safeLimit,
  };
};

const canPerformAction = (admin, permission) => {
  if (!admin) return false;
  if (admin.role === 'superadmin') return true;
  return admin.permissions && admin.permissions[permission] === true;
};

const getAdminById = async (adminId) => {
  return Admin.findById(adminId).lean();
};

module.exports = {
  createAdminAccount,
  updateAdminPermissions,
  toggleAdminStatus,
  listAdmins,
  canPerformAction,
  getAdminById,
  getRolePermissions,
  ROLE_PERMISSIONS_MAP,
};
