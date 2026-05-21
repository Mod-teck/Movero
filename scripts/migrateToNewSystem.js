'use strict';

/**
 * Migration Script: Link existing orders to new Customer accounts.
 *
 * What it does:
 *   1. Finds unique customers from existing orders (by phone number)
 *   2. Creates Customer accounts with temporary emails
 *   3. Links existing orders to the new customer accounts
 *
 * Usage:
 *   node scripts/migrateToNewSystem.js
 *
 * NOTE: Run this ONCE after deploying the new Customer model.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const crypto = require('crypto');
const connectDB = require('../config/db');

// Import models
const CustomerOrder = require('../models/CustomerOrder');
const Customer = require('../models/Customer');

async function migrate() {
  console.log('🔄 Starting migration...\n');

  await connectDB();

  // 1. Find unique customers by phone
  const uniqueCustomers = await CustomerOrder.aggregate([
    {
      $group: {
        _id: '$customer.primaryPhone',
        fullName: { $first: '$customer.fullName' },
        phone: { $first: '$customer.primaryPhone' },
        orderCount: { $sum: 1 },
        orders: { $push: '$_id' },
      },
    },
  ]);

  console.log(`📊 Found ${uniqueCustomers.length} unique customers from orders\n`);

  let created = 0;
  let skipped = 0;
  let linked = 0;
  let errors = 0;

  for (const cust of uniqueCustomers) {
    try {
      // Check if customer already exists
      const existing = await Customer.findOne({ phoneNumber: cust.phone });
      if (existing) {
        // Link orders to existing customer
        const result = await CustomerOrder.updateMany(
          { _id: { $in: cust.orders }, customerId: null },
          { customerId: existing._id },
        );
        linked += result.modifiedCount;
        skipped++;
        continue;
      }

      // Generate temp email
      const email = `${cust.phone}@temp.vero.com`;
      const tempPassword = crypto.randomBytes(16).toString('hex');

      // Split name
      const parts = (cust.fullName || '').split(' ');
      const firstName = parts[0] || 'عميل';
      const lastName = parts.slice(1).join(' ') || 'فيرو';

      // Create customer
      const customer = new Customer({
        firstName,
        lastName,
        email,
        password: tempPassword,
        phoneNumber: cust.phone,
        isEmailVerified: false,
        accountStatus: 'active',
      });
      await customer.save();

      // Link orders
      const result = await CustomerOrder.updateMany(
        { _id: { $in: cust.orders } },
        { customerId: customer._id },
      );

      created++;
      linked += result.modifiedCount;
      console.log(`  ✅ ${cust.fullName} — ${cust.orderCount} orders linked`);
    } catch (error) {
      errors++;
      console.error(`  ❌ Error: ${cust.fullName} — ${error.message}`);
    }
  }

  console.log('\n═══════════════════════════════════════');
  console.log(`  Created: ${created} customers`);
  console.log(`  Skipped: ${skipped} (already existed)`);
  console.log(`  Linked:  ${linked} orders`);
  console.log(`  Errors:  ${errors}`);
  console.log('═══════════════════════════════════════\n');

  await mongoose.disconnect();
  console.log('✅ Migration complete!');
}

migrate().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
