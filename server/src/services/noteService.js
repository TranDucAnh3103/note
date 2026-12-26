const mongoose = require('mongoose');
const Note = require('../models/Note');
const Folder = require('../models/Folder');
const ApiError = require('../utils/ApiError');
const NoteShare = require('../models/NoteShare');
const NoteComment = require('../models/NoteComment');
const NoteRevision = require('../models/NoteRevision');
const Notification = require('../models/Notification');
const { createZipBuffer } = require('../utils/zipBuilder');

async function verifyFolder(folderId, userId) {
  if (folderId && (!mongoose.isObjectIdOrHexString(folderId) || !await Folder.exists({ _id: folderId, userId }))) {
    throw new ApiError('Thư mục đã thay đổi hoặc không tồn tại. Hãy chọn lại thư mục.', 400);
  }
}

const ALLOWED_SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'order', 'deletedAt'];
const ALLOWED_FORMATS = ['markdown', 'code', 'plain'];
const TRASH_RETENTION_DAYS = 30;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const MAX_UNDO_BATCH = 200;
const MAX_REVISIONS_PER_NOTE = 15;

const normalizeWikiTitle = (title) =>
  String(title || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const extractWikiLinkTitles = (content) => {
  if (!content || typeof content !== 'string') return [];
  // Strip fenced code blocks and inline code spans before scanning for [[Wiki Links]]
  const withoutCode = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ');
  const matches = withoutCode.matchAll(/\[\[([^\]\n|]+?)(?:\|[^\]\n]+)?\]\]/g);
  const out = [];
  const seen = new Set();
  for (const m of matches) {
    const normalized = normalizeWikiTitle(m[1]);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
    if (out.length >= 50) break;
  }
  return out;
};

const safeArchiveFilename = (title) =>
  String(title || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'untitled';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Accept the legacy title representation alongside plain ampersands.
const noteSearchPattern = (text) =>
  escapeRegex(String(text).replace(/&(?:amp;)+/g, '&')).replace(/&/g, '&(?:amp;)*');

const getTrashExpirationCutoff = (now = Date.now()) =>
  new Date(now - TRASH_RETENTION_MS);

const buildUtcMonthBuckets = (count = 6, now = new Date()) => {
  const buckets = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    buckets.push({
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      count: 0,
    });
  }
  return buckets;
};

const normalizeObjectIdList = (ids) => {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.map((id) => String(id || '').trim()).filter((id) => mongoose.isValidObjectId(id)))];
};

class NoteService {
  async purgeExpiredTrash(userId) {
    if (!userId) return [];
    const cutoff = getTrashExpirationCutoff();
    const expired = await Note.find(
      { userId, deletedAt: { $ne: null, $lte: cutoff } },
      '_id'
    ).lean();

    if (expired.length === 0) return [];

    const expiredIds = expired.map((n) => n._id);
    await Promise.all([
      Note.deleteMany({ _id: { $in: expiredIds }, userId }),
      NoteShare.deleteMany({ noteId: { $in: expiredIds }, ownerId: userId }),
      NoteComment.deleteMany({ noteId: { $in: expiredIds } }),
      NoteRevision.deleteMany({ noteId: { $in: expiredIds }, userId }),
      Notification.deleteMany({ noteId: { $in: expiredIds }, userId }),
    ]);
    return expiredIds.map((id) => id.toString());
  }

