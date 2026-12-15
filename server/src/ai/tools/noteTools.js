const mongoose = require('mongoose');
const Note = require('../../models/Note');
const Folder = require('../../models/Folder');
const NoteComment = require('../../models/NoteComment');
const noteService = require('../../services/noteService');
const chunkService = require('../../services/chunkService');
const embeddingService = require('../../services/embeddingService');

const ALLOWED_FORMATS = ['markdown', 'code', 'plain'];
const ALLOWED_FOLDER_COLORS = [
  '#19c8b9',
  '#6fba2c',
  '#e59266',
  '#3b82f6',
  '#8b5cf6',
  '#ef4444',
  '#f59e0b',
  '#ec4899',
];
const ALLOWED_FOLDER_ICONS = [
  'folder',
  'briefcase',
  'user',
  'lightbulb',
  'folder-kanban',
  'graduation-cap',
  'star',
  'bookmark',
  'code',
  'file-text',
  'wallet',
];

const normalizeTagList = (tags, max = 10) => {
  if (!Array.isArray(tags)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of tags) {
    const clean = String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .slice(0, 50);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
};

const safeFolderColor = (color) =>
  typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())
    ? color.trim()
    : ALLOWED_FOLDER_COLORS[0];

const safeFolderIcon = (icon) =>
  ALLOWED_FOLDER_ICONS.includes(icon) ? icon : 'folder';

const summarizeTool = async (noteId, userId, aiProvider, userAiConfig = null) => {
  const note = await Note.findOne({ _id: noteId, userId, deletedAt: null });

  if (!note) {
    throw new Error('Note not found or unauthorized');
  }

  const prompt = `Summarize the following note in Vietnamese (concise, informative) and suggest up to 5 relevant lowercase tags.
Respond strictly as JSON:
{
  "summary": "tóm tắt bằng tiếng Việt",
  "tags": ["tag1", "tag2"]
}

Title: ${note.title}
Note Content:
${note.content}`;

  const systemInstruction =
    'You are a helpful AI assistant for MemoStack that summarizes notes in Vietnamese and extracts concise tags.';

  const result = await aiProvider.generateJson(
    prompt,
    systemInstruction,
    userAiConfig,
    { tier: 'fast' }
  );

  const mergedTags = normalizeTagList(
    [...(note.tags || []), ...(result.tags || [])],
    10
  );

  const updatedNote = await Note.findOneAndUpdate(
    { _id: noteId, userId, deletedAt: null },
    {
      $set: {
        summary: String(result.summary || '').trim(),
        tags: mergedTags,
        isAiProcessed: true,
      },
    },
    { new: true }
  )
    .populate('folderId', 'name color')
    .lean();

  chunkService.rebuildChunksForUser(String(userId)).catch(() => {});
  return updatedNote;
};

const formatTool = async (content, aiProvider, userAiConfig = null) => {
  const prompt = `Format and clean up the following raw text into a well-structured Markdown document.
Preserve the original language (usually Vietnamese or English), code blocks, formulas, and core meaning.
Return ONLY the formatted Markdown without outer triple-backtick wrapper.

Raw Text:
${content}`;

  const systemInstruction =
    'You are an expert technical writer and Markdown document formatter.';

  return aiProvider.generateText(
    prompt,
    systemInstruction,
    userAiConfig,
    null,
    { tier: 'smart' }
  );
};

