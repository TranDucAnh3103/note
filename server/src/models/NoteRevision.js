const mongoose = require('mongoose');

const noteRevisionSchema = new mongoose.Schema({
  noteId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  content: {
    type: String,
    default: '',
    maxlength: 100000,
  },
  format: {
    type: String,
    enum: ['markdown', 'code', 'plain'],
    default: 'markdown',
  },
  language: {
    type: String,
    default: null,
  },
  tags: {
    type: [String],
    default: [],
  },
  savedAt: {
    type: Date,
    default: Date.now,
  },
});

noteRevisionSchema.index({ noteId: 1, savedAt: -1 });

module.exports = mongoose.model('NoteRevision', noteRevisionSchema);