  async getAll(query = {}) {
    const {
      folderId,
      search,
      tag,
      isPinned,
      isArchived = false,
      isDeleted = false,
      page = 1,
      limit = 20,
      sort,
      order = 'desc',
      userId,
    } = query;
    const filter = { userId };
    const viewingTrash = isDeleted === 'true' || isDeleted === true;

    if (viewingTrash) {
      await this.purgeExpiredTrash(userId);
      filter.deletedAt = { $ne: null };
    } else {
      filter.deletedAt = null;
      if (folderId) filter.folderId = folderId;
      if (tag) filter.tags = { $in: [tag] };
      if (typeof isPinned === 'boolean') filter.isPinned = isPinned;
      filter.isArchived = isArchived === 'true' || isArchived === true;
    }

    if (search) {
      const safeSearch = noteSearchPattern(search);
      filter.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { content: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const defaultSort = viewingTrash ? 'deletedAt' : 'createdAt';
    const requestedSort = sort || defaultSort;
    const safeSortField = ALLOWED_SORT_FIELDS.includes(requestedSort) ? requestedSort : defaultSort;
    const sortOptions = {};
    sortOptions[safeSortField] = order === 'asc' ? 1 : -1;

    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200);
    const skip = (currentPage - 1) * safeLimit;

    const [notes, total] = await Promise.all([
      Note.find(filter)
        .populate('folderId', 'name color')
        .sort(sortOptions)
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Note.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / safeLimit);

    return {
      notes,
      pagination: {
        total,
        page: currentPage,
        limit: safeLimit,
        totalPages,
        hasMore: currentPage < totalPages,
      },
    };
  }

  async getById(id, userId) {
    const note = await Note.findOne({ _id: id, userId, deletedAt: null })
      .populate('folderId', 'name color')
      .lean();
    return note;
  }

  async create(data) {
    await verifyFolder(data.folderId, data.userId);
    if (data.tags) {
      data.tags = data.tags.map((tag) => tag.trim().toLowerCase()).filter((tag) => tag.length > 0);
    }
    data.wikiLinks = extractWikiLinkTitles(data.content || '');
    const note = new Note(data);
    await note.save();
    return this.getById(note._id, data.userId);
  }

  async _saveRevisionSnapshot(existingNote, userId) {
    return NoteRevision.create({
      noteId: existingNote._id,
      userId,
      title: existingNote.title,
      content: existingNote.content || '',
      format: existingNote.format || 'markdown',
      language: existingNote.language || null,
      tags: Array.isArray(existingNote.tags) ? existingNote.tags : [],
      savedAt: new Date(),
    });
  }

  async _pruneRevisionHistory(noteId, userId) {
    const stale = await NoteRevision.find({ noteId, userId })
      .sort({ savedAt: -1, _id: -1 })
      .skip(MAX_REVISIONS_PER_NOTE)
      .select('_id')
      .lean();

    if (stale.length > 0) {
      await NoteRevision.deleteMany({ _id: { $in: stale.map((r) => r._id) } });
    }
  }

  async update(id, userId, data, expectedUpdatedAt, { requireRevision = false } = {}) {
    const filter = { _id: id, userId, deletedAt: null };
    if (expectedUpdatedAt !== undefined) filter.updatedAt = expectedUpdatedAt;
    const existing = await Note.findOne(filter).lean();
    if (!existing) return null;

    const allowedFields = [
      'title',
      'content',
      'format',
      'language',
      'folderId',
      'tags',
      'color',
      'isPinned',
      'isArchived',
      'order',
    ];
    const safeUpdate = {};
    for (const key of allowedFields) {
      if (data[key] !== undefined) {
        safeUpdate[key] = data[key];
      }
    }
    await verifyFolder(safeUpdate.folderId, userId);
    if (Array.isArray(safeUpdate.tags)) {
      safeUpdate.tags = safeUpdate.tags
        .map((tag) => String(tag).trim().toLowerCase())
        .filter((tag) => tag.length > 0);
    }
    if (safeUpdate.content !== undefined) {
      safeUpdate.wikiLinks = extractWikiLinkTitles(safeUpdate.content);
    }

    const contentChanged =
      (safeUpdate.content !== undefined && safeUpdate.content !== (existing.content || '')) ||
      (safeUpdate.title !== undefined && safeUpdate.title !== existing.title);
    const revisionChanged = contentChanged ||
      (safeUpdate.format !== undefined && safeUpdate.format !== (existing.format || 'markdown')) ||
      (safeUpdate.language !== undefined && safeUpdate.language !== (existing.language || null)) ||
      (safeUpdate.tags !== undefined && JSON.stringify(safeUpdate.tags) !== JSON.stringify(existing.tags || []));

    if (contentChanged) {
      safeUpdate.summary = '';
      safeUpdate.isAiProcessed = false;
    }

    safeUpdate.updatedAt = new Date(Math.max(Date.now(), new Date(existing.updatedAt || 0).getTime() + 1));
    const snapshot = requireRevision && revisionChanged ? await this._saveRevisionSnapshot(existing, userId) : null;
    let updated;
    try {
      updated = await Note.findOneAndUpdate(
        filter,
        { $set: safeUpdate },
        { new: true, runValidators: true, timestamps: false }
      );
    } finally {
      if (!updated && snapshot) {
        await NoteRevision.deleteOne({ _id: snapshot._id, userId }).catch((error) => {
          console.error('Unable to remove unused note revision:', error.message);
        });
      }
    }
    if (!updated) return null;
    if (revisionChanged) {
      await (async () => {
        if (!snapshot) await this._saveRevisionSnapshot(existing, userId);
        await this._pruneRevisionHistory(id, userId);
      })().catch((error) => {
        console.error('Unable to record note revision:', error.message);
      });
    }
    await updated.populate('folderId', 'name color');
    return updated.toObject();
  }

  async delete(id, userId, expectedUpdatedAt) {
    const filter = { _id: id, userId, deletedAt: null };
    if (expectedUpdatedAt !== undefined) filter.updatedAt = expectedUpdatedAt;
    const note = await Note.findOneAndUpdate(
      filter,
      { $set: { deletedAt: new Date(), isPinned: false } },
      { new: true }
    );
    return note;
  }

  async restore(id, userId) {
    const note = await Note.findOneAndUpdate(
      { _id: id, userId, deletedAt: { $ne: null } },
      { $set: { deletedAt: null } },
      { new: true }
    )
      .populate('folderId', 'name color')
      .lean();
    return note;
  }

  async bulkRestore(ids, userId) {
    const validIds = normalizeObjectIdList(ids);
    if (validIds.length === 0) return [];

    await Note.updateMany(
      { _id: { $in: validIds }, userId, deletedAt: { $ne: null } },
      { $set: { deletedAt: null } }
    );

    return Note.find({ _id: { $in: validIds }, userId, deletedAt: null })
      .populate('folderId', 'name color')
      .lean();
  }

  async togglePin(id, userId) {
    const note = await Note.findOne({ _id: id, userId, deletedAt: null });
    if (!note) return null;
    note.isPinned = !note.isPinned;
    await note.save();
    return this.getById(note._id, userId);
  }

  async toggleArchive(id, userId) {
    const note = await Note.findOne({ _id: id, userId, deletedAt: null });
    if (!note) return null;
    note.isArchived = !note.isArchived;
    if (note.isArchived) note.isPinned = false;
    await note.save();
    return this.getById(note._id, userId);
  }

  async getAllTags(userId) {
    const tags = await Note.distinct('tags', { userId, deletedAt: null });
    return tags.sort();
  }

  async deleteTag(tag, userId) {
    const result = await Note.updateMany(
      { userId, tags: tag, deletedAt: null },
      { $pull: { tags: tag } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async renameTag(oldTag, newTag, userId) {
    const formattedNewTag = newTag.trim().toLowerCase();
    const result = await Note.updateMany(
      { userId, tags: oldTag, deletedAt: null },
      { $set: { 'tags.$': formattedNewTag } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async moveToFolder(noteIds, folderId, userId) {
    const result = await Note.updateMany(
      { _id: { $in: noteIds }, userId, deletedAt: null },
      { $set: { folderId: folderId || null } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async bulkDelete(noteIds, userId) {
    const validIds = normalizeObjectIdList(noteIds);
    if (validIds.length === 0) return 0;
    const result = await Note.updateMany(
      { _id: { $in: validIds }, userId, deletedAt: null },
      { $set: { deletedAt: new Date(), isPinned: false } }
    );
    return result.modifiedCount;
  }

  async bulkArchive(noteIds, isArchived, userId) {
    const validIds = normalizeObjectIdList(noteIds);
    if (validIds.length === 0) return { modifiedCount: 0 };
    const nextArchived = Boolean(isArchived);
    const updateSet = { isArchived: nextArchived };
    if (nextArchived) updateSet.isPinned = false;

    const result = await Note.updateMany(
      { _id: { $in: validIds }, userId, deletedAt: null },
      { $set: updateSet }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async bulkTag(noteIds, addTags = [], removeTags = [], userId) {
    const validIds = normalizeObjectIdList(noteIds);
    if (validIds.length === 0) return { modifiedCount: 0 };

    const cleanAdd = Array.isArray(addTags)
      ? addTags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean)
      : [];
    const cleanRemove = new Set(
      Array.isArray(removeTags)
        ? removeTags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean)
        : []
    );

    const notes = await Note.find({
      _id: { $in: validIds },
      userId,
      deletedAt: null,
    })
      .select('_id tags')
      .lean();

    let modifiedCount = 0;
    for (const note of notes) {
      const nextTags = [];
      const seen = new Set();
      for (const existingTag of note.tags || []) {
        if (cleanRemove.has(existingTag) || seen.has(existingTag)) continue;
        seen.add(existingTag);
        nextTags.push(existingTag);
      }
      for (const addTag of cleanAdd) {
        if (seen.has(addTag) || nextTags.length >= 10) continue;
        seen.add(addTag);
        nextTags.push(addTag);
      }
      await Note.updateOne(
        { _id: note._id, userId },
        { $set: { tags: nextTags } }
      );
      modifiedCount += 1;
    }

    return { modifiedCount };
  }

  async getBacklinks(noteId, userId) {
    const note = await Note.findOne({ _id: noteId, userId, deletedAt: null })
      .select('_id title')
      .lean();
    if (!note) return null;

    const key = normalizeWikiTitle(note.title);
    if (!key) return [];

    return Note.find({
      userId,
      deletedAt: null,
      _id: { $ne: note._id },
      wikiLinks: key.includes('&') ? { $regex: `^${noteSearchPattern(key)}$` } : key,
    })
      .populate('folderId', 'name color')
      .select('_id title format folderId updatedAt')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();
  }

  async getRevisions(noteId, userId) {
    const exists = await Note.exists({ _id: noteId, userId, deletedAt: null });
    if (!exists) return null;

    return NoteRevision.find({ noteId, userId })
      .sort({ savedAt: -1, _id: -1 })
      .limit(MAX_REVISIONS_PER_NOTE)
      .lean();
  }

  async restoreRevision(noteId, revisionId, userId, expectedUpdatedAt) {
    if (!mongoose.isValidObjectId(revisionId)) return null;
    const rev = await NoteRevision.findOne({
      _id: revisionId,
      noteId,
      userId,
    }).lean();
    if (!rev) return null;

    const current = await Note.findOne({ _id: noteId, userId, deletedAt: null }).select('updatedAt').lean();
    if (!current) return null;
    const restored = await this.update(noteId, userId, {
      title: rev.title,
      content: rev.content,
      format: rev.format || 'markdown',
      language: rev.language || null,
      tags: rev.tags || [],
    }, expectedUpdatedAt ?? current.updatedAt ?? null, { requireRevision: true });
    if (!restored) throw new ApiError('Ghi chú đã thay đổi. Hãy xem lại bản hiện tại trước khi khôi phục.', 409);
    return restored;
  }

  async buildExportArchiveZip(userId) {
    const [notes, folders] = await Promise.all([
      Note.find({ userId, deletedAt: null })
        .populate('folderId', 'name color')
        .sort({ updatedAt: -1 })
        .lean(),
      Folder.find({ userId }).sort({ order: 1 }).lean(),
    ]);

    const usedPaths = new Set();
    const entries = [];

    for (const note of notes) {
      const folderDir = note.folderId?.name
        ? safeArchiveFilename(note.folderId.name)
        : 'Uncategorized';
      const baseTitle = safeArchiveFilename(note.title);
      const ext = note.format === 'plain' ? 'txt' : 'md';
      let filePath = `${folderDir}/${baseTitle}.${ext}`;
      let counter = 2;
      while (usedPaths.has(filePath.toLowerCase())) {
        filePath = `${folderDir}/${baseTitle} (${counter}).${ext}`;
        counter += 1;
      }
      usedPaths.add(filePath.toLowerCase());

      let fileContent = note.content || '';
      if (ext === 'md') {
        const frontmatter = [
          '---',
          `title: "${String(note.title || '').replace(/"/g, '\\"')}"`,
          `format: "${note.format || 'markdown'}"`,
          note.language ? `language: "${note.language}"` : null,
          `tags: [${(note.tags || []).map((t) => `"${t}"`).join(', ')}]`,
          `folder: "${note.folderId?.name || 'None'}"`,
          `archived: ${Boolean(note.isArchived)}`,
          `createdAt: ${new Date(note.createdAt).toISOString()}`,
          `updatedAt: ${new Date(note.updatedAt).toISOString()}`,
          '---',
          '',
        ]
          .filter((line) => line !== null)
          .join('\n');
        fileContent = `${frontmatter}${fileContent}`;
      }

      entries.push({
        name: filePath,
        data: fileContent,
        mtime: new Date(note.updatedAt || note.createdAt || Date.now()),
      });
    }

    entries.push({
      name: 'metadata.json',
      data: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          notesCount: notes.length,
          foldersCount: folders.length,
          folders: folders.map((f) => ({
            id: f._id.toString(),
            name: f.name,
            color: f.color,
            icon: f.icon,
          })),
        },
        null,
        2
      ),
    });

    const buffer = createZipBuffer(entries);
    const dateStamp = new Date().toISOString().slice(0, 10);
    return {
      filename: `memostack-backup-${dateStamp}.zip`,
      buffer,
      count: notes.length,
    };
  }

  async permanentDelete(ids, userId) {
    const validIds = normalizeObjectIdList(Array.isArray(ids) ? ids : [ids]);
    if (validIds.length === 0) {
      return { deletedCount: 0, deletedNotes: [] };
    }

    const snapshots = await Note.find({
      _id: { $in: validIds },
      userId,
      deletedAt: { $ne: null },
    }).lean();

    if (snapshots.length === 0) {
      return { deletedCount: 0, deletedNotes: [] };
    }

    const snapshotIds = snapshots.map((n) => n._id);
    await Promise.all([
      Note.deleteMany({
        _id: { $in: snapshotIds },
        userId,
        deletedAt: { $ne: null },
      }),
      NoteShare.deleteMany({ noteId: { $in: snapshotIds }, ownerId: userId }),
      NoteComment.deleteMany({ noteId: { $in: snapshotIds } }),
      NoteRevision.deleteMany({ noteId: { $in: snapshotIds }, userId }),
      Notification.deleteMany({ noteId: { $in: snapshotIds }, userId }),
    ]);

    return {
      deletedCount: snapshots.length,
      deletedNotes: snapshots,
    };
  }

  async emptyTrash(userId) {
    const snapshots = await Note.find({
      userId,
      deletedAt: { $ne: null },
    }).lean();

    if (snapshots.length > 0) {
      const noteIds = snapshots.map((n) => n._id);
      await Promise.all([
        Note.deleteMany({ _id: { $in: noteIds }, userId }),
        NoteShare.deleteMany({ noteId: { $in: noteIds }, ownerId: userId }),
        NoteComment.deleteMany({ noteId: { $in: noteIds } }),
        NoteRevision.deleteMany({ noteId: { $in: noteIds }, userId }),
        Notification.deleteMany({ noteId: { $in: noteIds }, userId }),
      ]);
    }

    return {
      deletedCount: snapshots.length,
      deletedNotes: snapshots,
    };
  }

  async undoPermanentDelete(notesPayload, userId) {
    if (!Array.isArray(notesPayload) || notesPayload.length === 0) {
      return { restoredCount: 0, notes: [] };
    }

    const objUserId = new mongoose.Types.ObjectId(userId);
    const items = notesPayload.slice(0, MAX_UNDO_BATCH);

    const candidateIds = normalizeObjectIdList(
      items.map((item) => item?._id || item?.id).filter(Boolean)
    );
    const existingById = new Map();
    if (candidateIds.length > 0) {
      const existing = await Note.find(
        { _id: { $in: candidateIds } },
        '_id userId'
      ).lean();
      for (const doc of existing) {
        existingById.set(doc._id.toString(), doc.userId.toString());
      }
    }

    const docsToInsert = [];
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const title = String(raw.title || '').trim().slice(0, 200);
      if (!title) continue;

      const rawId = raw._id || raw.id;
      const validId = rawId && mongoose.isValidObjectId(rawId) ? String(rawId) : null;
      let targetId;

      if (validId) {
        const existingOwner = existingById.get(validId);
        if (existingOwner === objUserId.toString()) {
          // Already restored for this user
          continue;
        }
        targetId = existingOwner ? new mongoose.Types.ObjectId() : new mongoose.Types.ObjectId(validId);
      } else {
        targetId = new mongoose.Types.ObjectId();
      }

      const rawFolderId =
        raw.folderId && typeof raw.folderId === 'object' ? raw.folderId._id : raw.folderId;
      const folderId =
        rawFolderId && mongoose.isValidObjectId(rawFolderId)
          ? new mongoose.Types.ObjectId(rawFolderId)
          : null;

      const tags = Array.isArray(raw.tags)
        ? raw.tags
            .map((t) => String(t || '').trim().toLowerCase())
            .filter((t) => t.length > 0)
            .slice(0, 10)
        : [];

      const deletedAt = raw.deletedAt && !Number.isNaN(Date.parse(raw.deletedAt))
        ? new Date(raw.deletedAt)
        : new Date();
      const createdAt = raw.createdAt && !Number.isNaN(Date.parse(raw.createdAt))
        ? new Date(raw.createdAt)
        : new Date();
      const updatedAt = raw.updatedAt && !Number.isNaN(Date.parse(raw.updatedAt))
        ? new Date(raw.updatedAt)
        : new Date();

      docsToInsert.push({
        _id: targetId,
        userId: objUserId,
        title,
        content: String(raw.content || '').slice(0, 100000),
        format: ALLOWED_FORMATS.includes(raw.format) ? raw.format : 'markdown',
        language: raw.language ? String(raw.language).trim().slice(0, 40) : null,
        folderId,
        summary: String(raw.summary || ''),
        isAiProcessed: Boolean(raw.isAiProcessed),
        tags,
        isPinned: false,
        isArchived: Boolean(raw.isArchived),
        color: raw.color ? String(raw.color) : null,
        order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : 0,
        deletedAt,
        createdAt,
        updatedAt,
      });
    }

    if (docsToInsert.length === 0) {
      return { restoredCount: 0, notes: [] };
    }

    await Note.collection.insertMany(docsToInsert, { ordered: false });
    const insertedIds = docsToInsert.map((d) => d._id);
    const notes = await Note.find({ _id: { $in: insertedIds }, userId: objUserId })
      .populate('folderId', 'name color')
      .lean();

    return {
      restoredCount: notes.length,
      notes,
    };
  }

  async getStats(userId) {
    await this.purgeExpiredTrash(userId);

    const objUserId = new mongoose.Types.ObjectId(userId);
    const now = new Date();
    const buckets = buildUtcMonthBuckets(6, now);
    const sixMonthsStart = new Date(Date.UTC(buckets[0].year, buckets[0].month - 1, 1));

    const [
      activeCount,
      archivedCount,
      trashedCount,
      pinnedCount,
      monthAgg,
      formatAgg,
    ] = await Promise.all([
      Note.countDocuments({ userId: objUserId, deletedAt: null, isArchived: false }),
      Note.countDocuments({ userId: objUserId, deletedAt: null, isArchived: true }),
      Note.countDocuments({ userId: objUserId, deletedAt: { $ne: null } }),
      Note.countDocuments({ userId: objUserId, deletedAt: null, isArchived: false, isPinned: true }),
      Note.aggregate([
        {
          $match: {
            userId: objUserId,
            deletedAt: null,
            createdAt: { $gte: sixMonthsStart },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Note.aggregate([
        {
          $match: {
            userId: objUserId,
            deletedAt: null,
            isArchived: false,
          },
        },
        {
          $group: {
            _id: { $ifNull: ['$format', 'markdown'] },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const monthMap = new Map();
    for (const row of monthAgg) {
      monthMap.set(`${row._id.year}-${row._id.month}`, row.count);
    }

    const byMonth = buckets.map((b) => ({
      year: b.year,
      month: b.month,
      count: monthMap.get(`${b.year}-${b.month}`) || 0,
    }));

    const byFormat = { markdown: 0, code: 0, plain: 0 };
    for (const row of formatAgg) {
      if (ALLOWED_FORMATS.includes(row._id)) {
        byFormat[row._id] = row.count;
      }
    }

    return {
      activeCount,
      archivedCount,
      trashedCount,
      pinnedCount,
      totalCount: activeCount + archivedCount,
      byMonth,
      byFormat,
      trashRetentionDays: TRASH_RETENTION_DAYS,
    };
  }
}

const noteServiceInstance = new NoteService();
module.exports = noteServiceInstance;
module.exports.TRASH_RETENTION_DAYS = TRASH_RETENTION_DAYS;
module.exports.TRASH_RETENTION_MS = TRASH_RETENTION_MS;
module.exports.MAX_REVISIONS_PER_NOTE = MAX_REVISIONS_PER_NOTE;
module.exports.getTrashExpirationCutoff = getTrashExpirationCutoff;
module.exports.buildUtcMonthBuckets = buildUtcMonthBuckets;
module.exports.normalizeWikiTitle = normalizeWikiTitle;
module.exports.extractWikiLinkTitles = extractWikiLinkTitles;
