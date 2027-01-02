import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const config = readCoreModule("01-config-icons");
const utils = readCoreModule("02-utils-api");
const styles = readCoreModule("03-styles");
const shell = readCoreModule("05-shell-composer");
const channels = readCoreModule("06-channels-messages");
const profile = readCoreModule("08-profile-right");

const path = "/api/notification";
const atList = `${path}/at-me/list`;
const replyList = `${path}/reply-to-me/list`;
const sysList = `${path}/message/with/5230`;
const pmList = `${path}/message/list?page=`;
const countUrl = `${path}/unread-count`;
const makeRow = (id, viewed = false, extra = {}) => ({
  id, viewed, post_id: id, created_at: id, title: String(id), receiver_id: 7, ...extra,
});
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
};
const empty = () => ({ items: [], loaded: false, loading: false, unreadMsgIds: [] });

function harness(savedReads = {}, cold = false) {
  const CHANNELS = [
    { id: "home", name: "首页", group: "browse", path: "/" },
    { id: "at-me", name: "@我", group: "msg" },
    { id: "reply-me", name: "回复", group: "msg" },
    { id: "pm", name: "私信", group: "msg" },
    { id: "sys-notice", name: "系统", group: "msg" },
  ];
  const state = {
    activeChannel: "reply-me",
    currentUserId: 7,
    unreadLoaded: !cold,
    totalMessageUnread: null,
    unreadCounts: { atMe: 0, reply: cold ? 0 : 2, message: 0, sysNotice: 0 },
    notifData: { "at-me": empty(), "reply-me": empty() },
    pmList: empty(),
    sysNoticeList: empty(),
    readNotifs: { ...savedReads },
    channelData: {},
    searchSession: { active: false },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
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
  const domById = new Map();
  function element(tag = "div") {
    const attrs = new Map();
    const classes = new Set();
    const qCache = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      children: [],
      dataset: {},
      style: {},
      className: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      appendChild(child) { this.children.push(child); return child; },
      append(...children) { this.children.push(...children); },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
      contains(child) { return el === child || el.children.some((c) => c?.contains?.(child)); },
      querySelector(sel) {
        if (!qCache.has(sel)) qCache.set(sel, {});
        return qCache.get(sel);
      },
      querySelectorAll: () => [],
      addEventListener(event, fn) { this[event] = fn; },
    };
    return el;
  }
  const navEl = element("div");
  domById.set("nsc-pane-nav", navEl);
  const badge = { dataset: {}, style: {}, removeAttribute(name) { delete this[name]; } };
  const ctx = vm.createContext({
    state,
    CHANNELS,
    AbortController,
    LS: { READ_NOTIFS: "readNotifs", SYS_NOTICE_FILTER: "sysFilter" },
    ICONS: { check: "<chk/>", refresh: "<ref/>", layers: "<l/>", doorOut: "<d/>", close: "<x/>" },
    document: {
      visibilityState: "visible",
      body: { classList: { contains: () => true } },
      createElement: element,
      getElementById: (id) => domById.get(id) || null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === ".user-card .notify-count" ? [badge] : []),
    },
    window: { addEventListener() {} },
    getOrderedChannels: () => CHANNELS,
    getChannelUnreadCount: () => 0,
    sanitizeNavIconHtml: (h) => h,
    saveJson: (key, data) => saves.push([key, { ...data }]),
    safeSetLs() {},
    registerAuthResetHook: (_id, fn) => { reset = fn; },
    registerBubbleEnhancer() {},
    formatChineseTime: () => "",
    parseFlexibleDate: Number,
    detectCurrentUser() {},
    escHtml: String,
    isMemberHidden: () => false,
    openPostInChat: (payload) => opened.push(payload.postId),
    getNodeSeekPostHeaders: () => ({ "Content-Type": "application/json", "csrf-token": "tok-1" }),
    fetchJsonWithTimeout: (...args) => f.read(...args),
    fetchWithTimeout: async (url, opts) => {
      writes.push({
        url,
        method: opts?.method,
        credentials: opts?.credentials,
        headers: opts?.headers,
        body: opts?.body ? JSON.parse(opts.body) : null,
      });
      return f.write(url, opts);
    },
  });
  const guard = utils.slice(utils.indexOf("  function createLatestGuard"), utils.indexOf("  async function fetchWithTimeout"));
  const prune = utils.slice(utils.indexOf("  function pruneTimedCache"), utils.indexOf("  function escHtml"));
  vm.runInContext(guard + prune + channels, ctx);
  const origRenderLeftNav = ctx.renderLeftNav;
  ctx.renderLeftNav = (...args) => {
    paints.push([state.notifData["reply-me"].items.map((row) => row.viewed), state.unreadCounts.reply]);
    return origRenderLeftNav(...args);
  };
  assert.equal(typeof ctx.syncNotificationUserBadge, "function");
  assert.doesNotMatch(utils, /\bfunction\s+syncUserCardNotifyBadge\b/);
  ctx.renderTopicList = ctx.renderListToolbar = ctx.syncListSearchHeaderUi = ctx.renderSearchHistoryBar = () => {};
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
  return {
    ctx, state, f, writes, paints, opened, saves, navEl, renderList, status, switchAccount,
    badge, store: state.notifData["reply-me"],
  };
}

