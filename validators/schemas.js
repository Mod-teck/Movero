"use strict";

const { z } = require("zod");

const loginSchema = z.object({
  username: z.string().trim().min(1, "اسم المستخدم مطلوب").max(50),
  password: z.string().min(1, "كلمة المرور مطلوبة").max(128),
});

// Helper: coerce "true"/"false" strings from HTML forms into real booleans
const boolFromFormString = z.preprocess(
  (val) => {
    if (typeof val === "string") return val === "true";
    return val;
  },
  z.boolean().optional(),
);

const permissionsSchema = z.object({
  canViewFinancials: boolFromFormString,
  canManageExpenses: boolFromFormString,
  canReviewOrders: boolFromFormString,
  canUpdateOrderStatus: boolFromFormString,
  canCancelOrders: boolFromFormString,
  canManageUsers: boolFromFormString,
  canBlockUsers: boolFromFormString,
  canResetOwnPassword: boolFromFormString,
}).optional();

const adminAccountCreateSchema = z.object({
  username: z.string().trim().min(3, "اسم المستخدم 3 أحرف على الأقل").max(30),
  email: z.string().trim().email("البريد الإلكتروني غير صحيح"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(128),
  role: z.enum(["superadmin", "admin", "manager", "employee"]).optional().default("employee"),
  permissions: permissionsSchema,
});

const adminAccountUpdateSchema = z.object({
  username: z.string().trim().min(3, "اسم المستخدم 3 أحرف على الأقل").max(30).optional(),
  email: z.string().trim().email("البريد الإلكتروني غير صحيح").optional().or(z.literal("")),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(128).optional().or(z.literal("")),
  role: z.enum(["superadmin", "admin", "manager", "employee"]).optional(),
  permissions: permissionsSchema,
});

const customerPhoneSchema = z.object({
  number: z.string().trim().regex(/^01[0125]\d{8}$/, "رقم موبايل مصري غير صحيح"),
  type: z.enum(["mobile", "landline"]).optional().default("mobile"),
  isPrimary: z.boolean().optional().default(false),
  label: z.string().trim().max(50).optional().default("هاتف"),
});

const customerPhoneUpdateSchema = z.object({
  phones: z.array(customerPhoneSchema).min(1, "رقم واحد على الأقل").max(5, "حد أقصى 5 أرقام"),
});

const feedbackSubmitSchema = z.object({
  type: z.enum(["suggestion", "complaint", "inquiry"], { message: "نوع غير صحيح" }),
  message: z.string().trim().min(5, "الرسالة قصيرة جداً").max(1000, "الرسالة طويلة جداً"),
});

const feedbackResponseSchema = z.object({
  message: z.string().trim().min(2, "الرد مطلوب").max(1000, "الرد طويل جداً"),
});

const feedbackStatusSchema = z.object({
  status: z.enum(["new", "read", "in_progress", "resolved", "closed"]),
});

const sizeEntrySchema = z.object({
  size: z.string().trim().min(1, "المقاس مطلوب"),
  quantity: z.coerce.number().int().min(0, "الكمية يجب أن تكون 0 أو أكثر"),
  lowStockThreshold: z.coerce.number().int().min(1).optional().default(3),
  notifyOnLowStock: z.boolean().optional().default(true),
});

const productCreateSchema = z.object({
  name: z.string().trim().min(1, "اسم المنتج مطلوب").max(200),
  description: z.string().trim().max(2000).optional(),
  price: z.coerce.number().min(0.01, "السعر مطلوب"),
  discount: z.coerce.number().min(0).max(100).optional().default(0),
  costPrice: z.coerce.number().min(0).optional().default(0),
  sizes: z.preprocess(
    (val) => (typeof val === "string" ? JSON.parse(val) : val),
    z.array(sizeEntrySchema).min(1, "مقاس واحد على الأقل مطلوب"),
  ),
  isVisible: z.boolean().optional().default(true),
  autoHideOnOutOfStock: z.boolean().optional().default(true),
});

const productUpdateSchema = productCreateSchema.partial().extend({
  imagesToRemove: z.string().optional(),
});

// VALID_CATEGORIES_ARRAY removed because sections are dynamic now

const inventoryItemSchema = z.object({
  name: z.string().trim().min(1, "اسم الصنف مطلوب").max(200),
  season: z.enum(["summer", "winter", "autumn", "spring"], {
    message: "الموسم غير صحيح",
  }),
  gender: z.string().trim().min(1, "القسم مطلوب"),
});

const inventoryItemEditSchema = z.object({
  name: z.string().trim().min(1, "اسم الصنف مطلوب").max(200),
  season: z.enum(["summer", "winter", "autumn", "spring"], {
    message: "الموسم غير صحيح",
  }),
});

const expenseSchema = z.object({
  title: z.string().trim().min(1, "عنوان المصروف مطلوب").max(200),
  amount: z.coerce.number().min(0.01, "المبلغ مطلوب"),
  category: z.string().trim().max(100).optional().default("other"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "صيغة التاريخ غير صحيحة")
    .optional(),
  note: z.string().trim().max(500).optional(),
});

const orderStatusSchema = z.object({
  status: z.enum([
    "pending_review",
    "pending_preparation",
    "pending_delivery",
    "completed",
    "cancelled",
  ]),
  shippingMethod: z.enum(["company", "private_courier", "pickup"]).optional(),
  driverNumber: z.string().max(20).optional(),
  shippingCost: z.coerce.number().min(0).optional(),
});

const promoCodeCreateSchema = z.object({
  code: z.string().trim().min(1).max(50),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce.number().min(0),
  maxUsage: z.coerce.number().int().min(1),
  expiresAt: z.string().optional(),
});

const promoCodeUpdateSchema = promoCodeCreateSchema.partial();

const customerInfoSchema = z.object({
  sessionId: z.string().min(1),
  customer: z.object({
    fullName: z.string().trim().min(2, "الاسم مطلوب").max(100),
    primaryPhone: z
      .string()
      .trim()
      .regex(/^01[0125]\d{8}$/, "رقم الموبايل غير صحيح"),
    secondaryPhone: z.string().trim().optional(),
  }),
  address: z.object({
    governorate: z.string().trim().min(1, "المحافظة مطلوبة"),
    area: z.string().trim().min(1, "المنطقة مطلوبة"),
    detailedAddress: z
      .string()
      .trim()
      .min(3, "العنوان بالتفصيل مطلوب")
      .max(300),
    buildingName: z.string().trim().min(1, "اسم المبنى مطلوب").max(100),
    floorNumber: z.string().trim().min(1, "رقم الطابق مطلوب").max(20),
    apartmentNumber: z.string().trim().min(1, "رقم الشقة مطلوب").max(20),
    landmark: z.string().trim().max(200).optional(),
    location: z.object({
      lat: z.coerce.number().min(22).max(32).nullable().optional(),
      lng: z.coerce.number().min(24).max(37).nullable().optional(),
    }).nullable().optional(),
  }),
});

const cartUpdateSchema = z.object({
  sessionId: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        selectedSize: z.string().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1, "السلة فارغة"),
});

const promoValidateSchema = z.object({
  sessionId: z.string().min(1),
  code: z
    .string()
    .trim()
    .min(1, "كود الخصم مطلوب.")
    .max(20, "كود الخصم لا يتجاوز 20 حرف.")
    .regex(/^[A-Za-z0-9-]+$/, "كود الخصم يحتوي على أحرف غير مسموحة."),
});

const orderSubmitSchema = z.object({
  sessionId: z.string().min(1),
  paymentMethod: z.enum([
    "cash_on_delivery",
    "instapay",
    "mobile_wallet",
    "vodafone_cash",
  ]),
});

module.exports = {
  loginSchema,
  adminAccountCreateSchema,
  adminAccountUpdateSchema,
  customerPhoneSchema,
  customerPhoneUpdateSchema,
  feedbackSubmitSchema,
  feedbackResponseSchema,
  feedbackStatusSchema,
  productCreateSchema,
  productUpdateSchema,
  inventoryItemSchema,
  inventoryItemEditSchema,
  expenseSchema,
  orderStatusSchema,
  promoCodeCreateSchema,
  promoCodeUpdateSchema,
  customerInfoSchema,
  cartUpdateSchema,
  promoValidateSchema,
  orderSubmitSchema,
};
