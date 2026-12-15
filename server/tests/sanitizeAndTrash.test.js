const test = require('node:test');
const assert = require('node:assert/strict');
const sanitize = require('../src/middlewares/sanitize');
const {
  TRASH_RETENTION_DAYS,
  TRASH_RETENTION_MS,
  getTrashExpirationCutoff,
  buildUtcMonthBuckets,
} = require('../src/services/noteService');

test('sanitize preserves raw Markdown, Code, LaTeX, and Mermaid in note content while sanitizing title and stripping NoSQL keys', () => {
  const rawContent = [
    '# Heading',
    '<div>JSX &amp; HTML</div>',
    '```mermaid',
    'flowchart TD',
    '  A[Start] --> B[End]',
    '```',
    '$$x < y && y > 0$$',
    '> [!NOTE] Keep > blockquote',
  ].join('\n');

  const req = {
    originalUrl: '/api/notes',
    body: {
      title: '<b>My Note</b>',
      content: `${rawContent}\0`,
      $ne: 'attack',
      nested: { 'evil.key': 'x', safe: '<i>ok</i>' },
    },
    query: {
      search: '<script>alert(1)</script>hello',
      $where: 'bad',
    },
  };

  let nextCalled = false;
  sanitize(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.body.title, 'My Note');
  assert.equal(req.body.content, rawContent);
  assert.equal(Object.prototype.hasOwnProperty.call(req.body, '$ne'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(req.body.nested, 'evil.key'), false);
  assert.equal(req.body.nested.safe, 'ok');
  assert.equal(req.query.search, 'hello');
  assert.equal(Object.prototype.hasOwnProperty.call(req.query, '$where'), false);
});

test('sanitize still strips HTML tags on non-note endpoints', () => {
  const req = {
    originalUrl: '/api/auth/register',
    body: {
      content: '<script>alert(1)</script>normal',
    },
    query: {},
  };

  sanitize(req, {}, () => {});
  assert.equal(req.body.content, 'normal');
});

test('getTrashExpirationCutoff computes exact 30-day cutoff without drift', () => {
  assert.equal(TRASH_RETENTION_DAYS, 30);
  const now = Date.UTC(2026, 11, 15, 12, 0, 0);
  const cutoff = getTrashExpirationCutoff(now);
  assert.equal(cutoff.getTime(), now - TRASH_RETENTION_MS);
});

test('buildUtcMonthBuckets avoids day-31 month overflow bugs', () => {
  // March 31st in UTC previously caused setMonth(-1) to jump to March 3rd
  const march31 = new Date(Date.UTC(2026, 2, 31, 10, 0, 0));
  const buckets = buildUtcMonthBuckets(6, march31);
  assert.equal(buckets.length, 6);
  assert.deepEqual(
    buckets.map((b) => `${b.year}-${b.month}`),
    ['2025-10', '2025-11', '2025-12', '2026-1', '2026-2', '2026-3'],
  );
});
