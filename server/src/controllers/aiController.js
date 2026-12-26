const mongoose = require('mongoose');
const NoteAgent = require('../ai/agent/NoteAgent');
const { saveCaptureTool, getOrganizeHistory } = require('../ai/tools/noteTools');
const { searchNotes } = require('../ai/tools/searchNotes');
const noteService = require('../services/noteService');
const { resolveProposal } = require('../ai/tools/chatActions');
const User = require('../models/User');
const { asyncHandler } = require('../middlewares');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const loadUserAiConfig = async (userId) => {
  const user = await User.findById(userId).select('aiConfig').lean();
  return user?.aiConfig || null;
};

exports.listModels = asyncHandler(async (req, res) => {
  const savedConfig = await loadUserAiConfig(req.user._id);
  const { provider, baseUrl, apiKey, model, fastModel, probe } = req.body || {};
  const effectiveProvider = provider || savedConfig?.provider || 'default';
  const sameProvider = effectiveProvider === (savedConfig?.provider || 'default');
  const savedUrl = savedConfig?.baseUrl || '';
  const effectiveUrl = baseUrl !== undefined ? baseUrl : sameProvider ? savedUrl : '';
  const sameEndpoint = sameProvider &&
    String(effectiveUrl).trim().replace(/\/+$/, '') === savedUrl;
  const effectiveConfig = {
    provider: effectiveProvider, baseUrl: effectiveUrl,
    apiKey: typeof apiKey === 'string' && apiKey.trim()
      ? apiKey.trim() : sameEndpoint ? savedConfig?.apiKey || '' : '',
    model: model !== undefined ? model : sameProvider ? savedConfig?.model || '' : '',
    fastModel: fastModel !== undefined ? fastModel : sameProvider ? savedConfig?.fastModel || '' : '',
  };

  if (probe === true) {
    const { provider: activeProvider, baseUrl: activeUrl, model: activeModel } = NoteAgent.provider.resolveConfig(effectiveConfig);
    const capabilities = await NoteAgent.provider.checkCapabilities(effectiveConfig);
    return sendSuccess(res, { ok: capabilities.text.ok, provider: activeProvider, baseUrl: activeUrl, activeModel, models: [], capabilities });
  }
  sendSuccess(res, await NoteAgent.listModels(effectiveConfig));
});

