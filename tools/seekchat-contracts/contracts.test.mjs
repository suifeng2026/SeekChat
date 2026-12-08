import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, symlinkSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createCapture } from './extension/capture.mjs';
import { MAX_BODY_BYTES, MAX_ROWS, MAX_SAMPLE_BYTES, prepareEntry, siteOrigin, validateSample } from './extension/policy.mjs';

const origin = 'https://www.nodeseek.com';
const secret = 'private-marker-728';
const header = value => [{ name: 'Content-Type', value }, { name: 'Cookie', value: secret }];
const json = header('Application/JSON; charset=utf-8');
function har(path, method = 'GET', body, size = 100) {
  return {
    request: { url: path.startsWith('/') ? origin + path : path, method, headers: json,
      cookies: [{ name: secret, value: secret }], postData: { text: JSON.stringify(body) } },
    response: { status: 200, headers: json, content: { size }, redirectURL: secret },
    startedDateTime: new Date(1000).toISOString(),
  };
}

test('only the exact current HTTPS origin and fixed method/route shapes pass', () => {
  for (const url of ['https://www.nodeseek.com.evil.test/', 'https://www.nodeseek.com@evil.test/',
    'https://www.nodeseek.com:443/', 'http://www.nodeseek.com/', 'https://www.nodeseek.com/\\@evil.test',
    'https://evil.test/?host=nodeseek.com', 'data:text/plain,https://www.nodeseek.com']) {
    assert.equal(siteOrigin(url), null, url);
  }
  for (const path of ['https://nodeseek.com/api/stardust/list', 'https://evil.test/api/stardust/list',
    `/api/stardust/${secret}`, `/api/${secret}/list`, `/api/auth/${secret}`, `/api/vote/info/${secret}`,
    `/api/account/getInfo/${secret}/extra`, '/api/account/getInfo/a%2Fb', '/api/account/credit/page-secret',
    '/api/vote/info/1/', '/api/unused/../stardust/list', '/api/stardust/list#secret']) {
    assert.equal(prepareEntry(har(path), origin), null, path);
  }
  assert.equal(prepareEntry(har('/stardust/payment', 'POST'), origin), null);
  for (const [path, normalized] of [[`/api/account/getInfo/${secret}`, '/api/account/getInfo/:member'],
    ['/api/vote/info/123456789', '/api/vote/info/:voteId'], ['/api/account/credit/page-21', '/api/account/credit/page-:page']]) {
    assert.equal(prepareEntry(har(path), origin).entry.path, normalized);
  }
});

test('only schema paths at their exact location and direction survive; no values, secrets or dynamic keys', () => {
  const event = har(`/api/vote/info?multiple=${secret}&${secret}=1&token=${secret}`, 'POST', {
    title: secret, multiple: true, isPublic: { [secret]: secret }, items: [{ id: secret, [secret]: secret }], token: secret,
  });
  const { entry, summarizeResponse } = prepareEntry(event, origin);
  entry.response = summarizeResponse(JSON.stringify({
    csrfToken: secret, 'vote.id': secret, [secret]: { id: secret },
    vote: { id: secret, items: [{ id: 1, count: 1, voted: true, [secret]: secret }, { id: null }, {}, {}, { id: false }] },
  }), '');
  assert.deepEqual(entry, {
    method: 'POST', path: '/api/vote/info', status: 200, query: {}, requestType: 'application/json', responseType: 'application/json',
    request: { isPublic: ['object'], items: ['array'], 'items[]': ['object'], multiple: ['boolean'] },
    response: { vote: ['object'], 'vote.id': ['string'], 'vote.items': ['array'], 'vote.items[]': ['object'],
      'vote.items[].count': ['number'], 'vote.items[].id': ['null', 'number'], 'vote.items[].voted': ['boolean'] },
  });
  assert.equal(JSON.stringify(entry).includes(secret), false);
  assert.deepEqual(validateSample({ version: 1, entries: [entry] }), { version: 1, entries: [entry] });
  const payment = har(`/stardust/payment?member_id=${secret}&callback-origin=${secret}&description=${secret}&%64iff=5&%74oken=${secret}`);
  payment.response.headers = header(`text/html; boundary=${secret}`);
  const paymentEntry = prepareEntry(payment, origin).entry;
  assert.deepEqual(paymentEntry.query, { member_id: 'string', diff: 'string', 'callback-origin': 'string', description: 'string' });
  assert.equal(JSON.stringify(paymentEntry).includes(secret), false);
  assert.deepEqual(validateSample({ version: 1, entries: [paymentEntry] }).entries, [paymentEntry]);
  assert.equal(prepareEntry(payment, origin).entry.responseType, 'text/html');
  assert.equal(prepareEntry(payment, origin).summarizeResponse, null);
  const profile = prepareEntry(har('/api/account/getInfo'), origin);
  assert.equal(profile.summarizeResponse, null);
  event.response.headers = header(`application/${secret}+json`);
  assert.equal(prepareEntry(event, origin).entry.responseType, null);
});