function hubHarness(savedReads = {}) {
  const doc = {
    activeElement: null,
    visibilityState: "visible",
    body: { classList: { contains: () => true }, appendChild() {} },
  };
  function node(tag = "div") {
    let html = "";
    const attrs = new Map();
    const classes = new Set();
    const el = {
      tagName: String(tag).toUpperCase(),
      dataset: {},
      children: [],
      style: {},
      className: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
      addEventListener(event, fn) { this[event] = fn; },
      appendChild(child) { this.children.push(child); return child; },
      append(...children) { this.children.push(...children); },
      contains(child) { return el === child || el.children.some((c) => c?.contains?.(child)); },
      focus() { doc.activeElement = el; },
      get innerHTML() { return html; },
      set innerHTML(value) {
        if (el.contains(doc.activeElement)) doc.activeElement = null;
        el.children = [];
        html = value;
      },
      querySelector(sel) {
        if (sel === ".nsc-hub-tab-cnt") return el._cntEl || null;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === "[data-htab]") return el._tabBtns || [];
        if (sel === "[data-toolbar-action]") {
          return el.children.flatMap((ch) => [
            ...(ch.dataset?.toolbarAction ? [ch] : []),
            ...(ch.querySelectorAll ? ch.querySelectorAll(sel) : []),
          ]);
        }
        return [];
      },
    };
    return el;
  }
  const subbar = node(), body = node(), nativeLink = node(), tabsHost = node(), modal = node();
  const tabBtns = ["notif", "posts", "comments", "collections", "credit", "stardust", "fans", "attendance", "progress", "setting"].map((id) => {
    const b = node("button");
    b.dataset.htab = id;
    b._cntEl = node("span");
    return b;
  });
  tabsHost._tabBtns = tabBtns;
  Object.assign(modal.dataset, { nscShellInit: "1", nscTabSig: tabBtns.map((b) => b.dataset.htab).join(",") });
  modal.querySelector = (sel) => ({
    "#nsc-hub-body": body,
    "#nsc-hub-subbar": subbar,
    "#nsc-hub-native-link": nativeLink,
    "#nsc-hub-tabs": tabsHost,
  })[sel] || null;
  modal.querySelectorAll = (sel) => (sel === "[data-htab]" ? tabBtns : []);
  body.querySelector = () => null;
  const bd = node();
  bd.querySelector = () => modal;
  doc.createElement = node;
  doc.getElementById = (id) => id === "nsc-hub-backdrop" ? bd : null;
  const userCardBadge = { dataset: {}, style: {}, removeAttribute(n) { delete this[n]; } };
  doc.querySelectorAll = (sel) => (sel === ".user-card .notify-count" ? [userCardBadge] : []);
  const store = () => ({ items: [], loaded: false, loading: false, marking: false, unreadMsgIds: [] });
  const state = {
    currentUserId: 7,
    activeChannel: "reply-me",
    hubTab: "notif",
    hubNotifSub: "reply-me",
    totalMessageUnread: null,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    notifData: { "reply-me": store(), "at-me": store() },
    pmList: store(),
    sysNoticeList: store(),
    sysNoticeFilter: "all",
    readNotifs: { ...savedReads },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
    channelData: {},
    searchSession: { active: false },
  };
  const ctx = vm.createContext({
    state,
    document: doc,
    window: { addEventListener() {} },
    LS: { READ_NOTIFS: "readNotifs", SYS_NOTICE_FILTER: "sysFilter" },
    AbortController,
    registerBubbleEnhancer() {},
    registerAuthResetHook() {},
    detectCurrentUser() {},
    createLatestGuard: () => ({ next: () => ({ seq: 1, signal: new AbortController().signal }), isCurrent: () => true, abort() {} }),
    createKeyedInFlight: () => ({}),
    createActionLock: () => ({}),
    pruneTimedCache() {},
    saveJson() {},
    safeSetLs() {},
    formatChineseTime: () => "",
    parseFlexibleDate: Number,
    isMemberHidden: () => false,
    getNodeSeekPostHeaders: () => ({ "Content-Type": "application/json" }),
    fetchJsonWithTimeout: async () => ({}),
    fetchWithTimeout: async () => ({ ok: true, json: async () => ({ success: true }) }),
  });
  const icons = config.slice(config.indexOf("  const svgIcon ="), config.indexOf("  const STICKER_GROUPS"));
  const escape = utils.match(/  function escHtml\(str\) \{[\s\S]*?\n  \}/)[0];
  vm.runInContext(icons + escape + shell + channels + profile, ctx);
  assert.equal(typeof ctx.syncNotificationUserBadge, "function");
  ctx.getListSearchSession = () => null;
  ctx.clearSpaceTimeScope = () => {};
  ctx.appendNotificationStatus = () => {};
  ctx.renderUserHubIfOpen = ctx.renderUserHub;
  ctx.renderLeftNav = () => {};
  ctx.renderListToolbar = () => {};
  ctx.renderTopicList = () => {};
  return { ctx, state, doc, subbar, body, tabBtns, userCardBadge };
}

const ids = (items) => Array.from(items, (it) => it.id);

