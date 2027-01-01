/* Synthetic responses, mocked fetch: zero provider traffic. Checks exactly what leaves the machine. */
const assert = require('node:assert/strict');
const Module = require('node:module');
const originalLoad = Module._load;
const vscode = { workspace: { getConfiguration: () => ({ get: (_, fallback) => fallback, inspect: () => undefined }) } };
Module._load = function(id, ...args) { return id === 'vscode' ? vscode : originalLoad.call(this, id, ...args); };

const calls = [], logs = [];
let respond;
global.fetch = async (url, init) => { calls.push({ url, ...init }); return respond(init); };
const reply = (body, status = 200) => () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const waitForAbort = ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

async function main() {
  const print = console.log;
  for (const name of ['log', 'info', 'debug', 'warn', 'error', 'trace']) { console[name] = (...args) => logs.push(args); }
  try { await checks(); } finally { console.log = print; console.error = print; }
  assert.equal(logs.length, 0, 'requests must never log');
  print('PASS request privacy: exact headers and bodies, no retries, no logs, timeout and cancellation, sanitised failures.');
}

async function checks() {
  const { callProvider } = require('../out/api/client');
  const api = require('../out/api/providers');
  const openrouter = { provider: 'openrouter', model: 'synthetic-model' };
  const app = { 'HTTP-Referer': 'https://github.com/AUAggy/deslop', 'X-Title': 'DeSlop' };
  const auth = { Accept: 'application/json', Authorization: 'Bearer synthetic-key' };
  const json = { 'Content-Type': 'application/json' };

  respond = reply({ choices: [{ message: { content: '{"rewritten":"Clear.","changes":[]}' } }] });
  await api.callHumanize('synthetic-key', 'Private source.', 'README', openrouter);
  await api.callHumanize('synthetic-key', 'Private source.', 'README', { ...openrouter, provider: 'venice' });
  await api.testModelReadiness('synthetic-key', openrouter);
  respond = reply({ data: {} });
  await api.verifyAuthentication('synthetic-key', 'venice');

  assert.deepEqual(calls.map(call => [call.method, call.url, call.headers]), [
    ['POST', 'https://openrouter.ai/api/v1/chat/completions', { ...app, ...auth, ...json }],
    ['POST', 'https://api.venice.ai/api/v1/chat/completions', { ...auth, ...json }],
    ['POST', 'https://openrouter.ai/api/v1/chat/completions', { ...app, ...auth, ...json }],
    ['GET', 'https://api.venice.ai/api/v1/api_keys/rate_limits', auth],
  ]);
  assert.deepEqual(Object.keys(JSON.parse(calls[0].body)).sort(), ['messages', 'model', 'response_format']);
  assert.ok(!calls[2].body.includes('Private'));
  assert.equal(calls[3].body, undefined);

  const fails = async (category, options = { timeoutMs: 5000 }) => {
    const before = calls.length;
    await assert.rejects(callProvider('openrouter', 'synthetic-key', '/key', options), error => {
      assert.equal(error.category, category);
      assert.doesNotMatch(error.message + error.stack + JSON.stringify(error), /synthetic-key|SECRET/);
      assert.equal(error.cause, undefined);
      return true;
    });
    assert.equal(calls.length, before + 1, 'no retry');
  };
  for (const [status, category] of [[401, 'authentication'], [402, 'credit'], [403, 'permission'], [404, 'model'], [429, 'rate-limit'], [500, 'unknown']]) {
    respond = reply({ error: { code: status, message: 'SECRET' } }, status); await fails(category);
  }
  respond = reply({ error: { code: 'model_not_found', message: 'SECRET' } }, 400); await fails('model');
  respond = reply('<html>SECRET</html>', 502); await fails('unknown');
  respond = reply('<html>SECRET</html>'); await fails('malformed');
  respond = async () => { throw new TypeError('fetch failed SECRET'); }; await fails('network');
  respond = waitForAbort; await fails('timeout', { timeoutMs: 20 });
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 20);
  await fails('cancelled', { timeoutMs: 5000, signal: controller.signal });
}
// AbortSignal.timeout does not keep Node alive. Stay up, and fail if we ever exit early.
const keepAlive = setInterval(() => {}, 1000);
let finished = false;
process.on('exit', () => { if (!finished) { process.exitCode = 1; } });
main().then(() => { finished = true; }, error => { process.stderr.write(`${error.stack}\n`); })
  .finally(() => clearInterval(keepAlive));
