const Note = require('../models/Note');
const Folder = require('../models/Folder');
const NoteChunk = require('../models/NoteChunk');
const embeddingService = require('./embeddingService');

const DEFAULT_CHUNK_SIZE = 10;
const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const VN_STOP_WORDS = new Set([
  'cua', 'cho', 'va', 'cac', 'mot', 'nhung', 'nay', 'kia', 'do', 'note', 'ghi',
  'chu', 'bang', 'voi', 'trong', 'tren', 'khi', 've', 'theo', 'tu', 'den', 'lai',
  'the', 'and', 'for', 'with', 'from', 'into', 'part', 'phan', 'tap', 'ban', 'nhap',
]);

/**
 * Normalizes Vietnamese text (strips diacritics, handles d/đ, lowercases, collapses whitespace).
 */
function normalizeVietnamese(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces a canonical title key by removing dates, version tags (v1/v2/#2/(2)), and punctuation.
 */
function canonicalTitleKey(title) {
  let s = normalizeVietnamese(title);
  s = s.replace(/\b\d{4}[-/]\d{1,2}([-/]\d{1,2})?\b/g, ' ');
  s = s.replace(/\b\d{1,2}[-/]\d{1,2}([-/]\d{2,4})?\b/g, ' ');
  s = s.replace(/\((v?\d+|draft|copy|old|new|final|bak|\d+)\)/g, ' ');
  s = s.replace(/\b(v\d+(\.\d+)*|ver\s*\d+|phan\s*\d+|part\s*\d+|tap\s*\d+|chuong\s*\d+)\b/g, ' ');
  s = s.replace(/#\d+\b/g, ' ');
  s = s.replace(/[^a-z0-9\s]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts significant normalized tokens from a note title.
 */
function extractTitleTokens(title) {
  const canon = canonicalTitleKey(title);
  if (!canon) return [];
  const out = [];
  const seen = new Set();
  for (const tok of canon.split(' ')) {
    if (tok.length < 2 || VN_STOP_WORDS.has(tok) || seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
  }
  return out;
}

function isSimilarTitlePair(a, b) {
  if (!a.canonical || !b.canonical) return false;
  if (a.canonical === b.canonical) return true;

  const minLen = Math.min(a.canonical.length, b.canonical.length);
  if (minLen >= 6 && (a.canonical.includes(b.canonical) || b.canonical.includes(a.canonical))) {
    return true;
  }

  if (a.tokens.length === 0 || b.tokens.length === 0) return false;
  const setB = new Set(b.tokens);
  let overlap = 0;
  for (const t of a.tokens) {
    if (setB.has(t)) overlap++;
  }
  if (overlap === 0) return false;
  if (a.tokens.length === 1 && b.tokens.length === 1 && overlap === 1) return true;
  const minToks = Math.min(a.tokens.length, b.tokens.length);
  return overlap >= 2 && overlap / minToks >= 0.5;
}

function defaultCardCompare(a, b) {
  if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
    return a.isPinned ? -1 : 1;
  }
  if ((a.order || 0) !== (b.order || 0)) {
    return (a.order || 0) - (b.order || 0);
  }
  const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
  const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
  return tb - ta;
}

/**
 * Sorts chunk items in memory using supported MemoStack criteria.
 */
function sortItemsList(items, sortBy = 'updatedAt', order = 'desc') {
  const dir = String(order).toLowerCase() === 'asc' ? 1 : -1;
  const copy = [...items];
  copy.sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return dir * String(a.title || '').localeCompare(String(b.title || ''), 'vi');
      case 'contentLength':
        return dir * ((a.contentLength || 0) - (b.contentLength || 0));
      case 'isPinned':
        return dir * (Number(Boolean(a.isPinned)) - Number(Boolean(b.isPinned)));
      case 'order':
        return dir * ((a.order || 0) - (b.order || 0));
      case 'createdAt': {
        const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dir * (ca - cb);
      }
      case 'updatedAt':
      default: {
        const ua = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const ub = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return dir * (ua - ub);
      }
    }
  });
  return copy;
}

/**
 * Deterministically clusters notes sharing identical/similar normalized titles for fast lookup & merge.
 */
function clusterSimilarTitles(notes) {
  const prepared = notes.map((n) => ({
    note: n,
    canonical: canonicalTitleKey(n.title),
    tokens: extractTitleTokens(n.title),
  }));

  const groups = [];
  for (const entry of prepared) {
    let matched = null;
    for (const g of groups) {
      if (isSimilarTitlePair(entry, g.rep)) {
        matched = g;
        break;
      }
    }
    if (matched) {
      matched.items.push(entry.note);
    } else {
      const keyBase = entry.canonical || normalizeVietnamese(entry.note.title) || String(entry.note._id || entry.note.id || groups.length + 1);
      groups.push({
        rep: entry,
        groupKey: `title:${keyBase}`.slice(0, 120),
        label: entry.canonical || String(entry.note.title || 'Untitled').trim(),
        items: [entry.note],
      });
    }
  }
  return groups;
}

function toChunkCard(note, folderMap) {
  const fId = note.folderId ? String(note.folderId._id || note.folderId) : null;
  const fName = (note.folderId && note.folderId.name) || (fId && folderMap.get(fId)) || '';
  const content = String(note.content || '');
  const title = String(note.title || '');
  return {
    noteId: note._id || note.id,
    title,
    normalizedTitle: canonicalTitleKey(title),
    tags: Array.isArray(note.tags) ? note.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : [],
    folderId: fId,
    folderName: fName,
    isPinned: Boolean(note.isPinned),
    order: Number(note.order || 0),
    contentLength: content.length,
    preview: content.slice(0, 140) + (content.length > 140 ? '...' : ''),
    updatedAt: note.updatedAt || null,
    createdAt: note.createdAt || null,
  };
}

function buildGroupChunkDocs({ userId, chunkType, groupKey, label, cards, chunkSize, isMergeCandidate }) {
  const sorted = [...cards].sort(defaultCardCompare);
  const totalGroupNotes = sorted.length;
  const docs = [];
  const size = Math.max(1, Number(chunkSize) || DEFAULT_CHUNK_SIZE);

  for (let i = 0; i < sorted.length; i += size) {
    const slice = sorted.slice(i, i + size);
    const chunkIndex = Math.floor(i / size) + 1;
    const textParts = [label, groupKey];
    for (const c of slice) {
      textParts.push(normalizeVietnamese(c.title));
      if (c.folderName) textParts.push(normalizeVietnamese(c.folderName));
      for (const t of c.tags) textParts.push(normalizeVietnamese(t));
    }
    docs.push({
      userId,
      chunkType,
      groupKey,
      label,
      chunkIndex,
      capacity: size,
      noteCount: slice.length,
      totalGroupNotes,
      isFull: slice.length >= size,
      isMergeCandidate: Boolean(isMergeCandidate),
      searchText: textParts.filter(Boolean).join(' ').slice(0, 2000),
      items: slice,
    });
  }
  return docs;
}

/**
 * Pure builder converting raw notes & folders into 10-note chunk documents across folder, tag, and title_group.
 */
function buildChunksForNotes(userId, notes, folders = [], chunkSize = DEFAULT_CHUNK_SIZE) {
  const folderMap = new Map();
  for (const f of folders) {
    if (f && f._id) {
      folderMap.set(String(f._id), String(f.name || 'Unnamed'));
    }
  }

  const docs = [];

  // 1. Folder chunks
  const byFolder = new Map();
  for (const note of notes) {
    const card = toChunkCard(note, folderMap);
    const fk = card.folderId ? `folder:${card.folderId}` : 'folder:unassigned';
    const fLabel = card.folderName || 'Chưa phân thư mục';
    if (!byFolder.has(fk)) {
      byFolder.set(fk, { groupKey: fk, label: fLabel, cards: [] });
    }
    byFolder.get(fk).cards.push(card);
  }
  for (const g of byFolder.values()) {
    docs.push(
      ...buildGroupChunkDocs({
        userId,
        chunkType: 'folder',
        groupKey: g.groupKey,
        label: g.label,
        cards: g.cards,
        chunkSize,
        isMergeCandidate: false,
      })
    );
  }

  // 2. Tag chunks
  const byTag = new Map();
  for (const note of notes) {
    const card = toChunkCard(note, folderMap);
    const tags = card.tags.length > 0 ? card.tags : ['__untagged__'];
    for (const rawTag of tags) {
      const normTag = normalizeVietnamese(rawTag);
      const tk = rawTag === '__untagged__' ? 'tag:untagged' : `tag:${normTag}`;
      const tLabel = rawTag === '__untagged__' ? 'Chưa gắn thẻ' : rawTag;
      if (!byTag.has(tk)) {
        byTag.set(tk, { groupKey: tk, label: tLabel, cards: [] });
      }
      byTag.get(tk).cards.push(card);
    }
  }
  for (const g of byTag.values()) {
    docs.push(
      ...buildGroupChunkDocs({
        userId,
        chunkType: 'tag',
        groupKey: g.groupKey,
        label: g.label,
        cards: g.cards,
        chunkSize,
        isMergeCandidate: false,
      })
    );
  }

  // 3. Similar-title chunks (highlights merge candidates when >= 2 notes share similar names)
  const titleClusters = clusterSimilarTitles(notes);
  for (const cl of titleClusters) {
    const cards = cl.items.map((n) => toChunkCard(n, folderMap));
    docs.push(
      ...buildGroupChunkDocs({
        userId,
        chunkType: 'title_group',
        groupKey: cl.groupKey,
        label: cl.label,
        cards,
        chunkSize,
        isMergeCandidate: cards.length >= 2,
      })
    );
  }

  return docs;
}

class ChunkService {
  async rebuildChunksForUser(userId, options = {}) {
    const chunkSize = Math.min(Math.max(parseInt(options.chunkSize, 10) || DEFAULT_CHUNK_SIZE, 1), 50);
    const [notes, folders] = await Promise.all([
      Note.find({ userId, deletedAt: null, isArchived: false })
        .select('title content folderId tags isPinned order createdAt updatedAt')
        .lean(),
      Folder.find({ userId }).select('name').lean(),
    ]);

    const chunkDocs = buildChunksForNotes(userId, notes, folders, chunkSize);

    await NoteChunk.deleteMany({ userId });
    if (chunkDocs.length > 0) {
      await NoteChunk.insertMany(chunkDocs, { ordered: false });
    }

    const byType = { folder: 0, tag: 0, title_group: 0 };
    const seenMergeGroups = new Set();
    for (const d of chunkDocs) {
      if (byType[d.chunkType] !== undefined) byType[d.chunkType]++;
      if (d.chunkType === 'title_group' && d.isMergeCandidate) {
        seenMergeGroups.add(d.groupKey);
      }
    }

    return {
      totalNotes: notes.length,
      totalChunks: chunkDocs.length,
      chunkSize,
      byType,
      mergeCandidateGroups: seenMergeGroups.size,
    };
  }

  async getChunks(userId, query = {}) {
    const {
      type = 'all',
      groupKey = '',
      search = '',
      onlyMergeCandidates = false,
      sort = 'updatedAt',
      order = 'desc',
      page = 1,
      limit = 20,
    } = query;

    // Lazy bootstrap for existing MongoDB notes when chunks haven't been indexed yet.
    const existingCount = await NoteChunk.countDocuments({ userId });
    if (existingCount === 0) {
      const noteCount = await Note.countDocuments({ userId, deletedAt: null, isArchived: false });
      if (noteCount > 0) {
        await this.rebuildChunksForUser(userId);
      }
    }

    const filter = { userId };
    if (type && type !== 'all') {
      filter.chunkType = type;
    }
    if (groupKey) {
      filter.groupKey = String(groupKey).trim();
    }
    if (onlyMergeCandidates === true || onlyMergeCandidates === 'true') {
      filter.isMergeCandidate = true;
    }
    if (search) {
      const safe = escapeRegex(normalizeVietnamese(search));
      filter.$or = [
        { searchText: { $regex: safe, $options: 'i' } },
        { label: { $regex: escapeRegex(String(search).trim()), $options: 'i' } },
        { groupKey: { $regex: safe, $options: 'i' } },
      ];
    }

    const allowedSort = new Set(['totalGroupNotes', 'noteCount', 'updatedAt', 'label', 'chunkIndex']);
    const sortField = allowedSort.has(sort) ? sort : 'updatedAt';
    const sortDir = String(order).toLowerCase() === 'asc' ? 1 : -1;
    const sortSpec = { [sortField]: sortDir, chunkIndex: 1 };

    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (currentPage - 1) * safeLimit;

    const [chunks, total] = await Promise.all([
      NoteChunk.find(filter).sort(sortSpec).skip(skip).limit(safeLimit).lean(),
      NoteChunk.countDocuments(filter),
    ]);

    return {
      chunks,
      pagination: {
        total,
        page: currentPage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
        hasMore: currentPage * safeLimit < total,
      },
    };
  }

  async sortNotesInChunk(userId, options = {}) {
    const {
      type = 'folder',
      groupKey,
      sortBy = 'updatedAt',
      order = 'desc',
      persistOrder = false,
    } = options;

    if (!groupKey) {
      throw new Error('groupKey is required for sorting a chunk');
    }

    const chunks = await NoteChunk.find({ userId, chunkType: type, groupKey }).sort({ chunkIndex: 1 }).lean();
    if (!chunks || chunks.length === 0) {
      return { groupKey, type, count: 0, items: [], persisted: false };
    }

    const allItems = chunks.flatMap((c) => c.items || []);
    const sorted = sortItemsList(allItems, sortBy, order);

    if (persistOrder === true) {
      const ops = sorted.map((item, idx) => ({
        updateOne: {
          filter: { _id: item.noteId, userId, deletedAt: null },
          update: { $set: { order: idx + 1 } },
        },
      }));
      if (ops.length > 0) {
        await Note.bulkWrite(ops);
        await this.rebuildChunksForUser(userId);
      }
    }

    return {
      groupKey,
      type,
      sortBy,
      order,
      persisted: Boolean(persistOrder),
      count: sorted.length,
      items: sorted,
    };
  }

  async mergeNotes(userId, options = {}) {
    const {
      noteIds = [],
      groupKey = '',
      type = 'title_group',
      targetNoteId = '',
      title = '',
      folderId = null,
      tags = null,
      separator = '\n\n---\n\n',
      archiveOriginals = true,
      deleteOriginals = false,
      dryRun = true,
    } = options;

    let resolvedIds = Array.isArray(noteIds) ? noteIds.map(String).filter(Boolean) : [];
    if (resolvedIds.length === 0 && groupKey) {
      const chunks = await NoteChunk.find({ userId, chunkType: type || 'title_group', groupKey }).lean();
      resolvedIds = chunks.flatMap((c) => (c.items || []).map((it) => String(it.noteId)));
    }
    resolvedIds = [...new Set(resolvedIds)];

    if (resolvedIds.length < 2) {
      throw new Error('Cần tối thiểu 2 ghi chú để gộp');
    }

    const notes = await Note.find({ _id: { $in: resolvedIds }, userId, deletedAt: null }).lean();
    if (notes.length < 2) {
      throw new Error('Không tìm thấy đủ 2 ghi chú hợp lệ thuộc tài khoản hiện tại');
    }

    notes.sort(defaultCardCompare);

    let target = null;
    if (targetNoteId && targetNoteId !== 'new') {
      target = notes.find((n) => String(n._id) === String(targetNoteId));
    }
    if (!target && targetNoteId !== 'new') {
      target = notes[0];
    }

    const mergedTitle = String(title || (target ? target.title : notes[0].title)).trim();
    const mergedContent = notes
      .map((n) => `## ${n.title}\n\n${String(n.content || '').trim()}`)
      .join(separator);

    const tagSet = new Set(Array.isArray(tags) ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : []);
    for (const n of notes) {
      if (Array.isArray(n.tags)) {
        for (const t of n.tags) {
          const clean = String(t).trim().toLowerCase();
          if (clean) tagSet.add(clean);
        }
      }
    }
    const mergedTags = [...tagSet].slice(0, 10);
    const resolvedFolderId = folderId || (target ? target.folderId : notes[0].folderId) || null;
    const otherIds = target ? notes.filter((n) => String(n._id) !== String(target._id)).map((n) => n._id) : notes.map((n) => n._id);

    const previewSummary = {
      dryRun: Boolean(dryRun),
      targetNoteId: target ? String(target._id) : 'new',
      mergedTitle,
      mergedTags,
      folderId: resolvedFolderId ? String(resolvedFolderId) : null,
      sourceCount: notes.length,
      sourceNotes: notes.map((n) => ({ id: String(n._id), title: n.title, contentLength: String(n.content || '').length })),
      mergedContentLength: mergedContent.length,
      mergedContentPreview: mergedContent.slice(0, 400),
    };

    if (dryRun) {
      return previewSummary;
    }

    let finalNote;
    if (target) {
      finalNote = await Note.findOneAndUpdate(
        { _id: target._id, userId, deletedAt: null },
        {
          $set: {
            title: mergedTitle,
            content: mergedContent,
            tags: mergedTags,
            folderId: resolvedFolderId,
          },
        },
        { new: true, runValidators: true }
      )
        .populate('folderId', 'name color')
        .lean();
    } else {
      const created = new Note({
        userId,
        title: mergedTitle,
        content: mergedContent,
        tags: mergedTags,
        folderId: resolvedFolderId,
      });
      await created.save();
      finalNote = await Note.findById(created._id).populate('folderId', 'name color').lean();
    }

    if (otherIds.length > 0) {
      if (deleteOriginals) {
        await Note.updateMany({ _id: { $in: otherIds }, userId }, { $set: { deletedAt: new Date(), isPinned: false } });
      } else if (archiveOriginals) {
        await Note.updateMany({ _id: { $in: otherIds }, userId }, { $set: { isArchived: true, isPinned: false } });
      }
    }

    embeddingService.processAndStoreNote(finalNote).catch((err) => {
      console.error('Vector DB error on merge:', err.message);
    });
    const rebuildSummary = await this.rebuildChunksForUser(userId);

    return {
      ...previewSummary,
      dryRun: false,
      note: finalNote,
      affectedOriginalCount: otherIds.length,
      originalDisposition: deleteOriginals ? 'soft_deleted' : archiveOriginals ? 'archived' : 'kept',
      rebuildSummary,
    };
  }
}

const chunkService = new ChunkService();

module.exports = chunkService;
module.exports.ChunkService = ChunkService;
module.exports.DEFAULT_CHUNK_SIZE = DEFAULT_CHUNK_SIZE;
module.exports.normalizeVietnamese = normalizeVietnamese;
module.exports.canonicalTitleKey = canonicalTitleKey;
module.exports.extractTitleTokens = extractTitleTokens;
module.exports.clusterSimilarTitles = clusterSimilarTitles;
module.exports.buildChunksForNotes = buildChunksForNotes;
module.exports.sortItemsList = sortItemsList;
