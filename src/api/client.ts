import { ProviderError, classifyProviderError } from './errors';

export const PROVIDERS = {
  openrouter: {
    baseURL: 'https://openrouter.ai/api/v1',
    // Identifies the app to OpenRouter. Disclosed in the README.
    headers: { 'HTTP-Referer': 'https://github.com/AUAggy/deslop', 'X-Title': 'DeSlop' },
  },
  venice: { baseURL: 'https://api.venice.ai/api/v1', headers: {} },
} as const;

export type Provider = keyof typeof PROVIDERS;

export interface CallOptions {
  /** Sent as a JSON POST. Without a body the call is a GET. */
  readonly body?: unknown;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
}

/** One request: no retries, no logging. Failures never carry provider text, URLs or headers. */
export async function callProvider(provider: Provider, apiKey: string, path: string, options: CallOptions): Promise<unknown> {
  const { baseURL, headers } = PROVIDERS[provider];
  const timeout = AbortSignal.timeout(options.timeoutMs);
  try {
    const response = await fetch(baseURL + path, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: {
        ...headers,
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    });
    // Read the whole body before parsing, so a dropped connection is not "malformed".
    const payload = parseJson(await response.text());
    if (!response.ok) {
      throw classifyProviderError({ status: response.status, code: (payload as { error?: { code?: unknown } } | undefined)?.error?.code });
    }
    if (payload === undefined) { throw new ProviderError('malformed'); }
    return payload;
  } catch (error) {
    throw classifyProviderError(error);
  }
}

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
