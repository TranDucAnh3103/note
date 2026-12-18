const axios = require('axios');
const AIProviderInterface = require('./AIProviderInterface');
const config = require('../../config');

const DEFAULT_LOCAL_NINEROUTER_URL = 'http://localhost:20128/v1';
const DEFAULT_CLOUD_NINEROUTER_URL = 'https://api.9router.com/v1';
const DEFAULT_XKIRO_URL = 'https://api.xkiro.com/v1';
const DEFAULT_OPENROUTER_URL = 'https://openrouter.ai/api/v1';

const BLOCKED_METADATA_HOSTS = new Set([
  'metadata.google.internal',
  'metadata.goog',
]);

/**
 * Validate and normalize an AI endpoint base URL.
 * Allows http/https for self-hosted localhost, LAN, host.docker.internal, and cloud HTTPS,
 * while blocking link-local / cloud metadata endpoints (169.254.x.x).
 */
function validateBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('URL endpoint AI không hợp lệ');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL endpoint AI phải dùng http:// hoặc https://');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host.startsWith('169.254.') ||
    host === '0.0.0.0' ||
    BLOCKED_METADATA_HOSTS.has(host)
  ) {
    throw new Error('URL endpoint AI không được phép truy cập địa chỉ metadata nội bộ');
  }

  return trimmed;
}

/**
 * Extract the first balanced JSON object from an LLM response string,
 * safely ignoring surrounding markdown fences or explanatory prose.
 */
function extractJsonObject(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    throw new Error('AI không trả về dữ liệu JSON');
  }

  const unfenced = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    // Fallback: scan for first balanced { ... } block
    const startIdx = unfenced.indexOf('{');
    if (startIdx === -1) {
      throw new Error('Phản hồi AI không chứa JSON hợp lệ');
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < unfenced.length; i++) {
      const ch = unfenced[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            const candidate = unfenced.slice(startIdx, i + 1);
            return JSON.parse(candidate);
          }
        }
      }
    }

    throw new Error('Không thể phân tích JSON từ phản hồi AI');
  }
}

class NineRouterProvider extends AIProviderInterface {
  constructor() {
    super();
    this.defaultBaseUrl = config.ai.nineRouterBaseUrl;
    this.defaultApiKey = config.ai.nineRouterApiKey;
    this.defaultSocketPath = config.ai.nineRouterSocketPath;
    this.defaultModel = config.ai.nineRouterModel;
    this.defaultFastModel = config.ai.nineRouterFastModel;
  }

  resolveConfig(userAiConfig = null, options = {}) {
    const provider = userAiConfig?.provider || 'default';
    const tier = options.tier === 'fast' ? 'fast' : 'smart';

    let baseUrl = this.defaultBaseUrl;
    let apiKey = this.defaultApiKey;
    let model = tier === 'fast' ? this.defaultFastModel : this.defaultModel;
    let requiresApiKey = false;

    if (provider === 'default') {
      baseUrl = validateBaseUrl(this.defaultBaseUrl || DEFAULT_LOCAL_NINEROUTER_URL);
      apiKey = this.defaultApiKey || '';
      model =
        (tier === 'fast' ? this.defaultFastModel : this.defaultModel) ||
        'minimax/minimax-m2.7';
      requiresApiKey = false;
    } else if (provider === '9router-local') {
      baseUrl = validateBaseUrl(
        userAiConfig?.baseUrl || DEFAULT_LOCAL_NINEROUTER_URL
      );
      apiKey = userAiConfig?.apiKey || '';
      requiresApiKey = false;
    } else if (provider === '9router-cloud' || provider === '9router') {
      baseUrl = validateBaseUrl(
        userAiConfig?.baseUrl || DEFAULT_CLOUD_NINEROUTER_URL
      );
      apiKey = userAiConfig?.apiKey || '';
      requiresApiKey = true;
    } else if (provider === 'xkiro') {
      baseUrl = DEFAULT_XKIRO_URL;
      apiKey = userAiConfig?.apiKey || '';
      requiresApiKey = true;
    } else if (provider === 'openrouter') {
      baseUrl = DEFAULT_OPENROUTER_URL;
      apiKey = userAiConfig?.apiKey || '';
      requiresApiKey = true;
    }

    if (provider !== 'default') {
      const userSmart = String(userAiConfig?.model || '').trim();
      const userFast = String(userAiConfig?.fastModel || '').trim();
      if (tier === 'fast') {
        model = userFast || userSmart || this.defaultFastModel;
      } else {
        model = userSmart || this.defaultModel;
      }
    }

    if (requiresApiKey && !apiKey) {
      throw new Error('Vui lòng nhập API Key cho nhà cung cấp AI đã chọn');
    }

    return {
      provider,
      baseUrl,
      apiKey,
      model,
      socketPath: provider === 'default' ? this.defaultSocketPath : '',
    };
  }

