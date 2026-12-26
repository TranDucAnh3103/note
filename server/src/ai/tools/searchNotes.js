const mongoose = require('mongoose');
const noteService = require('../../services/noteService');
const embeddingService = require('../../services/embeddingService');

const plainTitle = (title) => String(title || '').replace(/&(?:amp;)+/g, '&');

async function searchNotes(userId, query, { limit = 8, folderId, tag, excludeId } = {}) {
  const options = { userId, search: query, limit, folderId, tag };
  const [active, archived, semantic] = await Promise.all([
    noteService.getAll(options),
    noteService.getAll({ ...options, isArchived: true }),
    embeddingService.searchSimilarNotes(userId, query, limit * 3, { throwOnError: true }).catch(() => null),
  ]);
  const matches = new Map();
  const exactTitle = plainTitle(query).trim().toLowerCase();
  const keywordNotes = [...active.notes, ...archived.notes].filter((note) => {
    return String(note._id) !== excludeId &&
      (!folderId || String(note.folderId?._id || note.folderId) === folderId) &&
      (!tag || note.tags?.includes(tag));
  }).sort((a, b) => Number(plainTitle(b.title).toLowerCase() === exactTitle) -
                    Number(plainTitle(a.title).toLowerCase() === exactTitle));

  for (const note of keywordNotes) {
    const id = String(note._id);
    const content = String(note.content || '');
    const matchAt = content.toLowerCase().indexOf(query.toLowerCase());
    const offset = Math.max(0, matchAt - 70);
    matches.set(id, { id, title: plainTitle(note.title), snippet: content.slice(offset, offset + 350), match: 'keyword' });
  }
  for (const hit of semantic || []) {
    if (matches.size >= limit) break;
    if (hit.note_id === excludeId || matches.has(hit.note_id) ||
        !mongoose.isObjectIdOrHexString(hit.note_id) || Number(hit.similarity) < 0.35) continue;
    const note = await noteService.getById(hit.note_id, userId);
    if (!note || (folderId && String(note.folderId?._id || note.folderId) !== folderId) ||
        (tag && !note.tags?.includes(tag))) continue;
    const content = String(note.content || '');
    // Index results may lag a note update. Only cite text from the current note.
    if (!hit.content_chunk || !content.includes(hit.content_chunk)) continue;
    matches.set(hit.note_id, {
      id: hit.note_id, title: plainTitle(note.title), snippet: hit.content_chunk.slice(0, 350), match: 'semantic',
    });
  }

  return { sources: [...matches.values()].slice(0, limit), semanticAvailable: semantic !== null };
}

module.exports = { searchNotes };