test("message channel clicks in left nav, switchChannel, and Hub force refresh even when already loaded", () => {
  const { ctx, state, navEl } = harness();
  for (const kind of ["at-me", "reply-me"]) state.notifData[kind].loaded = true;
  state.pmList.loaded = true;
  state.sysNoticeList.loaded = true;

  const switchCalls = [];
  const origSwitch = ctx.switchChannel;
  ctx.switchChannel = (chId, forceRefresh) => {
    switchCalls.push([chId, forceRefresh]);
  };
  ctx.renderLeftNav();
  for (const btn of navEl.children.filter((el) => el.tagName === "BUTTON")) btn.click();
  assert.deepEqual(switchCalls, [
    ["home", false],
    ["at-me", true],
    ["reply-me", true],
    ["pm", true],
    ["sys-notice", true],
  ]);

  ctx.switchChannel = origSwitch;
  const fetches = [];
  ctx.fetchUnreadCounts = () => fetches.push("counts");
  ctx.fetchNotifications = (kind) => fetches.push(`notif:${kind}`);
  ctx.fetchPmList = () => fetches.push("pm");
  ctx.fetchSysNotices = () => fetches.push("sys");

  for (const ch of ["at-me", "reply-me", "pm", "sys-notice"]) {
    fetches.length = 0;
    ctx.switchChannel(ch, true);
    assert.ok(
      fetches.includes(`notif:${ch}`) || (fetches.includes("counts") && (fetches.includes("pm") || fetches.includes("sys"))),
      `expected forced switchChannel("${ch}", true) to refresh, got ${JSON.stringify(fetches)}`,
    );
  }

  // Hub notification sub-tabs and openUserHubModal("notif") also force refresh when loaded
  const hub = hubHarness();
  for (const kind of ["at-me", "reply-me"]) hub.state.notifData[kind].loaded = true;
  hub.state.pmList.loaded = true;
  hub.state.sysNoticeList.loaded = true;
  const hubFetches = [];
  hub.ctx.fetchUnreadCounts = () => hubFetches.push("counts");
  hub.ctx.fetchNotifications = (kind) => hubFetches.push(`notif:${kind}`);
  hub.ctx.fetchPmList = () => hubFetches.push("pm");
  hub.ctx.fetchSysNotices = () => hubFetches.push("sys");

  hub.ctx.openUserHubModal("notif");
  assert.ok(hubFetches.includes("counts"), "openUserHubModal('notif') must call fetchUnreadCounts");
  assert.ok(
    hubFetches.some((x) => x.startsWith("notif:") || x === "pm" || x === "sys"),
    "openUserHubModal('notif') must force category refresh even when loaded",
  );

  hub.ctx.renderUserHub();
  for (const sub of ["at-me", "reply-me", "pm", "sys-notice"]) {
    hubFetches.length = 0;
    const btn = hub.subbar.querySelectorAll("[data-toolbar-action]").find((b) => b.dataset.toolbarAction === `tab-${sub}`);
    assert.ok(btn, `missing hub subtab ${sub}`);
    btn.click();
    assert.ok(hubFetches.includes("counts"), `hub subtab ${sub} must call fetchUnreadCounts`);
    const expectedCat = sub === "pm" ? "pm" : sub === "sys-notice" ? "sys" : `notif:${sub}`;
    assert.ok(hubFetches.includes(expectedCat), `hub subtab ${sub} must force refresh ${expectedCat}`);
  }
});

test("clicking an unread @me or reply-me row calls official markViewed, reads back, prunes readNotifs, and handles failures", async () => {
  const { ctx, f, state, writes, saves, opened, renderList } = harness({
    "7|reply-me:2:2:0": { ts: 1 },
    "7|at-me:9:9:0": { ts: 1 },
  });
  let replyServerViewed = false;
  let atServerViewed = false;
  let replyCount = 2;
  let atCount = 1;
  f.read = async (url) => {
    if (url === countUrl) return { unreadCount: { reply: replyCount, atMe: atCount, message: 0 } };
    if (url === replyList) return { data: [makeRow(2, replyServerViewed), makeRow(1, false)] };
    if (url === atList) return { data: [makeRow(9, atServerViewed)] };
    throw new Error(`Unexpected ${url}`);
  };

  await ctx.fetchNotifications("reply-me", true);
  await ctx.fetchNotifications("at-me", true);

  // Failure preserves unread state and does NOT fake success
  f.write = async () => ({ ok: false, json: async () => ({ success: false }) });
  await ctx.markNotificationViewed("reply-me", state.notifData["reply-me"].items[0]);
  assert.equal(state.notifData["reply-me"].items[0].viewed, false);
  assert.equal(state.notifData["reply-me"].items[0].serverViewed, false);
  assert.equal(state.unreadCounts.reply, 2);
  assert.ok(state.notifData["reply-me"].markError);

  // Success on reply-me row click
  f.write = async (url) => {
    if (url.includes("reply-to-me")) { replyServerViewed = true; replyCount = 1; }
    if (url.includes("at-me")) { atServerViewed = true; atCount = 0; }
    return { ok: true, json: async () => ({ success: true }) };
  };
  await ctx.markNotificationViewed("reply-me", state.notifData["reply-me"].items[0]);
  assert.equal(writes.at(-1).url, `${path}/reply-to-me/markViewed`);
  assert.equal(writes.at(-1).credentials, "include");
  assert.equal(writes.at(-1).headers["csrf-token"], "tok-1");
  assert.deepEqual(writes.at(-1).body, { replys: [2] });
  assert.equal(state.unreadCounts.reply, 1);
  assert.equal(state.notifData["reply-me"].items.find((r) => r.id === 2).serverViewed, true);
  assert.equal(state.readNotifs["7|reply-me:2:2:0"], undefined);
  assert.ok(saves.some(([k, v]) => k === "readNotifs" && !("7|reply-me:2:2:0" in v)));

  // Row click in list invokes openPostInChat
  renderList()[0].click();
  assert.ok(opened.length >= 1);

  // Success on at-me row
  await ctx.markNotificationViewed("at-me", state.notifData["at-me"].items[0]);
  assert.equal(writes.at(-1).url, `${path}/at-me/markViewed`);
  assert.deepEqual(writes.at(-1).body, { atMe: [9] });
  assert.equal(state.unreadCounts.atMe, 0);
  assert.equal(state.readNotifs["7|at-me:9:9:0"], undefined);
});

