export type ErrorCategory = 'authentication' | 'credit' | 'rate-limit' | 'model' | 'permission' | 'network' | 'timeout' | 'cancelled' | 'malformed' | 'integrity' | 'unknown';
const MESSAGES: Record<ErrorCategory, string> = {
  authentication: 'The provider rejected your API key.',
  credit: 'Your provider account is out of credit.',
  'rate-limit': 'Rate limit reached. Wait a moment, then retry.',
  model: 'This model is unavailable. Choose another.',
  permission: 'The provider refused the request. Check your account permissions.',
  network: 'Could not reach the provider. Check your connection.',
  timeout: 'The request timed out. You may still be charged.',
  cancelled: 'Request cancelled. You may still be charged.',
  malformed: 'The provider sent a reply DeSlop could not read.',
  integrity: 'Rewrite blocked because it changed protected content.',
  unknown: 'The request failed.',
};
export type RecoveryAction = 'Replace Key' | 'Open Provider Account' | 'Change Model' | 'Retry';
export interface BlockedRewrite { readonly text: string; readonly issues: readonly string[] }
export class ProviderError extends Error {
  readonly actions: readonly RecoveryAction[];
  /** In-memory recovery only. Non-enumerable, so serialising the error never includes prose. */
  declare readonly blocked?: BlockedRewrite;
  constructor(public readonly category: ErrorCategory, public readonly status?: number, blocked?: BlockedRewrite) {
    super(MESSAGES[category]);
    Object.defineProperty(this, 'blocked', { value: blocked, enumerable: false });
    this.name = 'ProviderError';
    this.actions = category === 'authentication' ? ['Replace Key', 'Open Provider Account']
      : category === 'credit' || category === 'permission' ? ['Open Provider Account']
      : category === 'model' ? ['Change Model', 'Open Provider Account']
      : category === 'cancelled' ? [] : ['Retry'];
  }
}
/** Never retain raw messages, payloads, request text, URLs, or headers. */
export function classifyProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) { return error; }
  const e = error && typeof error === 'object' ? error as { status?: unknown; code?: unknown; name?: unknown } : {};
  const status = typeof e.status === 'number' && Number.isInteger(e.status) && e.status >= 100 && e.status <= 599 ? e.status : undefined;
  if (e.name === 'AbortError') { return new ProviderError('cancelled'); }
  if (e.name === 'TimeoutError') { return new ProviderError('timeout'); }
  if (status === 401 || e.code === 'invalid_api_key') { return new ProviderError('authentication', status); }
  if (status === 402) { return new ProviderError('credit', status); }
  if (status === 429) { return new ProviderError('rate-limit', status); }
  // OpenRouter reports a missing model as 404 with a numeric code.
  if (status === 404 || e.code === 'model_not_found' || e.code === 'model_not_available') { return new ProviderError('model', status); }
  if (status === 403) { return new ProviderError('permission', status); }
  // fetch reports every connection failure as a TypeError.
  if (e.name === 'TypeError') { return new ProviderError('network', status); }
  return new ProviderError('unknown', status);
}
