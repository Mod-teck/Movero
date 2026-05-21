"use strict";

const Admin = require("../models/Admin");
const logger = require("../config/logger");

const PER_PAGE = 50;

const ROLE_LABELS = {
  superadmin: "مشرف عام",
  admin: "مدير",
  manager: "مسؤول",
  employee: "موظف",
};

const ROLE_PERMISSIONS = {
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
  admin: {
    canViewFinancials: true,
    canManageExpenses: true,
    canReviewOrders: true,
    canUpdateOrderStatus: true,
    canCancelOrders: false,
    canManageUsers: false,
    canBlockUsers: false,
    canResetOwnPassword: true,
  },
  manager: {
    canViewFinancials: true,
    canManageExpenses: true,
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

const getPermissionList = () => [
  { key: "canViewFinancials", label: "عرض التقارير المالية" },
  { key: "canManageExpenses", label: "إدارة المصروفات" },
  { key: "canReviewOrders", label: "مراجعة الطلبات" },
  { key: "canUpdateOrderStatus", label: "تحديث حالة الطلب" },
  { key: "canCancelOrders", label: "إلغاء الطلبات" },
  { key: "canManageUsers", label: "إدارة المستخدمين" },
  { key: "canBlockUsers", label: "حظر المستخدمين" },
  { key: "canResetOwnPassword", label: "تغيير كلمة المرور" },
];

const getList = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const skip = (page - 1) * PER_PAGE;

    const [admins, total] = await Promise.all([
      Admin.find()
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(PER_PAGE)
        .lean(),
      Admin.countDocuments(),
    ]);

    res.render("admin/index", {
      title: "MoVero Admin — إدارة الحسابات",
      description: "إدارة حسابات المشرفين",
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      admins,
      page,
      pages: Math.ceil(total / PER_PAGE),
      total,
      ROLE_LABELS,
      created: req.query.created,
      updated: req.query.updated,
    });
  } catch (error) {
    next(error);
  }
};

const getAddForm = async (req, res) => {
  res.render("admin/add", {
    title: "MoVero Admin — إضافة مشرف",
    description: "إضافة مشرف جديد",
    admin: req.admin,
    csrfToken: res.locals.csrfToken,
    error: null,
    formData: {},
    permissionList: getPermissionList(),
    ROLE_LABELS,
    ROLE_PERMISSIONS,
  });
};

const create = async (req, res, next) => {
  try {
    const { username, email, password, role, permissions } = req.body;

    const existing = await Admin.findOne({ username });
    if (existing) {
      return res.status(400).render("admin/add", {
        title: "MoVero Admin — إضافة مشرف",
        description: "إضافة مشرف جديد",
        admin: req.admin,
        csrfToken: res.locals.csrfToken,
        error: "اسم المستخدم موجود بالفعل.",
        formData: req.body,
        permissionList: getPermissionList(),
        ROLE_LABELS,
        ROLE_PERMISSIONS,
      });
    }

    const defaultPermissions = ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.employee;
    const finalPermissions = permissions
      ? { ...defaultPermissions, ...permissions }
      : defaultPermissions;

    await Admin.create({
      username,
      email: email || undefined,
      password,
      role,
      permissions: finalPermissions,
      createdBy: req.admin.id,
    });

    logger.info("Admin created", { createdBy: req.admin.id, username });
    res.redirect("/dashboard/accounts?created=1");
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).render("admin/add", {
        title: "MoVero Admin — إضافة مشرف",
        description: "إضافة مشرف جديد",
        admin: req.admin,
        csrfToken: res.locals.csrfToken,
        error: messages.join(" — "),
        formData: req.body,
        permissionList: getPermissionList(),
        ROLE_LABELS,
        ROLE_PERMISSIONS,
      });
    }
    if (error.code === 11000) {
      return res.status(400).render("admin/add", {
        title: "MoVero Admin — إضافة مشرف",
        description: "إضافة مشرف جديد",
        admin: req.admin,
        csrfToken: res.locals.csrfToken,
        error: "اسم المستخدم أو البريد الإلكتروني موجود بالفعل.",
        formData: req.body,
        permissionList: getPermissionList(),
        ROLE_LABELS,
        ROLE_PERMISSIONS,
      });
    }
    next(error);
  }
};