test("category bulk-read uses ?all=true, triggers dual readback on message?all=true, and keeps unread on error", async () => {
  const { ctx, state, f, writes } = harness();
  assert.equal(typeof ctx.markCategoryNotificationsRead, "function");

  let replyAllRead = false;
  let atAllRead = false;
  let msgAllRead = false;
  f.read = async (url) => {
    if (url === countUrl) {
      return {
        unreadCount: {
          reply: replyAllRead ? 0 : 2,
          atMe: atAllRead ? 0 : 1,
          message: msgAllRead ? 0 : 2,
        },
      };
    }
    if (url === replyList) return { data: [makeRow(1, replyAllRead), makeRow(2, replyAllRead)] };
    if (url === atList) return { data: [makeRow(5, atAllRead)] };
    if (url === sysList) return { msgArray: [{ ...makeRow(20, msgAllRead), sender_id: 5230 }] };
    if (url.startsWith(pmList)) return { msgArray: [{ ...makeRow(10, msgAllRead), sender_id: 22 }] };
    throw new Error(`Unexpected ${url}`);
  };
  await ctx.fetchNotifications("reply-me", true);
  await ctx.fetchNotifications("at-me", true);
  await ctx.fetchUnreadCounts();

  // Error preserves unread state
  f.write = async () => ({ ok: false, json: async () => ({ success: false }) });
  await ctx.markCategoryNotificationsRead("reply-me", "all");
  assert.equal(state.notifData["reply-me"].items.every((r) => !r.viewed), true);
  assert.ok(state.notifData["reply-me"].markError);

  // reply-me ?all=true
  writes.length = 0;
  f.write = async () => { replyAllRead = true; return { ok: true, json: async () => ({ success: true }) }; };
  await ctx.markCategoryNotificationsRead("reply-me", "all");
  assert.equal(writes[0].url, `${path}/reply-to-me/markViewed?all=true`);
  assert.equal(writes[0].body, null);
  assert.equal(state.unreadCounts.reply, 0);
  assert.equal(state.notifData["reply-me"].items.every((r) => r.viewed && r.serverViewed), true);

  // at-me ?all=true
  writes.length = 0;
  f.write = async () => { atAllRead = true; return { ok: true, json: async () => ({ success: true }) }; };
  await ctx.markCategoryNotificationsRead("at-me", "all");
  assert.equal(writes[0].url, `${path}/at-me/markViewed?all=true`);
  assert.equal(writes[0].body, null);
  assert.equal(state.unreadCounts.atMe, 0);

  // message ?all=true from pm triggers dual readback (fetchPmList + fetchSysNotices + fetchUnreadCounts)
  writes.length = 0;
  const readUrls = [];
  const origRead = f.read;
  f.read = async (url, ...rest) => {
    readUrls.push(url);
    return origRead(url, ...rest);
  };
  f.write = async () => { msgAllRead = true; return { ok: true, json: async () => ({ success: true }) }; };
  await ctx.markCategoryNotificationsRead("pm", "all");
  assert.equal(writes[0].url, `${path}/message/markViewed?all=true`);
  assert.equal(writes[0].body, null);
  assert.ok(readUrls.some((u) => u.startsWith(pmList)), "expected PM readback");
  assert.ok(readUrls.includes(sysList), "expected sys-notice dual readback");
  assert.ok(readUrls.includes(countUrl), "expected unread-count readback");
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 0);
  assert.equal(state.pmList.items[0].unread, false);
  assert.equal(state.sysNoticeList.items[0].unread, false);
});

