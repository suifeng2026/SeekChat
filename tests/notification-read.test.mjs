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
const pmList = `${path}/message/list?page=`;
const countUrl = `${path}/unread-count`;
const makeRow = (id, viewed = false) => ({ id, viewed, post_id: id, created_at: id, title: String(id), receiver_id: 7 });
const deferred = () => { let resolve, reject; const promise = new Promise((done, fail) => { resolve = done; reject = fail; }); return { promise, resolve, reject }; };
const empty = () => ({ items: [], loaded: false, loading: false });

function harness(savedReads = {}, cold = false) {
  const state = {
    activeChannel: "reply-me", currentUserId: 7, unreadLoaded: !cold, totalMessageUnread: null,
    unreadCounts: { atMe: 0, reply: cold ? 0 : 2, message: 0, sysNotice: 0 },
    notifData: { "at-me": empty(), "reply-me": empty() }, pmList: empty(), sysNoticeList: empty(),
    readNotifs: { ...savedReads },
  };
  const writes = [];
  const paints = [];
  const opened = [];
  const saves = [];
  let reset;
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
  const badge = { dataset: {}, style: {}, removeAttribute(name) { delete this[name]; } };
  const ctx = vm.createContext({
    state, AbortController, LS: { READ_NOTIFS: "readNotifs" }, document: { visibilityState: "visible", createElement: element, querySelectorAll: () => [badge] },
    saveJson: (key, data) => saves.push([key, { ...data }]),
    registerAuthResetHook: (_id, fn) => { reset = fn; },
    formatChineseTime: () => "", parseFlexibleDate: Number, detectCurrentUser() {},
    escHtml: String, isMemberHidden: () => false, openPostInChat: (payload) => opened.push(payload.postId),
    getNodeSeekPostHeaders: () => ({}),
    fetchJsonWithTimeout: (...args) => f.read(...args),
    fetchWithTimeout: async (url, opts) => { writes.push([url, JSON.parse(opts.body)]); return f.write(url, opts); },
  });
  const guard = utils.slice(utils.indexOf("  function createLatestGuard"), utils.indexOf("  function createActionLock"));
  const prune = utils.slice(utils.indexOf("  function pruneTimedCache"), utils.indexOf("  function escHtml"));
  vm.runInContext(guard + prune + channels, ctx);
  ctx.renderLeftNav = () => paints.push([state.notifData["reply-me"].items.map((row) => row.viewed), state.unreadCounts.reply]);
  vm.runInContext(utils.slice(utils.indexOf("  function syncUserCardNotifyBadge"), utils.indexOf("  let _collectionsPromise")), ctx);
  ctx.renderTopicList = ctx.renderListToolbar = () => {};
  ctx.formatSysNoticeHtml = () => ({});
  function renderList() {
    const container = element();
    ctx.renderTopicListInner(container, null, () => {});
    return container.children.filter((row) => row.className?.startsWith("nsc-topic-item"));
  }
  function status(kind = "reply-me") {
    const container = element();
    ctx.appendNotificationStatus(container, kind, state.notifData[kind]?.items);
    return container.children[0];
  }
  function switchAccount(uid) {
    state.currentUserId = uid;
    reset();
  }
  return { ctx, state, f, writes, paints, opened, saves, renderList, status, switchAccount, badge, store: state.notifData["reply-me"] };
}

const ids = (items) => Array.from(items, (it) => it.id);

test("click clears only the local dot, preserves hidden unread and survives a stale list without writes", async () => {
  const { ctx, f, state, store, writes, paints, opened, saves, renderList, status } = harness();
  const oldList = deferred();
  state.unreadCounts.reply = 5;
  let calls = 0;
  f.read = async () => ++calls === 2 ? oldList.promise : { data: [makeRow(1), makeRow(2)] };
  await ctx.fetchNotifications("reply-me", true);
  const listing = ctx.fetchNotifications("reply-me", true);
  renderList()[0].click();
  assert.deepEqual(opened, ["2"]);
  assert.equal(store.items[0].viewed, true);
  assert.equal(store.items[0].serverViewed, false);
  assert.equal(state.unreadCounts.reply, 4);
  oldList.resolve({ data: [makeRow(2), makeRow(1)] });
  await listing;
  assert.deepEqual(ids(store.items), [2, 1]);
  assert.deepEqual(Array.from(paints.at(-1)[0]), [true, false]);
  assert.equal(paints.at(-1)[1], 4);
  assert.match(renderList()[0].innerHTML, />已读<\/span>/);
  assert.doesNotMatch(renderList()[0].innerHTML, /本地已读/);
  assert.equal(ctx.notificationReadBadgeHtml({ viewed: true, localViewed: true }),
    ctx.notificationReadBadgeHtml({ viewed: true, serverViewed: true }));
  assert.doesNotMatch(renderList()[0].innerHTML, /nsc-badge-dot/);
  assert.match(renderList()[1].innerHTML, /nsc-badge-dot/);
  assert.match(status().textContent, /未更改官方读态.*未显示/);
  renderList()[0].click();
  assert.equal(saves.length, 1);
  assert.deepEqual(writes, []);
});

