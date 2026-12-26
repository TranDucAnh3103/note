const test = require('node:test');
const assert = require('node:assert/strict');
const NineRouterProvider = require('../src/ai/provider/NineRouterProvider');
const {
  validateBaseUrl,
  extractJsonObject,
  DEFAULT_LOCAL_NINEROUTER_URL,
  DEFAULT_CLOUD_NINEROUTER_URL,
} = NineRouterProvider;
const sanitize = require('../src/middlewares/sanitize');
const {
  generateShareToken,
  hashGuestToken,
  normalizeAnchor,
  computeRatingSummary,
  signShareAccessToken,
  verifyShareAccessToken,
} = require('../src/services/shareService');

test('NineRouterProvider resolves default server, personal self-hosted, and cloud configs properly', () => {
  const provider = new NineRouterProvider();

  const serverCfg = provider.resolveConfig({ provider: 'default' }, { tier: 'fast' });
  assert.equal(serverCfg.provider, 'default');
  assert.ok(serverCfg.baseUrl.startsWith('http'));

  const localCfg = provider.resolveConfig({
    provider: '9router-local',
    baseUrl: 'http://192.168.1.50:20128/v1/',
    model: 'qwen/qwen3-coder',
    fastModel: 'qwen/qwen3-flash',
  }, { tier: 'fast' });
  assert.equal(localCfg.baseUrl, 'http://192.168.1.50:20128/v1');
  assert.equal(localCfg.model, 'qwen/qwen3-flash');

  const localDefaultUrl = provider.resolveConfig({ provider: '9router-local' });
  assert.equal(localDefaultUrl.baseUrl, DEFAULT_LOCAL_NINEROUTER_URL);

  assert.throws(
    () => provider.resolveConfig({ provider: '9router-cloud' }),
    /API Key/
  );

  const cloudCfg = provider.resolveConfig({
    provider: '9router-cloud',
    apiKey: 'nr_live_key',
    model: 'claude-sonnet',
  });
  assert.equal(cloudCfg.baseUrl, DEFAULT_CLOUD_NINEROUTER_URL);
  assert.equal(cloudCfg.model, 'claude-sonnet');
});

test('validateBaseUrl blocks cloud metadata SSRF hosts and invalid schemes', () => {
  assert.throws(() => validateBaseUrl('http://169.254.169.254/latest/meta-data'));
  assert.throws(() => validateBaseUrl('ftp://example.com/v1'));
  assert.equal(validateBaseUrl('http://host.docker.internal:20128/v1/'), 'http://host.docker.internal:20128/v1');
});

test('extractJsonObject parses fenced and prose-wrapped JSON payloads', () => {
  const fenced = 'Here is the result:\n```json\n{"tags":["react","ts"],"ok":true}\n```\nDone!';
  const parsed = extractJsonObject(fenced);
  assert.deepEqual(parsed, { tags: ['react', 'ts'], ok: true });
});

test('sanitize preserves rawText on /api/ai while stripping HTML from title', () => {
  const req = {
    originalUrl: '/api/ai/smart-capture',
    body: {
      rawText: 'const x = a < b && c > 0;\n```mermaid\nA --> B\n```',
      title: '<script>x</script>Email &amp; SMS & reminders',
    },
    query: {},
  };
  sanitize(req, {}, () => {});
  assert.equal(req.body.rawText, 'const x = a < b && c > 0;\n```mermaid\nA --> B\n```');
  assert.equal(req.body.title, 'Email & SMS & reminders');
});

test('note title sanitization preserves plain ampersands and does not revive HTML', () => {
  const req = {
    originalUrl: '/api/notes',
    body: { title: 'Email & SMS <b>updates</b> &lt;img&gt;' },
  };
  sanitize(req, {}, () => {});
  assert.equal(req.body.title, 'Email & SMS updates &lt;img&gt;');
  sanitize(req, {}, () => {});
  assert.equal(req.body.title, 'Email & SMS updates &lt;img&gt;');
});

test('link-only improvement with unreadable local addresses never asks the model to invent details', async () => {
  const { codeDiagramAssistTool } = require('../src/ai/tools/noteTools');
  const result = await codeDiagramAssistTool({
    action: 'improve-note',
    content: 'http://127.0.0.1/ https://localhost/',
    aiProvider: { generateJson: async () => assert.fail('No readable source') },
  });
  assert.match(result.result, /Không đọc được/);
  assert.equal(result.addition, undefined);
});

