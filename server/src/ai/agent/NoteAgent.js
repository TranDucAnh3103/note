const mongoose = require('mongoose');
const NineRouterProvider = require('../provider/NineRouterProvider');
const Note = require('../../models/Note');
const Folder = require('../../models/Folder');
const embeddingService = require('../../services/embeddingService');
const noteService = require('../../services/noteService');
const chunkService = require('../../services/chunkService');
const {
  summarizeTool,
  formatTool,
  suggestMetadataTool,
  smartCaptureTool,
  autoOrganizePlanTool,
  applyOrganizePlanTool,
  undoOrganizePlanTool,
  codeDiagramAssistTool,
  summarizeCommentsTool,
} = require('../tools/noteTools');

const MAX_AGENT_STEPS = 4;

class NoteAgent {
  constructor() {
    this.provider = new NineRouterProvider();
  }

  async listModels(userAiConfig = null) {
    return this.provider.listModels(userAiConfig);
  }

  async summarizeNote(noteId, userId, userAiConfig = null) {
    return summarizeTool(noteId, userId, this.provider, userAiConfig);
  }

  async formatText(content, userAiConfig = null) {
    return formatTool(content, this.provider, userAiConfig);
  }

  async suggestMetadata(params) {
    return suggestMetadataTool({ ...params, aiProvider: this.provider });
  }

  async smartCapture(params) {
    return smartCaptureTool({ ...params, aiProvider: this.provider });
  }

  async getOrganizePlan(params) {
    return autoOrganizePlanTool({ ...params, aiProvider: this.provider });
  }

  async applyOrganizePlan(params) {
    return applyOrganizePlanTool(params);
  }

  async undoOrganizePlan(params) {
    return undoOrganizePlanTool(params);
  }

  async codeDiagramAssist(params) {
    return codeDiagramAssistTool({ ...params, aiProvider: this.provider });
  }

  async summarizeComments(params) {
    return summarizeCommentsTool({ ...params, aiProvider: this.provider });
  }