test("mention and reply with the same ID keep independent local state", async () => {
  const { ctx, state, f, store, writes } = harness();
  state.unreadCounts.atMe = 1;
  f.read = async () => ({ data: [makeRow(2)] });
  await ctx.fetchNotifications("reply-me", true);
  await ctx.fetchNotifications("at-me", true);
  const [mention] = state.notifData["at-me"].items;
  ctx.markNotificationViewed("at-me", mention);
  assert.equal(mention.localViewed, true);
  assert.equal(store.items[0].viewed, false);
  assert.equal(state.unreadCounts.atMe, 0);
  assert.equal(state.unreadCounts.reply, 2);
  assert.deepEqual(writes, []);
});

test("explicit local bulk read marks loaded rows only, preserving hidden unread and order", async () => {
  const { ctx, state, store, f, writes, saves, renderList, status } = harness();
  state.unreadCounts.reply = 4;
  f.read = async (url) => url === replyList ? { data: [makeRow(1), makeRow(2)] } : { unreadCount: { reply: 4 } };
  await ctx.fetchNotifications("reply-me");
  renderList();
  ctx.markNotificationViewed("reply-me", 0, true);
  assert.equal(store.items[0].viewed, false);
  ctx.ICONS = { check: "" };
  ctx.createToolbarIconButton = (_icon, _label, click) => ({ click });
  ctx.setToolbarActionBusy = () => {};
  ctx.createNotificationBulkReadButton("reply-me").click();
  assert.match(status().textContent, /未更改官方读态/);
  assert.equal(status().children[0].href, "/notification");
  assert.ok(store.items.every((row) => row.localViewed && row.serverViewed === false));
  assert.deepEqual(ids(store.items), [2, 1]);
  assert.equal(state.unreadCounts.reply, 2);
  assert.deepEqual(writes, []);
  assert.equal(saves.length, 1);
  await ctx.fetchNotifications("reply-me");
  assert.equal(state.unreadCounts.reply, 2);
});

test("official refresh removes a local override without double deducting after count changes", async () => {
  const { ctx, state, store, f, saves, status } = harness();
  let official = false;
  let count = 5;
  f.read = async (url) => url === replyList ? { data: [makeRow(1), makeRow(2, official)] } : { unreadCount: { reply: count } };
  await ctx.fetchNotifications("reply-me");
  ctx.markNotificationViewed("reply-me", store.items[0]);
  assert.equal(state.unreadCounts.reply, 4);
  await ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.reply, 4);
  official = true;
  // A new, unshown unread elsewhere offsets the official read.
  await ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.equal(store.items[0].serverViewed, true);
  assert.equal(store.items[0].localViewed, false);
  assert.equal(state.unreadCounts.reply, 5);
  assert.doesNotMatch(status().textContent, /未更改官方读态/);
  assert.deepEqual(saves.at(-1), ["readNotifs", {}]);
  count = 4;
  await ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.reply, 4);
});

test("a new official count supersedes a stale list without transient double subtraction", async () => {
  const { ctx, state, f, store, paints } = harness();
  let count = 2;
  f.read = async (url) => url === replyList ? { data: [makeRow(1)] } : { unreadCount: { reply: count } };
  await ctx.fetchNotifications("reply-me");
  ctx.markNotificationViewed("reply-me", store.items[0]);
  assert.equal(state.unreadCounts.reply, 1);
  const stale = deferred();
  let first = true;
  f.read = (url) => url === replyList
    ? (first ? (first = false, stale.promise) : Promise.resolve({ data: [makeRow(1, true)] }))
    : Promise.resolve({ unreadCount: { reply: count } });
  const oldListing = ctx.fetchNotifications("reply-me", true);
  count = 1;
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.reply, 1);
  f.read = async (url) => url === replyList ? { data: [makeRow(1, true)] } : { unreadCount: { reply: count } };
  await ctx.fetchNotifications("reply-me");
  stale.resolve({ data: [makeRow(1)] });
  await oldListing;
  assert.equal(store.items[0].serverViewed, true);
  assert.equal(state.unreadCounts.reply, 1);
  assert.ok(paints.every(([, badge]) => badge >= 1));
});

