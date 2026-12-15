const mongoose = require('mongoose');

const noteShareSchema = new mongoose.Schema(
  {
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      required: true,
      unique: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    shareToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    permission: {
      type: String,
      enum: ['view', 'comment'],
      default: 'view',
    },
    passcodeHash: {
      type: String,
      default: null,
      select: false,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    allowReactions: {
      type: Boolean,
      default: true,
    },
    allowRating: {
      type: Boolean,
      default: true,
    },
    showAuthorName: {
      type: Boolean,
      default: true,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
    reactions: {
      like: { type: Number, default: 0 },
      idea: { type: Number, default: 0 },
      love: { type: Number, default: 0 },
      fire: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('NoteShare', noteShareSchema);