const suggestMetadataTool = async ({
  title = '',
  content = '',
  userId,
  aiProvider,
  userAiConfig = null,
}) => {
  const [folders, existingTags] = await Promise.all([
    Folder.find({ userId }).select('_id name color icon').lean(),
    noteService.getAllTags(userId),
  ]);

  const folderContext = folders.map((f) => ({
    id: f._id.toString(),
    name: f.name,
  }));

  const prompt = `Analyze the note below and suggest metadata.
Existing user folders: ${JSON.stringify(folderContext)}
Existing user tags: ${JSON.stringify(existingTags.slice(0, 60))}

Note Title: ${title || '(chưa đặt tiêu đề)'}
Note Content:
${String(content || '').slice(0, 6000)}

Return strictly JSON:
{
  "suggestedTitle": "clean concise title if current title is empty or generic, otherwise keep or slightly refine",
  "format": "markdown | code | plain",
  "language": "typescript | javascript | python | sql | bash | json | html | css | yaml | go | rust | null",
  "existingTags": ["tags picked ONLY from existing user tags"],
  "newTags": ["1-3 new lowercase tags if needed"],
  "recommendedFolderId": "matching existing folder id or null",
  "suggestedNewFolder": { "name": "short folder name", "color": "#19c8b9", "icon": "code" } | null,
  "reason": "1-sentence Vietnamese explanation"
}`;

  const systemInstruction =
    'You are an intelligent knowledge organizer for MemoStack. Prefer reusing existing folders and tags before proposing new ones.';

  const raw = await aiProvider.generateJson(
    prompt,
    systemInstruction,
    userAiConfig,
    { tier: 'fast' }
  );

  const validFolderIds = new Set(folderContext.map((f) => f.id));
  const existingTagSet = new Set(existingTags.map((t) => t.toLowerCase()));

  const suggestedExistingTags = normalizeTagList(raw.existingTags, 5).filter((t) =>
    existingTagSet.has(t)
  );
  const suggestedNewTags = normalizeTagList(raw.newTags, 4).filter(
    (t) => !existingTagSet.has(t) && !suggestedExistingTags.includes(t)
  );

  const recommendedFolderId =
    raw.recommendedFolderId && validFolderIds.has(String(raw.recommendedFolderId))
      ? String(raw.recommendedFolderId)
      : null;

  let suggestedNewFolder = null;
  if (!recommendedFolderId && raw.suggestedNewFolder?.name) {
    const candidateName = String(raw.suggestedNewFolder.name).trim().slice(0, 60);
    const alreadyExists = folders.find(
      (f) => f.name.toLowerCase() === candidateName.toLowerCase()
    );
    if (alreadyExists) {
      return {
        suggestedTitle: String(raw.suggestedTitle || title || 'Ghi chú mới').trim().slice(0, 200),
        format: ALLOWED_FORMATS.includes(raw.format) ? raw.format : 'markdown',
        language: raw.format === 'code' && raw.language ? String(raw.language).trim().slice(0, 40) : null,
        existingTags: suggestedExistingTags,
        newTags: suggestedNewTags,
        recommendedFolderId: alreadyExists._id.toString(),
        suggestedNewFolder: null,
        reason: String(raw.reason || '').trim(),
      };
    }
    if (candidateName) {
      suggestedNewFolder = {
        name: candidateName,
        color: safeFolderColor(raw.suggestedNewFolder.color),
        icon: safeFolderIcon(raw.suggestedNewFolder.icon),
      };
    }
  }

  return {
    suggestedTitle: String(raw.suggestedTitle || title || 'Ghi chú mới')
      .trim()
      .slice(0, 200),
    format: ALLOWED_FORMATS.includes(raw.format) ? raw.format : 'markdown',
    language:
      raw.format === 'code' && raw.language
        ? String(raw.language).trim().slice(0, 40)
        : null,
    existingTags: suggestedExistingTags,
    newTags: suggestedNewTags,
    recommendedFolderId,
    suggestedNewFolder,
    reason: String(raw.reason || '').trim(),
  };
};

