const axios = require('axios');
const AIProviderInterface = require('./AIProviderInterface');
const config = require('../../config');
const ApiError = require('../../utils/ApiError');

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
      throw new ApiError('Vui lòng nhập API Key cho nhà cung cấp AI đã chọn.', 400);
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
    return fetch(url, {
      ...fetchOptions,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  async _postChatCompletions({ baseUrl, apiKey, socketPath }, payload, timeoutMs = 45000) {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const deadline = Date.now() + timeoutMs;
    const attempt = (body) => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new ApiError('AI phản hồi quá chậm. Hãy thử lại.', 504);
      return this._fetchWithTimeout(`${baseUrl}/chat/completions`, {
        method: 'POST', headers, body: JSON.stringify(body),
      }, remaining, socketPath);
    };

    try {
      let body = payload;
      let response = await attempt(body);
      if (response.status === 400 && body.response_format) {
        body = { ...body };
        delete body.response_format;
        response = await attempt(body);
      }
      if ([429, 502, 503].includes(response.status) && deadline - Date.now() > 1500) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        response = await attempt(body);
      }
      if (!response.ok) {
        if ([401, 403].includes(response.status)) throw new ApiError('Gateway AI từ chối quyền truy cập. Kiểm tra API Key và quyền của model.', 502);
        if (response.status === 429) throw new ApiError('Gateway AI đang giới hạn yêu cầu. Hãy đợi rồi thử lại.', 429);
        if (response.status === 400 || response.status === 404) {
          throw new ApiError('Gateway không chấp nhận model hoặc kiểu yêu cầu này. Hãy kiểm tra cấu hình AI.', 502);
        }
        throw new ApiError(`Gateway AI trả lỗi ${response.status}. Hãy thử lại.`, 502);
      }
      return await response.json();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (['TimeoutError', 'AbortError', 'CanceledError'].includes(error.name)) {
        throw new ApiError('AI phản hồi quá chậm. Hãy thử lại.', 504);
      }
      throw new ApiError('Không thể kết nối hoặc đọc phản hồi của gateway AI.', 502);
    }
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
    try {
      const parsed = extractJsonObject(typeof raw === 'string' ? raw : raw?.content || '');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected JSON object');
      return parsed;
    } catch {
      throw new ApiError('Model trả dữ liệu sai định dạng. Hãy thử lại hoặc chọn model khác.', 502);
    }
  }

  async checkCapabilities(userAiConfig) {
    const probe = async (run) => {
      try {
        if (!await run()) return { ok: false, error: 'Model không trả kết quả đúng định dạng.' };
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof ApiError ? error.message : 'Gateway không hỗ trợ yêu cầu kiểm tra.' };
      }
    };
    const options = { timeoutMs: 10000, temperature: 0 };
    const [text, json, tools] = await Promise.all([
      probe(async () => Boolean(await this.generateText('Trả một dòng văn bản ngắn.', '', userAiConfig, null, options))),
      probe(async () => (await this.generateJson('Trả JSON {"ready":true}.', '', userAiConfig, options)).ready === true),
      probe(async () => {
        const result = await this.generateText('Gọi hàm verify_capability với ready=true. Không trả lời bằng văn bản.',
          '', userAiConfig, [{
            type: 'function',
            function: {
              name: 'verify_capability', description: 'Kiểm tra khả năng gọi công cụ',
              parameters: { type: 'object', properties: { ready: { type: 'boolean' } }, required: ['ready'] },
            },
          }], options);
        return result?.tool_calls?.some((call) => call.function?.name === 'verify_capability' &&
          JSON.parse(call.function.arguments || '{}').ready === true);
      }),
    ]);
    return { text, json, tools };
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
      throw new ApiError(`Gateway không trả được danh sách model (HTTP ${response.status}).`, 502);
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
