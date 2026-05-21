'use strict';

const { Worker } = require('bullmq');
const logger = require('../../config/logger');

const connection = { 
  host: process.env.REDIS_HOST || 'localhost', 
  port: process.env.REDIS_PORT || 6379 
};

const sendOrderConfirmationEmail = async (data) => {
  logger.info(`Sending order confirmation email to ${data.to} for order ${data.orderCode}`);
  // Add nodemailer or AWS SES logic here
  return true;
};

const emailWorker = new Worker('emails', async (job) => {
  if (job.name === 'order-confirmation') {
    await sendOrderConfirmationEmail(job.data);
  }
}, { connection });

emailWorker.on('completed', job => {
  logger.info(`Email job ${job.id} has completed!`);
});

emailWorker.on('failed', (job, err) => {
  logger.error(`Email job ${job.id} has failed with ${err.message}`);
});

module.exports = emailWorker;
