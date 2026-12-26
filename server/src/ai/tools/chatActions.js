const mongoose = require('mongoose');
const AiChatProposal = require('../../models/AiChatProposal');
const Folder = require('../../models/Folder');
const noteService = require('../../services/noteService');
const embeddingService = require('../../services/embeddingService');
const chunkService = require('../../services/chunkService');
const ApiError = require('../../utils/ApiError');

const noteFields = {
  title: { type: 'string', maxLength: 200 },
  content: { type: 'string', maxLength: 100000 },
  format: { type: 'string', enum: ['markdown', 'code', 'plain'] },
  language: { type: ['string', 'null'], maxLength: 40 },
  folderId: { type: ['string', 'null'] },
  tags: { type: 'array', items: { type: 'string' }, maxItems: 10 },
  isPinned: { type: 'boolean' },
  isArchived: { type: 'boolean' },
  color: { type: ['string', 'null'] },
  order: { type: 'number' },
};
const noteId = { type: 'string', description: 'ID thực tế của ghi chú' };
const actionTool = (name, description, properties, required) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});
const actionTools = [
  actionTool('create_note', 'Đề xuất tạo ghi chú', noteFields, ['title', 'content']),
  actionTool('update_note', 'Đề xuất sửa tiêu đề, toàn bộ nội dung hoặc thuộc tính của ghi chú. Chỉ gửi trường cần đổi.', { noteId, ...noteFields }, ['noteId']),
  actionTool('delete_note', 'Đề xuất chuyển ghi chú vào thùng rác', { noteId }, ['noteId']),
  actionTool('create_folder', 'Đề xuất tạo thư mục', {
    name: { type: 'string', maxLength: 100 },
    color: { type: 'string' },
    icon: { type: 'string' },
  }, ['name']),
  actionTool('move_notes_bulk', 'Đề xuất di chuyển nhiều ghi chú vào thư mục hiện có', {
    noteIds: { type: 'array', items: noteId, maxItems: 20 },
    folderId: { type: 'string' },
  }, ['noteIds', 'folderId']),
];
const actionNames = new Set(actionTools.map((tool) => tool.function.name));

async function getFolder(folderId, userId) {
  if (!mongoose.isObjectIdOrHexString(folderId)) throw new Error('ID thư mục không hợp lệ.');
  const folder = await Folder.findOne({ _id: folderId, userId }).select('name').lean();
  if (!folder) throw new Error('Không tìm thấy thư mục của bạn.');
  return folder;
}

async function prepareActions(tool, args, userId) {
  if (tool === 'create_folder') {
    const name = typeof args.name === 'string' ? args.name.trim() : '';
    if (!name || name.length > 100) throw new Error('Tên thư mục không hợp lệ.');
    const color = /^#[0-9a-fA-F]{6}$/.test(args.color) ? args.color : '#19c8b9';
    const icon = typeof args.icon === 'string' ? args.icon.slice(0, 40) : 'folder';
    return [{ tool, title: name, fields: { name, color, icon } }];
  }

  if (tool === 'move_notes_bulk') {
    if (!Array.isArray(args.noteIds) || args.noteIds.length === 0 || args.noteIds.length > 20 || !args.folderId) {
      throw new Error('Cần chọn từ 1 đến 20 ghi chú và một thư mục đích.');
    }
    return Promise.all([...new Set(args.noteIds)].map((id) =>
      prepareActions('update_note', { noteId: id, folderId: args.folderId }, userId).then(([action]) => action)
    ));
  }

  const fields = {};
  if (tool !== 'delete_note') {
    for (const [key, schema] of Object.entries(noteFields)) {
      const value = args[key];
      if (value === undefined) continue;
      const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
      if (![schema.type].flat().includes(type) ||
          (schema.maxLength && value?.length > schema.maxLength) ||
          (schema.enum && !schema.enum.includes(value))) {
        throw new Error('Giá trị không hợp lệ cho ' + key + '.');
      }
      fields[key] = value;
    }
    if (fields.tags) {
      if (fields.tags.length > 10 || fields.tags.some((tag) => typeof tag !== 'string')) {
        throw new Error('Danh sách thẻ không hợp lệ.');
      }
      fields.tags = fields.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean);
    }
    if (fields.title !== undefined) {
      fields.title = fields.title.trim();
      if (!fields.title) throw new Error('Cần có tiêu đề ghi chú.');
    }
    if (fields.color && !/^#[0-9a-fA-F]{6}$/.test(fields.color)) throw new Error('Mã màu không hợp lệ.');
    if (fields.language) fields.language = fields.language.trim();
    if (fields.order !== undefined && !Number.isFinite(fields.order)) throw new Error('Thứ tự không hợp lệ.');
    if (!Object.keys(fields).length) throw new Error('Cần có nội dung thay đổi.');
  }

  const folderName = fields.folderId ? (await getFolder(fields.folderId, userId)).name : null;
  if (tool === 'create_note') {
    if (!fields.title || fields.content === undefined) throw new Error('Cần có tiêu đề và nội dung ghi chú.');
    return [{ tool, title: fields.title, fields, folderName }];
  }

  if (!mongoose.isObjectIdOrHexString(args.noteId)) throw new Error('ID ghi chú không hợp lệ.');
  const note = await noteService.getById(args.noteId, userId);
  if (!note) throw new Error('Không tìm thấy ghi chú của bạn.');
  const before = Object.fromEntries(Object.keys(fields).map((field) => {
    const value = note[field];
    return [field, field === 'folderId' ? value?.name ?? null : value ?? null];
  }));
  return [{ tool, title: note.title, noteId: String(note._id), updatedAt: note.updatedAt ?? null, fields, folderName, before }];
}