const smartCaptureTool = async ({
  rawText,
  autoCreate = false,
  userId,
  aiProvider,
  userAiConfig = null,
}) => {
  const [folders, existingTags] = await Promise.all([
    Folder.find({ userId }).select('_id name color icon').lean(),
    noteService.getAllTags(userId),
  ]);

  const folderContext = folders.map((f) => ({
    id: f._id.toString(),
    name: f.name,
  }));

  const prompt = `Turn the following messy raw text, notes, chat snippet, or code into a clean, well-organized MemoStack note.
Existing folders: ${JSON.stringify(folderContext)}
Existing tags: ${JSON.stringify(existingTags.slice(0, 60))}

Raw Input:
${String(rawText || '').slice(0, 16000)}

Return strictly JSON:
{
  "title": "clear concise title (Vietnamese if input is Vietnamese)",
  "format": "markdown | code | plain",
  "language": "language identifier when format is code, else null",
  "content": "clean structured markdown (with headings, checklists, code fences, or mermaid if helpful) OR clean formatted code when format is code",
  "tags": ["up to 5 relevant lowercase tags, reusing existing tags when suitable"],
  "folderId": "matching existing folder id or null",
  "newFolder": { "name": "new folder name if no existing folder fits", "color": "#19c8b9", "icon": "lightbulb" } | null,
  "summary": "short 1-2 sentence Vietnamese summary"
}`;

  const systemInstruction =
    'You are MemoStack Smart Capture AI. Transform raw pasted text into a structured note and propose folder/tags accurately.';

  const raw = await aiProvider.generateJson(
    prompt,
    systemInstruction,
    userAiConfig,
    { tier: 'smart' }
  );

  const validFolderIds = new Set(folderContext.map((f) => f.id));
  let resolvedFolderId =
    raw.folderId && validFolderIds.has(String(raw.folderId))
      ? String(raw.folderId)
      : null;

  let newFolderProposal = null;
  if (!resolvedFolderId && raw.newFolder?.name) {
    const proposedName = String(raw.newFolder.name).trim().slice(0, 60);
    const matched = folders.find(
      (f) => f.name.toLowerCase() === proposedName.toLowerCase()
    );
    if (matched) {
      resolvedFolderId = matched._id.toString();
    } else if (proposedName) {
      newFolderProposal = {
        name: proposedName,
        color: safeFolderColor(raw.newFolder.color),
        icon: safeFolderIcon(raw.newFolder.icon),
      };
    }
  }

  const preview = {
    title: String(raw.title || 'Ghi chú nhanh').trim().slice(0, 200),
    content: String(raw.content || rawText || '').slice(0, 100000),
    format: ALLOWED_FORMATS.includes(raw.format) ? raw.format : 'markdown',
    language:
      raw.format === 'code' && raw.language
        ? String(raw.language).trim().slice(0, 40)
        : null,
    tags: normalizeTagList(raw.tags, 6),
    folderId: resolvedFolderId,
    newFolder: newFolderProposal,
    summary: String(raw.summary || '').trim(),
  };

  if (!autoCreate) {
    return { created: false, preview };
  }

  let createdFolder = null;
  let finalFolderId = preview.folderId;

  if (!finalFolderId && preview.newFolder?.name) {
    createdFolder = await Folder.create({
      userId,
      name: preview.newFolder.name,
      color: preview.newFolder.color,
      icon: preview.newFolder.icon,
    });
    finalFolderId = createdFolder._id.toString();
  }

  const createdNote = await noteService.create({
    userId,
    title: preview.title,
    content: preview.content,
    format: preview.format,
    language: preview.language,
    tags: preview.tags,
    folderId: finalFolderId,
    summary: preview.summary,
    isAiProcessed: Boolean(preview.summary),
  });

  embeddingService.processAndStoreNote(createdNote).catch(() => {});
  chunkService.rebuildChunksForUser(String(userId)).catch(() => {});

  return {
    created: true,
    note: createdNote,
    createdFolder,
    preview,
  };
};