test("unknown official row state clears its dot locally but never deducts the official count", async () => {
  const { ctx, state, f, store, status } = harness();
  const row = makeRow(1);
  delete row.id;
  delete row.viewed;
  f.read = async () => ({ data: [row] });
  await ctx.fetchNotifications("reply-me", true);
  ctx.markNotificationViewed("reply-me", store.items[0]);
  assert.equal(store.items[0].viewed, true);
  assert.equal(store.items[0].serverViewed, null);
  assert.equal(state.unreadCounts.reply, 2);
  assert.match(status().textContent, /未更改官方读态/);
});

test("preserves known unread when list and official count disagree, and a failed poll readback cannot deduct", async () => {
  const { ctx, state, f, store, status } = harness();
  let fail = false;
  f.read = async (url) => {
    if (url !== replyList) return { unreadCount: { reply: fail ? 1 : 2 } };
    if (fail) throw new Error("offline");
    return { data: [makeRow(1), makeRow(2), makeRow(3)] };
  };
  await ctx.fetchNotifications("reply-me");
  ctx.markNotificationViewed("reply-me", store.items[0]);
  assert.equal(state.unreadCounts.reply, 2);
  fail = true;
  await ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.reply, 1);
  assert.match(status().textContent, /offline/);
  fail = false;
  await ctx.fetchNotifications("reply-me");
  assert.doesNotMatch(status().textContent, /offline/);
});

test("scoped local reads persist across account changes; legacy and stale account results are ignored", async () => {
  const stale = deferred();
  const oldCount = deferred();
  const { ctx, state, f, store, saves, switchAccount } = harness({ "reply-me:2:2:0": 1 });
  f.read = async () => ({ data: [makeRow(2)] });
  await ctx.fetchNotifications("reply-me", true);
  const [item] = store.items;
  assert.equal(item.viewed, false);
  ctx.markNotificationViewed("reply-me", item);
  const reopened = harness(saves.at(-1)[1]);
  reopened.f.read = f.read;
  await reopened.ctx.fetchNotifications("reply-me", true);
  assert.equal(reopened.store.items[0].localViewed, true);
  f.read = (url) => url === replyList ? stale.promise : oldCount.promise;
  const listing = ctx.fetchNotifications("reply-me", true);
  const polling = ctx.fetchUnreadCounts();
  switchAccount(8);
  f.read = async (url) => url === replyList ? { data: [makeRow(2)] } : { unreadCount: { reply: 2 } };
  await ctx.fetchNotifications("reply-me");
  ctx.markNotificationViewed("reply-me", item);
  stale.resolve({ data: [makeRow(2, true)] });
  oldCount.resolve({ unreadCount: { reply: 0 } });
  await Promise.all([listing, polling]);
  assert.equal(state.notifData["reply-me"].items[0].viewed, false);
  assert.equal(state.unreadCounts.reply, 2);
  assert.equal(saves.length, 1);
  switchAccount(7);
  await ctx.fetchNotifications("reply-me");
  assert.equal(state.notifData["reply-me"].items[0].localViewed, true);
  assert.equal(state.unreadCounts.reply, 1);
});

test("Hub reuses the chronological source and has no implicit mark-all on render", () => {
  assert.doesNotMatch(profile, /_notifAutoClearTs|sortedNotifs|sortedSys/);
  assert.match(profile, /createNotificationBulkReadButton\(kind\)/);
  assert.match(profile, /notificationReadBadgeHtml\(it\)/);
  assert.match(profile, /appendNotificationStatus\(body, notifKind, st\.items\)/);
});

test("system notice only writes unread requested IDs, preserves unread elsewhere and retries failures", async () => {
  const { ctx, state, f, writes } = harness();
  state.activeChannel = "sys-notice";
  state.totalMessageUnread = 5;
  let read = false;
  const notices = state.sysNoticeList;
  f.read = async (url) => url === sysList ? { msgArray: [makeRow(1, true), makeRow(2, read)] } : { unreadCount: { message: 4 } };
  await ctx.fetchSysNotices(true);
  f.write = async () => ({ ok: true, json: async () => ({ success: false }) });
  await ctx.markSysNoticesRead([2, 1, 2]);
  assert.equal(notices.items[0].unread, true);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 4);
  read = true;
  f.write = async () => ({ ok: true, json: async () => ({ success: true }) });
  await ctx.markSysNoticesRead([2, 1, 2]);
  assert.deepEqual(ids(notices.items), [2, 1]);
  assert.equal(notices.items[0].unread, false);
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 0);
  assert.equal(state.unassignedMessageUnread, 4);
  assert.deepEqual(writes, Array.from({ length: 2 }, () => [`${path}/message/markViewed`, { messages: [2] }]));
});

