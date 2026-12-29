import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const configSrc = readCoreModule("01-config-icons");
const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const channelsSrc = readCoreModule("06-channels-messages");

function makeEl(tag = "div") {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  let _innerHTML = "";
  let _ownText = "";
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    title: "",
    disabled: false,
    href: "",
    target: "",
    rel: "",
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    get textContent() {
      if (_ownText) return _ownText;
      if (this.children.length) return this.children.map((c) => (c && typeof c === "object" ? c.textContent : "")).join(" ");
      return "";
    },
    set textContent(v) {
      _ownText = String(v ?? "");
      this.children = [];
    },
    get innerHTML() {
      return _innerHTML;
    },
    set innerHTML(v) {
      _innerHTML = String(v ?? "");
      _ownText = "";
      this.children = [];
      if (_innerHTML.includes("nsc-topic-title")) {
        const top = makeEl("div");
        top.className = "nsc-topic-top";
        const t = makeEl("div");
        t.className = "nsc-topic-title";
        top.appendChild(t);
        const badge = makeEl("span");
        badge.className = _innerHTML.includes("nsc-badge-read") ? "nsc-badge-read" : "nsc-badge-dot";
        top.appendChild(badge);
        this.appendChild(top);
        const meta = makeEl("div");
        meta.className = "nsc-topic-meta";
        meta.appendChild(makeEl("span"));
        meta.appendChild(makeEl("span"));
        this.appendChild(meta);
      }
      const navBadgeMatch = _innerHTML.match(/<span class="(nsc-nav-badge[^"]*)">([^<]*)<\/span>/);
      if (navBadgeMatch) {
        const nb = makeEl("span");
        nb.className = navBadgeMatch[1];
        nb.textContent = navBadgeMatch[2];
        this.appendChild(nb);
      }
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    set className(v) {
      classes.clear();
      String(v || "").trim().split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "title") el.title = String(v);
    },
    getAttribute(k) {
      if (k === "title") return el.title;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
      if (k === "title") el.title = "";
    },
    appendChild(child) {
      if (child && child._isFrag) {
        for (const c of child.children.slice()) this.appendChild(c);
        return child;
      }
      if (child && typeof child === "object") child.parentNode = el;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (child && typeof child === "object") child.parentNode = el;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    },
    remove() {
      if (this.parentNode && Array.isArray(this.parentNode.children)) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
      }
      this.parentNode = null;
    },
    addEventListener(ev, fn) { listeners.set(ev, fn); },
    click() { return listeners.get("click")?.({ stopPropagation() {}, preventDefault() {} }); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const parts = sel.split(",").map((s) => s.trim()).filter(Boolean);
      const out = [];
      const matchSimple = (node, s) => {
        if (!node || typeof node !== "object") return false;
        const clean = s.replace(/:first-child|:last-child/g, "").replace(/\[data-row-key\]/g, "");
        const tagMatch = clean.match(/^([a-z0-9]+)/i);
        if (tagMatch && node.tagName !== tagMatch[1].toUpperCase()) return false;
        const cls = [...clean.matchAll(/\.([a-z0-9_-]+)/gi)].map((m) => m[1]);
        if (cls.length && !cls.every((c) => node.classList?.contains(c))) return false;
        if (s.includes("[data-row-key]") && !node.dataset?.rowKey) return false;
        if (s.includes(":first-child") && node.parentNode && node.parentNode.children[0] !== node) return false;
        if (s.includes(":last-child") && node.parentNode && node.parentNode.children[node.parentNode.children.length - 1] !== node) return false;
        return Boolean(tagMatch || cls.length || s.includes("[data-row-key]"));
      };
      const matchesOne = (node, s) => {
        const segs = s.split(/\s+/).filter(Boolean);
        if (segs.length === 1) return matchSimple(node, segs[0]);
        if (!matchSimple(node, segs[segs.length - 1])) return false;
        let p = node.parentNode;
        for (let i = segs.length - 2; i >= 0; i--) {
          while (p && !matchSimple(p, segs[i])) p = p.parentNode;
          if (!p) return false;
          p = p.parentNode;
        }
        return true;
      };
      const walk = (n) => {
        for (const ch of n.children || []) {
          if (parts.some((p) => matchesOne(ch, p))) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
  };
  return el;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeHarness() {
  const navEl = makeEl("div");
  navEl.id = "nsc-pane-nav";
  const topicEl = makeEl("div");
  topicEl.id = "nsc-topic-scroll";
  const bodyEl = makeEl("body");
  bodyEl.classList.add("nsc-app-active");

  const docListeners = new Map();
  const winListeners = new Map();
  const postWrites = [];
  const state = {
    enabled: true,
    activeChannel: "home",
    currentUserId: 7,
    currentUser: "Tester",
    unreadLoaded: false,
    totalMessageUnread: null,
    messageCountGeneration: null,
    _messageSettlingGeneration: null,
    unassignedMessageUnread: 0,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    notifData: {
      "at-me": { items: [], loading: false, loaded: false, error: null },
      "reply-me": { items: [], loading: false, loaded: false, error: null },
    },
    pmList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null },
    sysNoticeList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null },
    readNotifs: { "7|at-me:99:1:1": { ts: 1 } },
    notifSortUnreadFirst: true,
    notifFilterReadOnly: false,
    searchKeyword: "",
    searchSession: { active: false },
    channelData: {},
    blacklist: [{ name: "BlockedUser" }],
    blacklistNameSet: new Set(["blockeduser"]),
    removedFans: new Set(),
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
  };

  const hooks = { read: null, write: null };
  const ctx = vm.createContext({
    state,
    CHANNELS: [
      { id: "home", name: "首页", path: "/", group: "browse", icon: "<svg/>" },
      { id: "at-me", name: "@我", path: "__AT_ME__", group: "msg", icon: "<svg/>" },
      { id: "reply-me", name: "回复我", path: "__REPLY_ME__", group: "msg", icon: "<svg/>" },
      { id: "pm", name: "私信", path: "__PM__", group: "msg", icon: "<svg/>" },
      { id: "sys-notice", name: "通知", path: "__SYS_NOTICE__", group: "msg", icon: "<svg/>" },
    ],
    LS: { READ_NOTIFS: "nsc_v7_read_notifs", NOTIF_SORT: "nsc_v7_notif_sort", SYS_NOTICE_FILTER: "nsc_v7_sys_filter" },
    ICONS: { check: "<svg/>", refresh: "<svg/>", bell: "<svg/>", pm: "<svg/>", layers: "<svg/>", at: "<svg/>", reply: "<svg/>" },
    URL,
    AbortController,
    document: {
      visibilityState: "visible",
      body: bodyEl,
      createElement: makeEl,
      createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
      getElementById: (id) => (id === "nsc-pane-nav" ? navEl : id === "nsc-topic-scroll" ? topicEl : null),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener(ev, fn) { docListeners.set(ev, [...(docListeners.get(ev) || []), fn]); },
    },
    window: {
      addEventListener(ev, fn) { winListeners.set(ev, [...(winListeners.get(ev) || []), fn]); },
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    setInterval: () => 1,
    setTimeout: () => 1,
    clearTimeout() {},
    safeSetLs() {},
    safeGetLs: () => "",
    loadJson: () => ({}),
    saveJson() {},
    detectCurrentUser() {},
    renderListToolbar() {},
    renderUserHubIfOpen() {},
    createToolbarIconButton: (_i, title, onClick, disabled = false) => ({ title, onClick, disabled, classList: makeEl("button").classList, dataset: {}, setAttribute() {} }),
    setToolbarActionBusy: (btn, _b, disabled) => { btn.disabled = Boolean(disabled); },
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx);
  ctx.fetchJsonWithTimeout = async (url, opts) => hooks.read(url, opts);
  ctx.fetchWithTimeout = async (url, opts) => {
    postWrites.push({ url, headers: opts?.headers || {}, body: opts?.body ?? null });
    return hooks.write ? hooks.write(url, opts) : { ok: true, json: async () => ({ success: true }) };
  };
  ctx.getNodeSeekPostHeaders = () => ({ "Content-Type": "application/json", "csrf-token": "csrf-tok" });
  return { ctx, state, navEl, topicEl, hooks, postWrites, docListeners, winListeners };
}

test("v7.29.52: @me phantom unread detects 50-row cap, preserves page-1 on page-2 failure, resets notifFilterReadOnly on switch, renders actionable top banner, and surfaces un-cleared ?all=true error", async () => {
  const { ctx, state, topicEl, navEl, hooks, postWrites } = makeHarness();

  const page1Rows = Array.from({ length: 50 }, (_, i) => ({
    id: 1000 - i,
    viewed: 1,
    post_id: 2000 + i,
    floor_id: i + 1,
    title: `帖子 ${i}`,
    commenter_name: "Alice",
    commenter_id: 20,
    created_at: "2026-12-29T12:00:00Z",
  }));

  // 1) Server reports atMe=1, but /at-me/list repeats the exact 50 read rows on ?page=2 -> cappedByServer=true
  let atMeCalls = 0;
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 1, reply: 0, message: 0 } };
    if (url.startsWith("/api/notification/at-me/list")) {
      atMeCalls++;
      return { data: page1Rows };
    }
    return { data: [], msgArray: [] };
  };

  state.activeChannel = "at-me";
  await ctx.fetchNotifications("at-me", false);
  assert.equal(atMeCalls, 2, "checks page 2 once and stops when server repeats identical 50 rows");
  assert.equal(state.notifData["at-me"].cappedByServer, true, "must flag cappedByServer when page 2 repeats page 1");
  assert.equal(state.notifData["at-me"].items.length, 50);

  // Diagnostic breakdown & actionable top banner explain why @me=1 has 0 visible unread rows
  const info = ctx.describeHiddenNotificationUnread("at-me", state.notifData["at-me"].items);
  assert.equal(info.offWindowUnread, 1);
  assert.match(info.summary, /另有 1 条官方未读不在当前列表.*超出官方单次返回窗口（最新 50 条）/);

  ctx.renderTopicListInner(topicEl, null, () => {});
  const banner = topicEl.querySelector(".nsc-notif-hidden-banner");
  assert.ok(banner, "must render actionable top banner when @me badge > visible unread");
  assert.equal(topicEl.children[0], banner, "banner must sit at the top so user sees it immediately without scrolling");
  assert.match(banner.textContent, /另有 1 条官方未读不在当前列表/);

  // Left-nav @me button carries explanatory tooltip
  ctx.renderLeftNav();
  const atNavBtn = navEl.children.find((b) => b.dataset?.channelId === "at-me");
  assert.match(atNavBtn.title, /另有 1 条官方未读不在当前列表/);

  // 2) ?page=2 failure preserves page-1 items instead of wiping the list
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 1, reply: 0, message: 0 } };
    if (url === "/api/notification/at-me/list") return { data: page1Rows };
    if (url === "/api/notification/at-me/list?page=2") throw new Error("HTTP 502");
    return { data: [], msgArray: [] };
  };
  await ctx.fetchNotifications("at-me", false);
  assert.equal(state.notifData["at-me"].items.length, 50, "page 2 failure must preserve page-1 items");

  // 3) Blacklisted author unread is diagnosed distinctly
  state.notifData["at-me"].items = [{
    id: 9001, rowKey: "at-me:9001:5:1", postId: "5", floorId: 1, viewed: false, serverViewed: false,
    title: "Blocked mention", author: "BlockedUser", ts: 1000,
  }];
  const visibleAfterBlock = state.notifData["at-me"].items.filter((it) => !ctx.isMemberHidden(it.author));
  const blockInfo = ctx.describeHiddenNotificationUnread("at-me", visibleAfterBlock);
  assert.equal(blockInfo.hiddenByBlacklist, 1);
  assert.match(blockInfo.summary, /含 1 条来自已屏蔽\/黑名单用户的未读/);

  // 4) switchChannel resets sticky notifFilterReadOnly so reply-me "已读" filter cannot hide unread @me items
  state.activeChannel = "reply-me";
  state.notifFilterReadOnly = true;
  ctx.switchChannel("at-me", false);
  assert.equal(state.notifFilterReadOnly, false, "switching channels must clear notifFilterReadOnly");

  // 5) ?all=true omits Content-Type on empty-body POST, surfaces explicit markError if server still returns atMe=1, and prunes readNotifs when cleared
  postWrites.length = 0;
  let serverAtMeAfterAll = 1;
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: serverAtMeAfterAll, reply: 0, message: 0 } };
    if (url.startsWith("/api/notification/at-me/list")) return { data: page1Rows };
    return { data: [], msgArray: [] };
  };
  await ctx.markCategoryNotificationsRead("at-me", "all");
  assert.equal(postWrites.length, 1);
  assert.equal(postWrites[0].url, "/api/notification/at-me/markViewed?all=true");
  assert.equal(postWrites[0].body, null);
  assert.equal("Content-Type" in postWrites[0].headers, false, "empty-body ?all=true POST must omit Content-Type");
  assert.match(state.notifData["at-me"].markError, /仍有 1 条未读未消除/, "must surface error instead of silent no-op when ?all=true leaves unread > 0");

  serverAtMeAfterAll = 0;
  await ctx.markCategoryNotificationsRead("at-me", "all");
  assert.equal(state.notifData["at-me"].markError, "");
  assert.equal(state.unreadCounts.atMe, 0);
  assert.equal("7|at-me:99:1:1" in state.readNotifs, false, "clearing all @me prunes stale legacy readNotifs");
});