const getEditForm = async (req, res, next) => {
  try {
    const target = await Admin.findById(req.params.id).select("-password").lean();
    if (!target) {
      return res.status(404).render("error", {
        title: "المستخدم غير موجود",
        statusCode: 404,
        message: "المشرف المطلوب غير موجود.",
      });
    }

    res.render("admin/edit", {
      title: `MoVero Admin — تعديل: ${target.username}`,
      description: "تعديل بيانات المشرف",
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      target,
      error: null,
      permissionList: getPermissionList(),
      ROLE_LABELS,
    });
  } catch (error) {
    next(error);
  }
};

const update = async (req, res, next) => {
  try {
    const target = await Admin.findById(req.params.id);
    if (!target) {
      return res.status(404).render("error", {
        title: "المستخدم غير موجود",
        statusCode: 404,
        message: "المشرف المطلوب غير موجود.",
      });
    }

    if (target.role === "superadmin" && req.admin.id !== target._id.toString()) {
      return res.status(403).render("error", {
        title: "غير مصرح",
        statusCode: 403,
        message: "لا يمكن تعديل حساب مشرف عام.",
      });
    }

    const { username, email, password, role, permissions } = req.body;

    if (username) target.username = username;
    if (email !== undefined) target.email = email || null;
    if (role) {
      target.role = role;
    }
    if (permissions) {
      // Merge custom permissions over current/role defaults
      const base = ROLE_PERMISSIONS[target.role] || ROLE_PERMISSIONS.employee;
      target.permissions = { ...base, ...permissions };
    }
    if (password && password.length >= 8) {
      target.password = password;
    }

    await target.save();

    logger.info("Admin updated", { updatedBy: req.admin.id, targetId: req.params.id });
    res.redirect("/dashboard/accounts?updated=1");
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      req.flashError = messages.join(" — ");
      return getEditForm(req, res, next);
    }
    next(error);
  }
};

const toggleBlock = async (req, res, next) => {
  try {
    const target = await Admin.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: "المستخدم غير موجود." });
    }

    if (target.role === "superadmin") {
      return res.status(403).json({ success: false, message: "لا يمكن حظر مشرف عام." });
    }

    if (target._id.toString() === req.admin.id) {
      return res.status(403).json({ success: false, message: "لا يمكن حظر نفسك." });
    }

    if (target.isActive) {
      target.isActive = false;
      target.blockedAt = new Date();
      target.blockedBy = req.admin.id;
    } else {
      target.isActive = true;
      target.blockedAt = null;
      target.blockedBy = null;
    }

    await target.save();

    const action = target.isActive ? "unblocked" : "blocked";
    logger.info(`Admin ${action}`, { by: req.admin.id, targetId: req.params.id });

    res.json({
      success: true,
      message: target.isActive ? "تم إلغاء حظر المستخدم." : "تم حظر المستخدم.",
      isActive: target.isActive,
    });
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    const target = await Admin.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: "المستخدم غير موجود." });
    }

    if (target.role === "superadmin") {
      return res.status(403).json({ success: false, message: "لا يمكن حذف مشرف عام." });
    }

    if (target._id.toString() === req.admin.id) {
      return res.status(403).json({ success: false, message: "لا يمكن حذف نفسك." });
    }

    await Admin.findByIdAndDelete(req.params.id);

    logger.info("Admin deleted", { by: req.admin.id, targetId: req.params.id });
    res.json({ success: true, message: "تم حذف المستخدم." });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getList,
  getAddForm,
  create,
  getEditForm,
  update,
  toggleBlock,
  remove,
};