test("sortNotificationRows permanently sorts unread first across all notification categories (with ignoreAnchors chronological read view) and renders sorted in list & Hub", () => {
  const { ctx, state, renderList } = harness();
  assert.equal(typeof ctx.sortNotificationRows, "function");

  const notifRows = [
    { id: 10, ts: 300, viewed: true, title: "read-newest", author: "A" },
    { id: 8, ts: 100, viewed: false, title: "unread-oldest", author: "B" },
    { id: 9, ts: 200, viewed: false, title: "unread-newer", author: "C" },
  ];
  assert.deepEqual(ids(ctx.sortNotificationRows(notifRows, "reply-me")), [9, 8, 10]);
  assert.deepEqual(ids(ctx.sortNotificationRows(notifRows, "at-me")), [9, 8, 10]);

  const pmRows = [
    { uid: "1", id: 1, ts: 500, unread: false },
    { uid: "2", id: 2, ts: 100, unread: true },
  ];
  assert.deepEqual(ctx.sortNotificationRows(pmRows, "pm").map((r) => r.uid), ["2", "1"]);

  const sysRows = [
    { id: 30, ts: 400, unread: false },
    { id: 31, ts: 150, unread: true },
  ];
  assert.deepEqual(ids(ctx.sortNotificationRows(sysRows, "sys-notice")), [31, 30]);

  // Read-only rows (all viewed) sort strictly newest-first even with ignoreAnchors
  const readOnlyRows = [
    { id: 10, ts: 300, viewed: true, title: "read-newest", author: "A" },
    { id: 11, ts: 500, viewed: true, title: "read-latest", author: "B" },
  ];
  assert.deepEqual(ids(ctx.sortNotificationRows(readOnlyRows, "reply-me", { ignoreAnchors: true })), [11, 10]);

  state.activeChannel = "reply-me";
  state.notifData["reply-me"].items = notifRows;
  const renderedTitles = renderList().map((el) => el.querySelector(".nsc-topic-title").textContent);
  assert.deepEqual(renderedTitles, ["unread-newer", "unread-oldest", "read-newest"]);

  // Hub reuses sortNotificationRows across notification views
  assert.match(profile, /sortNotificationRows/);
});

test("loadMessageRows scans beyond 5 pages up to 20, fetchUnreadCounts avoids transient unassigned flash, and user-card/Hub badges match", async () => {
  const { ctx, state, f, badge, status } = harness({}, true);
  state.totalMessageUnread = 1;
  const calls = [];
  f.read = async (url) => {
    calls.push(url);
    if (!url.startsWith(pmList)) throw new Error(`Unexpected ${url}`);
    const page = Number(url.slice(pmList.length));
    if (page === 7) {
      return {
        msgArray: [
          { ...makeRow(701, false), sender_id: 22 },
          ...Array.from({ length: 19 }, (_, i) => ({ ...makeRow(702 + i, true), sender_id: 22 })),
        ],
      };
    }
    return {
      msgArray: Array.from({ length: 20 }, (_, i) => ({ ...makeRow(page * 100 + i, true), sender_id: 22 })),
    };
  };
  const loaded = await ctx.loadMessageRows(null, 7);
  assert.equal(calls.filter((u) => u.startsWith(pmList)).length, 7);
  assert.ok(!calls.includes(`${pmList}8`), "must stop early once totalMessageUnread unread IDs are found");
  assert.ok(loaded.rows.some(({ row }) => row.id === 701));

  // fetchUnreadCounts must not flash transient unassignedMessageUnread before PM + sysNotice settle
  const sysDef = deferred();
  const pmDef = deferred();
  f.read = (url) => {
    if (url === countUrl) return Promise.resolve({ unreadCount: { atMe: 1, reply: 2, message: 5 } });
    if (url === sysList) return sysDef.promise;
    if (url.startsWith(pmList)) return pmDef.promise;
    throw new Error(`Unexpected ${url}`);
  };
  const polling = ctx.fetchUnreadCounts();
  await new Promise(setImmediate);
  assert.equal(state.unassignedMessageUnread, 0);
  assert.equal(badge.dataset.nscUnassignedMessage, undefined);
  assert.equal(status("pm"), undefined);

  sysDef.resolve({ msgArray: [{ ...makeRow(16, false), sender_id: 5230 }] });
  pmDef.resolve({ msgArray: [{ ...makeRow(15, false), sender_id: 22 }] });
  await polling;
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 3);
  assert.equal(badge.textContent, "8");
  assert.match(badge.title, /3 条/);

  // Hub "notif" badge matches user-card badge (1 + 2 + 5 = 8, NOT 1 + 2 + 1 + 1 = 5)
  const hub = hubHarness();
  hub.state.unreadCounts = { atMe: 1, reply: 2, message: 1, sysNotice: 1 };
  hub.state.totalMessageUnread = 5;
  hub.ctx.syncNotificationUserBadge();
  hub.ctx.renderUserHub();
  const notifBtn = hub.tabBtns.find((b) => b.dataset.htab === "notif");
  assert.equal(notifBtn._cntEl.textContent, hub.userCardBadge.textContent);
  assert.equal(notifBtn._cntEl.textContent, "8");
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
  assert.deepEqual(writes.map((w) => [w.url, w.body]), Array.from({ length: 2 }, () => [`${path}/message/markViewed`, { messages: [2] }]));
});

test("system emoji rules remove capsule decoration in all themes", () => {
  const rules = styles.match(/[^{}\n]*\.nsc-sn-kw-(?:comment|reward)[^{}]*\{[^{}]*\}/g);
  assert.equal(rules.length, 1);
  assert.doesNotMatch(rules[0], /background|padding|border-radius/);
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
  assert.equal(state.unreadCounts.reply, 1);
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

  // Bulk read button remains enabled when off-page remote counts > 0 even if loaded rows are all read
  ctx.createToolbarIconButton = (icon, title, onClick, disabled = false) => ({ icon, title, onClick, disabled: Boolean(disabled), setAttribute() {} });
  ctx.setToolbarActionBusy = (btn, _busy, disabled) => { btn.disabled = Boolean(disabled); };
  state.notifData["reply-me"].items = [{ id: 1, viewed: true }];
  state.unreadCounts.reply = 3;
  const replyBulkBtn = ctx.createNotificationBulkReadButton("reply-me");
  assert.equal(replyBulkBtn.disabled, false);
  state.sysNoticeList.items = [{ id: 2, unread: false }];
  state.sysNoticeList.unreadMsgIds = [];
  state.unreadCounts.sysNotice = 0;
  state.unassignedMessageUnread = 2;
  const sysBulkBtn = ctx.createNotificationBulkReadButton("sys-notice");
  assert.equal(sysBulkBtn.disabled, false);
});