test("v7.29.52: left-nav sys-notice badge survives silent-vs-foreground race, refresh 429 error, 100-row cap single-fetch, hidden-tab F5 wake, settling clamp, and all-100-read fallback", async () => {
  const { ctx, state, navEl, hooks, docListeners } = makeHarness();

  const sysBatch100 = Array.from({ length: 100 }, (_, i) => ({
    id: 9000 - i,
    viewed: i === 0 ? 1 : 0, // 99 unread + 1 read inside 100-row window
    sender_id: 5230,
    receiver_id: 7,
    content: `通知 ${i}`,
    created_at: "2026-12-29T10:00:00Z",
  }));

  // 1) Initial load: with/5230 returns 100 rows (99 unread) with total=823 -> stops at page 1 (ZERO ?page=2 call) and sets cappedByServer=true
  let sysUrls = [];
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 1, reply: 92, message: 823 } };
    if (url.startsWith("/api/notification/message/with/5230")) {
      sysUrls.push(url);
      return { msgArray: sysBatch100 };
    }
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  await ctx.fetchUnreadCounts();
  assert.deepEqual(sysUrls, ["/api/notification/message/with/5230"], "with/5230 >=100 rows must stop at page 1 without pointless ?page=2");
  assert.equal(state.sysNoticeList.cappedByServer, true);
  assert.equal(state.unreadCounts.sysNotice, 99);
  assert.equal(state.unassignedMessageUnread, 724);

  // 2) Pure logic race fix: in-flight SILENT fetchSysNotices(true) must NOT fool sysForegroundLoading when fetchUnreadCounts('sys-notice') runs
  const silentSysDef = deferred();
  const freshSysDef = deferred();
  let sysCallN = 0;
  hooks.read = (url) => {
    if (url === "/api/notification/unread-count") return Promise.resolve({ unreadCount: { atMe: 1, reply: 92, message: 823 } });
    if (url.startsWith("/api/notification/message/with/5230")) {
      sysCallN++;
      return sysCallN === 1 ? silentSysDef.promise : freshSysDef.promise;
    }
    if (url.startsWith("/api/notification/message/list")) return Promise.resolve({ msgArray: [] });
    return Promise.resolve({ data: [] });
  };
  const bgSilentJob = ctx.fetchSysNotices(true);
  assert.equal(state.sysNoticeList.loading, true);
  assert.equal(state.sysNoticeList._foregroundLoading, false);
  const ucSkipJob = ctx.fetchUnreadCounts("sys-notice");
  await new Promise(setImmediate);
  assert.equal(sysCallN, 2, "fetchUnreadCounts('sys-notice') must supersede an in-flight silent fetch instead of skipping needSys");
  silentSysDef.resolve({ msgArray: sysBatch100 });
  freshSysDef.resolve({ msgArray: sysBatch100 });
  await Promise.all([bgSilentJob, ucSkipJob]);
  assert.equal(state.unreadCounts.sysNotice, 99, "sys-notice badge must NEVER drop to 0 after silent-vs-skipKind race");

  // 3) Transient refresh error (HTTP 429) on with/5230 preserves same-account settled sysNotice=99 instead of wiping to 0
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 1, reply: 92, message: 823 } };
    if (url.startsWith("/api/notification/message/with/5230")) throw new Error("HTTP 429");
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  await ctx.fetchUnreadCounts(undefined, { forceMessageRefresh: true });
  assert.ok(state.sysNoticeList.error);
  assert.equal(state.unreadCounts.sysNotice, 99, "transient 429 error on same account must preserve settled sysNotice badge");
  assert.equal(state.unassignedMessageUnread, 724);

  // 4) Settling clamp when sys.size > total (new notice arrived mid-poll) does NOT skip and leave sysNotice=0
  const pmSlow = deferred();
  state.unreadCounts.sysNotice = 0;
  state.sysNoticeList.error = null;
  hooks.read = (url) => {
    if (url === "/api/notification/unread-count") return Promise.resolve({ unreadCount: { atMe: 0, reply: 0, message: 2 } });
    if (url.startsWith("/api/notification/message/with/5230")) {
      return Promise.resolve({
        msgArray: [
          { id: 1, viewed: 0, sender_id: 5230, receiver_id: 7, content: "a", created_at: "2026-12-29T10:00:00Z" },
          { id: 2, viewed: 0, sender_id: 5230, receiver_id: 7, content: "b", created_at: "2026-12-29T10:00:00Z" },
          { id: 3, viewed: 0, sender_id: 5230, receiver_id: 7, content: "c", created_at: "2026-12-29T10:00:00Z" },
        ],
      });
    }
    if (url.startsWith("/api/notification/message/list")) return pmSlow.promise;
    return Promise.resolve({ data: [] });
  };
  const midPoll = ctx.fetchUnreadCounts(undefined, { forceMessageRefresh: true });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(state.unreadCounts.sysNotice, 2, "settling must clamp sys.size > total to 2 instead of leaving badge blank");
  pmSlow.resolve({ msgArray: [] });
  await midPoll;
  assert.equal(state.unreadCounts.sysNotice, 2);

  // 5) Hidden-tab F5 refresh followed immediately by visibilitychange -> visible bypasses 15s throttle and hydrates sysNotice
  const { ctx: ctx2, state: st2, hooks: h2, docListeners: dl2 } = makeHarness();
  ctx2.document.visibilityState = "hidden";
  h2.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 1, reply: 0, message: 5 } };
    if (url.startsWith("/api/notification/message/with/5230")) {
      return { msgArray: [{ id: 501, viewed: 0, sender_id: 5230, receiver_id: 7, content: "n", created_at: "2026-12-29T10:00:00Z" }] };
    }
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  ctx2.startUnreadPoller();
  await ctx2.fetchUnreadCounts();
  assert.equal(st2.unreadCounts.sysNotice, 0, "hidden boot skips message list fetch");
  assert.equal(ctx2.needsMessageBadgeHydration(), true);
  ctx2.document.visibilityState = "visible";
  for (const fn of dl2.get("visibilitychange") || []) fn();
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(st2.unreadCounts.sysNotice, 1, "activating tab immediately after hidden F5 must bypass 15s throttle and populate sysNotice");

  // 6) Left-nav fallback displays unassignedMessageUnread when top-100 with/5230 are all read while 724 older notices exist
  state.unreadCounts.sysNotice = 0;
  state.sysNoticeList.cappedByServer = true;
  state.pmList.loaded = true;
  state.pmList.error = null;
  state.unassignedMessageUnread = 724;
  // 6a) In-place patch path of renderLeftNav
  ctx.renderLeftNav();
  const sysNavBtn = navEl.children.find((b) => b.dataset?.channelId === "sys-notice");
  const patchedBadge = sysNavBtn.querySelector(".nsc-nav-badge");
  assert.ok(patchedBadge, "in-place renderLeftNav must mount fallback badge for unassigned unread");
  assert.equal(patchedBadge.textContent, "724");
  assert.equal(patchedBadge.classList.contains("is-unassigned"), true);
  // 6b) Fresh full-render path of renderLeftNav
  navEl._nscNavSig = "";
  ctx.renderLeftNav();
  const freshSysBtn = navEl.children.find((b) => b.dataset?.channelId === "sys-notice");
  assert.match(freshSysBtn.innerHTML, /nsc-nav-badge is-unassigned">724</, "full renderLeftNav shows older unassigned unread count instead of going blank");
  assert.match(configSrc, /pmList:\s*\{\s*items:\s*\[\],\s*unreadMsgIds:\s*\[\]/);
  assert.match(stylesSrc, /\.nsc-notif-hidden-banner\s*\{/);
});