const autoOrganizePlanTool = async ({
  userId,
  onlyUncategorized = true,
  aiProvider,
  userAiConfig = null,
}) => {
  const filter = { userId, deletedAt: null, isArchived: false };
  if (onlyUncategorized) {
    filter.folderId = null;
  }

  const [notes, folders, existingTags] = await Promise.all([
    Note.find(filter)
      .sort({ updatedAt: -1 })
      .limit(50)
      .select('_id title content format language folderId tags')
      .lean(),
    Folder.find({ userId }).select('_id name color icon').lean(),
    noteService.getAllTags(userId),
  ]);

  if (notes.length === 0) {
    return {
      summary: onlyUncategorized
        ? 'Không có ghi chú nào chưa phân loại thư mục.'
        : 'Chưa có ghi chú nào để sắp xếp.',
      newFolders: [],
      moves: [],
      tagUpdates: [],
      similarGroups: [],
      scannedCount: 0,
    };
  }

  const clusters = chunkService.clusterSimilarTitles(notes);
  const similarGroups = clusters
    .filter((c) => c.items.length >= 2)
    .map((c) => ({
      topic: c.canonical,
      noteIds: c.items.map((i) => i._id.toString()),
      titles: c.items.map((i) => i.title),
    }));

  const noteDigest = notes.map((n) => ({
    id: n._id.toString(),
    title: n.title,
    format: n.format || 'markdown',
    folderId: n.folderId ? n.folderId.toString() : null,
    tags: n.tags || [],
    snippet: String(n.content || '').slice(0, 260),
  }));

  const folderDigest = folders.map((f) => ({
    id: f._id.toString(),
    name: f.name,
  }));

  const prompt = `Organize the user's MemoStack notes cleanly.
Existing folders: ${JSON.stringify(folderDigest)}
Existing tags: ${JSON.stringify(existingTags.slice(0, 60))}
Notes to organize (${noteDigest.length}):
${JSON.stringify(noteDigest)}

Rules:
- Reuse existing folders whenever appropriate. Only propose up to 4 newFolders if clearly needed.
- Every move must reference an exact noteId from the input list, and target EITHER an existing folderId OR a tempKey from newFolders.
- Only propose tagUpdates that add useful tags or clean up duplicates (only reference exact noteIds from input).
- Explain reasons in concise Vietnamese.

Return strictly JSON:
{
  "summary": "short Vietnamese overview of the organization plan",
  "newFolders": [
    { "tempKey": "nf_1", "name": "Folder Name", "color": "#19c8b9", "icon": "code", "reason": "lý do" }
  ],
  "moves": [
    { "noteId": "...", "targetFolderId": "existingId or null", "targetFolderTempKey": "nf_1 or null", "reason": "lý do" }
  ],
  "tagUpdates": [
    { "noteId": "...", "addTags": ["tag1"], "removeTags": [] }
  ]
}`;

  const systemInstruction =
    'You are MemoStack Auto-Organizer AI. Output accurate, deterministic JSON referencing only provided noteIds and folderIds.';

  const raw = await aiProvider.generateJson(
    prompt,
    systemInstruction,
    userAiConfig,
    { tier: 'smart' }
  );

  const noteMap = new Map(notes.map((n) => [n._id.toString(), n]));
  const folderMap = new Map(folders.map((f) => [f._id.toString(), f]));
  const existingFolderByName = new Map(
    folders.map((f) => [f.name.toLowerCase(), f])
  );

  const newFolders = [];
  const tempKeyToValidKey = new Map();
  const tempKeyToExistingFolder = new Map();

  if (Array.isArray(raw.newFolders)) {
    for (const nf of raw.newFolders.slice(0, 5)) {
      const name = String(nf?.name || '').trim().slice(0, 60);
      const tempKey = String(nf?.tempKey || '').trim();
      if (!name || !tempKey) continue;

      const existing = existingFolderByName.get(name.toLowerCase());
      if (existing) {
        tempKeyToExistingFolder.set(tempKey, existing);
        continue;
      }

      if (!tempKeyToValidKey.has(tempKey)) {
        tempKeyToValidKey.set(tempKey, {
          tempKey,
          name,
          color: safeFolderColor(nf.color),
          icon: safeFolderIcon(nf.icon),
          reason: String(nf.reason || '').trim(),
        });
        newFolders.push(tempKeyToValidKey.get(tempKey));
      }
    }
  }

  const moves = [];
  const movedNotesSeen = new Set();
  if (Array.isArray(raw.moves)) {
    for (const mv of raw.moves) {
      const noteId = String(mv?.noteId || '').trim();
      const noteObj = noteMap.get(noteId);
      if (!noteObj || movedNotesSeen.has(noteId)) continue;

      let targetFolderId =
        mv.targetFolderId && folderMap.has(String(mv.targetFolderId))
          ? String(mv.targetFolderId)
          : null;
      let targetFolderTempKey = null;
      let targetFolderName = targetFolderId
        ? folderMap.get(targetFolderId).name
        : '';

      if (!targetFolderId && mv.targetFolderTempKey) {
        const key = String(mv.targetFolderTempKey).trim();
        if (tempKeyToExistingFolder.has(key)) {
          const existing = tempKeyToExistingFolder.get(key);
          targetFolderId = existing._id.toString();
          targetFolderName = existing.name;
        } else if (tempKeyToValidKey.has(key)) {
          targetFolderTempKey = key;
          targetFolderName = tempKeyToValidKey.get(key).name;
        }
      }

      if (!targetFolderId && !targetFolderTempKey) continue;
      if (targetFolderId && noteObj.folderId?.toString() === targetFolderId) continue;

      movedNotesSeen.add(noteId);
      moves.push({
        noteId,
        noteTitle: noteObj.title,
        targetFolderId,
        targetFolderTempKey,
        targetFolderName,
        reason: String(mv.reason || '').trim(),
      });
    }
  }

  const tagUpdates = [];
  if (Array.isArray(raw.tagUpdates)) {
    for (const tu of raw.tagUpdates) {
      const noteId = String(tu?.noteId || '').trim();
      const noteObj = noteMap.get(noteId);
      if (!noteObj) continue;
      const currentSet = new Set(noteObj.tags || []);
      const addTags = normalizeTagList(tu.addTags, 5).filter(
        (t) => !currentSet.has(t)
      );
      const removeTags = normalizeTagList(tu.removeTags, 5).filter((t) =>
        currentSet.has(t)
      );
      if (addTags.length === 0 && removeTags.length === 0) continue;
      tagUpdates.push({
        noteId,
        noteTitle: noteObj.title,
        addTags,
        removeTags,
      });
    }
  }

  return {
    summary: String(raw.summary || 'Kế hoạch sắp xếp tự động từ 9Router AI').trim(),
    newFolders,
    moves,
    tagUpdates,
    similarGroups,
    scannedCount: notes.length,
  };
};