  async chat(userId, query, userAiConfig = null, history = []) {
    const systemInstruction = `Bạn là trợ lý AI thông minh của MemoStack (chạy qua 9Router).
Bạn có quyền tìm kiếm ghi chú (cả ngữ nghĩa lẫn từ khóa), xem danh sách thư mục và thẻ, đọc chi tiết ghi chú, tạo ghi chú mới (Markdown hoặc Code), tạo thư mục, gắn thẻ/cập nhật ghi chú và di chuyển ghi chú vào thư mục.
Nguyên tắc:
- Khi người dùng hỏi về thông tin trong ghi chú, luôn gọi tool search_notes hoặc list_folders_and_tags trước khi trả lời.
- Khi người dùng yêu cầu sắp xếp, tạo thư mục, gắn tag hoặc tạo ghi chú mới từ nội dung: thực hiện trực tiếp bằng các tool phù hợp rồi báo cáo rõ ràng bằng tiếng Việt những gì đã làm.`;

    const tools = [
      {
        type: 'function',
        function: {
          name: 'search_notes',
          description: 'Tìm kiếm ghi chú của người dùng theo ngữ nghĩa hoặc từ khóa',
          parameters: {
            type: 'object',
            properties: {
              search_query: {
                type: 'string',
                description: 'Từ khóa hoặc câu hỏi cần tìm trong ghi chú',
              },
            },
            required: ['search_query'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'list_folders_and_tags',
          description: 'Lấy danh sách tất cả thư mục (kèm ID) và thẻ hiện có của người dùng',
          parameters: {
            type: 'object',
            properties: {},
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_note_detail',
          description: 'Đọc toàn bộ nội dung chi tiết của một ghi chú theo ID',
          parameters: {
            type: 'object',
            properties: {
              noteId: { type: 'string', description: 'MongoDB ObjectId của ghi chú' },
            },
            required: ['noteId'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'create_note',
          description: 'Tạo một ghi chú mới (Markdown, Code hoặc Văn bản thuần)',
          parameters: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              content: { type: 'string' },
              format: { type: 'string', enum: ['markdown', 'code', 'plain'] },
              language: { type: 'string' },
              folderId: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'content'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'update_note_metadata',
          description: 'Cập nhật thẻ (tags), thư mục (folderId), ghim hoặc định dạng cho một ghi chú',
          parameters: {
            type: 'object',
            properties: {
              noteId: { type: 'string' },
              folderId: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
              isPinned: { type: 'boolean' },
              format: { type: 'string', enum: ['markdown', 'code', 'plain'] },
              language: { type: 'string' },
            },
            required: ['noteId'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'create_folder',
          description: 'Tạo một thư mục mới để phân loại ghi chú',
          parameters: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              color: { type: 'string', description: 'Mã màu hex ví dụ #19c8b9' },
              icon: { type: 'string' },
            },
            required: ['name'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'move_notes_bulk',
          description: 'Di chuyển nhiều ghi chú vào một thư mục theo danh sách ID',
          parameters: {
            type: 'object',
            properties: {
              noteIds: { type: 'array', items: { type: 'string' } },
              folderId: { type: 'string' },
            },
            required: ['noteIds', 'folderId'],
          },
        },
      },
    ];

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim()
          )
          .slice(-6)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
      : [];

    const messages = [...safeHistory, { role: 'user', content: query }];
    const actionsExecuted = [];

    for (let step = 0; step < MAX_AGENT_STEPS; step += 1) {
      const response = await this.provider.generateText(
        messages,
        systemInstruction,
        userAiConfig,
        tools,
        { tier: 'smart' }
      );

      if (!response || typeof response === 'string' || !Array.isArray(response.tool_calls)) {
        return {
          response:
            typeof response === 'string'
              ? response
              : response?.content || 'Không nhận được phản hồi từ trợ lý AI.',
          actionsExecuted,
        };
      }

      messages.push(response);

      for (const toolCall of response.tool_calls) {
        const fnName = toolCall.function?.name;
        let args = {};
        try {
          args = JSON.parse(toolCall.function?.arguments || '{}');
        } catch {
          args = {};
        }

        let toolResult = '';

        try {
          if (fnName === 'search_notes') {
            const q = String(args.search_query || '').trim();
            let semanticResults = [];
            try {
              semanticResults = await embeddingService.searchSimilarNotes(
                userId,
                q,
                4
              );
            } catch {
              semanticResults = [];
            }

            if (semanticResults.length > 0) {
              toolResult = semanticResults
                .map(
                  (r) =>
                    `[ID: ${r.note_id}] Title: ${r.metadata?.title || 'Untitled'}\nSnippet: ${r.content_chunk}`
                )
                .join('\n\n');
            } else {
              const fallback = await noteService.getAll({
                userId,
                search: q,
                limit: 5,
              });
              if (fallback.notes.length > 0) {
                toolResult = fallback.notes
                  .map(
                    (n) =>
                      `[ID: ${n._id}] Title: ${n.title}\nTags: ${(n.tags || []).join(', ')}\nSnippet: ${String(n.content || '').slice(0, 350)}`
                  )
                  .join('\n\n');
              } else {
                toolResult = 'No matching notes found.';
              }
            }
          } else if (fnName === 'list_folders_and_tags') {
            const [folders, tags] = await Promise.all([
              Folder.find({ userId }).select('_id name color').lean(),
              noteService.getAllTags(userId),
            ]);
            toolResult = JSON.stringify({
              folders: folders.map((f) => ({
                id: f._id.toString(),
                name: f.name,
                color: f.color,
              })),
              tags,
            });
          } else if (fnName === 'get_note_detail') {
            if (!mongoose.isValidObjectId(args.noteId)) {
              toolResult = 'Invalid noteId.';
            } else {
              const note = await noteService.getById(args.noteId, userId);
              toolResult = note
                ? JSON.stringify({
                    id: note._id.toString(),
                    title: note.title,
                    format: note.format || 'markdown',
                    language: note.language || null,
                    folder: note.folderId?.name || null,
                    tags: note.tags || [],
                    content: String(note.content || '').slice(0, 6000),
                  })
                : 'Note not found.';
            }
          } else if (fnName === 'create_note') {
            const folderId =
              args.folderId && mongoose.isValidObjectId(args.folderId)
                ? args.folderId
                : null;
            const created = await noteService.create({
              userId,
              title: String(args.title || 'Ghi chú mới').slice(0, 200),
              content: String(args.content || '').slice(0, 100000),
              format: ['markdown', 'code', 'plain'].includes(args.format)
                ? args.format
                : 'markdown',
              language: args.language ? String(args.language).slice(0, 40) : null,
              folderId,
              tags: Array.isArray(args.tags) ? args.tags.slice(0, 10) : [],
            });
            embeddingService.processAndStoreNote(created).catch(() => {});
            chunkService.rebuildChunksForUser(String(userId)).catch(() => {});
            actionsExecuted.push({
              tool: 'create_note',
              summary: `Đã tạo ghi chú "${created.title}"`,
            });
            toolResult = `Created note ID: ${created._id}`;
          } else if (fnName === 'update_note_metadata') {
            if (!mongoose.isValidObjectId(args.noteId)) {
              toolResult = 'Invalid noteId.';
            } else {
              const updateFields = {};
              if (args.folderId !== undefined) {
                updateFields.folderId =
                  args.folderId && mongoose.isValidObjectId(args.folderId)
                    ? args.folderId
                    : null;
              }
              if (Array.isArray(args.tags)) updateFields.tags = args.tags;
              if (typeof args.isPinned === 'boolean') updateFields.isPinned = args.isPinned;
              if (['markdown', 'code', 'plain'].includes(args.format)) {
                updateFields.format = args.format;
              }
              if (args.language !== undefined) updateFields.language = args.language;

              const updated = await noteService.update(
                args.noteId,
                userId,
                updateFields
              );
              if (!updated) {
                toolResult = 'Note not found.';
              } else {
                chunkService.rebuildChunksForUser(String(userId)).catch(() => {});
                actionsExecuted.push({
                  tool: 'update_note_metadata',
                  summary: `Đã cập nhật "${updated.title}"`,
                });
                toolResult = `Updated note "${updated.title}"`;
              }
            }
          } else if (fnName === 'create_folder') {
            const folder = await Folder.create({
              userId,
              name: String(args.name || 'Thư mục mới').trim().slice(0, 100),
              color: /^#[0-9a-fA-F]{6}$/.test(args.color || '')
                ? args.color
                : '#19c8b9',
              icon: args.icon || 'folder',
            });
            actionsExecuted.push({
              tool: 'create_folder',
              summary: `Đã tạo thư mục "${folder.name}"`,
            });
            toolResult = `Created folder "${folder.name}" with ID: ${folder._id}`;
          } else if (fnName === 'move_notes_bulk') {
            const validIds = Array.isArray(args.noteIds)
              ? args.noteIds.filter((id) => mongoose.isValidObjectId(id))
              : [];
            const targetFolderId =
              args.folderId && mongoose.isValidObjectId(args.folderId)
                ? args.folderId
                : null;
            if (validIds.length === 0 || !targetFolderId) {
              toolResult = 'Invalid noteIds or folderId.';
            } else {
              const res = await noteService.moveToFolder(
                validIds,
                targetFolderId,
                userId
              );
              chunkService.rebuildChunksForUser(String(userId)).catch(() => {});
              actionsExecuted.push({
                tool: 'move_notes_bulk',
                summary: `Đã di chuyển ${res.modifiedCount} ghi chú vào thư mục`,
              });
              toolResult = `Moved ${res.modifiedCount} notes.`;
            }
          } else {
            toolResult = `Unknown tool: ${fnName}`;
          }
        } catch (err) {
          toolResult = `Tool error (${fnName}): ${err.message}`;
        }

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          name: fnName,
          content: toolResult,
        });
      }
    }

    const finalResponse = await this.provider.generateText(
      messages,
      systemInstruction,
      userAiConfig,
      null,
      { tier: 'smart' }
    );

    return {
      response:
        typeof finalResponse === 'string'
          ? finalResponse
          : finalResponse?.content || 'Đã hoàn tất xử lý yêu cầu.',
      actionsExecuted,
    };
  }
}

module.exports = new NoteAgent();
