'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Customer = require('../models/Customer');
const logger = require('../config/logger');

const migrateCustomerPhones = async () => {
  await connectDB();

  const customers = await Customer.find({
    $or: [
      { phones: { $exists: false } },
      { phones: { $size: 0 } },
    ],
    phone: { $exists: true, $ne: null },
  }).lean();

  let updated = 0;
  for (const c of customers) {
    if (c.phone) {
      await Customer.updateOne(
        { _id: c._id },
        {
          $set: {
            phones: [{
              number: c.phone,
              type: 'mobile',
              isPrimary: true,
              label: 'الهاتف الرئيسي',
            }],
          },
        },
      );
      updated++;
    }
  }

  logger.info('Customer phones migration completed', {
    total: customers.length,
    updated,
  });

  await mongoose.disconnect();
};

migrateCustomerPhones().catch((err) => {
  logger.error('Customer phones migration failed', { error: err.message });
  process.exit(1);
});
