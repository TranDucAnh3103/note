const sanitizeHtml = require('sanitize-html');

const RAW_CONTENT_ROUTE_PREFIXES = ['/api/notes', '/api/ai'];

/**
 * Check whether the current request targets notes or AI routes where raw
 * Markdown, code snippets, LaTeX, and Mermaid syntax must remain intact.
 */
const supportsRawNoteContent = (req) => {
  const url = req.originalUrl || req.path || '';
  return RAW_CONTENT_ROUTE_PREFIXES.some((prefix) => url.startsWith(prefix));
};

/**
 * Sanitize request body and query to prevent XSS and NoSQL operator injection
 */
const sanitize = (req, res, next) => {
  const preserveBodyContent = supportsRawNoteContent(req);
  if (req.body) {
    req.body = sanitizeObject(req.body, { preserveContentField: preserveBodyContent });
  }
  if (req.query) {
    req.query = sanitizeObject(req.query, { preserveContentField: false });
  }
  next();
};

const RAW_CONTENT_KEYS = new Set(['content', 'rawText']);

/**
 * Recursively sanitize strings and strip unsafe MongoDB operator keys ($ / .)
 */
const sanitizeObject = (obj, options = {}, currentKey = null) => {
  const { preserveContentField = false } = options;

  if (typeof obj === 'string') {
    if (preserveContentField && RAW_CONTENT_KEYS.has(currentKey)) {
      return obj.replace(/\0/g, '');
    }
    const sanitized = sanitizeHtml(obj, {
      allowedTags: [],
      allowedAttributes: {},
    });
    return preserveContentField && currentKey === 'title'
      ? sanitized.replace(/&(?:amp;)+/g, '&')
      : sanitized;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item, options, currentKey));
  }

  if (obj && typeof obj === 'object') {
    const sanitized = {};
    for (const key in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      if (key.startsWith('$') || key.includes('.')) continue;
      sanitized[key] = sanitizeObject(obj[key], options, key);
    }
    return sanitized;
  }

  return obj;
};

module.exports = sanitize;
module.exports.sanitizeObject = sanitizeObject;
module.exports.supportsRawNoteContent = supportsRawNoteContent;
