'use strict';

const Feedback = require('../models/Feedback');
const feedbackService = require('../services/feedbackService');
const logger = require('../config/logger');

exports.submitFeedback = async (req, res, next) => {
  try {
    const { type, message, guestName, guestEmail, guestPhone } = req.body;

    const result = await feedbackService.submitFeedback({
      type,
      message,
      customerId: req.customerId || null,
      customerName: req.customerId ? undefined : (guestName || 'زائر'),
      customerEmail: req.customerId ? undefined : guestEmail,
      customerPhone: req.customerId ? undefined : guestPhone,
    });

    logger.info('Feedback submitted', { type, feedbackId: result._id });

    res.status(201).json({
      success: true,
      message: 'تم إرسال رسالتك بنجاح. سنتواصل معك قريباً.',
      data: { feedbackId: result._id },
    });
  } catch (error) { next(error); }
};

exports.getCustomerFeedback = async (req, res, next) => {
  try {
    const feedback = await Feedback.find({ customerId: req.customerId })
      .sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: feedback });
  } catch (error) { next(error); }
};

exports.adminListFeedback = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const filters = {};
    if (req.query.type) filters.type = req.query.type;
    if (req.query.status) filters.status = req.query.status;
    if (req.query.priority) filters.priority = req.query.priority;
    if (req.query.q) filters.search = req.query.q;

    const result = await feedbackService.getFeedbackList(page, 20, filters);

    const unreadCount = await feedbackService.getUnreadCount();

    res.render('dashboard/feedback/index', {
      title: 'MoVero Admin — الشكاوي والمقترحات',
      description: 'إدارة الشكاوي والمقترحات',
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      feedback: result.feedback,
      total: result.total,
      currentPage: result.page,
      totalPages: result.pages,
      activeType: req.query.type || '',
      activeStatus: req.query.status || '',
      activePriority: req.query.priority || '',
      activeSearch: req.query.q || '',
      unreadCount,
      STATUS_LABELS: {
        new: 'جديد', read: 'مقروء', in_progress: 'قيد المعالجة',
        resolved: 'تم الحل', closed: 'مغلق',
      },
      PRIORITY_LABELS: {
        low: 'منخفض', medium: 'متوسط', high: 'عالي', urgent: 'عاجل',
      },
      TYPE_LABELS: { suggestion: 'اقتراح', complaint: 'شكوى', inquiry: 'استفسار' },
    });
  } catch (error) { next(error); }
};

exports.adminViewFeedback = async (req, res, next) => {
  try {
    const { id } = req.params;
    const item = await feedbackService.getFeedbackById(id);

    if (!item) {
      return res.status(404).render('error', {
        title: 'غير موجود', statusCode: 404,
        message: 'الرسالة غير موجودة',
      });
    }

    await feedbackService.markAsRead(id, req.admin._id);

    res.render('dashboard/feedback/details', {
      title: 'MoVero Admin — تفاصيل الرسالة',
      description: 'عرض تفاصيل الشكوى أو الاقتراح',
      admin: req.admin,
      csrfToken: res.locals.csrfToken,
      item,
      STATUS_LABELS: {
        new: 'جديد', read: 'مقروء', in_progress: 'قيد المعالجة',
        resolved: 'تم الحل', closed: 'مغلق',
      },
      PRIORITY_LABELS: {
        low: 'منخفض', medium: 'متوسط', high: 'عالي', urgent: 'عاجل',
      },
      TYPE_LABELS: { suggestion: 'اقتراح', complaint: 'شكوى', inquiry: 'استفسار' },
    });
  } catch (error) { next(error); }
};

exports.adminMarkRead = async (req, res, next) => {
  try {
    await feedbackService.markAsRead(req.params.id, req.admin._id);
    res.json({ success: true, message: 'تم تحديث الحالة' });
  } catch (error) {
    if (error.isOperational) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

exports.adminRespond = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || message.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'الرد مطلوب' });
    }
    await feedbackService.respondToFeedback(
      req.params.id,
      { message: message.trim() },
      req.admin._id,
    );
    res.json({ success: true, message: 'تم إرسال الرد' });
  } catch (error) {
    if (error.isOperational) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

exports.adminUpdateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    await feedbackService.updateFeedbackStatus(req.params.id, status, req.admin._id);
    res.json({ success: true, message: 'تم تحديث الحالة' });
  } catch (error) {
    if (error.isOperational) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

exports.adminUnreadCount = async (req, res, next) => {
  try {
    const count = await feedbackService.getUnreadCount();
    res.json({ success: true, unread: count });
  } catch (error) { next(error); }
};

exports.adminAddNote = async (req, res, next) => {
  try {
    const { note } = req.body;
    if (!note || note.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'الملاحظة مطلوبة' });
    }
    await feedbackService.addInternalNote(req.params.id, note.trim(), req.admin._id);
    res.json({ success: true, message: 'تم إضافة الملاحظة' });
  } catch (error) {
    if (error.isOperational) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};