test('restoring a revision saves the current version before applying a guarded update', async (t) => {
  const Note = require('../src/models/Note');
  const Revision = require('../src/models/NoteRevision');
  const service = require('../src/services/noteService');
  const noteId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const revisionId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
  const userId = 'cccccccccccccccccccccccc';
  const version = new Date('2026-01-01T00:00:00.000Z');
  const current = { _id: noteId, title: 'Current', content: 'New', format: 'markdown', tags: [], updatedAt: version };
  const revision = { _id: revisionId, title: 'Previous', content: 'Old', format: 'plain', tags: [] };
  const steps = [];
  t.mock.method(Revision, 'findOne', (filter) => ({ lean: async () => {
    assert.deepEqual(filter, { _id: revisionId, noteId, userId });
    return revision;
  } }));
  t.mock.method(Note, 'findOne', (filter) => ({
    select: () => ({ lean: async () => current }),
    lean: async () => filter.updatedAt === version ? current : null,
  }));
  t.mock.method(service, '_pruneRevisionHistory', async () => {});
  t.mock.method(Revision, 'create', async (snapshot) => {
    steps.push('snapshot');
    assert.equal(snapshot.content, current.content);
    return { _id: 'dddddddddddddddddddddddd' };
  });
  t.mock.method(Note, 'findOneAndUpdate', async (filter, { $set }) => {
    steps.push('restore');
    assert.equal(filter.updatedAt, version);
    return { populate: async () => {}, toObject: () => ({ ...current, ...$set }) };
  });
  const restored = await service.restoreRevision(noteId, revisionId, userId, version);
  assert.equal(restored.content, revision.content);
  assert.equal(restored.format, revision.format);
  assert.deepEqual(steps, ['snapshot', 'restore']);
  await assert.rejects(service.restoreRevision(noteId, revisionId, userId, new Date(0)), { statusCode: 409 });
  assert.deepEqual(steps, ['snapshot', 'restore']);
});

test('note search and backlinks recognize plain and legacy title ampersands', async (t) => {
  const Note = require('../src/models/Note');
  const noteService = require('../src/services/noteService');
  const query = {
    populate: () => query,
    sort: () => query,
    skip: () => query,
    select: () => query,
    limit: () => query,
    lean: async () => [],
  };
  const find = t.mock.method(Note, 'find', () => query);
  t.mock.method(Note, 'countDocuments', async () => 0);
  t.mock.method(Note, 'findOne', () => ({
    select: () => ({ lean: async () => ({ _id: 'note', title: 'Email &amp; SMS (v2)' }) }),
  }));

  await noteService.getAll({ userId: 'user', search: 'Email &amp; SMS (v2)' });
  const titleMatch = new RegExp(find.mock.calls[0].arguments[0].$or[0].title.$regex, 'i');
  assert.match('Email & SMS (v2)', titleMatch);
  assert.match('Email &amp; SMS (v2)', titleMatch);
  assert.doesNotMatch('Email & SMS v2', titleMatch);

  await noteService.getBacklinks('note', 'user');
  const linkMatch = new RegExp(find.mock.calls[1].arguments[0].wikiLinks.$regex);
  assert.match('email & sms (v2)', linkMatch);
  assert.match('email &amp; sms (v2)', linkMatch);
  assert.doesNotMatch('other email & sms (v2)', linkMatch);
});

test('summarize rejects empty model output before writing and can retry successfully', async (t) => {
  const Note = require('../src/models/Note');
  const chunkService = require('../src/services/chunkService');
  const { summarizeTool } = require('../src/ai/tools/noteTools');
  t.mock.method(Note, 'findOne', async () => ({ title: 'Email & SMS', content: 'Note text', tags: ['existing'] }));
  const update = t.mock.method(Note, 'findOneAndUpdate', (_filter, data) => ({
    populate: () => ({ lean: async () => data.$set }),
  }));
  const rebuild = t.mock.method(chunkService, 'rebuildChunksForUser', async () => {});

  for (const result of [{}, { summary: '  \n ' }, { summary: 123 }]) {
    await assert.rejects(
      summarizeTool('cccccccccccccccccccccccc', 'user', { generateJson: async () => result }),
      { statusCode: 502, message: /không trả về nội dung tóm tắt/ },
    );
  }
  assert.equal(update.mock.callCount(), 0);
  assert.equal(rebuild.mock.callCount(), 0);

  const result = await summarizeTool('cccccccccccccccccccccccc', 'user', {
    generateJson: async () => ({ summary: ' Tóm tắt hợp lệ. ', tags: ['New'] }),
  });
  assert.deepEqual(result, { summary: 'Tóm tắt hợp lệ.', tags: ['existing', 'new'], isAiProcessed: true });
  assert.equal(update.mock.callCount(), 1);
});

