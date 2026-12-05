import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const channels = readFileSync(new URL("../src/06-channels-messages.js", import.meta.url), "utf8");
const utils = readFileSync(new URL("../src/02-utils-api.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/03-styles.js", import.meta.url), "utf8");
const profile = readFileSync(new URL("../src/08-profile-right.js", import.meta.url), "utf8");
const path = "/api/notification";
const replyList = `${path}/reply-to-me/list`;
const sysList = `${path}/message/with/5230`;
const makeRow = (id, viewed = false) => ({ id, viewed, post_id: id, created_at: id, title: String(id), receiver_id: 7 });
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
const empty = () => ({ items: [], loaded: false, loading: false });

function harness() {
  const state = {
    activeChannel: "reply-me", currentUserId: 7, unreadLoaded: true, totalMessageUnread: 0,
    unreadCounts: { atMe: 0, reply: 2, message: 0, sysNotice: 0 },
    notifData: { "at-me": empty(), "reply-me": empty() }, pmList: empty(), sysNoticeList: empty(),
  };
  const writes = [];
  const paints = [];
  const opened = [];
  const f = {
    read: async () => { throw new Error("Unexpected read"); },
    write: async () => ({ ok: true, json: async () => ({ success: true }) }),
  };
  function element() {
    return {
      children: [], appendChild(child) { this.children.push(child); },
      setAttribute() {}, querySelector: () => ({}),
      addEventListener(event, fn) { this[event] = fn; },
    };
  }
  const ctx = vm.createContext({
    state, AbortController, LS: {}, document: { visibilityState: "visible", createElement: element },
    formatChineseTime: () => "", parseFlexibleDate: Number, detectCurrentUser() {},
    escHtml: String, isMemberHidden: () => false, openPostInChat: (payload) => opened.push(payload.postId),
    getNodeSeekPostHeaders: () => ({}),
    fetchJsonWithTimeout: (...args) => f.read(...args),
    fetchWithTimeout: async (url, opts) => { writes.push([url, JSON.parse(opts.body)]); return f.write(url, opts); },
  });
  const guard = utils.slice(utils.indexOf("  function createLatestGuard"), utils.indexOf("  function createActionLock"));
  vm.runInContext(guard + channels, ctx);
  ctx.renderLeftNav = () => paints.push([state.notifData["reply-me"].items.map((row) => row.viewed), state.unreadCounts.reply]);
  ctx.syncUserCardNotifyBadge = ctx.renderTopicList = ctx.renderListToolbar = () => {};
  ctx.formatSysNoticeHtml = () => ({});
  function renderList() {
    const container = element();
    ctx.renderTopicListInner(container, null, () => {});
    return container.children.filter((row) => row.className?.startsWith("nsc-topic-item"));
  }
  return { ctx, state, f, writes, paints, opened, renderList, store: state.notifData["reply-me"] };
}

const ids = (items) => Array.from(items, (it) => it.id);

test("click keeps position and commits row with its badge; stale list and poll cannot undo it", async () => {
  const { ctx, f, state, store, writes, paints, opened, renderList } = harness();
  const oldPoll = deferred();
  const oldList = deferred();
  const write = deferred();
  let readCount = 0;
  let listCount = 0;
  f.read = async (url) => {
    if (url === replyList) {
      listCount++;
      if (listCount === 2) return oldList.promise;
      return { data: [makeRow(1), makeRow(2, listCount > 2)] };
    }
    assert.equal(url, `${path}/unread-count`);
    return ++readCount === 1 ? oldPoll.promise : { unreadCount: { reply: 1 } };
  };
  f.write = () => write.promise;
  await ctx.fetchNotifications("reply-me", true);
  const polling = ctx.fetchUnreadCounts();
  const listing = ctx.fetchNotifications("reply-me", true);
  renderList()[0].click();
  const marking = store.marking;
  assert.deepEqual(opened, ["2"]);
  assert.equal(store.items[0].viewed, false);
  write.resolve({ ok: true, json: async () => ({ success: true }) });
  await marking;
  oldList.resolve({ data: [makeRow(2), makeRow(1)] });
  oldPoll.resolve({ unreadCount: { reply: 2 } });
  await Promise.all([polling, listing]);
  assert.deepEqual(writes, [[`${path}/reply-to-me/markViewed`, { replyToMe: [2] }]]);
  assert.deepEqual(ids(store.items), [2, 1]);
  assert.equal(store.items[0].viewed, true);
  assert.equal(state.unreadCounts.reply, 1);
  assert.deepEqual(Array.from(paints.at(-1)[0]), [true, false]);
  assert.equal(paints.at(-1)[1], 1);
  assert.match(renderList()[0].className, /is-read/);
  assert.doesNotMatch(renderList()[1].className, /is-read/);
});

