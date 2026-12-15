const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Note = require('../models/Note');
const NoteShare = require('../models/NoteShare');
const NoteComment = require('../models/NoteComment');
const Notification = require('../models/Notification');
const config = require('../config');
const ApiError = require('../utils/ApiError');

const ALLOWED_PERMISSIONS = ['view', 'comment'];
const ALLOWED_ANCHOR_TYPES = ['note', 'text-quote', 'pin'];
const ALLOWED_REACTIONS = ['like', 'idea', 'love', 'fire'];
const SHARE_ACCESS_TTL_SECONDS = 12 * 60 * 60; // 12 hours

const generateShareToken = () => crypto.randomBytes(12).toString('base64url');

const hashGuestToken = (token) => {
  if (!token || typeof token !== 'string') return null;
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
};

const clampNumber = (val, min, max) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
};

const normalizeAnchor = (rawAnchor) => {
  if (!rawAnchor || typeof rawAnchor !== 'object') {
    return { type: 'note' };
  }

  const type = ALLOWED_ANCHOR_TYPES.includes(rawAnchor.type)
    ? rawAnchor.type
    : 'note';

  if (type === 'note') {
    return { type: 'note' };
  }

  const blockIndex = Number.isInteger(Number(rawAnchor.blockIndex))
    ? Math.max(0, Number(rawAnchor.blockIndex))
    : null;

  if (type === 'text-quote') {
    const exact = String(rawAnchor.exact || '').trim().slice(0, 300);
    if (!exact) {
      return { type: 'note' };
    }
    return {
      type: 'text-quote',
      blockIndex,
      exact,
      prefix: rawAnchor.prefix ? String(rawAnchor.prefix).slice(0, 80) : null,
      suffix: rawAnchor.suffix ? String(rawAnchor.suffix).slice(0, 80) : null,
      xPercent: clampNumber(rawAnchor.xPercent, 0, 100),
      yPercent: clampNumber(rawAnchor.yPercent, 0, 100),
    };
  }

  // type === 'pin'
  const xPercent = clampNumber(rawAnchor.xPercent, 0, 100);
  const yPercent = clampNumber(rawAnchor.yPercent, 0, 100);
  if (xPercent === null || yPercent === null) {
    return { type: 'note' };
  }

  const lineNumber =
    rawAnchor.lineNumber !== undefined &&
    rawAnchor.lineNumber !== null &&
    Number.isInteger(Number(rawAnchor.lineNumber))
      ? Math.max(1, Number(rawAnchor.lineNumber))
      : null;

  return {
    type: 'pin',
    blockIndex,
    lineNumber,
    xPercent,
    yPercent,
  };
};

const computeRatingSummary = (comments) => {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let count = 0;

  for (const comment of comments || []) {
    const r = Number(comment?.rating);
    if (Number.isInteger(r) && r >= 1 && r <= 5) {
      distribution[r] += 1;
      sum += r;
      count += 1;
    }
  }

  return {
    average: count > 0 ? Math.round((sum / count) * 10) / 10 : 0,
    count,
    distribution,
  };
};

const signShareAccessToken = (shareToken) =>
  jwt.sign({ shareToken, scope: 'share-access' }, config.jwtSecret, {
    expiresIn: SHARE_ACCESS_TTL_SECONDS,
  });

const verifyShareAccessToken = (accessToken, expectedShareToken) => {
  if (!accessToken || !expectedShareToken) return false;
  try {
    const decoded = jwt.verify(accessToken, config.jwtSecret);
    return (
      decoded?.scope === 'share-access' &&
      decoded?.shareToken === expectedShareToken
    );
  } catch {
    return false;
  }
};

