"use strict";

const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

/**
 * Authenticate admin by username and password.
 * Returns null if credentials are invalid (no leak of which field is wrong).
 * Returns { blocked: true, message } if the account is blocked/inactive.
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{token: string, admin: object}|null|{blocked: boolean, message: string}>}
 */
const authenticateAdmin = async (username, password) => {
  const admin = await Admin.findOne({ username });
  if (!admin) return null;

  const isValid = await admin.comparePassword(password);
  if (!isValid) return null;

  if (!admin.isActive || admin.blockedAt) {
    return {
      blocked: true,
      message: "تم تعطيل هذا الحساب. الرجاء التواصل مع المشرف.",
    };
  }

  const tokenPayload = {
    id: admin._id,
    username: admin.username,
    role: admin.role,
    permissions: admin.permissions,
  };
  const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
  });

  admin.lastLogin = new Date();
  await admin.save();

  return { token, admin };
};

module.exports = { authenticateAdmin };