test("hidden unread is preserved; a list that looks read cannot trigger all=true", async () => {
  const { ctx, state, store, f, writes, renderList } = harness();
  state.unreadCounts.reply = 4;
  f.read = async (url) => url === replyList ? { data: [makeRow(1, true)] } : { unreadCount: {} };
  await ctx.fetchNotifications("reply-me");
  assert.ok(store.items.every((it) => it.viewed));
  assert.equal(state.unreadCounts.reply, 4);
  renderList();
  await ctx.markNotificationViewed("reply-me", 0, true); // legacy render caller is inert
  assert.deepEqual(writes, []);
  await ctx.markAllNotificationsViewed("reply-me");
  assert.deepEqual(writes, [[`${path}/reply-to-me/markViewed?all=true`, {}]]);
  assert.equal(state.unreadCounts.reply, 4);
  assert.match(store.markError, /未确认/);
});

test("concurrent clicks on distinct notifications are applied, never upgraded to all", async () => {
  const { ctx, f, store, writes } = harness();
  const first = deferred();
  const read = new Set();
  f.read = async (url) => url === replyList
    ? { data: [makeRow(1, read.has(1)), makeRow(2, read.has(2))] }
    : { unreadCount: { reply: 2 - read.size } };
  f.write = async (_url, opts) => {
    const [id] = JSON.parse(opts.body).replyToMe;
    if (id === 2) await first.promise;
    read.add(id);
    return { ok: true, json: async () => ({ success: true }) };
  };
  await ctx.fetchNotifications("reply-me", true);
  const [a, b] = store.items;
  const pending = [ctx.markNotificationViewed("reply-me", a), ctx.markNotificationViewed("reply-me", b)];
  first.resolve();
  await Promise.all(pending);
  assert.deepEqual(writes, [2, 1].map((id) => [`${path}/reply-to-me/markViewed`, { replyToMe: [id] }]));
  assert.ok(store.items.every((row) => row.viewed));
});

test("Hub reuses the chronological source and has no implicit mark-all on render", () => {
  assert.doesNotMatch(profile, /_notifAutoClearTs|sortedNotifs|sortedSys/);
  assert.match(profile, /addEventListener\("click", \(\) => markAllNotificationsViewed\(state\.hubNotifSub\)\)/);
  assert.match(profile, /appendNotificationStatus\(body, notifKind, st\.items\)/);
});

test("HTTP failure and a successful HTTP no-op both leave a single row retryable", async () => {
  const { ctx, state, store, f, writes } = harness();
  let read = false;
  f.read = async (url) => url === replyList ? { data: [makeRow(1, read)] } : { unreadCount: { reply: 1 } };
  await ctx.fetchNotifications("reply-me", true);
  const item = store.items[0];
  f.write = async () => ({ ok: false, json: async () => null });
  await ctx.markNotificationViewed("reply-me", item);
  assert.equal(item.viewed, false);
  assert.match(store.markError, /重试/);
  assert.equal(state.unreadCounts.reply, 2);
  f.write = async () => ({ ok: true, json: async () => ({ success: true }) });
  await ctx.markNotificationViewed("reply-me", item);
  assert.match(store.markError, /未确认/);
  assert.equal(item.viewed, false);
  read = true;
  await ctx.markNotificationViewed("reply-me", item);
  assert.equal(item.viewed, true);
  assert.equal(store.markError, "");
  assert.equal(state.unreadCounts.reply, 1);
  assert.equal(writes.length, 3);
  assert.ok(writes.every(([url]) => !url.includes("all=true")));
});

test("system notice only writes unread requested IDs, preserves unread elsewhere and retries failures", async () => {
  const { ctx, state, f, writes } = harness();
  state.activeChannel = "sys-notice";
  state.pmList = { ...empty(), loaded: true, unreadMsgIds: [34] };
  state.totalMessageUnread = 5;
  let read = false;
  const notices = state.sysNoticeList;
  f.read = async (url) => url === sysList ? { msgArray: [makeRow(1, true), makeRow(2, read)] } : { unreadCount: { message: 4 } };
  await ctx.fetchSysNotices(true);
  f.write = async () => ({ ok: true, json: async () => ({ success: false }) });
  await ctx.markSysNoticesRead([2, 1, 2]);
  assert.equal(notices.items[0].unread, true);
  assert.equal(state.unreadCounts.sysNotice, 4);
  read = true;
  f.write = async () => ({ ok: true, json: async () => ({ success: true }) });
  await ctx.markSysNoticesRead([2, 1, 2]);
  assert.deepEqual(ids(notices.items), [2, 1]);
  assert.equal(notices.items[0].unread, false);
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 3);
  assert.deepEqual(writes, Array.from({ length: 2 }, () => [`${path}/message/markViewed`, { messages: [2] }]));
});

test("system emoji rules remove capsule decoration in all themes", () => {
  const rules = styles.match(/[^{}\n]*\.nsc-sn-kw-(?:comment|reward)[^{}]*\{[^{}]*\}/g);
  assert.equal(rules.length, 1);
  assert.doesNotMatch(rules[0], /background|padding|border-radius/);
});