test('payment preparation matches only the exact POST route and exports only field types', () => {
  const path = '/api/stardust/payment-prepare';
  for (const [candidate, method] of [[path, 'GET'], [path, 'post'], [`${path}/`, 'POST'],
    [`${path}-extra`, 'POST'], ['/api/stardust/payment%2Dprepare', 'POST'], ['/api/stardust/payment', 'POST']]) {
    assert.equal(prepareEntry(har(candidate, method), origin), null);
  }
  const event = har(`${path}?origin=${secret}&token=${secret}`, 'POST', {
    receiver_id: 987654321, origin: `https://${secret}.invalid`, token: secret, [secret]: secret,
    success: true, allowedOrigin: secret, receiver_name: secret,
  });
  event.request.headers = [...json, { name: 'Authorization', value: `Bearer ${secret}` }];
  const { entry, summarizeResponse } = prepareEntry(event, origin);
  entry.response = summarizeResponse(JSON.stringify({
    success: true, allowedOrigin: `https://${secret}.invalid`, receiver_name: secret,
    receiver_id: 987654321, origin: secret, token: secret, [secret]: secret,
  }));
  assert.deepEqual(entry, {
    method: 'POST', path, status: 200, query: {}, requestType: 'application/json', responseType: 'application/json',
    request: { receiver_id: ['number'], origin: ['string'] },
    response: { success: ['boolean'], allowedOrigin: ['string'], receiver_name: ['string'] },
  });
  const sample = { version: 1, entries: [entry] };
  assert.deepEqual(validateSample(sample), sample);
  const exported = JSON.stringify(sample);
  for (const raw of [secret, '987654321', event.request.url]) assert.equal(exported.includes(raw), false);
  for (const changed of [{ method: 'GET' }, { path: `${path}/` }, { rawUrl: event.request.url },
    { request: { origin: [`https://${secret}.invalid`] } }, { response: { token: ['string'] } }]) {
    assert.throws(() => validateSample({ version: 1, entries: [{ ...entry, ...changed }] }), /Invalid sample/);
  }
});

test('stardust send exports only top-level field types for the exact POST route', () => {
  const path = '/api/stardust/send';
  const memberId = 987654321;
  const refId = 123456789;
  const balance = 246813579;
  const diff = '314159265';
  const message = `payment-${secret}`;
  for (const [candidate, method] of [[path, 'GET'], [path, 'post'], [`${path}/`, 'POST'],
    [`${path}-extra`, 'POST'], ['/api/stardust/%73end', 'POST']]) {
    assert.equal(prepareEntry(har(candidate, method), origin), null);
  }
  const event = har(`${path}?diff=${diff}&token=${secret}`, 'POST', {
    member_id: memberId, diff, ref_id: refId, message, success: true, stardust: balance, [secret]: secret,
  });
  const { entry, summarizeResponse } = prepareEntry(event, origin);
  entry.response = summarizeResponse(JSON.stringify({
    success: false, message, stardust: balance, member_id: memberId, diff, ref_id: refId, [secret]: secret,
  }));
  assert.deepEqual(entry, {
    method: 'POST', path, status: 200, query: {}, requestType: 'application/json', responseType: 'application/json',
    request: { member_id: ['number'], diff: ['string'], ref_id: ['number'] },
    response: { success: ['boolean'], message: ['string'], stardust: ['number'] },
  });
  assert.deepEqual(summarizeResponse(JSON.stringify({ message: { detail: secret } })), { message: ['object'] });
  const sample = { version: 1, entries: [entry] };
  assert.deepEqual(validateSample(sample), sample);
  const exported = JSON.stringify(sample);
  for (const raw of [secret, memberId, refId, balance, diff, event.request.url]) assert.equal(exported.includes(raw), false);
  for (const changed of [{ query: { diff: 'string' } }, { request: { message: ['string'] } },
    { response: { message: [message] } }, { response: { message: ['object'], 'message.detail': ['string'] } }]) {
    assert.throws(() => validateSample({ version: 1, entries: [{ ...entry, ...changed }] }), /Invalid sample/);
  }
});