  async _fetchWithTimeout(url, fetchOptions, timeoutMs = 45000, socketPath = '') {
    if (socketPath) {
      const response = await axios({
        url,
        socketPath,
        method: fetchOptions.method,
        headers: fetchOptions.headers,
        data: fetchOptions.body,
        responseType: 'text',
        transformResponse: [(body) => body],
        maxRedirects: 0,
        proxy: false,
        signal: AbortSignal.timeout(timeoutMs),
        validateStatus: () => true,
      });
      return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        statusText: response.statusText,
        text: async () => response.data,
        json: async () => JSON.parse(response.data),
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async _postChatCompletions({ baseUrl, apiKey, socketPath }, payload, timeoutMs = 45000) {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const attempt = async (bodyPayload) =>
      this._fetchWithTimeout(
        `${baseUrl}/chat/completions`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(bodyPayload),
        },
        timeoutMs,
        socketPath
      );

    let response = await attempt(payload);

    // If gateway rejects response_format (400), retry once without it
    if (response.status === 400 && payload.response_format) {
      const { response_format, ...fallbackPayload } = payload;
      void response_format;
      response = await attempt(fallbackPayload);
    }

    // Transient rate-limit / upstream retry once
    if (response.status === 429 || response.status === 502 || response.status === 503) {
      await new Promise((r) => setTimeout(r, 800));
      response = await attempt(payload);
    }

    if (!response.ok) {
      const errorData = await response.text();
      console.error('9Router/AI API Error:', response.status, errorData);
      throw new Error(`AI API Error (${response.status}): ${response.statusText}`);
    }

    return response.json();
  }

  async generateText(
    prompt,
    systemInstruction = '',
    userAiConfig = null,
    tools = null,
    options = {}
  ) {
    const resolved = this.resolveConfig(userAiConfig, options);
    const messages = [];

    if (systemInstruction) {
      messages.push({ role: 'system', content: systemInstruction });
    }

    if (Array.isArray(prompt)) {
      messages.push(...prompt);
    } else {
      messages.push({ role: 'user', content: prompt });
    }

    const payload = {
      model: resolved.model,
      messages,
      temperature: options.temperature ?? 0.3,
    };

    if (options.responseFormat === 'json' && !tools) {
      payload.response_format = { type: 'json_object' };
    }

    if (tools && tools.length > 0) {
      payload.tools = tools;
      payload.tool_choice = 'auto';
    }

    const data = await this._postChatCompletions(
      resolved,
      payload,
      options.timeoutMs || 45000
    );

    const message = data?.choices?.[0]?.message;
    if (!message) {
      throw new Error('AI không trả về phản hồi hợp lệ');
    }

    if (Array.isArray(message.tool_calls) && message.tool_calls.length > 0) {
      return message;
    }

    return typeof message.content === 'string' ? message.content.trim() : '';
  }

  async generateJson(
    prompt,
    systemInstruction = '',
    userAiConfig = null,
    options = {}
  ) {
    const raw = await this.generateText(
      prompt,
      systemInstruction,
      userAiConfig,
      null,
      {
        ...options,
        responseFormat: 'json',
        temperature: options.temperature ?? 0.2,
      }
    );
    return extractJsonObject(typeof raw === 'string' ? raw : raw?.content || '');
  }

  async listModels(userAiConfig = null) {
    const resolved = this.resolveConfig(userAiConfig, { tier: 'smart' });
    const headers = {};
    if (resolved.apiKey) {
      headers.Authorization = `Bearer ${resolved.apiKey}`;
    }

    const response = await this._fetchWithTimeout(
      `${resolved.baseUrl}/models`,
      {
        method: 'GET',
        headers,
      },
      10000,
      resolved.socketPath
    );

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(
        `Không kết nối được ${resolved.baseUrl}/models (${response.status}): ${errBody.slice(0, 120)}`
      );
    }

    const payload = await response.json();
    const rawList = Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload)
        ? payload
        : [];

    const models = rawList
      .map((item) => (typeof item === 'string' ? item : item?.id || item?.name))
      .filter(Boolean)
      .sort();

    return {
      ok: true,
      provider: resolved.provider,
      baseUrl: resolved.baseUrl,
      activeModel: resolved.model,
      models,
    };
  }
}

module.exports = NineRouterProvider;
module.exports.validateBaseUrl = validateBaseUrl;
module.exports.extractJsonObject = extractJsonObject;
module.exports.DEFAULT_LOCAL_NINEROUTER_URL = DEFAULT_LOCAL_NINEROUTER_URL;
module.exports.DEFAULT_CLOUD_NINEROUTER_URL = DEFAULT_CLOUD_NINEROUTER_URL;