const serializeShareForOwner = (shareDoc) => {
  if (!shareDoc) return null;
  return {
    _id: shareDoc._id,
    noteId: shareDoc.noteId,
    shareToken: shareDoc.shareToken,
    isActive: Boolean(shareDoc.isActive),
    permission: shareDoc.permission || 'view',
    hasPasscode: Boolean(shareDoc.passcodeHash),
    expiresAt: shareDoc.expiresAt || null,
    allowReactions: shareDoc.allowReactions !== false,
    allowRating: shareDoc.allowRating !== false,
    showAuthorName: shareDoc.showAuthorName !== false,
    viewCount: shareDoc.viewCount || 0,
    reactions: shareDoc.reactions || { like: 0, idea: 0, love: 0, fire: 0 },
    createdAt: shareDoc.createdAt,
    updatedAt: shareDoc.updatedAt,
  };
};

const serializeComment = (comment, guestTokenHash = null) => ({
  _id: comment._id,
  shareId: comment.shareId,
  noteId: comment.noteId,
  parentId: comment.parentId || null,
  authorType: comment.authorType,
  authorName: comment.authorName,
  content: comment.content,
  rating: comment.rating ?? null,
  anchor: comment.anchor || { type: 'note' },
  pinNumber: comment.pinNumber ?? null,
  status: comment.status || 'open',
  isMine: Boolean(
    guestTokenHash &&
      comment.guestTokenHash &&
      comment.guestTokenHash === guestTokenHash
  ),
  createdAt: comment.createdAt,
  updatedAt: comment.updatedAt,
});

class ShareService {
  async _ensureOwnedActiveNote(noteId, userId) {
    if (!mongoose.isValidObjectId(noteId)) {
      throw new ApiError('Invalid note ID', 400);
    }
    const note = await Note.findOne({ _id: noteId, userId, deletedAt: null }).lean();
    if (!note) {
      throw new ApiError('Note not found', 404);
    }
    return note;
  }

  async _resolveActiveShare(shareToken) {
    const token = String(shareToken || '').trim();
    if (!token) throw new ApiError('Share link not found', 404);

    const share = await NoteShare.findOne({ shareToken: token })
      .select('+passcodeHash')
      .populate({
        path: 'noteId',
        select: 'title content format language tags color deletedAt createdAt updatedAt folderId',
        populate: { path: 'folderId', select: 'name color' },
      })
      .populate('ownerId', 'username');

    if (!share || !share.isActive || !share.noteId || share.noteId.deletedAt) {
      throw new ApiError('Liên kết chia sẻ không tồn tại hoặc đã bị tắt', 404);
    }

    if (share.expiresAt && new Date(share.expiresAt) <= new Date()) {
      throw new ApiError('Liên kết chia sẻ đã hết hạn', 410);
    }

    return share;
  }

  async _getNextPinNumber(shareId) {
    const latest = await NoteComment.findOne({
      shareId,
      pinNumber: { $ne: null },
    })
      .sort({ pinNumber: -1 })
      .select('pinNumber')
      .lean();
    return (latest?.pinNumber || 0) + 1;
  }

  async getShareByNote(noteId, userId) {
    await this._ensureOwnedActiveNote(noteId, userId);
    const share = await NoteShare.findOne({ noteId, ownerId: userId })
      .select('+passcodeHash')
      .lean();
    const comments = share
      ? await NoteComment.find({ noteId }).sort({ createdAt: 1 }).lean()
      : [];

    return {
      share: serializeShareForOwner(share),
      comments: comments.map((c) => serializeComment(c)),
      ratingSummary: computeRatingSummary(comments),
    };
  }

