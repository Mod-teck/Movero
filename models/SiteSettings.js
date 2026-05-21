const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  phone:     { type: String, default: '' },
  email:     { type: String, default: '' },
  address:   { type: String, default: '' },
  facebook:  { type: String, default: '' },
  instagram: { type: String, default: '' },
  whatsapp:  { type: String, default: '' },
}, { _id: false });

const landingContentSchema = new mongoose.Schema({
  heroTitle:       { type: String, default: 'اكتشف عالم الموضة والأناقة' },
  heroSubtitle:    { type: String, default: 'تسوق أحدث صيحات الموضة بأسعار لا تقبل المنافسة وبجودة استثنائية' },
  promoText:       { type: String, default: 'عروض حصرية لفترة محدودة' },
}, { _id: false });

const landingSectionsSchema = new mongoose.Schema({
  showBestSellers:    { type: Boolean, default: true },
  showLatestProducts: { type: Boolean, default: true },
  showCategories:     { type: Boolean, default: true },
  showTestimonials:   { type: Boolean, default: false },
  showPromoBanner:    { type: Boolean, default: false },
}, { _id: false });

// Background images for each landing section
const sectionBackgroundsSchema = new mongoose.Schema({
  hero:           { type: String, default: '' },
  features:       { type: String, default: '' },
  bestSellers:    { type: String, default: '' },
  latestProducts: { type: String, default: '' },
  categories:     { type: String, default: '' },
  testimonials:   { type: String, default: '' },
  promoBanner:    { type: String, default: '' },
}, { _id: false });

// Payment method details (account info, phone numbers, etc.)
const paymentMethodDetailSchema = new mongoose.Schema({
  key:         { type: String, required: true }, // e.g. 'instapay'
  label:       { type: String, default: '' },    // e.g. 'إنستاباي'
  accountInfo: { type: String, default: '' },    // e.g. phone/account number
  notes:       { type: String, default: '' },    // extra instructions
  isActive:    { type: Boolean, default: true },
}, { _id: false });

const siteSettingsSchema = new mongoose.Schema({
  // Singleton pattern — only one document
  _id: { type: String, default: 'site_settings' },

  // Landing page section toggles
  landingSections: {
    type: landingSectionsSchema,
    default: () => ({})
  },

  // Landing page custom text
  landingContent: {
    type: landingContentSchema,
    default: () => ({})
  },

  // Background images per section
  sectionBackgrounds: {
    type: sectionBackgroundsSchema,
    default: () => ({})
  },

  // Active payment methods (simple list for compatibility)
  paymentMethods: {
    type: [String],
    enum: ['instapay', 'mobile_wallet', 'cash_on_delivery'],
    default: ['instapay', 'mobile_wallet', 'cash_on_delivery']
  },

  // Rich payment method details
  paymentMethodDetails: {
    type: [paymentMethodDetailSchema],
    default: [
      { key: 'instapay',        label: 'إنستاباي',             accountInfo: '', notes: '', isActive: true },
      { key: 'mobile_wallet',   label: 'محفظة موبايل',         accountInfo: '', notes: '', isActive: true },
      { key: 'cash_on_delivery',label: 'الدفع عند الاستلام',  accountInfo: '', notes: '', isActive: true },
    ]
  },

  // Contact info
  contact: {
    type: contactSchema,
    default: () => ({})
  },

  // Meta
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  }

}, { timestamps: true });

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
