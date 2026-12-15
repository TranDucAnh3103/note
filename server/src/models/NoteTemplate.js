const mongoose = require('mongoose');

const noteTemplateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Template name is required'],
      trim: true,
      maxlength: [100, 'Template name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [250, 'Template description cannot exceed 250 characters'],
    },
    format: {
      type: String,
      enum: ['markdown', 'code', 'plain'],
      default: 'markdown',
    },
    language: {
      type: String,
      default: null,
      trim: true,
      maxlength: 40,
    },
    content: {
      type: String,
      default: '',
      maxlength: [50000, 'Template content cannot exceed 50000 characters'],
    },
    tags: {
      type: [String],
      default: [],
    },
    icon: {
      type: String,
      default: 'file-text',
    },
  },
  {
    timestamps: true,
  }
);

noteTemplateSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('NoteTemplate', noteTemplateSchema);