  async upsertShare(noteId, userId, payload = {}) {
    await this._ensureOwnedActiveNote(noteId, userId);

    const existing = await NoteShare.findOne({ noteId, ownerId: userId }).select(
      '+passcodeHash'
    );

    const permission = ALLOWED_PERMISSIONS.includes(payload.permission)
      ? payload.permission
      : existing?.permission || 'view';

    let passcodeHash = existing?.passcodeHash || null;
    if (payload.clearPasscode === true) {
      passcodeHash = null;
    } else if (typeof payload.passcode === 'string' && payload.passcode.trim()) {
      const salt = await bcrypt.genSalt(10);
      passcodeHash = await bcrypt.hash(payload.passcode.trim(), salt);
    }

    let expiresAt = existing?.expiresAt || null;
    if (payload.expiresAt === null || payload.expiresAt === '') {
      expiresAt = null;
    } else if (payload.expiresAt !== undefined) {
      const parsedDate = new Date(payload.expiresAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiError('Ngày hết hạn không hợp lệ', 400);
      }
      expiresAt = parsedDate;
    }

    if (existing) {
      if (typeof payload.isActive === 'boolean') existing.isActive = payload.isActive;
      existing.permission = permission;
      existing.passcodeHash = passcodeHash;
      existing.expiresAt = expiresAt;
      if (typeof payload.allowReactions === 'boolean') {
        existing.allowReactions = payload.allowReactions;
      }
      if (typeof payload.allowRating === 'boolean') {
        existing.allowRating = payload.allowRating;
      }
      if (typeof payload.showAuthorName === 'boolean') {
        existing.showAuthorName = payload.showAuthorName;
      }
      await existing.save();
      return serializeShareForOwner(existing.toObject());
    }

    const created = await NoteShare.create({
      noteId,
      ownerId: userId,
      shareToken: generateShareToken(),
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      permission,
      passcodeHash,
      expiresAt,
      allowReactions: payload.allowReactions !== false,
      allowRating: payload.allowRating !== false,
      showAuthorName: payload.showAuthorName !== false,
    });

    return serializeShareForOwner(created.toObject());
  }

  async regenerateToken(noteId, userId) {
    await this._ensureOwnedActiveNote(noteId, userId);
    const share = await NoteShare.findOne({ noteId, ownerId: userId }).select(
      '+passcodeHash'
    );
    if (!share) {
      throw new ApiError('Ghi chú chưa được bật chia sẻ', 404);
    }
    share.shareToken = generateShareToken();
    share.isActive = true;
    await share.save();
    return serializeShareForOwner(share.toObject());
  }

  async revokeShare(noteId, userId) {
    await this._ensureOwnedActiveNote(noteId, userId);
    const share = await NoteShare.findOneAndUpdate(
      { noteId, ownerId: userId },
      { $set: { isActive: false } },
      { new: true }
    )
      .select('+passcodeHash')
      .lean();
    if (!share) throw new ApiError('Share record not found', 404);
    return serializeShareForOwner(share);
  }

  async listOwnerComments(noteId, userId) {
    await this._ensureOwnedActiveNote(noteId, userId);
    const comments = await NoteComment.find({ noteId })
      .sort({ createdAt: 1 })
      .lean();
    return {
      comments: comments.map((c) => serializeComment(c)),
      ratingSummary: computeRatingSummary(comments),
    };
  }

  async createOwnerComment(noteId, user, payload = {}) {
    await this._ensureOwnedActiveNote(noteId, user._id);

    let share = await NoteShare.findOne({ noteId, ownerId: user._id });
    if (!share) {
      share = await NoteShare.create({
        noteId,
        ownerId: user._id,
        shareToken: generateShareToken(),
        isActive: false,
        permission: 'comment',
      });
    }

    const content = String(payload.content || '').trim();
    if (!content) {
      throw new ApiError('Vui lòng nhập nội dung bình luận', 400);
    }

    let parentId = null;
    if (payload.parentId && mongoose.isValidObjectId(payload.parentId)) {
      const parent = await NoteComment.findOne({
        _id: payload.parentId,
        noteId,
      }).lean();
      if (!parent) throw new ApiError('Bình luận gốc không tồn tại', 404);
      parentId = parent._id;
    }

    const anchor = parentId ? { type: 'note' } : normalizeAnchor(payload.anchor);
    const needsPinNumber =
      !parentId && (anchor.type === 'pin' || anchor.type === 'text-quote');
    const pinNumber = needsPinNumber ? await this._getNextPinNumber(share._id) : null;

    const created = await NoteComment.create({
      shareId: share._id,
      noteId,
      parentId,
      authorType: 'owner',
      authorName: user.username || 'Tác giả',
      authorUserId: user._id,
      content: content.slice(0, 2000),
      rating: null,
      anchor,
      pinNumber,
    });

    return serializeComment(created.toObject());
  }