exports.formatText = asyncHandler(async (req, res, next) => {
  const { content, action, format } = req.body;
  if (typeof content !== 'string' || !content.trim() || content.length > 100000) {
    return next(new ApiError('Content is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const formattedContent = await NoteAgent.formatText(content, userAiConfig, action, format);
  sendSuccess(res, { formattedContent });
});

exports.summarizeNote = asyncHandler(async (req, res, next) => {
  const { noteId, mode, preview } = req.body;
  if (!noteId) {
    return next(new ApiError('Note ID is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const updatedNote = await NoteAgent.summarizeNote(
    noteId,
    req.user._id,
    userAiConfig,
    { mode, preview: preview === true },
  );
  sendSuccess(res, updatedNote);
});

exports.saveSummary = asyncHandler(async (req, res, next) => {
  const { noteId, summary, expectedUpdatedAt } = req.body;
  if (typeof expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
    return next(new ApiError('Thiếu phiên bản ghi chú để lưu tóm tắt.', 400));
  }
  const note = await NoteAgent.saveSummary({ noteId, summary, expectedUpdatedAt, userId: req.user._id });
  sendSuccess(res, note);
});

exports.suggestMetadata = asyncHandler(async (req, res, next) => {
  const { title, content } = req.body;
  if (!title && !content) {
    return next(new ApiError('Title or content is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const suggestion = await NoteAgent.suggestMetadata({
    title,
    content,
    userId: req.user._id,
    userAiConfig,
  });
  sendSuccess(res, suggestion);
});

exports.smartCapture = asyncHandler(async (req, res, next) => {
  const { rawText, autoCreate } = req.body;
  if (!rawText || !String(rawText).trim()) {
    return next(new ApiError('Raw text is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.smartCapture({
    rawText,
    autoCreate: autoCreate === true,
    userId: req.user._id,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.saveCapture = asyncHandler(async (req, res) => {
  const { captureId, preview, createFolder } = req.body;
  const result = await saveCaptureTool({ userId: req.user._id, captureId, preview, createFolder: createFolder === true });
  sendSuccess(res, result);
});

exports.getOrganizePlan = asyncHandler(async (req, res) => {
  const { onlyUncategorized = true, folderId, tag, noteIds } = req.body || {};
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const plan = await NoteAgent.getOrganizePlan({
    userId: req.user._id,
    onlyUncategorized: Boolean(onlyUncategorized),
    folderId, tag, noteIds,
    userAiConfig,
  });
  sendSuccess(res, plan);
});

exports.applyOrganizePlan = asyncHandler(async (req, res, next) => {
  const { plan } = req.body || {};
  if (!plan || typeof plan !== 'object') {
    return next(new ApiError('Organize plan is required', 400));
  }
  const result = await NoteAgent.applyOrganizePlan({
    userId: req.user._id,
    plan,
  });
  sendSuccess(res, result);
});

exports.undoOrganizePlan = asyncHandler(async (req, res, next) => {
  const { undoData } = req.body || {};
  if (!undoData || typeof undoData !== 'object') {
    return next(new ApiError('Undo payload is required', 400));
  }
  const result = await NoteAgent.undoOrganizePlan({
    userId: req.user._id,
    undoData,
  });
  sendSuccess(res, result);
});

exports.organizeHistory = asyncHandler(async (req, res) => {
  sendSuccess(res, await getOrganizeHistory(req.user._id));
});

exports.assist = asyncHandler(async (req, res, next) => {
  const { content, action, language, diagramType } = req.body || {};
  if (!content || !String(content).trim()) {
    return next(new ApiError('Content is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.codeDiagramAssist({
    content,
    action,
    language,
    diagramType,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.summarizeComments = asyncHandler(async (req, res, next) => {
  const { noteId, scope } = req.body || {};
  if (!noteId) {
    return next(new ApiError('Note ID is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.summarizeComments({
    noteId,
    scope,
    userId: req.user._id,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.chat = asyncHandler(async (req, res, next) => {
  const { query, history, scope, noteId, selection } = req.body || {};
  if (typeof query !== 'string' || !query.trim()) {
    return next(new ApiError('Query is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.chat(req.user._id, query.trim().slice(0, 8000), userAiConfig, history, { scope, noteId, selection });
  sendSuccess(res, result);
});

exports.confirmChatProposal = asyncHandler(async (req, res) => {
  const { proposalId, confirm } = req.body || {};
  const result = await resolveProposal(req.user._id, proposalId, confirm);
  sendSuccess(res, result);
});

exports.semanticSearch = asyncHandler(async (req, res, next) => {
  const { query, limit, noteId, folderId, tag } = req.body;
  let text = typeof query === 'string' ? query.trim() : '';
  if (noteId) {
    if (!mongoose.isObjectIdOrHexString(noteId)) return next(new ApiError('Mã ghi chú không hợp lệ.', 400));
    const note = await noteService.getById(noteId, req.user._id);
    if (!note) return next(new ApiError('Không tìm thấy ghi chú.', 404));
    text = text || note.title;
  }
  if (!text || (folderId && !mongoose.isObjectIdOrHexString(folderId))) {
    return next(new ApiError('Thông tin tìm kiếm không hợp lệ.', 400));
  }
  sendSuccess(res, await searchNotes(req.user._id, text.slice(0, 300), {
    limit: Math.min(15, Math.max(1, Number.parseInt(limit, 10) || 8)),
    folderId, tag: typeof tag === 'string' ? tag : undefined, excludeId: noteId,
  }));
});
