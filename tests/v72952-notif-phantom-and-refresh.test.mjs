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
  const timers = [];
  let timerSeq = 1;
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
    setTimeout: (fn, ms) => {
      const id = timerSeq++;
      timers.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const hit = timers.find((t) => t.id === id);
      if (hit) hit.cleared = true;
    },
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
  ctx.sanitizeSignatureHtml = (s) => String(s || "");
  ctx.fetchJsonWithTimeout = async (url, opts) => hooks.read(url, opts);
  ctx.fetchWithTimeout = async (url, opts) => {
    postWrites.push({ url, headers: opts?.headers || {}, body: opts?.body ?? null });
    return hooks.write ? hooks.write(url, opts) : { ok: true, json: async () => ({ success: true }) };
  };
  ctx.getNodeSeekPostHeaders = () => ({ "Content-Type": "application/json", "csrf-token": "csrf-tok" });
  return { ctx, state, navEl, topicEl, hooks, postWrites, docListeners, winListeners, timers };
}

test("v7.29.53: @me/reply-me silently clears unreachable off-window ghost unreads once with zero extra banner/button, guards silent/unread/refusal cases, and resets notifFilterReadOnly", async () => {
  const { ctx, state, topicEl, hooks, postWrites } = makeHarness();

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

  // 1) Silent background fetch must NEVER trigger automatic ?all=true write
  let serverAtMe = 1;
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: serverAtMe, reply: 0, message: 0 } };
    if (url.startsWith("/api/notification/at-me/list")) return { data: page1Rows };
    return { data: [], msgArray: [] };
  };
  await ctx.fetchNotifications("at-me", true);
  assert.equal(postWrites.length, 0, "silent background fetch must never auto-clear");
  assert.equal(state.notifData["at-me"].cappedByServer, true);

  // 2) Active foreground visit when all 50 rows are already serverViewed=true silently clears off-window ghost unread once (no extra banner/button)
  hooks.write = async () => {
    serverAtMe = 0;
    return { ok: true, json: async () => ({ success: true }) };
  };
  state.activeChannel = "at-me";
  await ctx.fetchNotifications("at-me", false);
  if (state.notifData["at-me"].marking) await state.notifData["at-me"].marking;
  assert.equal(postWrites.length, 1);
  assert.equal(postWrites[0].url, "/api/notification/at-me/markViewed?all=true");
  assert.equal(postWrites[0].body, null);
  assert.equal("Content-Type" in postWrites[0].headers, false, "empty-body ?all=true POST must omit Content-Type");
  assert.equal(state.unreadCounts.atMe, 0, "ghost @me unread must drop to 0 silently");
  assert.equal("7|at-me:99:1:1" in state.readNotifs, false, "clearing ghost @me prunes stale legacy readNotifs");

  // Render list must have ZERO redundant banner or '一键清除未读' button
  ctx.renderTopicListInner(topicEl, null, () => {});
  assert.equal(topicEl.querySelector(".nsc-notif-hidden-banner"), null, "must not render redundant top banner");
  assert.doesNotMatch(stylesSrc, /\.nsc-notif-hidden-banner/, "redundant banner CSS must be removed");

  // 3) If even ONE raw row (even from a blacklisted author) is serverViewed=false, auto-clear MUST NOT run
  postWrites.length = 0;
  let serverReply = 2;
  const rowsWithBlockedUnread = [
    { ...page1Rows[0], id: 9001, viewed: 0, commenter_name: "BlockedUser" },
    ...page1Rows.slice(1),
  ];
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: serverReply, message: 0 } };
    if (url.startsWith("/api/notification/reply-to-me/list")) return { data: rowsWithBlockedUnread };
    return { data: [], msgArray: [] };
  };
  state.activeChannel = "reply-me";
  await ctx.fetchNotifications("reply-me", false);
  if (state.notifData["reply-me"].marking) await state.notifData["reply-me"].marking;
  assert.equal(postWrites.length, 0, "must NOT auto-clear when an unread row exists in raw server rows (even blacklisted)");

  // 4) If server refuses or still returns reply=92 after silent auto-clear, try AT MOST ONCE (no retry loop, no red noise)
  postWrites.length = 0;
  serverReply = 92;
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: serverReply, message: 0 } };
    if (url.startsWith("/api/notification/reply-to-me/list")) return { data: page1Rows };
    return { data: [], msgArray: [] };
  };
  hooks.write = async () => ({ ok: true, json: async () => ({ success: true }) });
  await ctx.fetchNotifications("reply-me", false);
  if (state.notifData["reply-me"].marking) await state.notifData["reply-me"].marking;
  assert.equal(postWrites.length, 1);
  assert.equal(state.notifData["reply-me"].markError, "", "silent auto-clear refusal must stay quiet without error banner noise");
  // Re-opening reply-me with same count=92 must NOT retry write
  await ctx.fetchNotifications("reply-me", false);
  if (state.notifData["reply-me"].marking) await state.notifData["reply-me"].marking;
  assert.equal(postWrites.length, 1, "must NOT auto-retry write for same (uid, kind, count)");

  // Explicit manual bulk-read click STILL surfaces clear error if server leaves unread > 0
  await ctx.markCategoryNotificationsRead("reply-me", "all");
  assert.match(state.notifData["reply-me"].markError, /仍有 92 条未读未消除/);

  // 5) page-2 failure preserves page-1 items and switchChannel clears sticky notifFilterReadOnly
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 92, message: 0 } };
    if (url === "/api/notification/reply-to-me/list") return { data: page1Rows };
    if (url === "/api/notification/reply-to-me/list?page=2") throw new Error("HTTP 502");
    return { data: [], msgArray: [] };
  };
  await ctx.fetchNotifications("reply-me", true);
  assert.equal(state.notifData["reply-me"].items.length, 50, "page 2 failure must preserve page-1 items");

  state.notifFilterReadOnly = true;
  ctx.switchChannel("at-me", false);
  assert.equal(state.notifFilterReadOnly, false, "switching channels must clear notifFilterReadOnly");
});

