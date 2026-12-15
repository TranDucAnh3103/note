const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { asyncHandler } = require('../middlewares');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

exports.getNotifications = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  sendSuccess(res, { notifications, unreadCount });
});

exports.markAsRead = asyncHandler(async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new ApiError('Invalid notification ID', 400));
  }
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  ).lean();

  if (!updated) {
    return next(new ApiError('Notification not found', 404));
  }

  sendSuccess(res, updated);
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );
  sendSuccess(res, { modifiedCount: result.modifiedCount });
});

exports.deleteNotification = asyncHandler(async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new ApiError('Invalid notification ID', 400));
  }
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  }).lean();

  if (!deleted) {
    return next(new ApiError('Notification not found', 404));
  }

  sendSuccess(res, { deletedId: req.params.id });
});
