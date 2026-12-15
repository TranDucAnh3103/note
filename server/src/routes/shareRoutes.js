const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');

router.get('/note/:noteId', shareController.getShareByNote);
router.put('/note/:noteId', shareController.upsertShare);
router.post('/note/:noteId/regenerate', shareController.regenerateShareToken);
router.delete('/note/:noteId', shareController.revokeShare);

router.get('/note/:noteId/comments', shareController.listOwnerComments);
router.post('/note/:noteId/comments', shareController.createOwnerComment);
router.patch('/note/:noteId/comments/:commentId/status', shareController.updateCommentStatus);
router.delete('/note/:noteId/comments/:commentId', shareController.deleteCommentByOwner);

module.exports = router;
