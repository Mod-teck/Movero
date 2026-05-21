const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 12;

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email format'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
    },
    role: {
      type: String,
      default: 'employee',
      enum: ['superadmin', 'admin', 'manager', 'employee'],
    },
    permissions: {
      canViewFinancials: { type: Boolean, default: false },
      canManageExpenses: { type: Boolean, default: false },
      canReviewOrders: { type: Boolean, default: false },
      canUpdateOrderStatus: { type: Boolean, default: false },
      canCancelOrders: { type: Boolean, default: false },
      canManageUsers: { type: Boolean, default: false },
      canBlockUsers: { type: Boolean, default: false },
      canResetOwnPassword: { type: Boolean, default: true },
    },
    isActive: { type: Boolean, default: true },
    blockedAt: { type: Date, default: null },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    lastLogin: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

// NOTE: email index is created automatically via unique:true on the field above
adminSchema.index({ role: 1, isActive: 1 });

adminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

adminSchema.methods.toJSON = function () {
  const admin = this.toObject();
  delete admin.password;
  return admin;
};

const User = mongoose.model('Admin', adminSchema);

module.exports = User;
