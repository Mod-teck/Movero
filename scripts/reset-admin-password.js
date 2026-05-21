require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const ADMIN_USERNAME = process.argv[2] || process.env.ADMIN_USERNAME || 'vero-admin';
const NEW_PASSWORD = process.argv[3];

if (!NEW_PASSWORD) {
  console.error('Usage: node scripts/reset-admin-password.js [username] <new-password>');
  console.error('       node scripts/reset-admin-password.js newPass123');
  process.exit(1);
}

if (NEW_PASSWORD.length < 8) {
  console.error('Password must be at least 8 characters');
  process.exit(1);
}

async function reset() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Admin = require('../models/Admin');

  const admin = await Admin.findOne({ username: ADMIN_USERNAME });
  if (!admin) {
    console.error(`Admin "${ADMIN_USERNAME}" not found`);
    process.exit(1);
  }

  admin.password = NEW_PASSWORD;
  await admin.save();

  console.log(`Password for "${ADMIN_USERNAME}" reset successfully.`);
  process.exit(0);
}

reset().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