test('follow GET summarizes only fixed fields used by the existing list parser', () => {
  const { entry, summarizeResponse } = prepareEntry(har('/api/fans/follow'), origin);
  entry.response = summarizeResponse(JSON.stringify({ success: true, memberList: [
    { member_id: 123, member_name: secret, [secret]: true },
    { uid: secret, username: secret },
  ], list: [], data: [{ id: 456, nick: secret }], [secret]: 'ignored' }));
  assert.deepEqual(entry.response, {
    success: ['boolean'], memberList: ['array'], 'memberList[]': ['object'],
    'memberList[].member_id': ['number'], 'memberList[].member_name': ['string'],
    'memberList[].uid': ['string'], 'memberList[].username': ['string'], list: ['array'],
    data: ['array'], 'data[]': ['object'], 'data[].id': ['number'], 'data[].nick': ['string'],
  });
  assert.equal(JSON.stringify(entry).includes(secret), false);
  assert.deepEqual(validateSample({ version: 1, entries: [entry] }).entries, [entry]);
  assert.equal(prepareEntry(har('/api/fans/fans'), origin).summarizeResponse, null);
  for (const action of ['add', 'del']) {
    const path = `/api/fans/${action}`;
    assert.equal(prepareEntry(har(path, 'GET'), origin), null);
    const ev = har(path, 'POST', { followed_member_id: 987654321, [secret]: secret });
    const res = prepareEntry(ev, origin);
    res.entry.response = res.summarizeResponse(JSON.stringify({ success: true, [secret]: secret }));
    assert.deepEqual(res.entry, {
      method: 'POST', path, status: 200, query: {}, requestType: 'application/json', responseType: 'application/json',
      request: { followed_member_id: ['number'] },
      response: { success: ['boolean'] },
    });
    assert.equal(JSON.stringify(res.entry).includes('987654321'), false);
    assert.equal(JSON.stringify(res.entry).includes(secret), false);
    assert.deepEqual(validateSample({ version: 1, entries: [res.entry] }).entries, [res.entry]);
  }
});

test('body and output bounds, encoding and malformed inputs fail closed', () => {
  const large = har('/api/vote/info', 'POST', { multiple: '字'.repeat(MAX_BODY_BYTES / 2) }, MAX_BODY_BYTES + 1);
  assert.deepEqual(prepareEntry(large, origin).entry.request, {});
  assert.equal(prepareEntry(large, origin).summarizeResponse, null);
  large.response.content.size = -1;
  assert.equal(prepareEntry(large, origin).summarizeResponse, null);
  large.response.content.size = 1;
  const { summarizeResponse } = prepareEntry(large, origin);
  assert.deepEqual(summarizeResponse('{', ''), {});
  assert.deepEqual(summarizeResponse('{"vote":{"id":1}}', 'base64'), {});
  assert.deepEqual(summarizeResponse(`{"vote":{"id":"${'字'.repeat(MAX_BODY_BYTES / 2)}"}}`, ''), {});
  const row = prepareEntry(har('/api/vote/info', 'POST'), origin).entry;
  assert.throws(() => validateSample({ version: 1, entries: Array(MAX_ROWS + 1).fill(row) }));
  for (const changed of [{ path: '/api/vote/info/123' }, { rawUrl: secret }, { request: { token: ['string'] } },
    { response: { 'vote.id': ['number'] } }, { response: { vote: ['object'], 'vote.id': [secret] } },
    { query: { [secret]: 'string' } }]) {
    assert.throws(() => validateSample({ version: 1, entries: [{ ...row, ...changed }] }), /^Error: Invalid sample$/);
  }
});

