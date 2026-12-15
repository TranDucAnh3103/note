const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['comment', 'reply', 'rating', 'reaction'],
    default: 'comment',
  },
  noteId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    required: true,
  },
  noteTitle: {
    type: String,
    default: '',
    trim: true,
    maxlength: 200,
  },
  commentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NoteComment',
    default: null,
  },
  pinNumber: {
    type: Number,
    default: null,
  },
  actorName: {
    type: String,
    default: 'Khách',
    trim: true,
    maxlength: 60,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
