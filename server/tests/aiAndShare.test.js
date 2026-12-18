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
      title: '<script>x</script>Note',
    },
    query: {},
  };
  sanitize(req, {}, () => {});
  assert.equal(req.body.rawText, 'const x = a < b && c > 0;\n```mermaid\nA --> B\n```');
  assert.equal(req.body.title, 'Note');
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