function signal() {
  const listeners = new Set();
  return { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
    emit: value => { for (const fn of listeners) fn(value); }, count: () => listeners.size };
}
test('capture only while shown on NodeSeek, with bounded pending reads and stale-event guards', async () => {
  let now = 1000;
  const network = { onNavigated: signal(), onRequestFinished: signal() };
  const capture = createCapture(network, () => {}, () => now);
  const callbacks = [];
  const event = { ...har('/api/stardust/list'), getContent: cb => callbacks.push(cb) };
  network.onRequestFinished.emit(event);
  assert.equal(callbacks.length, 0);
  await capture.show(async () => 'https://example.test/');
  assert.equal(network.onRequestFinished.count(), 0);
  const pendingPage = capture.show(async () => origin);
  network.onNavigated.emit('https://example.test/');
  await pendingPage;
  assert.equal(network.onRequestFinished.count(), 0);
  network.onNavigated.emit(origin);
  network.onRequestFinished.emit({ ...event, startedDateTime: new Date(999).toISOString() });
  assert.equal(callbacks.length, 0);
  network.onRequestFinished.emit({ ...event, request: { ...event.request, url: 'https://evil.test/api/stardust/list' } });
  assert.equal(callbacks.length, 0);
  for (let i = 0; i < MAX_ROWS + 1; i++) network.onRequestFinished.emit(event);
  assert.equal(callbacks.length, 4);
  assert.equal(capture.sample().entries.length, MAX_ROWS);
  callbacks[0]('{"exist_more":true}', ''); // evicted
  callbacks[1]('{"exist_more":true}', '');
  assert.deepEqual(capture.sample().entries[0].response, { exist_more: ['boolean'] });
  capture.hide();
  assert.equal(network.onRequestFinished.count(), 0);
  assert.deepEqual(capture.sample().entries, []);
  now++;
  await capture.show(async () => origin);
  callbacks[2]('{"exist_more":true}', ''); // previous visibility epoch
  assert.deepEqual(capture.sample().entries[1].response, {});
  network.onRequestFinished.emit(event); // previously started
  assert.equal(callbacks.length, 4);
  network.onRequestFinished.emit({ ...event, startedDateTime: new Date(now).toISOString() });
  assert.equal(callbacks.length, 5);
  capture.clear();
  callbacks[4]('{"exist_more":true}', '');
  assert.equal(capture.sample().entries.length, 0);
  network.onRequestFinished.emit({ ...event, startedDateTime: new Date(now).toISOString() });
  assert.equal(capture.sample().entries.length, 1);
  const payment = { ...har('/stardust/payment'), startedDateTime: new Date(now).toISOString() };
  now++;
  network.onNavigated.emit(`${origin}/stardust/payment`);
  network.onRequestFinished.emit(payment);
  assert.equal(capture.sample().entries.at(-1).path, '/stardust/payment');
  network.onNavigated.emit('https://example.test/');
  assert.equal(network.onRequestFinished.count(), 0);
  assert.equal(capture.sample().entries.length, 0);
});

test('discovery counts only unlisted same-origin API requests, never reads content or enters samples', async () => {
  let now = 1000;
  let renders = 0;
  const network = { onNavigated: signal(), onRequestFinished: signal() };
  const capture = createCapture(network, () => renders++, () => now);
  const emit = event => network.onRequestFinished.emit({ ...event, getContent: assert.fail });
  const unknown = har(`/api/${secret}?${secret}=1`, 'POST', { [secret]: secret });
  emit(unknown);
  await capture.show(async () => origin);
  for (const event of [har(`https://nodeseek.com/api/${secret}`), har(`https://evil.test/api/${secret}`),
    har('/apiary/test'), har('/search'), har('/stardust/payment', 'POST'),
    { ...unknown, startedDateTime: new Date(now - 1).toISOString() },
    { ...har('/api/vote/info/123'), response: { status: -1 } }]) emit(event);
  assert.equal(capture.unlistedCount(), 0);
  const before = renders;
  for (const event of [unknown, unknown, har('/api?anything=1'), har('/api/stardust/list', 'POST')]) emit(event);
  assert.equal(capture.unlistedCount(), 4);
  assert.equal(renders, before + 4);
  assert.deepEqual(capture.sample(), { version: 1, entries: [] });
  assert.throws(() => validateSample({ ...capture.sample(), unlistedCount: 4 }), /Invalid sample/);
  network.onNavigated.emit(`${origin}/search`);
  assert.equal(capture.unlistedCount(), 4);
  capture.hide();
  emit(unknown);
  assert.equal(capture.unlistedCount(), 0);
  now++;
  await capture.show(async () => origin);
  emit(unknown); // began before the panel was shown again
  assert.equal(capture.unlistedCount(), 4);
  capture.clear();
  assert.equal(capture.unlistedCount(), 0);
  emit({ ...unknown, startedDateTime: new Date(now).toISOString() });
  assert.equal(capture.unlistedCount(), 1);
  network.onNavigated.emit('https://nodeseek.com/');
  assert.equal(capture.unlistedCount(), 0);
});