test("notification nav preserves button DOM identity across updates, settling keeps counts > 0, and PM foreground refresh does not self-abort", async () => {
  const { ctx, state, navEl, f } = harness();
  // Enable DOM querySelectorAll & badge mutation on navEl to test in-place nav update
  navEl.querySelectorAll = (sel) => (sel === ".nsc-nav-item" ? navEl.children.filter((el) => el.tagName === "BUTTON") : []);
  const oldElement = ctx.document.createElement;
  ctx.document.createElement = (tag) => {
    const el = oldElement(tag);
    let badgeNode = tag === "button" ? { className: "nsc-nav-badge", textContent: "", remove() { badgeNode = null; } } : null;
    el.querySelector = (sel) => (sel === ".nsc-nav-badge" ? badgeNode : null);
    el.appendChild = (child) => {
      el.children.push(child);
      if (child?.className === "nsc-nav-badge") badgeNode = child;
      return child;
    };
    return el;
  };
  state.unreadCounts = { atMe: 1, reply: 2, message: 3, sysNotice: 1 };
  ctx.renderLeftNav();
  const initialButtons = navEl.children.filter((el) => el.tagName === "BUTTON");
  state.unreadCounts.message = 4;
  state.activeChannel = "pm";
  ctx.renderLeftNav();
  const updatedButtons = navEl.children.filter((el) => el.tagName === "BUTTON");
  assert.equal(updatedButtons[0], initialButtons[0], "renderLeftNav must update existing channel buttons in-place without DOM teardown");
  assert.equal(updatedButtons[3].classList.contains("is-active"), true);

  // Foreground switchChannel("pm", true) + fetchUnreadCounts("pm") must not flash message=0 while settling or discard fresh PM rows
  const countDef = deferred();
  const pmDef = deferred();
  const sysDef = deferred();
  f.read = (url) => {
    if (url === countUrl) return countDef.promise;
    if (url.startsWith(pmList)) return pmDef.promise;
    if (url === sysList) return sysDef.promise;
    throw new Error(`Unexpected ${url}`);
  };
  state.unreadCounts.message = 3;
  state.unreadCounts.sysNotice = 1;
  ctx.switchChannel("pm", true);
  assert.equal(state.pmList.loading, true);
  countDef.resolve({ unreadCount: { atMe: 1, reply: 2, message: 4 } });
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.message, 3, "settling when total > 0 must preserve prior message badge instead of flashing 0");
  assert.equal(state.unassignedMessageUnread, 0);

  pmDef.resolve({ msgArray: [{ ...makeRow(21, false), sender_id: 22 }, { ...makeRow(22, false), sender_id: 23 }] });
  sysDef.resolve({ msgArray: [{ ...makeRow(23, false), sender_id: 5230 }] });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.pmList.items.length, 2, "foreground PM fetch must not be aborted/discarded by unread-count");
  assert.equal(state.unreadCounts.message, 2);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 1);

  // Hidden-tab background poll preserves settled message/sysNotice counts when total > 0 and drops to 0 when total === 0
  ctx.document.visibilityState = "hidden";
  f.read = async (url) => {
    if (url === countUrl) return { unreadCount: { atMe: 1, reply: 2, message: 5 } };
    throw new Error(`Hidden poll should not fetch ${url}`);
  };
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.message, 2);
  assert.equal(state.unreadCounts.sysNotice, 1);
  assert.equal(state.unassignedMessageUnread, 2);

  f.read = async (url) => {
    if (url === countUrl) return { unreadCount: { atMe: 0, reply: 0, message: 0 } };
    throw new Error(`Hidden poll should not fetch ${url}`);
  };
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 0);
  assert.equal(state.unassignedMessageUnread, 0);
});

