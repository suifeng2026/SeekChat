// Only literals from this policy may appear as routes, query names, MIME types,
// or JSON field paths. Per-direction schemas: true is opaque, [shape] samples items.
const leaf = true;
const result = { success: leaf };
const vote = { id: leaf, multiple: leaf, isPublic: leaf, locked: leaf,
  items: [{ id: leaf, count: leaf, voted: leaf }] };
const routes = [];
function route(method, path, { match = path, query = [], request, response } = {}) {
  routes.push({ method, path, match, query, request, response });
}
route('GET', '/stardust/payment', { query: ['member_id', 'ref_id', 'diff', 'onetime', 'callback-origin', 'description'] });
route('POST', '/api/stardust/payment-prepare', {
  request: { receiver_id: leaf, origin: leaf },
  response: { success: leaf, allowedOrigin: leaf, receiver_name: leaf },
});
route('POST', '/api/stardust/send', {
  request: { member_id: leaf, diff: leaf, ref_id: leaf },
  response: { success: leaf, message: leaf, stardust: leaf },
});
route('GET', '/api/stardust/list', {
  query: ['member_id', 'peer_id', 'ref_id', 'before_id', 'count'],
  response: { records: [{ diff: leaf, amount: leaf, stardust: leaf, peer_id: leaf }], exist_more: leaf, cursor: leaf },
});
route('GET', '/api/account/getInfo');
route('GET', '/api/account/getInfo/:member', {
  match: /^\/api\/account\/getInfo\/[A-Za-z0-9_-]{1,64}$/, query: ['readme'],
});
route('GET', '/api/account/credit/page-:page', { match: /^\/api\/account\/credit\/page-[0-9]{1,12}$/ });
route('GET', '/api/vote/info/:voteId', { match: /^\/api\/vote\/info\/[0-9]{1,20}$/, response: { vote } });
route('POST', '/api/vote/info', {
  request: { multiple: leaf, isPublic: leaf, items: [leaf] }, response: { vote },
});
route('POST', '/api/vote/voteforitem', { request: { ids: [leaf] }, response: result });
for (const [action, rows] of [['list-discussions', 'discussions'], ['list-comments', 'comments']]) {
  route('GET', `/api/content/${action}`, { query: ['uid', 'page'], response: { [rows]: leaf, data: leaf, list: leaf } });
}
for (const [action, request] of [
  ['new-discussion', { mode: leaf, category: leaf, rank: leaf }],
  ['edit-discussion', { mode: leaf, postId: leaf, rank: leaf }],
  ['new-comment', { mode: leaf, postId: leaf }],
  ['edit-comment', { mode: leaf, commentId: leaf }],
]) {
  route('POST', `/api/content/${action}`, { request, response: result });
}
for (const action of ['upvote', 'like', 'dislike', 'collection']) {
  route('POST', `/api/statistics/${action}`, {
    request: { [action === 'collection' ? 'postId' : 'commentId']: leaf, action: leaf }, response: result,
  });
}
route('GET', '/api/statistics/list-collection', { query: ['page'] });
route('GET', '/api/progress/today', { query: ['scope'] });
route('POST', '/api/attendance', { query: ['random'], response: result });
route('GET', '/api/attendance/board', { query: ['page'] });
route('GET', '/api/notification/unread-count');
for (const channel of ['at-me', 'reply-to-me', 'message']) {
  route('GET', `/api/notification/${channel}/list`, { query: ['page'] });
  route('POST', `/api/notification/${channel}/markViewed`, { query: ['all'], response: result });
}
route('GET', '/api/notification/message/with/:uid', {
  match: /^\/api\/notification\/message\/with\/[0-9]{1,20}$/, query: ['page'],
});
route('POST', '/api/notification/message/send', { request: { receiverUid: leaf, markdown: leaf }, response: result });
// Only the fixed aliases used by parseOfficialSocialList; never emit member values.
const followRows = [{ member_id: leaf, uid: leaf, user_id: leaf, id: leaf,
  member_name: leaf, username: leaf, name: leaf, nick: leaf }];
route('GET', '/api/fans/follow', { response: { success: leaf, memberList: followRows, list: followRows, data: followRows } });
route('GET', '/api/fans/fans');
for (const action of ['add', 'del']) {
  route('POST', `/api/fans/${action}`, { request: { followed_member_id: leaf }, response: result });
}
route('GET', '/api/block-list/list');
for (const action of ['add', 'del']) route('POST', `/api/block-list/${action}`, { response: result });