test('shareService pure helpers generate tokens, clamp anchors, verify passcodes, and compute ratings', () => {
  const tokenA = generateShareToken();
  const tokenB = generateShareToken();
  assert.ok(tokenA.length >= 16);
  assert.notEqual(tokenA, tokenB);

  const hash1 = hashGuestToken('guest-secret');
  const hash2 = hashGuestToken('guest-secret');
  assert.equal(hash1, hash2);
  assert.equal(hashGuestToken(''), null);

  const pinAnchor = normalizeAnchor({
    type: 'pin',
    xPercent: 145,
    yPercent: -10,
    lineNumber: 12,
  });
  assert.equal(pinAnchor.type, 'pin');
  assert.equal(pinAnchor.xPercent, 100);
  assert.equal(pinAnchor.yPercent, 0);
  assert.equal(pinAnchor.lineNumber, 12);

  const quoteAnchor = normalizeAnchor({
    type: 'text-quote',
    exact: 'const sum = a + b;',
    prefix: 'function ',
    suffix: ' return',
    xPercent: 42.5,
    yPercent: 18.25,
  });
  assert.equal(quoteAnchor.type, 'text-quote');
  assert.equal(quoteAnchor.exact, 'const sum = a + b;');

  const summary = computeRatingSummary([
    { rating: 5 },
    { rating: 4 },
    { rating: null },
    { rating: 5 },
  ]);
  assert.equal(summary.count, 3);
  assert.equal(summary.average, 4.7);
  assert.equal(summary.distribution[5], 2);

  const access = signShareAccessToken(tokenA);
  assert.equal(verifyShareAccessToken(access, tokenA), true);
  assert.equal(verifyShareAccessToken(access, tokenB), false);
});


