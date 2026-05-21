'use strict';

const logger = require('../config/logger');

/**
 * Email Service
 *
 * Abstraction layer for sending emails.
 * Currently uses console logging in development mode.
 * In production, integrate with NodeMailer + Gmail/SendGrid/AWS SES.
 *
 * To enable real email sending:
 *   1. Set EMAIL_SERVICE, EMAIL_USER, EMAIL_PASSWORD in .env
 *   2. Uncomment the nodemailer transport below
 *   3. npm install nodemailer (add to dependencies)
 */

// ── Configuration ─────────────────────────────────────────

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5000';

// ── Uncomment when nodemailer is installed ─────────────────
// const nodemailer = require('nodemailer');
// const transporter = nodemailer.createTransport({
//   service: process.env.EMAIL_SERVICE || 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASSWORD,
//   },
// });

/**
 * Send an email (placeholder — logs in development).
 * @param {Object} options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML body
 */
const sendEmail = async ({ to, subject, html }) => {
  if (process.env.NODE_ENV === 'production' && process.env.EMAIL_USER) {
    // Production: use nodemailer
    // await transporter.sendMail({
    //   from: process.env.EMAIL_FROM || 'VERO <noreply@vero.com>',
    //   to,
    //   subject,
    //   html,
    // });
    logger.info('Email sent', { to, subject });
  } else {
    // Development: log to console
    logger.info('Email (dev mode — not sent)', { to, subject });
    console.log(`\n📧 Email to: ${to}`);
    console.log(`   Subject: ${subject}`);
    console.log(`   Body preview: ${html.substring(0, 200)}...\n`);
  }
};

/**
 * Send email verification email.
 * @param {string} email - Recipient email
 * @param {string} token - Raw verification token
 */
const sendVerificationEmail = async (email, token) => {
  const verificationUrl = `${CLIENT_URL}/auth/verify-email/${token}`;

  const html = `
    <div dir="rtl" style="font-family: 'Cairo', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #1a1a2e; font-size: 28px;">VERO</h1>
      </div>
      
      <div style="background: #f8f9fa; border-radius: 12px; padding: 30px;">
        <h2 style="color: #1a1a2e; margin-bottom: 16px;">تأكيد البريد الإلكتروني</h2>
        <p style="color: #555; line-height: 1.8;">
          مرحباً بك في VERO! يرجى الضغط على الزر أدناه لتأكيد بريدك الإلكتروني وتفعيل حسابك.
        </p>
        
        <div style="text-align: center; padding: 24px 0;">
          <a href="${verificationUrl}" 
             style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    padding: 14px 32px;
                    border-radius: 8px;
                    text-decoration: none;
                    font-weight: bold;
                    font-size: 16px;
                    display: inline-block;">
            تأكيد البريد الإلكتروني
          </a>
        </div>
        
        <p style="color: #888; font-size: 13px;">
          هذا الرابط صالح لمدة 24 ساعة. إذا لم تطلب إنشاء حساب، يمكنك تجاهل هذه الرسالة.
        </p>
        
        <p style="color: #888; font-size: 12px; word-break: break-all;">
          الرابط: ${verificationUrl}
        </p>
      </div>
      
      <div style="text-align: center; padding: 20px 0; color: #999; font-size: 12px;">
        <p>© 2026 VERO. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  `;

  await sendEmail({
    to: email,
    subject: 'VERO — تأكيد البريد الإلكتروني',
    html,
  });
};

/**
 * Send password reset email.
 * @param {string} email - Recipient email
 * @param {string} token - Raw reset token
 */
const sendPasswordResetEmail = async (email, token) => {
  const resetUrl = `${CLIENT_URL}/auth/reset-password/${token}`;

  const html = `
    <div dir="rtl" style="font-family: 'Cairo', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #1a1a2e; font-size: 28px;">VERO</h1>
      </div>
      
      <div style="background: #f8f9fa; border-radius: 12px; padding: 30px;">
        <h2 style="color: #1a1a2e; margin-bottom: 16px;">إعادة تعيين كلمة المرور</h2>
        <p style="color: #555; line-height: 1.8;">
          لقد طلبت إعادة تعيين كلمة المرور لحسابك في VERO. اضغط على الزر أدناه لإنشاء كلمة مرور جديدة.
        </p>
        
        <div style="text-align: center; padding: 24px 0;">
          <a href="${resetUrl}" 
             style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                    color: white;
                    padding: 14px 32px;
                    border-radius: 8px;
                    text-decoration: none;
                    font-weight: bold;
                    font-size: 16px;
                    display: inline-block;">
            إعادة تعيين كلمة المرور
          </a>
        </div>
        
        <p style="color: #888; font-size: 13px;">
          هذا الرابط صالح لمدة ساعة واحدة فقط. إذا لم تطلب إعادة التعيين، يمكنك تجاهل هذه الرسالة.
        </p>
        
        <p style="color: #888; font-size: 12px; word-break: break-all;">
          الرابط: ${resetUrl}
        </p>
      </div>
      
      <div style="text-align: center; padding: 20px 0; color: #999; font-size: 12px;">
        <p>© 2026 VERO. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  `;

  await sendEmail({
    to: email,
    subject: 'VERO — إعادة تعيين كلمة المرور',
    html,
  });
};

/**
 * Send welcome email after successful registration & verification.
 * @param {string} email - Recipient email
 * @param {string} firstName - Customer's first name
 */
const sendWelcomeEmail = async (email, firstName) => {
  const html = `
    <div dir="rtl" style="font-family: 'Cairo', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #1a1a2e; font-size: 28px;">VERO</h1>
      </div>
      
      <div style="background: #f8f9fa; border-radius: 12px; padding: 30px;">
        <h2 style="color: #1a1a2e; margin-bottom: 16px;">مرحباً بك يا ${firstName}! 🎉</h2>
        <p style="color: #555; line-height: 1.8;">
          تم تفعيل حسابك بنجاح. يمكنك الآن التسوق والاستمتاع بجميع مزايا VERO.
        </p>
        
        <div style="text-align: center; padding: 24px 0;">
          <a href="${CLIENT_URL}" 
             style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    padding: 14px 32px;
                    border-radius: 8px;
                    text-decoration: none;
                    font-weight: bold;
                    font-size: 16px;
                    display: inline-block;">
            ابدأ التسوق
          </a>
        </div>
      </div>
      
      <div style="text-align: center; padding: 20px 0; color: #999; font-size: 12px;">
        <p>© 2026 VERO. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  `;

  await sendEmail({
    to: email,
    subject: 'VERO — مرحباً بك!',
    html,
  });
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
};