test("marking @me/reply-me or PM read preserves separate sys-notice/PM badges and switchChannel pm/sys-notice fast list race preserves badge", async () => {
  const { ctx, state, f } = harness();
  ctx.setTimeout = () => 0;
  // 1. Seed settled PM (1) + sysNotice (2) + reply-me (1) + at-me (1)
  let replyRead = false;
  let atRead = false;
  let pmRead = false;
  let msgExtra = 0;
  f.read = async (url) => {
    if (url === countUrl) {
      return {
        unreadCount: {
          atMe: atRead ? 0 : 1,
          reply: replyRead ? 0 : 1,
          message: (pmRead ? 0 : 1) + 2 + msgExtra,
        },
      };
    }
    if (url === replyList) return { data: [makeRow(101, replyRead)] };
    if (url === atList) return { data: [makeRow(102, atRead)] };
    if (url === sysList) {
      const rows = [
        { ...makeRow(201, false), sender_id: 5230 },
        { ...makeRow(202, false), sender_id: 5230 },
      ];
      if (msgExtra > 0) rows.unshift({ ...makeRow(203, false), sender_id: 5230 });
      return { msgArray: rows };
    }
    if (url.startsWith(pmList)) return { msgArray: [{ ...makeRow(301, pmRead), sender_id: 22 }] };
    throw new Error(`Unexpected ${url}`);
  };

  await ctx.fetchNotifications("reply-me", true);
  await ctx.fetchNotifications("at-me", true);
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.reply, 1);
  assert.equal(state.unreadCounts.atMe, 1);
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 2);

  // Clicking unread reply-me when message total is unchanged must NOT wipe pm or sysNotice badges
  f.write = async () => { replyRead = true; return { ok: true, json: async () => ({ success: true }) }; };
  await ctx.markNotificationViewed("reply-me", state.notifData["reply-me"].items[0]);
  assert.equal(state.unreadCounts.reply, 0);
  assert.equal(state.unreadCounts.message, 1, "reply-me read must preserve PM unread count");
  assert.equal(state.unreadCounts.sysNotice, 2, "reply-me read must preserve sys-notice unread count");
  assert.equal(state.unassignedMessageUnread, 0);

  // Clicking unread at-me when a new sys-notice also arrived must not wipe PM/sysNotice to 0
  f.write = async () => { atRead = true; msgExtra = 1; return { ok: true, json: async () => ({ success: true }) }; };
  await ctx.markNotificationViewed("at-me", state.notifData["at-me"].items[0]);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.atMe, 0);
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 3);
  assert.equal(state.unassignedMessageUnread, 0);

  // 2. Marking PM read while sys-notice is refreshing must NOT flash sysNotice to 0
  const sysSlow = deferred();
  const prevRead = f.read;
  f.read = async (url) => {
    if (url === sysList) return sysSlow.promise;
    return prevRead(url);
  };
  f.write = async () => { pmRead = true; return { ok: true, json: async () => ({ success: true }) }; };
  const pmMark = ctx.markMessageRowsRead("pm", state.pmList, undefined, null, [301], ctx.applyPmRows);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.message, 0, "PM should drop immediately after readback");
  assert.equal(state.unreadCounts.sysNotice, 3, "sysNotice must NOT flash to 0 while sysList refreshes");
  sysSlow.resolve({
    msgArray: [
      { ...makeRow(201, false), sender_id: 5230 },
      { ...makeRow(202, false), sender_id: 5230 },
      { ...makeRow(203, false), sender_id: 5230 },
    ],
  });
  await pmMark;
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 3);

  // 3. switchChannel("sys-notice", true) race: foreground fetchSysNotices finishes BEFORE loadUnreadCounts resolves
  const slowCount = deferred();
  f.read = (url) => {
    if (url === countUrl) return slowCount.promise;
    if (url === sysList) {
      return Promise.resolve({
        msgArray: [
          { ...makeRow(201, false), sender_id: 5230 },
          { ...makeRow(202, false), sender_id: 5230 },
          { ...makeRow(203, false), sender_id: 5230 },
        ],
      });
    }
    if (url.startsWith(pmList)) return Promise.resolve({ msgArray: [] });
    throw new Error(`Unexpected ${url}`);
  };
  ctx.switchChannel("sys-notice", true);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.sysNoticeList.loading, false);
  slowCount.resolve({ unreadCount: { atMe: 0, reply: 0, message: 3 } });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.sysNotice, 3, "sysNotice badge must survive fast-list vs slow-unread-count race");

  // 4. Symmetric switchChannel("pm", true) race: foreground fetchPmList finishes BEFORE loadUnreadCounts resolves
  const slowPmCount = deferred();
  f.read = (url) => {
    if (url === countUrl) return slowPmCount.promise;
    if (url.startsWith(pmList)) return Promise.resolve({ msgArray: [{ ...makeRow(302, false), sender_id: 22 }] });
    if (url === sysList) return Promise.resolve({ msgArray: [{ ...makeRow(201, false), sender_id: 5230 }] });
    throw new Error(`Unexpected ${url}`);
  };
  ctx.switchChannel("pm", true);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.pmList.loading, false);
  slowPmCount.resolve({ unreadCount: { atMe: 0, reply: 0, message: 2 } });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.message, 1, "PM badge must survive fast-list vs slow-unread-count race");
  assert.equal(state.unreadCounts.sysNotice, 1);
});