  async updateCommentStatus(noteId, commentId, userId, status) {
    await this._ensureOwnedActiveNote(noteId, userId);
    if (!mongoose.isValidObjectId(commentId)) {
      throw new ApiError('Invalid comment ID', 400);
    }
    if (status !== 'open' && status !== 'resolved') {
      throw new ApiError('Invalid status', 400);
    }
    const updated = await NoteComment.findOneAndUpdate(
      { _id: commentId, noteId },
      { $set: { status } },
      { new: true }
    ).lean();
    if (!updated) throw new ApiError('Comment not found', 404);
    return serializeComment(updated);
  }

  async deleteCommentByOwner(noteId, commentId, userId) {
    await this._ensureOwnedActiveNote(noteId, userId);
    if (!mongoose.isValidObjectId(commentId)) {
      throw new ApiError('Invalid comment ID', 400);
    }
    const deleted = await NoteComment.findOneAndDelete({
      _id: commentId,
      noteId,
    }).lean();
    if (!deleted) throw new ApiError('Comment not found', 404);
    await NoteComment.deleteMany({ parentId: commentId, noteId });
    return { deletedId: commentId };
  }

  // --- PUBLIC GUEST METHODS ---

  async unlockShare(shareToken, passcode) {
    const share = await this._resolveActiveShare(shareToken);
    if (!share.passcodeHash) {
      return { accessToken: signShareAccessToken(share.shareToken) };
    }
    const ok = await bcrypt.compare(String(passcode || ''), share.passcodeHash);
    if (!ok) {
      throw new ApiError('Mật khẩu không chính xác', 401);
    }
    return { accessToken: signShareAccessToken(share.shareToken) };
  }

  async getPublicShare(shareToken, accessToken = null, guestToken = null, countView = true) {
    const share = await this._resolveActiveShare(shareToken);

    if (share.passcodeHash) {
      const unlocked = verifyShareAccessToken(accessToken, share.shareToken);
      if (!unlocked) {
        return {
          locked: true,
          share: {
            shareToken: share.shareToken,
            title: share.noteId.title,
            permission: share.permission,
            hasPasscode: true,
            expiresAt: share.expiresAt,
            authorName: share.showAuthorName ? share.ownerId?.username || 'Tác giả' : null,
          },
        };
      }
    }

    if (countView) {
      await NoteShare.updateOne({ _id: share._id }, { $inc: { viewCount: 1 } });
    }

    const note = share.noteId;
    const guestHash = hashGuestToken(guestToken);
    const comments =
      share.permission === 'comment'
        ? await NoteComment.find({ shareId: share._id })
            .select('+guestTokenHash')
            .sort({ createdAt: 1 })
            .lean()
        : [];

    return {
      locked: false,
      note: {
        _id: note._id,
        title: note.title,
        content: note.content,
        format: note.format || 'markdown',
        language: note.language || null,
        tags: note.tags || [],
        color: note.color || null,
        folderName: note.folderId?.name || null,
        folderColor: note.folderId?.color || null,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
      },
      share: {
        shareToken: share.shareToken,
        permission: share.permission,
        hasPasscode: Boolean(share.passcodeHash),
        expiresAt: share.expiresAt,
        allowReactions: share.allowReactions !== false,
        allowRating: share.allowRating !== false,
        authorName: share.showAuthorName ? share.ownerId?.username || 'Tác giả' : null,
        viewCount: (share.viewCount || 0) + (countView ? 1 : 0),
        reactions: share.reactions || { like: 0, idea: 0, love: 0, fire: 0 },
      },
      comments: comments.map((c) => serializeComment(c, guestHash)),
      ratingSummary: computeRatingSummary(comments),
    };
  }