const applyOrganizePlanTool = async ({ userId, plan }) => {
  const newFoldersInput = Array.isArray(plan?.newFolders) ? plan.newFolders : [];
  const movesInput = Array.isArray(plan?.moves) ? plan.moves : [];
  const tagUpdatesInput = Array.isArray(plan?.tagUpdates) ? plan.tagUpdates : [];

  const createdFolderMap = new Map();
  const createdFolders = [];
  const createdFolderIds = [];

  for (const nf of newFoldersInput) {
    const name = String(nf?.name || '').trim().slice(0, 60);
    const tempKey = String(nf?.tempKey || '').trim();
    if (!name || !tempKey) continue;

    let folder = await Folder.findOne({
      userId,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });

    if (!folder) {
      folder = await Folder.create({
        userId,
        name,
        color: safeFolderColor(nf.color),
        icon: safeFolderIcon(nf.icon),
      });
      createdFolders.push(folder.toObject());
      createdFolderIds.push(folder._id.toString());
    }
    createdFolderMap.set(tempKey, folder._id.toString());
  }

  const affectedNoteIds = [
    ...new Set([
      ...movesInput.map((m) => m?.noteId).filter((id) => mongoose.isValidObjectId(id)),
      ...tagUpdatesInput.map((t) => t?.noteId).filter((id) => mongoose.isValidObjectId(id)),
    ]),
  ];

  const existingNotes = await Note.find({
    _id: { $in: affectedNoteIds },
    userId,
    deletedAt: null,
  })
    .select('_id folderId tags')
    .lean();

  const previousNoteStates = new Map();
  for (const n of existingNotes) {
    previousNoteStates.set(n._id.toString(), {
      noteId: n._id.toString(),
      folderId: n.folderId ? n.folderId.toString() : null,
      tags: [...(n.tags || [])],
    });
  }

  let movedCount = 0;
  for (const mv of movesInput) {
    const noteId = String(mv?.noteId || '');
    if (!previousNoteStates.has(noteId)) continue;

    let resolvedFolderId = null;
    if (mv.targetFolderId && mongoose.isValidObjectId(mv.targetFolderId)) {
      const exists = await Folder.exists({ _id: mv.targetFolderId, userId });
      if (exists) resolvedFolderId = mv.targetFolderId;
    } else if (mv.targetFolderTempKey && createdFolderMap.has(mv.targetFolderTempKey)) {
      resolvedFolderId = createdFolderMap.get(mv.targetFolderTempKey);
    }

    if (!resolvedFolderId) continue;

    await Note.updateOne(
      { _id: noteId, userId, deletedAt: null },
      { $set: { folderId: resolvedFolderId } }
    );
    movedCount += 1;
  }

  let taggedCount = 0;
  for (const tu of tagUpdatesInput) {
    const noteId = String(tu?.noteId || '');
    const prev = previousNoteStates.get(noteId);
    if (!prev) continue;

    const currentNote = await Note.findOne({ _id: noteId, userId, deletedAt: null })
      .select('tags')
      .lean();
    if (!currentNote) continue;

    const removeSet = new Set(normalizeTagList(tu.removeTags, 10));
    const nextTags = normalizeTagList(
      [
        ...(currentNote.tags || []).filter((t) => !removeSet.has(t)),
        ...(tu.addTags || []),
      ],
      10
    );

    await Note.updateOne(
      { _id: noteId, userId, deletedAt: null },
      { $set: { tags: nextTags } }
    );
    taggedCount += 1;
  }

  chunkService.rebuildChunksForUser(String(userId)).catch(() => {});

  return {
    createdFolders,
    movedCount,
    taggedCount,
    undoData: {
      createdFolderIds,
      previousNotes: Array.from(previousNoteStates.values()),
    },
  };
};