test("v7.29.44: left-nav sysNotice survives passive unchanged polls, reply-me switches, fast-PM/slow-sys race, read drop, mid-poll arrival, and Hub single count fetch", async () => {
  const { ctx, state, f } = harness({}, true);
  let pmRows = [{ ...makeRow(401, false), sender_id: 22 }];
  let sysRows = [
    { ...makeRow(501, false), sender_id: 5230 },
    { ...makeRow(502, false), sender_id: 5230 },
  ];
  let totalMsg = 3;
  let sysFetchCalls = 0;
  let pmFetchCalls = 0;

  f.read = async (url) => {
    if (url === countUrl) return { unreadCount: { atMe: 0, reply: 2, message: totalMsg } };
    if (url === replyList) return { data: [makeRow(11, false), makeRow(12, false)] };
    if (url === atList) return { data: [] };
    if (url === sysList) { sysFetchCalls++; return { msgArray: sysRows }; }
    if (url.startsWith(pmList)) { pmFetchCalls++; return { msgArray: pmRows }; }
    throw new Error(`Unexpected ${url}`);
  };

  // 1) Initial load settles message=1, sysNotice=2
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 2);
  assert.equal(state.unassignedMessageUnread, 0);

  // 2) Repeated passive unchanged poll (45s timer / 15s focus) MUST NOT wipe sysNotice/message or refetch lists
  const prevSysCalls = sysFetchCalls;
  const prevPmCalls = pmFetchCalls;
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.message, 1, "passive unchanged poll must keep PM badge");
  assert.equal(state.unreadCounts.sysNotice, 2, "passive unchanged poll must NOT wipe sysNotice badge");
  assert.equal(state.unassignedMessageUnread, 0);
  assert.equal(sysFetchCalls, prevSysCalls, "passive unchanged poll must skip redundant sys-notice fetch");
  assert.equal(pmFetchCalls, prevPmCalls, "passive unchanged poll must skip redundant pm fetch");

  // 3) Switching to reply-me (fetchUnreadCounts("reply-me")) + leaving + subsequent poll keeps sysNotice=2
  await ctx.fetchUnreadCounts("reply-me");
  assert.equal(state.unreadCounts.sysNotice, 2, "reply-me switch must keep sysNotice badge");
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.sysNotice, 2, "subsequent poll after reply-me must keep sysNotice badge");

  // 4) Hidden-tab poll sees total 3 -> 4 (skips list fetch), then visible poll at unchanged total=4 detects stale store gen and refreshes
  ctx.document.visibilityState = "hidden";
  totalMsg = 4;
  sysRows = [...sysRows, { ...makeRow(503, false), sender_id: 5230 }];
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.sysNotice, 2);
  assert.equal(state.unassignedMessageUnread, 1);
  ctx.document.visibilityState = "visible";
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.sysNotice, 3, "returning visible after hidden total bump must detect stale store gen and refresh");
  assert.equal(state.unassignedMessageUnread, 0);

  // 5) Foreground fetchSysNotices(false) in flight while fetchPmList(true) resolves first MUST NOT clear settling early or flash sysNotice to 0
  const sysSlow = deferred();
  f.read = (url) => {
    if (url === countUrl) return Promise.resolve({ unreadCount: { atMe: 0, reply: 2, message: 4 } });
    if (url === sysList) return sysSlow.promise;
    if (url.startsWith(pmList)) return Promise.resolve({ msgArray: pmRows });
    throw new Error(`Unexpected ${url}`);
  };
  const fgSys = ctx.fetchSysNotices(false);
  const ucJob = ctx.fetchUnreadCounts("sys-notice");
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.sysNoticeList.loading, true);
  assert.equal(state.pmList.loading, false);
  assert.equal(state.unreadCounts.sysNotice, 3, "fast PM resolving while foreground sys-notice still loads must NOT flash sysNotice to 0");
  sysSlow.resolve({ msgArray: sysRows });
  await Promise.all([fgSys, ucJob]);
  assert.equal(state.unreadCounts.sysNotice, 3);

  // 6) Mid-poll new sys-notice arrival (pm.size + sys.size = 5 > total = 4) clamps gracefully instead of wiping both to 0
  sysRows = [...sysRows, { ...makeRow(504, false), sender_id: 5230 }];
  f.read = async (url) => {
    if (url === countUrl) return { unreadCount: { atMe: 0, reply: 2, message: 4 } };
    if (url === sysList) return { msgArray: sysRows };
    if (url.startsWith(pmList)) return { msgArray: pmRows };
    throw new Error(`Unexpected ${url}`);
  };
  await ctx.fetchUnreadCounts(undefined, { forceMessageRefresh: true });
  assert.equal(state.unreadCounts.message + state.unreadCounts.sysNotice, 4, "mid-poll race must clamp within total instead of zeroing both");
  assert.ok(state.unreadCounts.sysNotice > 0, "sysNotice must NOT vanish to 0 on mid-poll arrival");

  // 7) reconcileMessageTotalFromRead drop while visible must NOT flash sysNotice to 0 before refresh resolves
  const recPm = deferred();
  const recSys = deferred();
  f.read = (url) => (url === sysList ? recSys.promise : recPm.promise);
  state.unreadCounts.message = 1;
  state.unreadCounts.sysNotice = 3;
  state.totalMessageUnread = 4;
  ctx.reconcileMessageTotalFromRead(3, 7);
  assert.ok(state.unreadCounts.sysNotice > 0, "reconcileMessageTotalFromRead must clamp instead of flashing sysNotice to 0");
  recPm.resolve({ msgArray: pmRows });
  recSys.resolve({ msgArray: sysRows.slice(0, 2) });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.message, 1);
  assert.equal(state.unreadCounts.sysNotice, 2);

  // 8) Hub openUserHubModal("notif") passes skipCounts:true to fetchNotifications so fetchUnreadCounts fires only ONCE
  const hub = hubHarness();
  let hubCountCalls = 0;
  const hubNotifOpts = [];
  hub.ctx.fetchUnreadCounts = () => { hubCountCalls++; };
  hub.ctx.fetchNotifications = (_k, _s, _p, opts) => { hubNotifOpts.push(opts); };
  hub.ctx.fetchPmList = () => {};
  hub.ctx.fetchSysNotices = () => {};
  hub.ctx.openUserHubModal("notif");
  assert.equal(hubCountCalls, 1, "openUserHubModal('notif') must issue only 1 fetchUnreadCounts call");
  assert.ok(hubNotifOpts.every((o) => o && o.skipCounts === true), "Hub fetchNotifications must pass skipCounts: true");
});
