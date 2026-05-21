'use strict';

const Feedback = require('../models/Feedback');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');

const submitFeedback = async (data) => {
  const feedbackData = {
    type: data.type,
    message: data.message,
  };

  if (data.customerId) {
    feedbackData.customerId = data.customerId;
  } else {
    feedbackData.customerName = data.customerName || 'زائر';
    feedbackData.customerEmail = data.customerEmail || null;
    feedbackData.customerPhone = data.customerPhone || null;
  }

  const feedback = await Feedback.create(feedbackData);
  logger.info('Feedback submitted', { type: data.type, feedbackId: feedback._id });
  return feedback;
};

const getFeedbackList = async (page = 1, limit = 20, filters = {}) => {
  const query = {};
  if (filters.type) query.type = filters.type;
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  if (filters.search) {
    query.$or = [
      { customerName: { $regex: filters.search, $options: 'i' } },
      { customerEmail: { $regex: filters.search, $options: 'i' } },
      { message: { $regex: filters.search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [feedback, total] = await Promise.all([
    Feedback.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Feedback.countDocuments(query),
  ]);

  return { feedback, total, page: safePage, pages: Math.ceil(total / safeLimit) };
};

const getFeedbackById = async (id) => {
  return Feedback.findById(id).lean();
};

const markAsRead = async (feedbackId, adminId) => {
  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) throw new AppError('الرسالة غير موجودة', 404);

  if (feedback.status === 'new') {
    feedback.status = 'read';
  }

  if (!feedback.readBy.some(id => id && id.toString() === adminId.toString())) {
    feedback.readBy.push(adminId);
  }
  feedback.readAt = new Date();
  await feedback.save();
  return feedback;
};

const updateFeedbackStatus = async (feedbackId, status, adminId) => {
  const validStatuses = ['new', 'read', 'in_progress', 'resolved', 'closed'];
  if (!validStatuses.includes(status)) {
    throw new AppError('حالة غير صحيحة', 400);
  }

  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) throw new AppError('الرسالة غير موجودة', 404);

  feedback.status = status;
  if (status !== 'new') {
    if (!feedback.readBy.some(id => id && id.toString() === adminId.toString())) {
      feedback.readBy.push(adminId);
    }
    feedback.readAt = new Date();
  }
  await feedback.save();
  return feedback;
};

const respondToFeedback = async (feedbackId, response, adminId) => {
  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) throw new AppError('الرسالة غير موجودة', 404);

  feedback.response = {
    message: response.message,
    respondedBy: adminId,
    respondedAt: new Date(),
  };

  if (feedback.status === 'new' || feedback.status === 'read') {
    feedback.status = 'in_progress';
  }

  await feedback.save();
  return feedback;
};

const getUnreadCount = async () => {
  return Feedback.countDocuments({ status: 'new' });
};

const getFeedbackStats = async () => {
  const [total, byStatus, byType, unreadCount] = await Promise.all([
    Feedback.countDocuments(),
    Feedback.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Feedback.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
    Feedback.countDocuments({ status: 'new' }),
  ]);

  const statusMap = {};
  byStatus.forEach(s => { statusMap[s._id] = s.count; });

  const typeMap = {};
  byType.forEach(t => { typeMap[t._id] = t.count; });

  return { total, byStatus: statusMap, byType: typeMap, unread: unreadCount };
};

const addInternalNote = async (feedbackId, note, adminId) => {
  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) throw new AppError('الرسالة غير موجودة', 404);

  feedback.internalNotes.push({
    note: note,
    addedBy: adminId,
    addedAt: new Date()
  });

  await feedback.save();
  return feedback;
};

module.exports = {
  submitFeedback,
  getFeedbackList,
  getFeedbackById,
  markAsRead,
  updateFeedbackStatus,
  respondToFeedback,
  getUnreadCount,
  getFeedbackStats,
  addInternalNote,
};