test("system emoji rules remove capsule decoration in all themes", () => {
  const rules = styles.match(/[^{}\n]*\.nsc-sn-kw-(?:comment|reward)[^{}]*\{[^{}]*\}/g);
  assert.equal(rules.length, 1);
  assert.doesNotMatch(rules[0], /background|padding|border-radius/);
});

test("cold refresh only calibrates scoped positive history, never paints matched history, and exposes new unread", async () => {
  const { ctx, state, f, writes, paints, saves, store } = harness({
    "7|reply-me:1:1:0": { ts: 1 }, "7|reply-me:2:2:0": { ts: 2 },
    "8|at-me:1:1:0": { ts: 1 }, "at-me:1:1:0": { ts: 1 },
  }, true);
  const pending = deferred();
  const calls = [];
  f.read = (url) => {
    calls.push(url);
    return url === countUrl ? { unreadCount: { atMe: 3, reply: 2, message: 0 } } : pending.promise;
  };
  const polling = ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.deepEqual(calls, [countUrl, replyList]);
  assert.equal(state.unreadCounts.reply, 0);
  assert.equal(state.unreadCounts.atMe, 3);
  pending.resolve({ data: [makeRow(1), makeRow(2, true), makeRow(3)] });
  await polling;
  assert.equal(state.unreadCounts.reply, 1);
  assert.equal(store.items.find(({ id }) => id === 1).localViewed, true);
  assert.ok(paints.every(([, count]) => count < 2));
  assert.deepEqual(writes, []);
  assert.deepEqual(saves, []);
});

test("zero official count does not calibrate, and current cold failure shows official until retry", async () => {
  const { ctx, state, f, store } = harness({ "7|reply-me:1:1:0": { ts: 1 } }, true);
  let count = 0, fail = true, reads = 0;
  f.read = (url) => {
    if (url === countUrl) return { unreadCount: { reply: count } };
    reads++;
    if (fail) throw new Error("offline");
    return { data: [makeRow(1)] };
  };
  await ctx.fetchUnreadCounts();
  assert.equal(reads, 0);
  count = 1;
  await ctx.fetchUnreadCounts();
  assert.equal(store.error, "offline");
  assert.equal(state.unreadCounts.reply, 1);
  fail = false;
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.reply, 0);
});

test("5230 and PM count only owned incoming IDs; partial pages leave the rest in the overall badge", async () => {
  const { ctx, state, f, badge, status } = harness({}, true);
  const pm = { ...makeRow(15), sender_id: 22, sender_name: "Seeker" };
  const sys = { ...makeRow(16), sender_id: 5230 };
  const calls = [];
  f.read = (url) => {
    calls.push(url);
    if (url === countUrl) return { unreadCount: { message: 7, reply: 1 } };
    if (url === sysList) return { msgArray: [sys, makeRow(17), pm, { ...sys, id: 18, receiver_id: 99 }] };
    if (url === `${pmList}1`) return { msgArray: [sys, pm, makeRow(19),
      { ...pm, id: 23, viewed: null }, { ...pm, id: 24, sender_id: 7, receiver_id: 22 },
      ...Array.from({ length: 15 }, (_, i) => ({ ...pm, id: 30 + i, receiver_id: 99 }))] };
    if (url === `${pmList}2`) throw new Error("page 2 unavailable");
    throw new Error(`Unexpected ${url}`);
  };
  await ctx.fetchUnreadCounts();
  assert.ok(calls.includes(`${pmList}2`));
  assert.deepEqual(Array.from(state.pmList.unreadMsgIds), [15]);
  assert.deepEqual(Array.from(state.sysNoticeList.unreadMsgIds), [16, 17]);
  assert.deepEqual({ ...state.unreadCounts }, { atMe: 0, reply: 1, message: 1, sysNotice: 2 });
  assert.equal(state.pmList.error, "page 2 unavailable");
  assert.equal(state.unassignedMessageUnread, 4);
  assert.equal(badge.textContent, "8");
  assert.match(badge.title, /4 条.*仅计入用户总角标/);
  assert.match(status("pm").textContent, /page 2 unavailable.*4 条/);
});

