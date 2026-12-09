const mongoose = require('mongoose');

const chunkNoteItemSchema = new mongoose.Schema(
  {
    noteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Note', required: true },
    title: { type: String, default: '' },
    normalizedTitle: { type: String, default: '' },
    tags: { type: [String], default: [] },
    folderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Folder', default: null },
    folderName: { type: String, default: '' },
    isPinned: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    contentLength: { type: Number, default: 0 },
    preview: { type: String, default: '' },
    updatedAt: { type: Date, default: null },
    createdAt: { type: Date, default: null },
  },
  { _id: false }
);

const noteChunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    chunkType: {
      type: String,
      enum: ['folder', 'tag', 'title_group'],
      required: true,
    },
    groupKey: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    chunkIndex: {
      type: Number,
      default: 1,
      min: 1,
    },
    capacity: {
      type: Number,
      default: 10,
      min: 1,
    },
    noteCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalGroupNotes: {
      type: Number,
      default: 0,
      min: 0,
    },
    isFull: {
      type: Boolean,
      default: false,
    },
    isMergeCandidate: {
      type: Boolean,
      default: false,
    },
    searchText: {
      type: String,
      default: '',
    },
    items: {
      type: [chunkNoteItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// MongoDB 4.4 compatible compound indexes for O(1) chunk lookups, merge candidate scans & sorting
noteChunkSchema.index({ userId: 1, chunkType: 1, groupKey: 1, chunkIndex: 1 }, { unique: true });
noteChunkSchema.index({ userId: 1, chunkType: 1, isMergeCandidate: 1, totalGroupNotes: -1, updatedAt: -1 });
noteChunkSchema.index({ userId: 1, chunkType: 1, noteCount: -1, updatedAt: -1 });

module.exports = mongoose.model('NoteChunk', noteChunkSchema);