const undoOrganizePlanTool = async ({ userId, undoData }) => {
  const previousNotes = Array.isArray(undoData?.previousNotes)
    ? undoData.previousNotes
    : [];
  const createdFolderIds = Array.isArray(undoData?.createdFolderIds)
    ? undoData.createdFolderIds.filter((id) => mongoose.isValidObjectId(id))
    : [];

  let restoredNotesCount = 0;
  for (const prev of previousNotes) {
    if (!prev?.noteId || !mongoose.isValidObjectId(prev.noteId)) continue;
    const safeFolderId =
      prev.folderId && mongoose.isValidObjectId(prev.folderId)
        ? prev.folderId
        : null;
    await Note.updateOne(
      { _id: prev.noteId, userId, deletedAt: null },
      {
        $set: {
          folderId: safeFolderId,
          tags: normalizeTagList(prev.tags, 10),
        },
      }
    );
    restoredNotesCount += 1;
  }

  let deletedFoldersCount = 0;
  for (const folderId of createdFolderIds) {
    const hasNotes = await Note.exists({ userId, folderId });
    if (!hasNotes) {
      const deleted = await Folder.findOneAndDelete({ _id: folderId, userId });
      if (deleted) deletedFoldersCount += 1;
    }
  }

  chunkService.rebuildChunksForUser(String(userId)).catch(() => {});

  return {
    restoredNotesCount,
    deletedFoldersCount,
  };
};

