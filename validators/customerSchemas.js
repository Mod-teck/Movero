'use strict';
const { z } = require('zod');

const customerRegisterSchema = z.object({
  fullName: z.string()
    .trim()
    .min(2, 'الاسم يجب أن يكون حرفين على الأقل')
    .max(100, 'الاسم لا يتجاوز 100 حرف'),
  email: z.string()
    .trim()
    .toLowerCase()
    .email('صيغة البريد الإلكتروني غير صحيحة')
    .max(254, 'البريد الإلكتروني طويل جداً'),
  password: z.string()
    .min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل')
    .max(128, 'كلمة المرور طويلة جداً'),
  confirmPassword: z.string()
    .min(1, 'تأكيد كلمة المرور مطلوب')
    .optional(),
  phone: z.string()
    .trim()
    .regex(/^01[0125]\d{8}$/, 'رقم هاتف مصري غير صحيح (مثال: 01012345678)')
    .optional(),
  phones: z.array(z.object({
    number: z.string().trim().regex(/^01[0125]\d{8}$/, 'رقم هاتف مصري غير صحيح'),
    type: z.enum(['mobile', 'landline']).optional().default('mobile'),
    isPrimary: z.boolean().optional().default(false),
    label: z.string().trim().max(50).optional().default('الهاتف الرئيسي'),
  })).min(1, 'رقم هاتف واحد على الأقل').max(5, 'حد أقصى 5 أرقام').optional(),
}).refine(data => {
  if (data.confirmPassword && data.password !== data.confirmPassword) {
    return false;
  }
  return true;
}, { message: 'كلمة المرور وتأكيدها غير متطابقين', path: ['confirmPassword'] })
.refine(data => {
  return !!data.phone || (data.phones && data.phones.length > 0);
}, { message: 'يجب إدخال رقم هاتف واحد على الأقل', path: ['phones'] });

const customerLoginSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email('صيغة البريد الإلكتروني غير صحيحة'),
  password: z.string()
    .min(1, 'كلمة المرور مطلوبة')
    .max(128, 'كلمة المرور طويلة جداً'),
});

const validGovernorates = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'البحر الأحمر', 'البحيرة', 'الفيوم', 'الغربية', 'الإسماعيلية', 'المنوفية', 'المنيا', 'القليوبية', 'الوادي الجديد', 'السويس', 'اسوان', 'اسيوط', 'بني سويف', 'بورسعيد', 'دمياط', 'الشرقية', 'جنوب سيناء', 'كفر الشيخ', 'مطروح', 'الأقصر', 'قنا', 'شمال سيناء', 'سوهاج'
];

const addAddressSchema = z.object({
  label:           z.string().trim().max(50).optional().default('المنزل'),
  governorate:     z.string().trim().min(1, 'المحافظة مطلوبة')
    .refine(v => validGovernorates.includes(v), 'المحافظة غير صحيحة'),
  area:            z.string().trim().min(1, 'المنطقة مطلوبة'),
  detailedAddress: z.string().trim().min(5, 'العنوان التفصيلي مطلوب').max(500),
  buildingName:    z.string().trim().min(1, 'اسم/رقم المبنى مطلوب'),
  floorNumber:     z.string().trim().min(1, 'رقم الدور مطلوب'),
  apartmentNumber: z.string().trim().min(1, 'رقم الشقة مطلوب'),
  landmark:        z.string().trim().max(200).optional().default(''),
});

const feedbackSchema = z.object({
  type:        z.enum(['suggestion', 'complaint', 'inquiry'], { message: 'نوع غير صحيح' }),
  message:     z.string().trim().min(5, 'الرسالة قصيرة جداً').max(1000, 'الرسالة طويلة جداً'),
  // Optional guest contact info (shown only to anonymous visitors)
  guestName:   z.string().trim().max(100).optional(),
  guestEmail:  z.string().trim().toLowerCase().email('بريد غير صحيح').optional().or(z.literal('')),
  guestPhone:  z.string().trim().regex(/^01[0125]\d{8}$/, 'هاتف غير صحيح').optional().or(z.literal('')),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(100, 'الاسم لا يتجاوز 100 حرف').optional(),
  email: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صحيح').optional(),
  phones: z.array(z.object({
    number: z.string().trim().regex(/^0[1-9]\d{7,9}$/, 'رقم الهاتف غير صحيح'),
    type: z.enum(['mobile', 'landline']).optional().default('mobile'),
    isPrimary: z.boolean().optional().default(false),
    label: z.string().trim().max(50).optional().default(''),
  })).min(1, 'رقم هاتف واحد على الأقل مطلوب').max(5, 'الحد الأقصى 5 أرقام').optional(),
});

const updatePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'كلمة المرور الحالية مطلوبة'),
  newPassword: z.string().min(8, 'يجب أن تكون 8 أحرف على الأقل').max(128),
  confirmPassword: z.string().min(1, 'تأكيد كلمة المرور مطلوب'),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'كلمة المرور وتأكيدها غير متطابقين',
  path: ['confirmPassword'],
});

module.exports = {
  customerRegisterSchema,
  customerLoginSchema,
  addAddressSchema,
  feedbackSchema,
  updateProfileSchema,
  updatePasswordSchema,
};
