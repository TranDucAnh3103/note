const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      maxlength: [200, 'Note title cannot exceed 200 characters'],
    },
    content: {
      type: String,
      default: '',
      maxlength: [100000, 'Note content cannot exceed 100000 characters'],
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
      maxlength: [40, 'Language identifier cannot exceed 40 characters'],
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    summary: {
      type: String,
      default: '',
    },
    isAiProcessed: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: function (tags) {
          return tags.length <= 10;
        },
        message: 'Cannot have more than 10 tags',
      },
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    color: {
      type: String,
      default: null,
    },
    order: {
      type: Number,
      default: 0,
    },
    aiOrganizeStamp: { type: mongoose.Schema.Types.Mixed, select: false },
    wikiLinks: {
      type: [String],
      default: [],
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Create text index for full-text search
// Keep the note's code language separate from MongoDB's text search language.
noteSchema.index(
  { title: 'text', content: 'text', tags: 'text' },
  { name: 'notes_fulltext', language_override: 'textSearchLanguage' }
);

// Compound indexes for common queries
noteSchema.index({ folderId: 1, createdAt: -1 });
noteSchema.index({ isPinned: -1, createdAt: -1 });
noteSchema.index({ isArchived: 1, createdAt: -1 });
noteSchema.index({ tags: 1 });
noteSchema.index({ userId: 1 });
// MongoDB 4.4 compound indexes for fast chunk rebuilds & filtered scans
noteSchema.index({ userId: 1, deletedAt: 1, isArchived: 1, folderId: 1, isPinned: -1, updatedAt: -1 });
noteSchema.index({ userId: 1, deletedAt: 1, isArchived: 1, tags: 1, updatedAt: -1 });
noteSchema.index({ userId: 1, deletedAt: 1, wikiLinks: 1 });
// Automatically purge trashed notes after 30 days
noteSchema.index(
  { deletedAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
    partialFilterExpression: { deletedAt: { $type: 'date' } },
  }
);

// Virtual for preview (first 150 chars of content)
noteSchema.virtual('preview').get(function () {
  if (!this.content) return '';
  return this.content.substring(0, 150) + (this.content.length > 150 ? '...' : '');
});

module.exports = mongoose.model('Note', noteSchema);
