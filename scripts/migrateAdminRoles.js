'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Admin = require('../models/Admin');
const logger = require('../config/logger');

const migrateAdminRoles = async () => {
  await connectDB();

  const result = await Admin.updateMany(
    { role: { $in: ['admin', 'superadmin'] } },
    [
      {
        $set: {
          role: {
            $switch: {
              branches: [
                { case: { $eq: ['$role', 'superadmin'] }, then: 'super_admin' },
                { case: { $eq: ['$role', 'admin'] }, then: 'manager' },
              ],
              default: 'employee',
            },
          },
          permissions: {
            canViewFinancials: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, false] },
            canManageExpenses: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, false] },
            canReviewOrders: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, true] },
            canUpdateOrderStatus: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, true] },
            canCancelOrders: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, false] },
            canManageUsers: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, false] },
            canBlockUsers: { $cond: [{ $eq: ['$role', 'superadmin'] }, true, false] },
            canResetOwnPassword: true,
          },
        },
      },
    ],
  );

  logger.info('Admin roles migration completed', {
    matched: result.matchedCount,
    modified: result.modifiedCount,
  });

  await mongoose.disconnect();
};

migrateAdminRoles().catch((err) => {
  logger.error('Admin roles migration failed', { error: err.message });
  process.exit(1);
});
