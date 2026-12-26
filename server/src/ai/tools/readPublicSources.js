const { Resolver } = require('node:dns/promises');
const { request: httpRequest } = require('node:http');
const { request: httpsRequest } = require('node:https');
const { BlockList, isIP } = require('node:net');
const sanitizeHtml = require('sanitize-html');

const blocked = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
]) blocked.addSubnet(address, prefix, 'ipv4');

const resolver = new Resolver({ timeout: 1800, tries: 1 });

async function readPage(url, signal, redirects = 0) {
  const host = url.hostname;
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host) || isIP(host) || redirects > 3) {
    throw new Error('Chỉ đọc liên kết web công khai.');
  }
  const addresses = await resolver.resolve4(host);
  if (!addresses.length || addresses.some((address) => blocked.check(address, 'ipv4'))) {
    throw new Error('Liên kết không trỏ đến địa chỉ công khai.');
  }

  const get = url.protocol === 'https:' ? httpsRequest : httpRequest;
  // Connect to the checked address while keeping the original TLS hostname.
  const response = await new Promise((resolve, reject) => {
    const req = get(url, {
      family: 4, autoSelectFamily: false, agent: false, signal,
      lookup: (_host, _options, callback) => callback(null, addresses[0], 4),
      headers: {
        Accept: 'text/html, text/plain',
        'User-Agent': 'Mozilla/5.0 (compatible; MemoStack/2.0; public page reader)',
      },
    }, resolve);
    req.once('error', reject);
    req.end();
  });

  if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
    response.destroy();
    return readPage(new URL(response.headers.location, url), signal, redirects + 1);
  }
  const type = String(response.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (response.statusCode !== 200 || !['text/html', 'text/plain', 'application/xhtml+xml'].includes(type)) {
    response.destroy();
    throw new Error('Không đọc được văn bản từ liên kết.');
  }

  let size = 0;
  const chunks = [];
  for await (const chunk of response) {
    size += chunk.length;
    if (size > 1_048_576) throw new Error('Trang vượt giới hạn đọc.');
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString('utf8');
  const text = type === 'text/plain' ? body : sanitizeHtml(
    body.replace(/<\/?(?:tr|p|div|li|h[1-6]|br|td|th)\b[^>]*>/gi, '\n'),
    { allowedTags: [], allowedAttributes: {}, nonTextTags: ['script', 'style', 'textarea', 'noscript', 'svg', 'nav', 'footer'] },
  );
  const excerpt = text.replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n').trim().slice(0, 10000);
  if (!excerpt) throw new Error('Trang không có nội dung văn bản.');
  url.hash = '';
  return { url: url.href, excerpt };
}

async function readPublicSources(content) {
  const urls = [...new Set((content.match(/https?:\/\/[^\s<>"'\][)]+/gi) || [])
    .map((url) => url.replace(/[.,;!?]+$/, '')))].slice(0, 3);
  const results = await Promise.allSettled(urls.map(async (url) => readPage(new URL(url), AbortSignal.timeout(9000))));
  return {
    sources: results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []),
    unreadCount: results.filter((result) => result.status === 'rejected').length,
  };
}

module.exports = { readPublicSources };
