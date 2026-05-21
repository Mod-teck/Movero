'use strict';

exports.CATEGORIES = Object.freeze({
  MEN: 'men', 
  WOMEN: 'women', 
  KITS: 'kids', 
  PERFUMES: 'perfumes', 
  SPORTS: 'sports',
});

exports.ORDER_STATUS = Object.freeze({
  PENDING_REVIEW: 'pending_review', 
  PENDING_PREPARATION: 'pending_preparation',
  PENDING_DELIVERY: 'pending_delivery', 
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

exports.ADMIN_ROLES = Object.freeze({
  SUPERADMIN: 'superadmin', 
  ADMIN: 'admin',
  MANAGER: 'manager', 
  EMPLOYEE: 'employee',
});
