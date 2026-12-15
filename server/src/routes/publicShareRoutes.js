const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');
const { optionalProtect } = require('../middlewares/auth');
const {
  publicCommentLimiter,
  publicPasscodeLimiter,
} = require('../middlewares/rateLimiter');

router.get('/:shareToken', optionalProtect, shareController.getPublicShare);
router.post('/:shareToken/unlock', publicPasscodeLimiter, shareController.unlockPublicShare);
router.post(
  '/:shareToken/comments',
  publicCommentLimiter,
  optionalProtect,
  shareController.createPublicComment
);
router.patch('/:shareToken/comments/:commentId', shareController.updateGuestComment);
router.delete('/:shareToken/comments/:commentId', shareController.deleteGuestComment);
router.post('/:shareToken/reactions', publicCommentLimiter, shareController.togglePublicReaction);

module.exports = router;
