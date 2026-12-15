const mongoose = require('mongoose');
const NoteTemplate = require('../models/NoteTemplate');
const { asyncHandler } = require('../middlewares');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const BUILTIN_TEMPLATES = [
  {
    _id: 'builtin-meeting',
    isBuiltIn: true,
    name: 'Biên bản cuộc họp (Meeting Notes)',
    description: 'Ghi chép mục tiêu, nội dung thảo luận và danh sách việc cần làm.',
    format: 'markdown',
    language: null,
    icon: 'calendar',
    tags: ['meeting', 'work'],
    content: `# Biên bản cuộc họp: [Chủ đề]

**Ngày:** ${new Date().toISOString().slice(0, 10)}  
**Thành phần:** 

## 1. Mục tiêu
- 

## 2. Nội dung thảo luận
- 

## 3. Quyết định & Hành động tiếp theo
- [ ] Việc 1 — Người phụ trách — Hạn
- [ ] Việc 2 — Người phụ trách — Hạn
`,
  },
  {
    _id: 'builtin-bug',
    isBuiltIn: true,
    name: 'Báo cáo lỗi (Bug Report)',
    description: 'Mẫu chuẩn ghi nhận lỗi kỹ thuật kèm log và cách tái hiện.',
    format: 'markdown',
    language: null,
    icon: 'lightbulb',
    tags: ['bug', 'dev'],
    content: `# [BUG] Mô tả ngắn gọn lỗi

> [!WARNING] Mức độ ảnh hưởng: Trung bình / Cao

## Các bước tái hiện
1. 
2. 

## Kết quả mong đợi vs Thực tế
| Tiêu chí | Mô tả |
| --- | --- |
| Mong đợi | |
| Thực tế | |

## Log / Đoạn mã liên quan
\`\`\`text
// Dán stack trace tại đây
\`\`\`

## Hướng xử lý
- [ ] Kiểm tra nguyên nhân gốc
- [ ] Viết test tái hiện lỗi
`,
  },
  {
    _id: 'builtin-architecture',
    isBuiltIn: true,
    name: 'Tài liệu Kiến trúc (kèm Mermaid)',
    description: 'Thiết kế luồng hệ thống với sơ đồ Mermaid và ghi chú kỹ thuật.',
    format: 'markdown',
    language: null,
    icon: 'folder-kanban',
    tags: ['architecture', 'design'],
    content: `# Thiết kế kiến trúc: [Tên tính năng]

## Tổng quan
Mô tả ngắn gọn bài toán và mục tiêu thiết kế.

## Sơ đồ luồng dữ liệu
\`\`\`mermaid
flowchart LR
  Client["Client / PWA"] --> API["Backend API"]
  API --> DB["Database"]
\`\`\`

## Hợp đồng dữ liệu
- **Endpoint:** \`POST /api/...\`
- **Ràng buộc:** 
`,
  },
  {
    _id: 'builtin-code',
    isBuiltIn: true,
    name: 'Code Snippet (TypeScript)',
    description: 'Ghi chú thuần mã nguồn có đánh số dòng và highlight cú pháp.',
    format: 'code',
    language: 'typescript',
    icon: 'code',
    tags: ['snippet', 'typescript'],
    content: `// Đặt tên snippet tại tiêu đề ghi chú
export function exampleHelper(input: string): string {
  return input.trim();
}
`,
  },
  {
    _id: 'builtin-daily',
    isBuiltIn: true,
    name: 'Checklist Hàng Ngày',
    description: 'Lập kế hoạch 3 việc trọng tâm và tổng kết cuối ngày.',
    format: 'markdown',
    language: null,
    icon: 'star',
    tags: ['daily', 'checklist'],
    content: `# Kế hoạch ngày ${new Date().toISOString().slice(0, 10)}

## 3 việc quan trọng nhất
- [ ] 
- [ ] 
- [ ] 

## Ghi chú nhanh trong ngày
- 

## Tổng kết cuối ngày
> [!TIP] Điều học được hôm nay:
`,
  },
  {
    _id: 'builtin-study',
    isBuiltIn: true,
    name: 'Ghi chú Học tập & Công thức',
    description: 'Tổng hợp khái niệm kèm công thức toán học LaTeX.',
    format: 'markdown',
    language: null,
    icon: 'graduation-cap',
    tags: ['study', 'math'],
    content: `# Chủ đề: [Tên bài học]

## Ý chính
- 

## Công thức trọng tâm
$$
f(x) = \\sum_{i=1}^{n} w_i x_i + b
$$

## Ví dụ minh họa
- 
`,
  },
];

exports.getTemplates = asyncHandler(async (req, res) => {
  const custom = await NoteTemplate.find({ userId: req.user._id })
    .sort({ updatedAt: -1 })
    .lean();

  sendSuccess(res, {
    builtIn: BUILTIN_TEMPLATES,
    custom,
  });
});

exports.createTemplate = asyncHandler(async (req, res, next) => {
  const { name, description, format, language, content, tags, icon } = req.body || {};
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return next(new ApiError('Template name is required', 400));
  }

  const normalizedTags = Array.isArray(tags)
    ? tags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean).slice(0, 10)
    : [];

  const template = await NoteTemplate.create({
    userId: req.user._id,
    name: cleanName.slice(0, 100),
    description: String(description || '').trim().slice(0, 250),
    format: ['markdown', 'code', 'plain'].includes(format) ? format : 'markdown',
    language: format === 'code' && language ? String(language).trim().slice(0, 40) : null,
    content: String(content || '').slice(0, 50000),
    tags: normalizedTags,
    icon: String(icon || 'file-text').slice(0, 40),
  });

  sendSuccess(res, template, 201);
});

exports.deleteTemplate = asyncHandler(async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new ApiError('Invalid template ID', 400));
  }
  const deleted = await NoteTemplate.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  }).lean();
  if (!deleted) {
    return next(new ApiError('Template not found', 404));
  }
  sendSuccess(res, { deletedId: req.params.id });
});

exports.BUILTIN_TEMPLATES = BUILTIN_TEMPLATES;
