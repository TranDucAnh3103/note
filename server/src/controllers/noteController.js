const noteService = require('../services/noteService');
const folderService = require('../services/folderService');
const chunkService = require('../services/chunkService');
const embeddingService = require('../services/embeddingService');
const { sendSuccess, sendError } = require('../utils/response');

const refreshUserChunksBg = (userId) => {
  chunkService.rebuildChunksForUser(userId).catch((err) => {
    console.error('Chunk index refresh error:', err.message);
  });
};

const deleteEmbeddingsBg = (noteIds) => {
  for (const id of noteIds) {
    embeddingService.deleteNoteEmbeddings(String(id)).catch((err) =>
      console.error('Vector DB error on delete:', err.message)
    );
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const [noteStats, folders, tags] = await Promise.all([
      noteService.getStats(userId),
      folderService.getAll({ userId }),
      noteService.getAllTags(userId),
    ]);

    const byFolder = folders
      .map((f) => ({
        id: f._id.toString(),
        name: f.name,
        color: f.color,
        count: f.notesCount || 0,
      }))
      .sort((a, b) => b.count - a.count);

    sendSuccess(res, {
      ...noteStats,
      totalFolders: folders.length,
      totalTags: tags.length,
      byFolder,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all notes
 * @route   GET /api/notes
 */
exports.getAllNotes = async (req, res, next) => {
  try {
    req.query.userId = req.user._id.toString();
    const result = await noteService.getAll(req.query);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.getNoteById = async (req, res, next) => {
  try {
    const note = await noteService.getById(req.params.id, req.user._id.toString());
    if (!note) return sendError(res, 'Note not found', 404);
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.createNote = async (req, res, next) => {
  try {
    const noteData = { ...req.body, userId: req.user._id.toString() };
    delete noteData.aiOrganizeStamp;
    const note = await noteService.create(noteData);
    
    // Background vector processing & chunk index refresh
    embeddingService.processAndStoreNote(note).catch(err => 
      console.error('Vector DB error on create:', err.message)
    );
    refreshUserChunksBg(req.user._id.toString());
    
    sendSuccess(res, note, 201);
  } catch (error) {
    next(error);
  }
};

exports.updateNote = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { expectedUpdatedAt, ...changes } = req.body;
    const note = await noteService.update(req.params.id, userId, changes, expectedUpdatedAt);
    if (!note) {
      if (expectedUpdatedAt && await noteService.getById(req.params.id, userId)) {
        return sendError(res, 'Ghi chú đã thay đổi. Hãy kiểm tra phiên bản mới trước khi lưu lại.', 409);
      }
      return sendError(res, 'Không tìm thấy ghi chú.', 404);
    }
    
    // Background vector processing & chunk index refresh
    embeddingService.processAndStoreNote(note).catch(err => 
      console.error('Vector DB error on update:', err.message)
    );
    refreshUserChunksBg(req.user._id.toString());
    
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.deleteNote = async (req, res, next) => {
  try {
    const note = await noteService.delete(req.params.id, req.user._id.toString());
    if (!note) return sendError(res, 'Note not found', 404);
    
    // Background vector deletion & chunk index refresh
    embeddingService.deleteNoteEmbeddings(req.params.id).catch(err => 
      console.error('Vector DB error on delete:', err.message)
    );
    refreshUserChunksBg(req.user._id.toString());
    
    sendSuccess(res, { message: 'Note deleted successfully' });
  } catch (error) {
    next(error);
  }
};

exports.togglePin = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const note = await noteService.togglePin(req.params.id, userId);
    if (!note) return sendError(res, 'Note not found', 404);
    refreshUserChunksBg(userId);
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.toggleArchive = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const note = await noteService.toggleArchive(req.params.id, userId);
    if (!note) return sendError(res, 'Note not found', 404);
    refreshUserChunksBg(userId);
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.getAllTags = async (req, res, next) => {
  try {
    const tags = await noteService.getAllTags(req.user._id.toString());
    sendSuccess(res, tags);
  } catch (error) {
    next(error);
  }
};

exports.deleteTag = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { tag } = req.params;
    const result = await noteService.deleteTag(decodeURIComponent(tag), userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.renameTag = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { oldTag, newTag } = req.body;
    const result = await noteService.renameTag(oldTag, newTag, userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.moveToFolder = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds, folderId } = req.body;
    const notes = await noteService.moveToFolder(noteIds, folderId, userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, notes);
  } catch (error) {
    next(error);
  }
};

exports.restoreNote = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const note = await noteService.restore(req.params.id, userId);
    if (!note) return sendError(res, 'Note not found in trash', 404);
    embeddingService.processAndStoreNote(note).catch((err) =>
      console.error('Vector DB error on restore:', err.message)
    );
    refreshUserChunksBg(userId);
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.bulkRestoreNotes = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds } = req.body;
    const notes = await noteService.bulkRestore(noteIds, userId);
    for (const note of notes) {
      embeddingService.processAndStoreNote(note).catch((err) =>
        console.error('Vector DB error on bulk restore:', err.message)
      );
    }
    refreshUserChunksBg(userId);
    sendSuccess(res, { restoredCount: notes.length, notes });
  } catch (error) {
    next(error);
  }
};

exports.bulkDelete = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds } = req.body;
    const deletedCount = await noteService.bulkDelete(noteIds, userId);
    if (Array.isArray(noteIds) && noteIds.length > 0) {
      deleteEmbeddingsBg(noteIds);
    }
    refreshUserChunksBg(userId);
    sendSuccess(res, { deletedCount });
  } catch (error) {
    next(error);
  }
};

exports.permanentDeleteSingle = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const result = await noteService.permanentDelete([req.params.id], userId);
    if (result.deletedCount === 0) {
      return sendError(res, 'Note not found in trash', 404);
    }
    deleteEmbeddingsBg(result.deletedNotes.map((n) => n._id));
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.permanentDeleteNotes = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds } = req.body;
    const result = await noteService.permanentDelete(noteIds, userId);
    if (result.deletedNotes.length > 0) {
      deleteEmbeddingsBg(result.deletedNotes.map((n) => n._id));
    }
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.undoPermanentDelete = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { notes } = req.body;
    const result = await noteService.undoPermanentDelete(notes, userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.emptyTrash = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const result = await noteService.emptyTrash(userId);
    if (result.deletedNotes.length > 0) {
      deleteEmbeddingsBg(result.deletedNotes.map((n) => n._id));
    }
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.getNoteChunks = async (req, res, next) => {
  try {
    const result = await chunkService.getChunks(req.user._id.toString(), req.query);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.rebuildNoteChunks = async (req, res, next) => {
  try {
    const result = await chunkService.rebuildChunksForUser(req.user._id.toString(), req.body || {});
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.sortNoteChunk = async (req, res, next) => {
  try {
    const result = await chunkService.sortNotesInChunk(req.user._id.toString(), req.body || {});
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.mergeNoteChunk = async (req, res, next) => {
  try {
    const result = await chunkService.mergeNotes(req.user._id.toString(), req.body || {});
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.bulkArchive = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds, isArchived } = req.body || {};
    const result = await noteService.bulkArchive(noteIds, isArchived, userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.bulkTag = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { noteIds, addTags, removeTags } = req.body || {};
    const result = await noteService.bulkTag(noteIds, addTags, removeTags, userId);
    refreshUserChunksBg(userId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
};

exports.getBacklinks = async (req, res, next) => {
  try {
    const backlinks = await noteService.getBacklinks(
      req.params.id,
      req.user._id.toString()
    );
    if (backlinks === null) return sendError(res, 'Note not found', 404);
    sendSuccess(res, backlinks);
  } catch (error) {
    next(error);
  }
};

exports.getRevisions = async (req, res, next) => {
  try {
    const revisions = await noteService.getRevisions(
      req.params.id,
      req.user._id.toString()
    );
    if (revisions === null) return sendError(res, 'Note not found', 404);
    sendSuccess(res, revisions);
  } catch (error) {
    next(error);
  }
};

exports.restoreRevision = async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const { expectedUpdatedAt } = req.body || {};
    if (expectedUpdatedAt !== undefined &&
        (typeof expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(expectedUpdatedAt)))) {
      return sendError(res, 'Phiên bản hiện tại không hợp lệ. Hãy mở lại lịch sử.', 400);
    }
    const note = await noteService.restoreRevision(
      req.params.id,
      req.params.revisionId,
      userId,
      expectedUpdatedAt
    );
    if (!note) return sendError(res, 'Không tìm thấy ghi chú hoặc phiên bản đã chọn.', 404);
    embeddingService.processAndStoreNote(note).catch(() => {});
    refreshUserChunksBg(userId);
    sendSuccess(res, note);
  } catch (error) {
    next(error);
  }
};

exports.exportArchiveZip = async (req, res, next) => {
  try {
    const { filename, buffer } = await noteService.buildExportArchiveZip(
      req.user._id.toString()
    );
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};
