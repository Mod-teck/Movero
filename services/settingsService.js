const SiteSettings = require('../models/SiteSettings');

/**
 * Get the single site settings document.
 * Creates it with defaults if it doesn't exist yet.
 */
async function getSettings() {
  let settings = await SiteSettings.findById('site_settings').lean();
  if (!settings) {
    settings = await SiteSettings.create({ _id: 'site_settings' });
  }
  return settings;
}

/**
 * Update site settings.
 * @param {Object} updates - Partial settings object
 * @param {ObjectId} adminId - ID of admin making the change
 */
async function updateSettings(updates, adminId) {
  const settings = await SiteSettings.findByIdAndUpdate(
    'site_settings',
    { ...updates, updatedBy: adminId },
    { new: true, upsert: true, runValidators: true }
  );
  return settings;
}

/**
 * Get active payment methods only.
 */
async function getActivePaymentMethods() {
  const settings = await getSettings();
  return settings.paymentMethods || ['instapay', 'mobile_wallet', 'cash_on_delivery'];
}

/**
 * Get contact information.
 */
async function getContactInfo() {
  const settings = await getSettings();
  return settings.contact || {};
}

/**
 * Get landing page section visibility config.
 */
async function getLandingSections() {
  const settings = await getSettings();
  return settings.landingSections || {};
}

module.exports = {
  getSettings,
  updateSettings,
  getActivePaymentMethods,
  getContactInfo,
  getLandingSections,
};