test("expired list errors cannot replace a newer calibration or leak across accounts", async () => {
  const { ctx, state, f, switchAccount, saves } = harness({ "7|reply-me:1:1:0": { ts: 1 } }, true);
  const oldReply = deferred(), oldPm = deferred(), oldSys = deferred();
  f.read = (url) => url === countUrl ? { unreadCount: { reply: 1, message: 9 } }
    : url === replyList ? oldReply.promise : url === sysList ? oldSys.promise : oldPm.promise;
  const old = ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  f.read = (url) => url === countUrl ? { unreadCount: { reply: 1, message: 0 } } : { data: [makeRow(1)] };
  await ctx.fetchUnreadCounts();
  oldReply.reject(new Error("expired reply"));
  assert.equal(state.unreadCounts.reply, 0);
  switchAccount(8);
  f.read = (url) => url === countUrl ? { unreadCount: { reply: 2, message: 3 } }
    : { msgArray: url === sysList ? [{ ...makeRow(4), receiver_id: 8, sender_id: 5230 }] : [] };
  await ctx.fetchUnreadCounts();
  oldPm.reject(new Error("expired PM"));
  oldSys.resolve({ msgArray: [{ ...makeRow(1), sender_id: 5230 }] });
  await old;
  assert.equal(state.notifData["reply-me"].error, null);
  assert.equal(state.pmList.error, null);
  assert.deepEqual(ids(state.sysNoticeList.items), [4]);
  assert.equal(state.unreadCounts.reply, 2);
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 2);
  assert.deepEqual(saves, []);
});

test("PM bulk writes only verified IDs and requires explicit readback, never an all=true fallback", async () => {
  const { ctx, state, f, writes, status } = harness({}, true);
  let response = "unread";
  const incoming = { ...makeRow(1), sender_id: 22 };
  f.read = (url) => {
    if (url === countUrl) return { unreadCount: { message: response === "read" ? 4 : 5 } };
    if (url === sysList) return { msgArray: [{ ...makeRow(2), sender_id: 5230 }] };
    return { msgArray: response === "missing" ? [] : [{ ...incoming, viewed: response === "read" }, { ...makeRow(2), sender_id: 5230 }] };
  };
  await ctx.fetchUnreadCounts();
  f.write = async () => ({ ok: false, json: async () => ({ success: false }) });
  await ctx.markAllPmRead();
  assert.match(status("pm").textContent, /失败/);
  f.write = async () => ({ ok: true, json: async () => ({ success: true }) });
  for (response of ["unread", "missing"]) {
    await ctx.markAllPmRead();
    assert.equal(state.pmList.items[0].unread, true);
    assert.match(status("pm").textContent, /未确认已读/);
  }
  response = "read";
  await ctx.markAllPmRead();
  assert.equal(state.pmList.items[0].unread, false);
  assert.doesNotMatch(status("pm").textContent, /失败|未确认/);
  assert.equal(state.totalMessageUnread, 4);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 3);
  await ctx.markAllPmRead();
  assert.deepEqual(writes, Array.from({ length: 4 }, () => [`${path}/message/markViewed`, { messages: [1] }]));
});

test("notification status renders compactly at the bottom of PM/sys-notice lists and errors stay scoped", () => {
  const { ctx, state } = harness({}, true);
  state.activeChannel = "pm";
  state.unassignedMessageUnread = 126;
  state.pmList.items = [{ uid: "22", name: "User", content: "hi", unread: true, ts: 1 }];
  const host = { children: [], appendChild(c) { this.children.push(c); }, querySelector() { return null; } };
  ctx.renderTopicListInner(host, null, () => {});
  assert.equal(host.children.length, 2);
  assert.equal(host.children[0].className.includes("nsc-topic-item"), true);
  assert.equal(host.children[1].className, "nsc-notification-status");
  assert.match(host.children[1].textContent, /126 条/);

  state.activeChannel = "at-me";
  state.notifData["at-me"].error = "timeout";
  state.notifData["at-me"].items = [];
  const errHost = { children: [], appendChild(c) { this.children.push(c); }, querySelector() { return null; } };
  ctx.renderTopicListInner(errHost, null, () => {});
  assert.equal(errHost.children.length, 1);
  assert.equal(errHost.children[0].className, "nsc-notification-status");
  assert.match(errHost.children[0].textContent, /timeout/);
  assert.doesNotMatch(errHost.children[0].textContent, /126 条/);
});