  async createPublicComment(shareToken, accessToken, payload = {}, authUser = null) {
    if (payload.website && String(payload.website).trim()) {
      throw new ApiError('Invalid submission', 400);
    }

    const share = await this._resolveActiveShare(shareToken);
    if (share.permission !== 'comment') {
      throw new ApiError('Liên kết chia sẻ này chỉ cho phép xem', 403);
    }

    if (share.passcodeHash && !verifyShareAccessToken(accessToken, share.shareToken)) {
      throw new ApiError('Cần mở khóa mật khẩu để bình luận', 401);
    }

    const content = String(payload.content || '').trim();
    if (!content) {
      throw new ApiError('Vui lòng nhập nội dung bình luận', 400);
    }

    const isOwner =
      authUser && share.ownerId?._id?.toString() === authUser._id.toString();

    const authorName = isOwner
      ? authUser.username || 'Tác giả'
      : authUser
        ? authUser.username
        : String(payload.authorName || '').trim().slice(0, 60);

    if (!authorName) {
      throw new ApiError('Vui lòng nhập tên của bạn', 400);
    }

    let parentId = null;
    if (payload.parentId && mongoose.isValidObjectId(payload.parentId)) {
      const parent = await NoteComment.findOne({
        _id: payload.parentId,
        shareId: share._id,
      }).lean();
      if (!parent) throw new ApiError('Bình luận gốc không tồn tại', 404);
      parentId = parent._id;
    }

    let rating = null;
    if (!parentId && share.allowRating !== false && payload.rating !== undefined && payload.rating !== null) {
      const parsed = Number(payload.rating);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 5) {
        rating = parsed;
      }
    }

    const anchor = parentId ? { type: 'note' } : normalizeAnchor(payload.anchor);
    const needsPinNumber =
      !parentId && (anchor.type === 'pin' || anchor.type === 'text-quote');
    const pinNumber = needsPinNumber ? await this._getNextPinNumber(share._id) : null;

    let rawGuestToken =
      typeof payload.guestToken === 'string' && payload.guestToken.trim()
        ? payload.guestToken.trim().slice(0, 80)
        : null;
    if (!rawGuestToken && !authUser) {
      rawGuestToken = crypto.randomBytes(16).toString('hex');
    }
    const guestTokenHash = hashGuestToken(rawGuestToken);

    const created = await NoteComment.create({
      shareId: share._id,
      noteId: share.noteId._id,
      parentId,
      authorType: isOwner ? 'owner' : authUser ? 'user' : 'guest',
      authorName,
      authorUserId: authUser ? authUser._id : null,
      guestTokenHash,
      content: content.slice(0, 2000),
      rating,
      anchor,
      pinNumber,
    });

    if (!isOwner && share.ownerId?._id) {
      const nType = parentId ? 'reply' : rating ? 'rating' : 'comment';
      const nMsg = parentId
        ? `${authorName} đã trả lời bình luận trên "${share.noteId.title}"`
        : pinNumber
          ? `${authorName} đã ghim góp ý #${pinNumber} trên "${share.noteId.title}"`
          : `${authorName} đã bình luận trên "${share.noteId.title}"`;
      Notification.create({
        userId: share.ownerId._id,
        type: nType,
        noteId: share.noteId._id,
        noteTitle: share.noteId.title,
        commentId: created._id,
        pinNumber,
        actorName: authorName,
        message: nMsg.slice(0, 300),
      }).catch(() => {});
    }

