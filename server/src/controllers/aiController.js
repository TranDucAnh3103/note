const NoteAgent = require('../ai/agent/NoteAgent');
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
  const { provider, baseUrl, apiKey, model, fastModel } = req.body || {};

  const effectiveConfig = {
    provider: provider || savedConfig?.provider || 'default',
    baseUrl: baseUrl !== undefined ? baseUrl : savedConfig?.baseUrl || '',
    apiKey:
      typeof apiKey === 'string' && apiKey.trim()
        ? apiKey.trim()
        : savedConfig?.apiKey || '',
    model: model !== undefined ? model : savedConfig?.model || '',
    fastModel: fastModel !== undefined ? fastModel : savedConfig?.fastModel || '',
  };

  const result = await NoteAgent.listModels(effectiveConfig);
  sendSuccess(res, result);
});

exports.formatText = asyncHandler(async (req, res, next) => {
  const { content } = req.body;
  if (!content) {
    return next(new ApiError('Content is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const formattedContent = await NoteAgent.formatText(content, userAiConfig);
  sendSuccess(res, { formattedContent });
});

exports.summarizeNote = asyncHandler(async (req, res, next) => {
  const { noteId } = req.body;
  if (!noteId) {
    return next(new ApiError('Note ID is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const updatedNote = await NoteAgent.summarizeNote(
    noteId,
    req.user._id,
    userAiConfig
  );
  sendSuccess(res, updatedNote);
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
    autoCreate: Boolean(autoCreate),
    userId: req.user._id,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.getOrganizePlan = asyncHandler(async (req, res) => {
  const { onlyUncategorized = true } = req.body || {};
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const plan = await NoteAgent.getOrganizePlan({
    userId: req.user._id,
    onlyUncategorized: Boolean(onlyUncategorized),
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

exports.assist = asyncHandler(async (req, res, next) => {
  const { content, action, language } = req.body || {};
  if (!content || !String(content).trim()) {
    return next(new ApiError('Content is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.codeDiagramAssist({
    content,
    action,
    language,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.summarizeComments = asyncHandler(async (req, res, next) => {
  const { noteId } = req.body || {};
  if (!noteId) {
    return next(new ApiError('Note ID is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.summarizeComments({
    noteId,
    userId: req.user._id,
    userAiConfig,
  });
  sendSuccess(res, result);
});

exports.chat = asyncHandler(async (req, res, next) => {
  const { query, history } = req.body || {};
  if (typeof query !== 'string' || !query.trim()) {
    return next(new ApiError('Query is required', 400));
  }
  const userAiConfig = await loadUserAiConfig(req.user._id);
  const result = await NoteAgent.chat(req.user._id, query, userAiConfig, history);
  sendSuccess(res, result);
});

exports.confirmChatProposal = asyncHandler(async (req, res) => {
  const { proposalId, confirm } = req.body || {};
  const result = await resolveProposal(req.user._id, proposalId, confirm);
  sendSuccess(res, result);
});

exports.semanticSearch = asyncHandler(async (req, res, next) => {
  const { query, limit } = req.body;
  if (!query) {
    return next(new ApiError('Query is required', 400));
  }

  const embeddingService = require('../services/embeddingService');
  const results = await embeddingService.searchSimilarNotes(
    req.user._id,
    query,
    limit || 5
  );

  sendSuccess(res, results);
});
