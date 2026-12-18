const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const mongoose = require('mongoose');

const sanitize = require('../src/middlewares/sanitize');
const {
  normalizeVietnamese,
  clusterSimilarTitles,
  buildChunksForNotes,
} = require('../src/services/chunkService');
const NineRouterProvider = require('../src/ai/provider/NineRouterProvider');
const shareService = require('../src/services/shareService');
const noteService = require('../src/services/noteService');
const { BUILTIN_TEMPLATES } = require('../src/controllers/templateController');
const { crc32, createZipBuffer } = require('../src/utils/zipBuilder');
const {
  Note,
  NoteTemplate,
  NoteRevision,
  Notification,
} = require('../src/models');

test('Đợt 1-2: sanitize preserves Markdown/LaTeX/Code while stripping HTML script tags on non-note fields', () => {
  const rawContent = 'const x = a < b && c > d; $E=mc^2$\n```ts\nconst fn = () => {};\n```';
  const req = {
    originalUrl: '/api/notes',
    body: {
      title: '<b>Note</b> & Test',
      content: rawContent,
      tags: ['math', 'code'],
      $where: 'malicious',
    },
    query: {
      search: '<script>alert(1)</script>hello',
    },
  };
  let nextCalled = false;
  sanitize(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.body.title, 'Note &amp; Test');
  assert.equal(req.body.content, rawContent);
  assert.equal('$where' in req.body, false);
  assert.equal(req.query.search, 'hello');
});

test('Đợt 1-2: Trash 30-day retention & chunkService note clustering', () => {
  assert.equal(noteService.TRASH_RETENTION_DAYS, 30);
  const now = Date.UTC(2026, 6, 31, 12, 0, 0);
  const cutoff = noteService.getTrashExpirationCutoff(now);
  assert.equal(Math.round((now - cutoff.getTime()) / (24 * 60 * 60 * 1000)), 30);

  const buckets = noteService.buildUtcMonthBuckets(6, new Date(now));
  assert.equal(buckets.length, 6);

  assert.equal(normalizeVietnamese('Kế hoạch Đợt 6'), 'ke hoach dot 6');
  const clusters = clusterSimilarTitles([
    { _id: '1', title: 'Roadmap Backend v1', content: 'A', tags: ['be'] },
    { _id: '2', title: 'Roadmap Backend v2', content: 'B', tags: ['be'] },
  ]);
  assert.equal(clusters.length, 1);
  const chunks = buildChunksForNotes(
    'u1',
    [{ _id: '1', title: 'A', content: 'x', folderId: 'f1', tags: ['t1'] }],
    [{ _id: 'f1', name: 'Học tập' }],
    10,
  );
  assert.ok(chunks.length >= 1);
});

test('Đợt 3: NineRouterProvider configs, SSRF check & JSON extraction', () => {
  const provider = new NineRouterProvider();
  const local = provider.resolveConfig({
    provider: '9router-local',
    baseUrl: 'http://127.0.0.1:20128/v1/',
    model: 'minimax/minimax-m2.7',
    fastModel: 'qwen/qwen3-flash',
  }, { tier: 'fast' });
  assert.equal(local.baseUrl, 'http://127.0.0.1:20128/v1');
  assert.equal(local.model, 'qwen/qwen3-flash');

  assert.throws(() => NineRouterProvider.validateBaseUrl('http://169.254.169.254/latest'));
  const parsed = NineRouterProvider.extractJsonObject('Result:\n```json\n{"folder":"Dev","tags":["api"]}\n```');
  assert.deepEqual(parsed, { folder: 'Dev', tags: ['api'] });
});

test('Đợt 4: Share tokens, coordinate/text-quote anchors, and rating summary', () => {
  const tok = shareService.generateShareToken();
  assert.ok(typeof tok === 'string' && tok.length >= 16);

  const anchor = shareService.normalizeAnchor({
    type: 'pin',
    xPercent: 125,
    yPercent: -5,
    lineNumber: 12,
  });
  assert.equal(anchor.type, 'pin');
  assert.equal(anchor.xPercent, 100);
  assert.equal(anchor.yPercent, 0);
  assert.equal(anchor.lineNumber, 12);

  const summary = shareService.computeRatingSummary([
    { rating: 5 },
    { rating: 4 },
    { rating: null },
    { rating: 5 },
  ]);
  assert.equal(summary.count, 3);
  assert.equal(summary.average, 4.7);
  assert.equal(summary.distribution[5], 2);

  const jwt = shareService.signShareAccessToken('token123', 1);
  assert.equal(shareService.verifyShareAccessToken(jwt, 'token123'), true);
  assert.equal(shareService.verifyShareAccessToken(jwt, 'wrong'), false);
});