test('only the server-managed 9Router provider uses the configured Unix socket', async (t) => {
  const http = require('node:http');
  const os = require('node:os');
  const path = require('node:path');
  const { randomUUID } = require('node:crypto');
  const Router = require('../src/ai/provider/NineRouterProvider');
  const name = 'memo-router-' + randomUUID();
  const socket = process.platform === 'win32'
    ? path.join(String.raw`\\.\pipe`, name)
    : path.join(os.tmpdir(), name + '.sock');
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push([req.url, req.headers.authorization]);
    res.setHeader('content-type', 'application/json');
    if (req.url === '/v1/models') {
      res.end(JSON.stringify({ data: [{ id: 'local-smart' }] }));
    } else {
      res.end(JSON.stringify({ choices: [{ message: { content: 'Ready' } }] }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(socket, resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const router = new Router();
  router.defaultSocketPath = socket;
  router.defaultBaseUrl = 'http://localhost:20128/v1';
  router.defaultApiKey = 'unit-test-key';
  router.defaultModel = 'local-smart';

  assert.deepEqual((await router.listModels()).models, ['local-smart']);
  assert.equal(await router.generateText('Ping'), 'Ready');
  assert.equal(router.resolveConfig({ provider: '9router-local' }).socketPath, '');
  assert.deepEqual(requests, [
    ['/v1/models', 'Bearer unit-test-key'],
    ['/v1/chat/completions', 'Bearer unit-test-key'],
  ]);
});

test('chat answers freely, rejects ungrounded note claims, and only stages writes', async (t) => {
  const agent = require('../src/ai/agent/NoteAgent');
  const Proposal = require('../src/models/AiChatProposal');
  const service = require('../src/services/noteService');
  const userId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const id = 'bbbbbbbbbbbbbbbbbbbbbbbb';
  const noteId = 'cccccccccccccccccccccccc';
  const updatedAt = new Date();
  const call = (name, args) => ({
    id: name,
    type: 'function',
    function: { name, arguments: JSON.stringify(args) },
  });

  const staged = t.mock.method(Proposal, 'create', async (data) => ({ ...data, _id: id }));
  const create = t.mock.method(service, 'create');
  const update = t.mock.method(service, 'update');
  const remove = t.mock.method(service, 'delete');
  t.mock.method(service, 'getById', async (requestedId, owner) =>
    requestedId === noteId && owner === userId ? { _id: noteId, title: 'Kế hoạch', updatedAt } : null
  );
  const replies = [
    'A general answer',
    JSON.stringify({ kind: 'notes', response: 'Invented content', noteIds: [noteId] }),
    { tool_calls: [call('get_note_detail', { noteId })] },
    { tool_calls: [
      call('create_note', { title: 'Bản nháp', content: 'Nội dung đã cung cấp' }),
      call('update_note', { noteId, content: 'Nội dung mới' }),
      call('delete_note', { noteId: 'dddddddddddddddddddddddd' }),
    ] },
    JSON.stringify({ kind: 'actions', response: 'Changes proposed' }),
  ];
  t.mock.method(agent.provider, 'generateText', async () => replies.shift());

  assert.equal((await agent.chat(userId, 'Câu hỏi ngoài MemoStack')).response, 'A general answer');
  const library = { scope: 'library' };
  assert.match((await agent.chat(userId, 'Ghi chú không tồn tại', null, [], library)).response, /Không tìm thấy/);
  const result = await agent.chat(userId, 'Tạo và sửa ghi chú', null, [], library);
  assert.equal(result.proposal.id, id);
  assert.deepEqual(result.proposal.actions.map(({ tool, title }) => [tool, title]), [
    ['create_note', 'Bản nháp'], ['update_note', 'Kế hoạch'],
  ]);
  assert.equal(staged.mock.calls[0].arguments[0].actions[1].updatedAt, updatedAt);
  for (const method of [create, update, remove]) assert.equal(method.mock.callCount(), 0);
});

test('only the proposal owner can confirm once, with stale failures and retry results preserved', async (t) => {
  const Proposal = require('../src/models/AiChatProposal');
  const service = require('../src/services/noteService');
  const embedding = require('../src/services/embeddingService');
  const chunks = require('../src/services/chunkService');
  const { resolveProposal } = require('../src/ai/tools/chatActions');
  const userId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const id = 'bbbbbbbbbbbbbbbbbbbbbbbb';
  const noteId = 'cccccccccccccccccccccccc';
  const updatedAt = new Date();
  const proposal = {
    _id: id, userId, status: 'pending',
    expiresAt: new Date(Date.now() + 60000),
    actions: [
      { tool: 'create_note', title: 'Bản nháp', fields: { title: 'Bản nháp', content: 'Text' } },
      { tool: 'update_note', title: 'Đã đổi', noteId, updatedAt, fields: { content: 'Text' } },
      // MongoDB can return this action without its empty fields object.
      { tool: 'delete_note', title: 'Kế hoạch', noteId, updatedAt },
    ],
  };

  const matches = (filter) => filter._id === id && filter.userId === userId &&
    proposal.expiresAt > filter.expiresAt.$gt;
  t.mock.method(Proposal, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => {
      if (!matches(filter) || proposal.status !== filter.status) return null;
      Object.assign(proposal, update.$set);
      return { ...proposal };
    },
  }));
  t.mock.method(Proposal, 'findOne', (filter) => ({
    select: () => ({ lean: async () => matches(filter) ? { ...proposal } : null }),
  }));
  t.mock.method(Proposal, 'updateOne', async (_filter, update) => Object.assign(proposal, update.$set));
  const create = t.mock.method(service, 'create', async (data) => ({ ...data, _id: noteId }));
  const update = t.mock.method(service, 'update', async () => null);
  const remove = t.mock.method(service, 'delete', async () => ({ _id: noteId }));
  t.mock.method(embedding, 'processAndStoreNote', async () => {});
  t.mock.method(embedding, 'deleteNoteEmbeddings', async () => {});
  t.mock.method(chunks, 'rebuildChunksForUser', async () => {});

  await assert.rejects(resolveProposal('dddddddddddddddddddddddd', id, true), /hết hạn/);
  assert.equal(create.mock.callCount(), 0);
  const outcomes = await Promise.allSettled([
    resolveProposal(userId, id, true), resolveProposal(userId, id, true),
  ]);
  assert.equal(outcomes[0].status, 'fulfilled');
  assert.equal(outcomes[1].status, 'rejected');
  const result = outcomes[0].value;
  assert.deepEqual(result.actionsExecuted.map(({ tool }) => tool), ['create_note', 'delete_note']);
  assert.match(result.errors[0], /đã thay đổi/);
  assert.deepEqual(update.mock.calls[0].arguments, [noteId, userId, { content: 'Text' }, updatedAt]);
  assert.deepEqual(remove.mock.calls[0].arguments, [noteId, userId, updatedAt]);
  assert.deepEqual(await resolveProposal(userId, id, true), result);
  assert.equal(create.mock.callCount(), 1);
  assert.equal(remove.mock.callCount(), 1);

  proposal.status = 'pending';
  assert.deepEqual(await resolveProposal(userId, id, false), { cancelled: true });
  await assert.rejects(resolveProposal(userId, id, true), /hết hạn/);
  proposal.status = 'pending';
  proposal.expiresAt = new Date(0);
  await assert.rejects(resolveProposal(userId, id, true), /hết hạn/);
  assert.equal(create.mock.callCount(), 1);
});
