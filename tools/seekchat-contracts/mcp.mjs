import { constants, lstat, open } from 'node:fs/promises';
import { isAbsolute, parse, resolve, sep } from 'node:path';
import { MAX_SAMPLE_BYTES, validateSample } from './extension/policy.mjs';

const TOOL = 'read_contract_sample';
const MAX_LINE = 16 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true });
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (obj, key) => Object.hasOwn(obj, key);

function localPath(value) {
  if (!value || value.length > 4096 || !isAbsolute(value) || /^[\\/]{2}/.test(value) ||
      (process.platform === 'win32' && !/^[a-z]:[\\/][^:]+$/i.test(value)) || !/\.json$/i.test(value)) return null;
  return resolve(value);
}

async function readSample(file) {
  const { root } = parse(file);
  let part = root;
  const components = file.slice(root.length).split(sep);
  for (let i = 0; i < components.length; i++) {
    part = resolve(part, components[i]);
    const info = await lstat(part);
    if (i < components.length - 1 ? !info.isDirectory() : !info.isFile()) throw new Error();
  }
  const fd = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const info = await fd.stat();
    if (!info.isFile() || info.size < 1 || info.size > MAX_SAMPLE_BYTES) throw new Error();
    const buffer = Buffer.alloc(MAX_SAMPLE_BYTES + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await fd.read(buffer, length, buffer.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length > MAX_SAMPLE_BYTES) throw new Error();
    return validateSample(JSON.parse(decoder.decode(buffer.subarray(0, length))));
  } finally { await fd.close(); }
}

const file = process.argv.length === 4 && process.argv[2] === '--sample' ? localPath(process.argv[3]) : null;
if (!file) {
  process.stderr.write('Usage: node mcp.mjs --sample <absolute local JSON file>\n');
  process.exit(2);
}

let initialized = false;
function send(id, data) {
  return new Promise((done, fail) => {
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...data })}\n`, err => err ? fail(err) : done());
  });
}
const error = (id, code, message) => send(id, { error: { code, message } });
const result = (id, value) => send(id, { result: value });
const text = value => [{ type: 'text', text: value }];

async function handle(line) {
  let req;
  try { req = JSON.parse(decoder.decode(line)); }
  catch { return error(null, -32700, 'Parse error'); }
  if (!object(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string' ||
      (has(req, 'id') && !(Number.isSafeInteger(req.id) || (typeof req.id === 'string' && req.id.length <= 128)))) {
    return error(null, -32600, 'Invalid request');
  }
  if (!has(req, 'id')) return; // Notifications have no response and no side effects.
  const { id, method, params } = req;
  if (method === 'ping') return result(id, {});
  if (method === 'initialize') {
    if (!object(params) || typeof params.protocolVersion !== 'string') return error(id, -32602, 'Invalid params');
    initialized = true;
    return result(id, { protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
      capabilities: { tools: {} }, serverInfo: { name: 'seekchat-contracts', version: '1.0.0' } });
  }
  if (!initialized) return error(id, -32002, 'Initialize first');
  if (method === 'tools/list') return result(id, { tools: [{ name: TOOL,
    description: 'Read the single explicitly configured local NodeSeek contract sample.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }] });
  if (method !== 'tools/call') return error(id, -32601, 'Method not found');
  if (!object(params) || params.name !== TOOL || Object.keys(params).some(key => key !== 'name' && key !== 'arguments') ||
      (has(params, 'arguments') && (!object(params.arguments) || Object.keys(params.arguments).length))) {
    return error(id, -32602, 'Invalid params');
  }
  let sample;
  try { sample = await readSample(file); }
  catch { return result(id, { isError: true, content: text('Configured sample unavailable or invalid.') }); }
  return result(id, { content: text(JSON.stringify(sample)) });
}

// Newline-delimited stdio; oversized input is drained without accumulating it.
const line = Buffer.alloc(MAX_LINE);
let used = 0;
let tooLong = false;
for await (const chunk of process.stdin) {
  let start = 0;
  while (start < chunk.length) {
    const newline = chunk.indexOf(10, start);
    const end = newline < 0 ? chunk.length : newline;
    tooLong ||= used + end - start > MAX_LINE;
    if (!tooLong) used += chunk.copy(line, used, start, end);
    if (newline < 0) break;
    if (tooLong) await error(null, -32700, 'Input line too long');
    else if (used) await handle(line.subarray(0, used));
    used = 0;
    tooLong = false;
    start = end + 1;
  }
}