async function saveProposal(userId, actions) {
  const proposal = await AiChatProposal.create({
    userId,
    actions,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });
  return {
    id: String(proposal._id),
    actions: actions.map(({ tool, title, fields, folderName, before }) => ({ tool, title, fields, folderName, before })),
  };
}

async function applyAction(action, userId) {
  const { tool, title, fields = {}, noteId, updatedAt } = action;
  if (fields.folderId) await getFolder(fields.folderId, userId);

  if (tool === 'create_folder') {
    const folder = await Folder.create({ ...fields, userId });
    return 'Đã tạo thư mục "' + folder.name + '"';
  }

  let note;
  if (tool === 'create_note') note = await noteService.create({ ...fields, userId });
  if (tool === 'update_note') note = await noteService.update(noteId, userId, fields, updatedAt);
  if (tool === 'delete_note') note = await noteService.delete(noteId, userId, updatedAt);
  if (!note) throw new Error('Ghi chú đã thay đổi hoặc không còn tồn tại.');

  if (tool === 'delete_note') {
    embeddingService.deleteNoteEmbeddings(noteId).catch(() => {});
    return 'Đã chuyển "' + title + '" vào thùng rác';
  }
  embeddingService.processAndStoreNote(note).catch(() => {});
  return (tool === 'create_note' ? 'Đã tạo ' : 'Đã cập nhật ') + '"' + note.title + '"';
}

async function resolveProposal(userId, id, confirm) {
  if (!mongoose.isObjectIdOrHexString(id) || typeof confirm !== 'boolean') {
    throw new ApiError('Yêu cầu xác nhận không hợp lệ.', 400);
  }

  const filter = { _id: id, userId, expiresAt: { $gt: new Date() } };
  const status = confirm ? 'applying' : 'cancelled';
  const proposal = await AiChatProposal.findOneAndUpdate(
    { ...filter, status: 'pending' }, { $set: { status } }, { new: true }
  ).lean();

  if (!proposal) {
    const existing = await AiChatProposal.findOne(filter).select('status result').lean();
    if (confirm && existing?.status === 'complete') return existing.result;
    if (!confirm && existing?.status === 'cancelled') return { cancelled: true };
    if (existing?.status === 'applying') throw new ApiError('Đang áp dụng thao tác. Vui lòng thử lại sau.', 409);
    throw new ApiError('Đề xuất đã hết hạn hoặc đã được xử lý.', 410);
  }
  if (!confirm) return { cancelled: true };

  const actionsExecuted = [];
  const errors = [];
  for (const action of proposal.actions) {
    try {
      const summary = await applyAction(action, userId);
      actionsExecuted.push({ tool: action.tool, summary });
    } catch (error) {
      const reason = error.name === 'ValidationError' ? 'Dữ liệu không hợp lệ.' : error.message;
      errors.push('"' + action.title + '" — ' + reason);
    }
  }
  if (actionsExecuted.some(({ tool }) => tool !== 'create_folder')) {
    chunkService.rebuildChunksForUser(String(userId)).catch(() => {});
  }
  const result = { actionsExecuted, errors };
  await AiChatProposal.updateOne({ _id: id, userId, status }, { $set: { status: 'complete', result } });
  return result;
}

module.exports = { actionTools, actionNames, prepareActions, saveProposal, resolveProposal };