    return {
      comment: serializeComment(created.toObject(), guestTokenHash),
      guestToken: rawGuestToken,
    };
  }

  async updateGuestComment(shareToken, commentId, guestToken, content) {
    const share = await this._resolveActiveShare(shareToken);
    if (!mongoose.isValidObjectId(commentId)) {
      throw new ApiError('Invalid comment ID', 400);
    }
    const guestHash = hashGuestToken(guestToken);
    if (!guestHash) {
      throw new ApiError('Bạn không có quyền sửa bình luận này', 403);
    }
    const trimmed = String(content || '').trim();
    if (!trimmed) {
      throw new ApiError('Nội dung bình luận không được trống', 400);
    }

    const updated = await NoteComment.findOneAndUpdate(
      { _id: commentId, shareId: share._id, guestTokenHash: guestHash },
      { $set: { content: trimmed.slice(0, 2000) } },
      { new: true }
    )
      .select('+guestTokenHash')
      .lean();

    if (!updated) {
      throw new ApiError('Không tìm thấy bình luận hoặc bạn không có quyền sửa', 403);
    }

    return serializeComment(updated, guestHash);
  }

  async deleteGuestComment(shareToken, commentId, guestToken) {
    const share = await this._resolveActiveShare(shareToken);
    if (!mongoose.isValidObjectId(commentId)) {
      throw new ApiError('Invalid comment ID', 400);
    }
    const guestHash = hashGuestToken(guestToken);
    if (!guestHash) {
      throw new ApiError('Bạn không có quyền xóa bình luận này', 403);
    }

    const deleted = await NoteComment.findOneAndDelete({
      _id: commentId,
      shareId: share._id,
      guestTokenHash: guestHash,
    }).lean();

    if (!deleted) {
      throw new ApiError('Không tìm thấy bình luận hoặc bạn không có quyền xóa', 403);
    }

    await NoteComment.deleteMany({ parentId: commentId, shareId: share._id });
    return { deletedId: commentId };
  }

  async toggleReaction(shareToken, accessToken, reactionKey, action = 'add') {
    const share = await this._resolveActiveShare(shareToken);
    if (share.allowReactions === false) {
      throw new ApiError('Chủ ghi chú đã tắt reaction cho liên kết này', 403);
    }
    if (share.passcodeHash && !verifyShareAccessToken(accessToken, share.shareToken)) {
      throw new ApiError('Cần mở khóa mật khẩu', 401);
    }
    if (!ALLOWED_REACTIONS.includes(reactionKey)) {
      throw new ApiError('Reaction không hợp lệ', 400);
    }

    const delta = action === 'remove' ? -1 : 1;
    const field = `reactions.${reactionKey}`;
    const updated = await NoteShare.findByIdAndUpdate(
      share._id,
      { $inc: { [field]: delta } },
      { new: true }
    ).lean();

    const reactions = {
      like: Math.max(0, updated?.reactions?.like || 0),
      idea: Math.max(0, updated?.reactions?.idea || 0),
      love: Math.max(0, updated?.reactions?.love || 0),
      fire: Math.max(0, updated?.reactions?.fire || 0),
    };

    if ((updated?.reactions?.[reactionKey] ?? 0) < 0) {
      await NoteShare.updateOne({ _id: share._id }, { $set: { [field]: 0 } });
    }

    if (action !== 'remove' && share.ownerId?._id) {
      const reactionLabels = {
        like: 'Hữu ích',
        idea: 'Hay quá',
        love: 'Yêu thích',
        fire: 'Tuyệt vời',
      };
      Notification.create({
        userId: share.ownerId._id,
        type: 'reaction',
        noteId: share.noteId._id,
        noteTitle: share.noteId.title,
        actorName: 'Người xem',
        message: `Ai đó đã thả "${reactionLabels[reactionKey] || reactionKey}" cho "${share.noteId.title}"`.slice(0, 300),
      }).catch(() => {});
    }

    return { reactions };
  }
}

const shareService = new ShareService();
module.exports = shareService;
module.exports.generateShareToken = generateShareToken;
module.exports.hashGuestToken = hashGuestToken;
module.exports.normalizeAnchor = normalizeAnchor;
module.exports.computeRatingSummary = computeRatingSummary;
module.exports.signShareAccessToken = signShareAccessToken;
module.exports.verifyShareAccessToken = verifyShareAccessToken;