test('MV3 bootstrap accepts only its own DevTools page and never returns a raw tab URL', async () => {
  const manifest = JSON.parse(readFileSync(new URL('./extension/manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(Object.keys(manifest).sort(), ['background', 'content_security_policy', 'devtools_page', 'host_permissions', 'manifest_version', 'name', 'version']);
  assert.deepEqual(manifest.host_permissions, [`${origin}/*`, 'https://nodeseek.com/*']);
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
  let handler;
  let reads = 0;
  let url = `${origin}/stardust/payment?token=${secret}`;
  const sender = { id: 'ext', url: 'chrome-extension://ext/devtools.html' };
  globalThis.chrome = {
    runtime: { id: 'ext', getURL: file => `chrome-extension://ext/${file}`, onMessage: { addListener: fn => { handler = fn; } } },
    tabs: { get: async id => { reads++; assert.equal(id, 42); return { url }; } },
  };
  try {
    await import('./extension/origin-worker.mjs');
    const message = { kind: 'inspected-origin', tabId: 42 };
    assert.equal(handler(message, { ...sender, url: 'chrome-extension://ext/panel.html' }, assert.fail), undefined);
    assert.equal(handler({ ...message, tabId: -1 }, sender, assert.fail), undefined);
    assert.equal(reads, 0);
    const ask = () => new Promise(resolve => assert.equal(handler(message, sender, resolve), true));
    assert.equal(await ask(), origin);
    url = `https://example.test/${secret}`;
    assert.equal(await ask(), null);
    assert.equal(reads, 2);
  } finally { delete globalThis.chrome; }
});

const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
const init = request(1, 'initialize', { protocolVersion: '2025-06-18' });
const call = request(3, 'tools/call', { name: 'read_contract_sample', arguments: {} });
function run(file, messages) {
  const script = fileURLToPath(new URL('./mcp.mjs', import.meta.url));
  const input = messages.map(value => typeof value === 'string' ? value : JSON.stringify(value)).join('\n') + '\n';
  const proc = spawnSync(process.execPath, [script, ...(file ? ['--sample', file] : [])], { input, encoding: 'utf8', timeout: 5000 });
  assert.ifError(proc.error);
  return { ...proc, messages: proc.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) };
}

test('stdio exposes only the configured read-only tool; rejects malformed and alternate inputs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'seekchat-contracts-'));
  try {
    const path = join(dir, 'sample.json');
    const sample = { version: 1, entries: [prepareEntry(har('/api/stardust/list?count=1'), origin).entry] };
    writeFileSync(path, JSON.stringify(sample));
    const proc = run(path, [init, request(undefined, 'notifications/initialized'), request(2, 'tools/list'), call,
      request(4, 'tools/call', { ...call.params, arguments: { path: secret } }), request(5, 'resources/list'), 'x'.repeat(20000), request(6, 'ping')]);
    assert.equal(proc.status, 0, proc.stderr);
    assert.equal(proc.stderr, '');
    assert.equal(proc.stdout.includes(secret), false);
    const [hello, tools, read, alternate, unknown, oversize, ping] = proc.messages;
    assert.equal(hello.result.protocolVersion, '2025-06-18');
    assert.deepEqual(tools.result.tools.map(x => x.name), [call.params.name]);
    assert.deepEqual(JSON.parse(read.result.content[0].text), sample);
    assert.equal(alternate.error.code, -32602);
    assert.equal(unknown.error.code, -32601);
    assert.equal(oversize.error.code, -32700);
    assert.deepEqual(ping.result, {});
    for (const untrusted of [JSON.stringify({ ...sample, [secret]: secret }), `{"${secret}":`, ' '.repeat(MAX_SAMPLE_BYTES + 1)]) {
      writeFileSync(path, untrusted);
      const invalid = run(path, [init, call]);
      assert.equal(invalid.messages[1].result.isError, true);
      assert.equal(invalid.stdout.includes(secret), false);
      assert.equal(invalid.stdout.includes(path), false);
    }
    const folder = join(dir, 'folder.json');
    mkdirSync(folder);
    assert.equal(run(folder, [init, call]).messages[1].result.isError, true);
    writeFileSync(path, JSON.stringify(sample));
    const link = join(dir, 'link.json');
    let linked = false;
    try { symlinkSync(path, link, 'file'); linked = true; } catch (err) { if (err.code !== 'EPERM') throw err; }
    if (linked) assert.equal(run(link, [init, call]).messages[1].result.isError, true);
    assert.equal(run('relative.json', []).status, 2);
    assert.equal(run(null, []).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