const codeDiagramAssistTool = async ({
  content,
  action = 'explain-code',
  language = null,
  aiProvider,
  userAiConfig = null,
}) => {
  const truncated = String(content || '').slice(0, 14000);
  const langHint = language ? `Language: ${language}\n` : '';

  const promptsByAction = {
    'explain-code': `Explain the following code clearly in Vietnamese (purpose, flow, edge cases, and key takeaways) using clean Markdown.\n${langHint}\n${truncated}`,
    'optimize-code': `Review and suggest concrete improvements or a cleaner refactored version of the following code in Vietnamese (performance, readability, safety) using Markdown and fenced code blocks.\n${langHint}\n${truncated}`,
    'to-mermaid': `Convert the logic, workflow, architecture, or entities described below into a clean, valid Mermaid diagram inside a single \`\`\`mermaid ... \`\`\` block, followed by a brief 1-2 line Vietnamese caption. Keep node labels quoted if they contain parentheses or special characters.\n${langHint}\n${truncated}`,
    'extract-checklist': `Extract actionable tasks from the content below as a clean Markdown checklist (- [ ] ...) in Vietnamese.\n\n${truncated}`,
  };

  const prompt = promptsByAction[action] || promptsByAction['explain-code'];
  const systemInstruction =
    'You are MemoStack AI Assistant for developers and knowledge workers. Respond cleanly in Vietnamese using valid Markdown.';

  const result = await aiProvider.generateText(
    prompt,
    systemInstruction,
    userAiConfig,
    null,
    { tier: 'smart' }
  );

  return { action, result };
};

const summarizeCommentsTool = async ({
  noteId,
  userId,
  aiProvider,
  userAiConfig = null,
}) => {
  const note = await Note.findOne({ _id: noteId, userId, deletedAt: null })
    .select('title content')
    .lean();
  if (!note) {
    throw new Error('Note not found or unauthorized');
  }

  const comments = await NoteComment.find({ noteId })
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();

  if (comments.length === 0) {
    return {
      summary: 'Ghi chú này chưa có bình luận hay góp ý nào từ người xem.',
      highlights: [],
      actionItems: [],
      suggestedEdits: '',
    };
  }

  const digest = comments.map((c) => ({
    author: c.authorName,
    type: c.authorType,
    status: c.status,
    rating: c.rating,
    pinNumber: c.pinNumber,
    anchorQuote: c.anchor?.exact || null,
    content: c.content,
  }));

  const prompt = `Summarize reader feedback and comments on this MemoStack note in Vietnamese.
Note title: ${note.title}
Comments (${digest.length}):
${JSON.stringify(digest)}

Return strictly JSON:
{
  "summary": "overall Vietnamese summary of reader sentiment and main themes",
  "highlights": ["key praise or insight 1", "insight 2"],
  "actionItems": ["concrete improvement 1 (referencing pin #N or quoted text if applicable)"],
  "suggestedEdits": "brief Markdown snippet or edit suggestion for the author"
}`;

  const systemInstruction =
    'You are an editorial assistant summarizing reader annotations and review comments in Vietnamese.';

  const result = await aiProvider.generateJson(
    prompt,
    systemInstruction,
    userAiConfig,
    { tier: 'smart' }
  );

  return {
    summary: String(result.summary || '').trim(),
    highlights: Array.isArray(result.highlights)
      ? result.highlights.map((x) => String(x)).slice(0, 8)
      : [],
    actionItems: Array.isArray(result.actionItems)
      ? result.actionItems.map((x) => String(x)).slice(0, 10)
      : [],
    suggestedEdits: String(result.suggestedEdits || '').trim(),
  };
};

module.exports = {
  summarizeTool,
  formatTool,
  suggestMetadataTool,
  smartCaptureTool,
  autoOrganizePlanTool,
  applyOrganizePlanTool,
  undoOrganizePlanTool,
  codeDiagramAssistTool,
  summarizeCommentsTool,
};