test('Đợt 5: Built-in templates catalog & NoteTemplate schema validation', () => {
  assert.ok(Array.isArray(BUILTIN_TEMPLATES) && BUILTIN_TEMPLATES.length >= 5);
  for (const tpl of BUILTIN_TEMPLATES) {
    assert.equal(tpl.isBuiltIn, true);
    assert.ok(tpl.name && tpl.content);
    assert.ok(['markdown', 'code', 'plain'].includes(tpl.format));
  }

  const doc = new NoteTemplate({
    userId: new mongoose.Types.ObjectId(),
    name: 'My Custom Template',
    format: 'markdown',
    content: '# Heading\n- [ ] Task',
    tags: ['daily'],
  });
  const err = doc.validateSync();
  assert.equal(err, undefined);
});

test('Đợt 6: Wiki-link extraction, Revision cap (15), NoteRevision & Notification schemas', () => {
  const content = [
    'Xem thêm [[Kiến thức TypeScript]] và [[Docker Compose|Docker]] nhé.',
    'Trùng lặp [[kiến thức   typescript]] phải được gộp.',
    'Bỏ qua `[[Inline Code Link]]` trong backtick.',
    '```ts',
    'const ignored = "[[Code Block Link]]";',
    '```',
  ].join('\n');

  const links = noteService.extractWikiLinkTitles(content);
  assert.deepEqual(links, ['kiến thức typescript', 'docker compose']);
  assert.equal(noteService.MAX_REVISIONS_PER_NOTE, 15);

  const noteDoc = new Note({
    userId: new mongoose.Types.ObjectId(),
    title: 'Wiki Host',
    content,
    wikiLinks: links,
  });
  assert.equal(noteDoc.validateSync(), undefined);

  const revDoc = new NoteRevision({
    noteId: noteDoc._id,
    userId: noteDoc.userId,
    title: 'Old Title',
    content: 'Old content',
    format: 'markdown',
  });
  assert.equal(revDoc.validateSync(), undefined);

  const notifDoc = new Notification({
    userId: noteDoc.userId,
    type: 'comment',
    noteId: noteDoc._id,
    noteTitle: 'Wiki Host',
    actorName: 'Minh',
    message: 'Minh đã bình luận ở Pin #1',
  });
  assert.equal(notifDoc.validateSync(), undefined);
});

test('Đợt 6: zipBuilder produces valid PKZIP archive with UTF-8 filenames and DEFLATE payload roundtrip', () => {
  const sampleText = 'Xin chào MemoStack!\n```ts\nconst ok = true;\n```\n';
  const entryName = 'Ghi_chú_Tiếng_Việt.md';
  const zipBuf = createZipBuffer([
    { name: entryName, data: sampleText, mtime: new Date('2026-12-15T10:00:00Z') },
    { name: 'meta.json', data: JSON.stringify({ count: 1 }) },
  ]);

  // Verify Local File Header signature (0x04034b50) & End of Central Directory signature (0x06054b50)
  assert.equal(zipBuf.readUInt32LE(0), 0x04034b50);
  const eocdOffset = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocdOffset > 0);
  assert.equal(zipBuf.readUInt16LE(eocdOffset + 8), 2); // total entries on disk

  // Parse first entry header & inflate compressed payload back to exact UTF-8 text
  const flags = zipBuf.readUInt16LE(6);
  assert.equal(flags, 0x0800); // UTF-8 filename flag
  const expectedCrc = zipBuf.readUInt32LE(14);
  const compSize = zipBuf.readUInt32LE(18);
  const uncompSize = zipBuf.readUInt32LE(22);
  const nameLen = zipBuf.readUInt16LE(26);
  const extraLen = zipBuf.readUInt16LE(28);

  const nameStart = 30;
  const decodedName = zipBuf.slice(nameStart, nameStart + nameLen).toString('utf8');
  assert.equal(decodedName, entryName);

  const dataStart = nameStart + nameLen + extraLen;
  const compressedSlice = zipBuf.slice(dataStart, dataStart + compSize);
  const inflated = zlib.inflateRawSync(compressedSlice).toString('utf8');

  assert.equal(inflated, sampleText);
  assert.equal(uncompSize, Buffer.byteLength(sampleText, 'utf8'));
  assert.equal(expectedCrc, crc32(Buffer.from(sampleText, 'utf8')));
});


test('startup migration replaces the legacy notes text index and skips it on later boots', async () => {
  const { migrateNoteTextIndex } = require('../src/migrate-note-text-index');
  const legacy = {
    name: 'title_text_content_text_tags_text',
    weights: { title: 1, content: 1, tags: 1 },
    default_language: 'english',
    language_override: 'language',
    textIndexVersion: 3,
  };
  const calls = [];
  let current = legacy;
  const db = {
    collection(name) {
      assert.equal(name, 'notes');
      return {
        indexes: async () => [current],
        dropIndex: async (name) => calls.push(['drop', name]),
        createIndex: async (keys, options) => {
          calls.push(['create', keys, options.name, options.language_override]);
          current = { ...legacy, ...options };
        },
      };
    },
  };

  await migrateNoteTextIndex(db);
  await migrateNoteTextIndex(db);
  assert.deepEqual(calls, [
    ['drop', legacy.name],
    ['create', { title: 'text', content: 'text', tags: 'text' }, 'notes_fulltext', 'textSearchLanguage'],
  ]);
});
