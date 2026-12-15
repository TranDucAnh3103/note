const shareService = require('../services/shareService');
const { asyncHandler } = require('../middlewares');
const { sendSuccess } = require('../utils/response');

// --- OWNER ENDPOINTS (Protected) ---

exports.getShareByNote = asyncHandler(async (req, res) => {
  const result = await shareService.getShareByNote(
    req.params.noteId,
    req.user._id.toString()
  );
  sendSuccess(res, result);
});

exports.upsertShare = asyncHandler(async (req, res) => {
  const share = await shareService.upsertShare(
    req.params.noteId,
    req.user._id.toString(),
    req.body || {}
  );
  sendSuccess(res, share);
});

exports.regenerateShareToken = asyncHandler(async (req, res) => {
  const share = await shareService.regenerateToken(
    req.params.noteId,
    req.user._id.toString()
  );
  sendSuccess(res, share);
});

exports.revokeShare = asyncHandler(async (req, res) => {
  const share = await shareService.revokeShare(
    req.params.noteId,
    req.user._id.toString()
  );
  sendSuccess(res, share);
});

exports.listOwnerComments = asyncHandler(async (req, res) => {
  const result = await shareService.listOwnerComments(
    req.params.noteId,
    req.user._id.toString()
  );
  sendSuccess(res, result);
});

exports.createOwnerComment = asyncHandler(async (req, res) => {
  const comment = await shareService.createOwnerComment(
    req.params.noteId,
    req.user,
    req.body || {}
  );
  sendSuccess(res, comment, 201);
});

exports.updateCommentStatus = asyncHandler(async (req, res) => {
  const comment = await shareService.updateCommentStatus(
    req.params.noteId,
    req.params.commentId,
    req.user._id.toString(),
    req.body?.status
  );
  sendSuccess(res, comment);
});

exports.deleteCommentByOwner = asyncHandler(async (req, res) => {
  const result = await shareService.deleteCommentByOwner(
    req.params.noteId,
    req.params.commentId,
    req.user._id.toString()
  );
  sendSuccess(res, result);
});

// --- PUBLIC ENDPOINTS (No login required) ---

exports.getPublicShare = asyncHandler(async (req, res) => {
  const accessToken = req.headers['x-share-access'] || req.query.accessToken || null;
  const guestToken = req.headers['x-guest-token'] || null;
  const countView = req.query.countView !== 'false';
  const result = await shareService.getPublicShare(
    req.params.shareToken,
    accessToken,
    guestToken,
    countView
  );
  sendSuccess(res, result);
});

exports.unlockPublicShare = asyncHandler(async (req, res) => {
  const result = await shareService.unlockShare(
    req.params.shareToken,
    req.body?.passcode
  );
  sendSuccess(res, result);
});

exports.createPublicComment = asyncHandler(async (req, res) => {
  const accessToken = req.headers['x-share-access'] || null;
  const result = await shareService.createPublicComment(
    req.params.shareToken,
    accessToken,
    req.body || {},
    req.user || null
  );
  sendSuccess(res, result, 201);
});

exports.updateGuestComment = asyncHandler(async (req, res) => {
  const guestToken = req.headers['x-guest-token'] || req.body?.guestToken || null;
  const comment = await shareService.updateGuestComment(
    req.params.shareToken,
    req.params.commentId,
    guestToken,
    req.body?.content
  );
  sendSuccess(res, comment);
});

exports.deleteGuestComment = asyncHandler(async (req, res) => {
  const guestToken = req.headers['x-guest-token'] || req.body?.guestToken || null;
  const result = await shareService.deleteGuestComment(
    req.params.shareToken,
    req.params.commentId,
    guestToken
  );
  sendSuccess(res, result);
});

exports.togglePublicReaction = asyncHandler(async (req, res) => {
  const accessToken = req.headers['x-share-access'] || null;
  const result = await shareService.toggleReaction(
    req.params.shareToken,
    accessToken,
    req.body?.reaction,
    req.body?.action
  );
  sendSuccess(res, result);
});
