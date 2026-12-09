const express = require('express');
const router = express.Router();
const { noteController } = require('../controllers');
const { validate } = require('../middlewares');
const {
  createNoteValidation,
  updateNoteValidation,
  noteIdValidation,
  notesQueryValidation,
} = require('../validators');

// GET /api/notes/chunks - Query pre-indexed tag/folder/title chunks (must be before /:id)
router.get('/chunks', noteController.getNoteChunks);

// POST /api/notes/chunks/rebuild - Rebuild chunks for current user
router.post('/chunks/rebuild', noteController.rebuildNoteChunks);

// POST /api/notes/chunks/sort - Sort notes inside a chunk (and optionally persist order)
router.post('/chunks/sort', noteController.sortNoteChunk);

// POST /api/notes/chunks/merge - Merge similar/grouped notes inside a chunk or explicit noteIds
router.post('/chunks/merge', noteController.mergeNoteChunk);

// GET /api/notes/tags - Get all tags (must be before /:id)
router.get('/tags', noteController.getAllTags);

// DELETE /api/notes/trash/empty - Empty trash
router.delete('/trash/empty', noteController.emptyTrash);

// DELETE /api/notes/tags/:tag - Delete a tag from all notes
router.delete('/tags/:tag', noteController.deleteTag);

// PATCH /api/notes/tags/rename - Rename a tag globally
router.patch('/tags/rename', noteController.renameTag);

// GET /api/notes - Get all notes
router.get('/', notesQueryValidation, validate, noteController.getAllNotes);

// GET /api/notes/:id - Get note by ID
router.get('/:id', noteIdValidation, validate, noteController.getNoteById);

// POST /api/notes - Create a new note
router.post('/', createNoteValidation, validate, noteController.createNote);

// PUT /api/notes/:id - Update a note
router.put('/:id', updateNoteValidation, validate, noteController.updateNote);

// DELETE /api/notes/:id - Delete a note
router.delete('/:id', noteIdValidation, validate, noteController.deleteNote);

// PATCH /api/notes/:id/pin - Toggle pin status
router.patch('/:id/pin', noteIdValidation, validate, noteController.togglePin);

// PATCH /api/notes/:id/archive - Toggle archive status
router.patch(
  '/:id/archive',
  noteIdValidation,
  validate,
  noteController.toggleArchive
);

// PATCH /api/notes/:id/restore - Restore a soft-deleted note
router.patch('/:id/restore', noteIdValidation, validate, noteController.restoreNote);

// PATCH /api/notes/move - Move notes to folder
router.patch('/move', noteController.moveToFolder);

// POST /api/notes/bulk-delete - Bulk delete notes
router.post('/bulk-delete', noteController.bulkDelete);

module.exports = router;