export const MAX_ROWS = 64;
export const MAX_SAMPLE_BYTES = 128 * 1024;
export const MAX_BODY_BYTES = 16 * 1024;
const MAX_URL = 4096;
const ARRAY_SAMPLE = 4;
const encoder = new TextEncoder();
const types = ['null', 'boolean', 'number', 'string', 'array', 'object'];
const jsonMedia = ['application/json', 'application/problem+json'];
const media = [...jsonMedia, 'text/html', 'text/plain', 'application/x-www-form-urlencoded',
  'multipart/form-data', 'application/octet-stream'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function siteOrigin(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_URL || /[\\\s\x00-\x1f\x7f]/.test(raw)) return null;
  return /^https:\/\/(?:www\.)?nodeseek\.com(?=[/?#]|$)/.exec(raw)?.[0] ?? null;
}

function sameOriginPath(raw, origin) {
  if (!origin || siteOrigin(raw) !== origin || raw.includes('#')) return null;
  const at = raw.indexOf('?');
  return raw.slice(origin.length, at < 0 ? raw.length : at);
}

function matchRoute(path, method) {
  return routes.find(r => r.method === method && (typeof r.match === 'string' ? r.match === path : r.match.test(path)));
}

export function isUnlistedApiRequest(request, origin) {
  const path = sameOriginPath(request?.url, origin);
  return path !== null && (path === '/api' || path.startsWith('/api/')) &&
    typeof request.method === 'string' && request.method.length > 0 && !matchRoute(path, request.method);
}

function contentType(headers) {
  if (!Array.isArray(headers) || headers.length > 64) return null;
  let found = null;
  for (const header of headers) {
    if (typeof header?.name !== 'string' || header.name.length !== 12 || header.name.toLowerCase() !== 'content-type') continue;
    if (found || typeof header.value !== 'string' || header.value.length > 256) return null;
    const normalized = header.value.split(';', 1)[0].trim().toLowerCase();
    found = media.find(type => type === normalized);
    if (!found) return null;
  }
  return found;
}

function jsonSummary(text, schema) {
  if (!schema || typeof text !== 'string' || text.length > MAX_BODY_BYTES || encoder.encode(text).length > MAX_BODY_BYTES) return {};
  let raw;
  try { raw = JSON.parse(text); } catch { return {}; }
  const paths = new Map();
  function visit(value, shape, path) {
    if (path) {
      if (!paths.has(path)) paths.set(path, new Set());
      paths.get(path).add(value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);
    }
    if (Array.isArray(shape) && Array.isArray(value)) {
      for (let i = 0; i < Math.min(value.length, ARRAY_SAMPLE); i++) visit(value[i], shape[0], `${path}[]`);
    } else if (object(shape) && object(value)) {
      for (const [key, child] of Object.entries(shape)) {
        if (Object.hasOwn(value, key)) visit(value[key], child, path ? `${path}.${key}` : key);
      }
    }
  }
  visit(raw, schema, '');
  return Object.fromEntries([...paths.keys()].sort().map(path => [path, types.filter(type => paths.get(path).has(type))]));
}

const validStatus = status => Number.isInteger(status) && (status === 0 || (status >= 100 && status <= 599));

export function prepareEntry(har, origin) {
  const request = har?.request;
  const response = har?.response;
  const raw = request?.url;
  const path = sameOriginPath(raw, origin);
  const spec = path === null ? null : matchRoute(path, request.method);
  if (!spec || !validStatus(response?.status)) return null;
  const at = raw.indexOf('?');
  const params = new URLSearchParams(at < 0 ? '' : raw.slice(at + 1));
  const requestType = contentType(request.headers);
  const responseType = contentType(response.headers);
  const entry = {
    method: spec.method, path: spec.path, status: response.status, requestType, responseType,
    query: Object.fromEntries(spec.query.filter(name => params.has(name)).map(name => [name, 'string'])),
    request: jsonMedia.includes(requestType) && request.postData?.encoding == null
      ? jsonSummary(request.postData?.text, spec.request) : {},
    response: {},
  };
  const size = response.content?.size;
  const summarizeResponse = spec.response && jsonMedia.includes(responseType) &&
    Number.isInteger(size) && size > 0 && size <= MAX_BODY_BYTES && response.content?.encoding == null
    ? (text, encoding) => encoding === '' || encoding == null ? jsonSummary(text, spec.response) : {}
    : null;
  return { entry, summarizeResponse };
}

const exactKeys = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
function requireValid(ok) { if (!ok) throw new Error('Invalid sample'); }

// Untrusted files are reconstructed through the same schema; no foreign key,
// metadata, raw string or error snippet is returned.
function validateSummary(raw, schema) {
  requireValid(object(raw));
  const clean = {};
  function visit(shape, path, parent, requiredType) {
    if (path) {
      if (!Object.hasOwn(raw, path)) return;
      const found = raw[path];
      requireValid(!parent || clean[parent]?.includes(requiredType));
      requireValid(Array.isArray(found) && found.length > 0 && found.length <= types.length);
      const canonical = types.filter(type => found.includes(type));
      requireValid(found.length === canonical.length && canonical.every((type, i) => type === found[i]));
      clean[path] = canonical;
    }
    if (Array.isArray(shape)) visit(shape[0], `${path}[]`, path, 'array');
    else if (object(shape)) {
      for (const [key, child] of Object.entries(shape)) visit(child, path ? `${path}.${key}` : key, path, 'object');
    }
  }
  visit(schema, '');
  requireValid(Object.keys(clean).length === Object.keys(raw).length);
  return Object.fromEntries(Object.entries(clean).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

export function validateSample(sample) {
  requireValid(exactKeys(sample, ['version', 'entries']) && sample.version === 1 &&
    Array.isArray(sample.entries) && sample.entries.length <= MAX_ROWS);
  const entries = sample.entries.map(row => {
    requireValid(exactKeys(row, ['method', 'path', 'status', 'requestType', 'responseType', 'query', 'request', 'response']));
    const spec = routes.find(r => r.method === row.method && r.path === row.path);
    const { status, requestType, responseType } = row;
    requireValid(spec && validStatus(status) && [requestType, responseType].every(type => type === null || media.includes(type)));
    requireValid(object(row.query));
    const query = Object.fromEntries(spec.query.filter(name => Object.hasOwn(row.query, name) && row.query[name] === 'string').map(name => [name, 'string']));
    requireValid(Object.keys(query).length === Object.keys(row.query).length);
    return { method: spec.method, path: spec.path, status, requestType, responseType, query,
      request: validateSummary(row.request, jsonMedia.includes(requestType) ? spec.request : null),
      response: validateSummary(row.response, jsonMedia.includes(responseType) ? spec.response : null) };
  });
  return { version: 1, entries };
}