test("v7.29.53: sys-notice shows full exact count (823) when 5230 hits 100-row cap, avoids 20-page PM storm & cross-channel refetch, and survives races/429/hidden F5", async () => {
  const { ctx, state, navEl, hooks, docListeners, timers } = makeHarness();

  const sysBatch100 = Array.from({ length: 100 }, (_, i) => ({
    id: 9000 - i,
    viewed: i === 0 ? 1 : 0, // 99 unread + 1 read inside 100-row window
    sender_id: 5230,
    receiver_id: 7,
    content: `通知 ${i}`,
    created_at: "2026-12-29T10:00:00Z",
  }));
  const makeReadPmPage = (page) => Array.from({ length: 20 }, (_, i) => ({
    id: 50000 - page * 100 - i,
    viewed: 1,
    sender_id: 30 + (i % 5),
    receiver_id: 7,
    content: `历史私信 ${page}-${i}`,
    created_at: "2026-12-20T10:00:00Z",
  }));

  // 1) Initial load with total=823, 5230 capped at 100 rows (99 unread), and 10+ pages of historical read PMs:
  //    - with/5230 stops at page 1 (ZERO ?page=2)
  //    - PM stops at page 5 (NOT 20!) once 5230 cappedByServer is known and pages 1..5 have 0 unread PMs
  //    - sysNotice shows FULL 823 (not capped at 99!) with 0 unassigned
  const sysUrls = [];
  const pmUrls = [];
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 0, message: 823 } };
    if (url.startsWith("/api/notification/message/with/5230")) {
      sysUrls.push(url);
      return { msgArray: sysBatch100 };
    }
    if (url.startsWith("/api/notification/message/list?page=")) {
      pmUrls.push(url);
      const pg = Number(url.split("page=")[1]);
      return { msgArray: makeReadPmPage(pg) };
    }
    return { data: [] };
  };
  await ctx.fetchUnreadCounts();
  assert.deepEqual(sysUrls, ["/api/notification/message/with/5230"], "with/5230 >=100 rows stops at page 1");
  assert.equal(pmUrls.length, 5, "PM scan must stop at page 5 (not 20!) when 5230 is capped and PM pages 1..5 have 0 unread");
  assert.equal(state.sysNoticeList.cappedByServer, true);
  assert.equal(state.pmList.scanComplete, true);
  assert.equal(state.unreadCounts.message, 0);
  assert.equal(state.unreadCounts.sysNotice, 823, "left-nav sys-notice must show full exact count 823, not capped 99");
  assert.equal(state.unassignedMessageUnread, 0);
  ctx.renderLeftNav();
  const sysNavBtn = navEl.children.find((b) => b.dataset?.channelId === "sys-notice");
  assert.equal(sysNavBtn.querySelector(".nsc-nav-badge")?.textContent, "823");

  // 2) Clicking sys-notice when total=823 is unchanged & PM is already synced must NOT re-crawl PM pages and must keep 823
  pmUrls.length = 0;
  ctx.switchChannel("sys-notice", true);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(pmUrls.length, 0, "clicking sys-notice with unchanged total must reuse synced PM store without refetching");
  assert.equal(state.unreadCounts.sysNotice, 823);

  // 3) Even when all top-100 with/5230 rows are read while 724 older notices remain, sysNotice seamlessly stays 724 (never blank)
  const allReadSys100 = sysBatch100.map((r) => ({ ...r, viewed: 1 }));
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 0, message: 724 } };
    if (url.startsWith("/api/notification/message/with/5230")) return { msgArray: allReadSys100 };
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  await ctx.fetchUnreadCounts();
  assert.equal(state.unreadCounts.sysNotice, 724);
  assert.equal(state.unassignedMessageUnread, 0);

  // 4) Pure logic race fix: in-flight SILENT fetchSysNotices(true) must NOT fool sysForegroundLoading when fetchUnreadCounts('sys-notice') runs
  const silentSysDef = deferred();
  const freshSysDef = deferred();
  let sysCallN = 0;
  hooks.read = (url) => {
    if (url === "/api/notification/unread-count") return Promise.resolve({ unreadCount: { atMe: 0, reply: 0, message: 823 } });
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
  assert.equal(sysCallN, 2, "fetchUnreadCounts('sys-notice') must supersede in-flight silent fetch");
  silentSysDef.resolve({ msgArray: sysBatch100 });
  freshSysDef.resolve({ msgArray: sysBatch100 });
  await Promise.all([bgSilentJob, ucSkipJob]);
  assert.equal(state.unreadCounts.sysNotice, 823);

  // 5) Transient 429 refresh error on with/5230 preserves settled 823 instead of wiping to 0
  hooks.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 0, message: 823 } };
    if (url.startsWith("/api/notification/message/with/5230")) throw new Error("HTTP 429");
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  await ctx.fetchUnreadCounts(undefined, { forceMessageRefresh: true });
  assert.ok(state.sysNoticeList.error);
  assert.equal(state.unreadCounts.sysNotice, 823, "transient 429 error on same account must preserve settled 823");

  // 6) Cold-boot 429 on with/5230 schedules ONE bounded recovery retry (2500ms) and hydrates badge when retry succeeds
  const { ctx: ctxCold, state: stCold, hooks: hCold, timers: coldTimers } = makeHarness();
  let coldAttempts = 0;
  hCold.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 0, message: 823 } };
    if (url.startsWith("/api/notification/message/with/5230")) {
      coldAttempts++;
      if (coldAttempts === 1) throw new Error("HTTP 429");
      return { msgArray: sysBatch100 };
    }
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  await ctxCold.fetchUnreadCounts();
  assert.equal(stCold.sysNoticeList.loaded, false);
  const retryTimer = coldTimers.find((t) => !t.cleared && t.ms === 2500);
  assert.ok(retryTimer, "cold-boot 429 must schedule bounded 2500ms recovery retry");
  retryTimer.fn();
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(stCold.unreadCounts.sysNotice, 823, "bounded cold recovery retry hydrates full sysNotice=823");

  // 7) Hidden-tab F5 refresh followed immediately by visibilitychange -> visible bypasses 15s throttle and hydrates sysNotice
  const { ctx: ctx2, state: st2, hooks: h2, docListeners: dl2 } = makeHarness();
  ctx2.document.visibilityState = "hidden";
  h2.read = async (url) => {
    if (url === "/api/notification/unread-count") return { unreadCount: { atMe: 0, reply: 0, message: 5 } };
    if (url.startsWith("/api/notification/message/with/5230")) {
      return { msgArray: [{ id: 501, viewed: 0, sender_id: 5230, receiver_id: 7, content: "n", created_at: "2026-12-29T10:00:00Z" }] };
    }
    if (url.startsWith("/api/notification/message/list")) return { msgArray: [] };
    return { data: [] };
  };
  ctx2.startUnreadPoller();
  await ctx2.fetchUnreadCounts();
  assert.equal(st2.unreadCounts.sysNotice, 0);
  assert.equal(ctx2.needsMessageBadgeHydration(), true);
  ctx2.document.visibilityState = "visible";
  for (const fn of dl2.get("visibilitychange") || []) fn();
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.equal(st2.unreadCounts.sysNotice, 1);

  assert.match(configSrc, /pmList:\s*\{\s*items:\s*\[\],\s*unreadMsgIds:\s*\[\]/);
  void timers;
});
