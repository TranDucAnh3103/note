const mongoose = require('mongoose');

const anchorSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['note', 'text-quote', 'pin'],
      default: 'note',
    },
    blockIndex: {
      type: Number,
      default: null,
    },
    exact: {
      type: String,
      default: null,
      maxlength: 300,
    },
    prefix: {
      type: String,
      default: null,
      maxlength: 80,
    },
    suffix: {
      type: String,
      default: null,
      maxlength: 80,
    },
    lineNumber: {
      type: Number,
      default: null,
    },
    xPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    yPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
  },
  { _id: false }
);

const noteCommentSchema = new mongoose.Schema(
  {
    shareId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NoteShare',
      required: true,
      index: true,
    },
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      required: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NoteComment',
      default: null,
      index: true,
    },
    authorType: {
      type: String,
      enum: ['guest', 'owner', 'user'],
      default: 'guest',
    },
    authorName: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      maxlength: [60, 'Author name cannot exceed 60 characters'],
    },
    authorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    guestTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    anchor: {
      type: anchorSchema,
      default: () => ({ type: 'note' }),
    },
    pinNumber: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'resolved'],
      default: 'open',
    },
  },
  {
    timestamps: true,
  }
);

noteCommentSchema.index({ noteId: 1, createdAt: 1 });
noteCommentSchema.index({ shareId: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model('NoteComment', noteCommentSchema);
