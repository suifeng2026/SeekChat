import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const readDir = (rel) =>
  fs
    .readdirSync(path.join(ROOT, rel))
    .filter((f) => f.endsWith(".js"))
    .sort()
    .map((f) => read(path.join(rel, f)))
    .join("\n");

const configSrc = read("src/01-config-icons.js");
const utilsSrc = readDir("src/02-utils-api");
const stylesSrc = readDir("src/03-styles");
const composerSrc = readDir("src/05-shell-composer");
const channelsSrc = readDir("src/06-channels-messages");
const postChatSrc = readDir("src/07-post-chat");
const profileSrc = readDir("src/08-profile-right");

function makeClassList(initial = "") {
  const set = new Set(String(initial).split(/\s+/).filter(Boolean));
  return {
    add: (...cs) => cs.forEach((c) => c && set.add(c)),
    remove: (...cs) => cs.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) {
          set.delete(c);
          return false;
        }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    },
    contains: (c) => set.has(c),
    toString: () => Array.from(set).join(" "),
  };
}

function makeEl(tag = "div") {
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    scrollTop: 0,
    scrollHeight: 600,
    clientHeight: 300,
    _text: "",
    _html: "",
    classList: makeClassList(),
    get className() {
      return this.classList.toString();
    },
    set className(v) {
      this.classList = makeClassList(v);
    },
    get textContent() {
      return this._text || this.children.map((c) => c.textContent || "").join("");
    },
    set textContent(v) {
      this._text = String(v ?? "");
      this.children = [];
    },
    get innerHTML() {
      return this._html;
    },
    set innerHTML(v) {
      this._html = String(v ?? "");
      this.children.forEach((c) => {
        if (c) c.parentNode = null;
      });
      this.children = [];
      this._text = "";
      if (this._html.includes("nsc-topic-title")) {
        const top = makeEl("div");
        top.className = "nsc-topic-top";
        const title = makeEl("div");
        title.className = "nsc-topic-title";
        top.appendChild(title);
        const badge = makeEl("span");
        badge.className = this._html.includes("nsc-badge-dot") ? "nsc-badge-dot" : "nsc-badge-read";
        badge.outerHTML = "";
        top.appendChild(badge);
        const meta = makeEl("div");
        meta.className = "nsc-topic-meta";
        const s1 = makeEl("span");
        const s2 = makeEl("span");
        meta.appendChild(s1);
        meta.appendChild(s2);
        this.appendChild(top);
        this.appendChild(meta);
      }
    },
    get firstChild() {
      return this.children[0] || null;
    },
    get firstElementChild() {
      return this.children[0] || null;
    },
    get lastChild() {
      return this.children[this.children.length - 1] || null;
    },
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 ? this.parentNode.children[idx + 1] || null : null;
    },
    get nextElementSibling() {
      return this.nextSibling;
    },
    get isConnected() {
      return Boolean(this.parentNode);
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
      if (k === "class") this.className = String(v);
      if (k.startsWith("data-")) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    appendChild(child) {
      if (!child) return child;
      if (child._isFrag) {
        const items = child.children.slice();
        child.children = [];
        for (const c of items) this.appendChild(c);
        return child;
      }
      if (child.parentNode && typeof child.parentNode.removeChild === "function") {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode && typeof child.parentNode.removeChild === "function") {
        child.parentNode.removeChild(child);
      }
      const idx = this.children.indexOf(ref);
      child.parentNode = this;
      if (idx < 0) this.children.push(child);
      else this.children.splice(idx, 0, child);
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    replaceChildren(...nodes) {
      this.children.forEach((c) => {
        if (c) c.parentNode = null;
      });
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    replaceWith(node) {
      if (!this.parentNode) return;
      const p = this.parentNode;
      const idx = p.children.indexOf(this);
      if (idx >= 0) {
        if (node) {
          node.parentNode = p;
          p.children.splice(idx, 1, node);
        } else {
          p.children.splice(idx, 1);
        }
        this.parentNode = null;
      }
    },
    contains(target) {
      if (target === this) return true;
      return this.children.some((c) => typeof c.contains === "function" && c.contains(target));
    },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    removeEventListener(ev, fn) {
      if (!listeners.has(ev)) return;
      listeners.set(ev, listeners.get(ev).filter((f) => f !== fn));
    },
    dispatchEvent(evt) {
      const e = evt || {};
      if (!e.target) e.target = this;
      if (!e.preventDefault) e.preventDefault = () => {};
      if (!e.stopPropagation) e.stopPropagation = () => {};
      for (const fn of (listeners.get(e.type) || []).slice()) fn(e);
      return true;
    },
    click() {
      this.dispatchEvent({ type: "click" });
    },
    scrollTo(opts) {
      this._scrolledTo = opts;
      if (opts && typeof opts.top === "number") this.scrollTop = opts.top;
    },
    querySelectorAll(sel) {
      const res = [];
      const parts = String(sel).split(",").map((s) => s.trim()).filter(Boolean);
      const matchesOne = (node, s) => {
        if (s.includes(" ")) {
          const [parentSel, childSel] = s.split(/\s+/);
          if (!node.parentNode || !matchesOne(node.parentNode, parentSel)) return false;
          if (childSel === "span:first-child") return node.tagName === "SPAN" && node.parentNode.children[0] === node;
          if (childSel === "span:last-child") return node.tagName === "SPAN" && node.parentNode.children[node.parentNode.children.length - 1] === node;
          return matchesOne(node, childSel);
        }
        if (s.startsWith("#")) return node.id === s.slice(1);
        const mAttr = s.match(/^\.([a-z0-9_-]+)\[data-([a-z0-9-]+)="([^"]*)"\]$/i);
        if (mAttr) {
          const camel = mAttr[2].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          return node.classList?.contains(mAttr[1]) && node.dataset?.[camel] === mAttr[3];
        }
        if (s.startsWith(".")) {
          const classes = s.split(".").filter(Boolean);
          return classes.every((c) => node.classList && node.classList.contains(c));
        }
        return node.tagName === s.toUpperCase();
      };
      const walk = (node) => {
        for (const ch of node.children || []) {
          if (parts.some((p) => matchesOne(ch, p))) res.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return res;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
  };
  return el;
}

function makeNotifHarness() {
  const scrollEl = makeEl("div");
  scrollEl.id = "nsc-topic-scroll";
  const navEl = makeEl("div");
  navEl.id = "nsc-pane-nav";
  const toolbarEl = makeEl("div");
  toolbarEl.id = "nsc-list-toolbar";
  const bodyEl = makeEl("body");
  const openedPosts = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const timers = [];
  let timerId = 1;

  const state = {
    activeChannel: "reply-me",
    currentUserId: 7,
    currentPostId: "",
    selectedNotifKey: "",
    unreadLoaded: true,
    totalMessageUnread: null,
    notifFilterReadOnly: false,
    _sessionReadAnchorKeys: new Set(),
    unreadCounts: { atMe: 0, reply: 2, message: 0, sysNotice: 0 },
    notifData: {
      "at-me": { items: [], loading: false, loaded: false, error: null, marking: false },
      "reply-me": { items: [], loading: false, loaded: false, error: null, marking: false },
    },
    pmList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null, marking: false },
    sysNoticeList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null, marking: false },
    sysNoticeFilter: "all",
    readNotifs: {},
    readMap: {},
    channelData: {},
    searchKeyword: "",
    searchSession: { active: false },
    blacklist: [],
    blacklistNameSet: new Set(),
    removedFans: new Set(),
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
  };

  const api = { read: null, write: null };
  const ctx = vm.createContext({
    state,
    CHANNELS: [
      { id: "home", name: "首页", path: "/", group: "browse", icon: "<svg/>" },
      { id: "at-me", name: "@我", path: "__AT_ME__", group: "msg", icon: "<svg/>" },
      { id: "reply-me", name: "回复我", path: "__REPLY_ME__", group: "msg", icon: "<svg/>" },
      { id: "pm", name: "私信", path: "__PM__", group: "msg", icon: "<svg/>" },
      { id: "sys-notice", name: "通知", path: "__SYS_NOTICE__", group: "msg", icon: "<svg/>" },
    ],
    LS: { READ_NOTIFS: "nsc_v7_read_notifs", SYS_NOTICE_FILTER: "nsc_v7_sys_filter" },
    ICONS: { check: "<svg/>", refresh: "<svg/>", bell: "<svg/>", pm: "<svg/>", at: "<svg/>", reply: "<svg/>", layers: "<svg/>" },
    URL,
    AbortController,
    crypto: globalThis.crypto,
    document: {
      visibilityState: "visible",
      cookie: "",
      body: bodyEl,
      activeElement: null,
      createElement: makeEl,
      createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
      getElementById: (id) =>
        id === "nsc-topic-scroll" ? scrollEl : id === "nsc-pane-nav" ? navEl : id === "nsc-list-toolbar" ? toolbarEl : null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (ev, fn) => docListeners.set(ev, [...(docListeners.get(ev) || []), fn]),
      removeEventListener: (ev, fn) => docListeners.set(ev, (docListeners.get(ev) || []).filter((f) => f !== fn)),
    },
    window: {
      addEventListener: (ev, fn) => winListeners.set(ev, [...(winListeners.get(ev) || []), fn]),
      removeEventListener: (ev, fn) => winListeners.set(ev, (winListeners.get(ev) || []).filter((f) => f !== fn)),
      dispatchEvent() {},
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    setTimeout: (fn, delay) => {
      const id = timerId++;
      timers.push({ id, fn, delay: Number(delay || 0), cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    },
    setInterval: () => 0,
    clearInterval() {},
    safeGetLs: () => "",
    safeSetLs() {},
    safeDelLs() {},
    saveReadNotifs() {},
    ensureCurrentUserId: async () => state.currentUserId,
    fetch: async (url, opts = {}) => {
      const payload = opts && opts.method === "POST"
        ? (api.write ? await api.write(String(url), opts) : { success: true })
        : (api.read ? await api.read(String(url), opts) : {});
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    },
    openPostInChat: (meta) => {
      openedPosts.push({ url: meta?.url, meta, time: Date.now() });
    },
    createToolbarIconButton: ({ className = "nsc-chrome-btn", label = "", icon = "" } = {}) => {
      const b = makeEl("button");
      b.className = className;
      b.setAttribute("aria-label", label);
      b.innerHTML = icon;
      return b;
    },
    setToolbarActionBusy() {},
    restoreToolbarFocus() {},
    openPmConversation: () => {},
    openUserProfileModal() {},
    renderChatHeader() {},
    syncComposerMode() {},
    renderUserHubModal() {},
    registerAuthResetHook() {},
    registerAuthLoginHook() {},
    buildTopicHtml: () => "",
  });

  vm.runInContext(utilsSrc + "\n" + channelsSrc, ctx);
  return { ctx, state, api, scrollEl, toolbarEl, openedPosts, timers, docListeners, winListeners };
}

test("v7.29.54: residual unread closure — readback order (list->count), 350ms lag retry, explicit id=0/failure error, post-mark off-window auto-clear, and PM/5230 verification", async () => {
  const { ctx, state, api, timers } = makeNotifHarness();
  const callOrder = [];
  let replyServerViewed = false;
  let replyListReads = 0;
  let replyUnreadCount = 2; // 1 visible unread (#101) + 1 off-window older unread

  state.notifData["reply-me"].loaded = true;
  state.notifData["reply-me"].items = [
    { id: 101, rowKey: "reply-me:101:888:5", postId: "888", floorId: 5, viewed: false, serverViewed: false, ts: 200, title: "T1", author: "Alice" },
    { id: 100, rowKey: "reply-me:100:887:2", postId: "887", floorId: 2, viewed: true, serverViewed: true, ts: 100, title: "T0", author: "Bob" },
  ];

  api.write = async (url) => {
    callOrder.push(`POST:${url}`);
    if (url.includes("?all=true")) {
      replyUnreadCount = 0;
      return { success: true };
    }
    return { success: true };
  };
  api.read = async (url) => {
    callOrder.push(`GET:${url}`);
    if (url.includes("/api/notification/reply-to-me/list")) {
      if (url.includes("page=")) return { data: [] };
      replyListReads += 1;
      // Simulate 1st readback lagging behind write, 2nd readback (after 350ms) returning viewed: true
      if (replyListReads >= 2) {
        replyServerViewed = true;
        if (replyUnreadCount > 1) replyUnreadCount = 1; // 1 off-window older unread still left
      }
      return {
        data: [
          { id: 101, post_id: 888, floor_id: 5, viewed: replyServerViewed, created_at: "2026-12-30T10:00:00Z", title: "T1", commenter_name: "Alice" },
          { id: 100, post_id: 887, floor_id: 2, viewed: true, created_at: "2026-12-30T09:00:00Z", title: "T0", commenter_name: "Bob" },
        ],
      };
    }
    if (url.includes("/api/notification/unread-count")) {
      return { unreadCount: { atMe: 0, reply: replyUnreadCount, message: 0 } };
    }
    return {};
  };

  const p = ctx.markCategoryNotificationsRead("reply-me", [101]);
  // Wait for 1st readback to hit lag and schedule 350ms retry
  await new Promise((r) => setTimeout(r, 20));
  const lagTimer = timers.find((t) => !t.cleared && t.delay === 350);
  assert.ok(lagTimer, "read-after-write lag must schedule 350ms retry");
  lagTimer.fn();
  await p;

  const firstListIdx = callOrder.findIndex((c) => c.startsWith("GET:") && c.includes("/reply-to-me/list"));
  const firstCountIdx = callOrder.findIndex((c) => c.startsWith("GET:") && c.includes("/unread-count"));
  assert.ok(firstListIdx > 0 && firstCountIdx > firstListIdx, "readback must fetch notification list BEFORE unread-count");
  assert.ok(
    callOrder.some((c) => c.includes("POST:") && c.includes("/reply-to-me/markViewed?all=true")),
    "marking the last visible unread row must immediately trigger post-mark off-window auto-clear"
  );
  assert.equal(state.unreadCounts.reply, 0, "residual off-window reply unread must settle to 0");
  assert.equal(state.notifData["reply-me"].markError, "");

  // Explicit error when id === 0 instead of silently dropping
  await ctx.markNotificationViewed("reply-me", { id: 0, postId: "999", floorId: 1, viewed: false });
  assert.ok(state.notifData["reply-me"].markError, "missing notification id must surface explicit markError");

  // PM verification checks /message/with/:peerUid + sys-notice capped at 100 reuses synced pmList (zero PM refetch)
  const pmCalls = [];
  state.totalMessageUnread = 848;
  state.pmList = {
    accountId: 7,
    items: [{ uid: "42", unread: true, unreadIds: [701], ts: 500 }],
    unreadMsgIds: [701],
    loaded: true,
    loading: false,
    error: null,
    marking: false,
    scanComplete: true,
    countGeneration: 848,
  };
  state.sysNoticeList = {
    accountId: 7,
    items: Array.from({ length: 100 }, (_, i) => ({
      id: 9000 - i,
      sender_id: 5230,
      unread: true,
      ts: 1000 - i,
      title: `S${i}`,
    })),
    unreadMsgIds: Array.from({ length: 100 }, (_, i) => 9000 - i),
    loaded: true,
    loading: false,
    error: null,
    marking: false,
    cappedByServer: true,
    countGeneration: 848,
  };

  let remainingTotal = 848;
  let sys9000Marked = false;
  api.write = async (url, opts) => {
    pmCalls.push(`POST:${url}`);
    if (String(opts?.body || "").includes("9000")) sys9000Marked = true;
    remainingTotal -= 1;
    return { success: true };
  };
  api.read = async (url) => {
    pmCalls.push(`GET:${url}`);
    if (url.includes("/api/notification/message/with/42")) {
      return { msgArray: [{ id: 701, sender_id: 42, receiver_id: 7, viewed: true, content: "hi", created_at: "2026-12-30T10:00:00Z" }] };
    }
    if (url.includes("/api/notification/message/with/5230")) {
      const startId = sys9000Marked ? 8999 : 9000;
      return {
        msgArray: Array.from({ length: 100 }, (_, i) => ({
          id: startId - i, // 9000 slides off after POST
          sender_id: 5230,
          receiver_id: 7,
          viewed: false,
          content: `S${i}`,
          created_at: "2026-12-30T10:00:00Z",
        })),
      };
    }
    if (url.includes("/api/notification/message/list")) {
      return { msgArray: [] };
    }
    if (url.includes("/api/notification/unread-count")) {
      return { unreadCount: { atMe: 0, reply: 0, message: remainingTotal } };
    }
    return {};
  };

  await ctx.markMessageRowsRead("pm", state.pmList, ctx.createLatestGuard(), null, [701], ctx.applyPmRows, null, { verifyPeerUid: 42 });
  assert.ok(
    pmCalls.some((c) => c.includes("/api/notification/message/with/42")),
    "PM single-conversation mark must verify directly against /message/with/:peerUid"
  );

  pmCalls.length = 0;
  state.pmList.unreadMsgIds = [];
  state.pmList.items = [];
  state.pmList.loaded = true;
  state.pmList.scanComplete = true;
  state.pmList.countGeneration = state.messageCountGeneration;
  const sysMarkP = ctx.markSysNoticesRead([9000]);
  await new Promise((r) => setTimeout(r, 20));
  for (const t of timers.filter((x) => !x.cleared && x.delay === 350)) t.fn();
  await sysMarkP;
  assert.equal(
    pmCalls.some((c) => c.includes("/api/notification/message/list")),
    false,
    "sys-notice single click with synced pmList must NOT trigger redundant PM paging"
  );
  assert.ok(
    pmCalls.some((c) => c.startsWith("POST:") && c.includes("/api/notification/message/markViewed")),
    "markSysNoticesRead must POST to /api/notification/message/markViewed"
  );
  assert.equal(Boolean(state.sysNoticeList.markError), false, "100-row cap slide-off with decremented total must confirm cleanly");
});

test("v7.29.54: click smoothness — keyed DOM reconciliation, pointerdown deferral, session-read anchoring, and openPostInChat before markViewed", async () => {
  const { ctx, state, scrollEl, openedPosts, timers } = makeNotifHarness();
  state.activeChannel = "reply-me";
  state.notifData["reply-me"].loaded = true;
  state.notifData["reply-me"].items = [
    { id: 201, rowKey: "reply-me:201:501:3", postId: "501", floorId: 3, viewed: false, serverViewed: false, ts: 300, title: "Unread A", author: "A", url: "/post-501-1" },
    { id: 202, rowKey: "reply-me:202:502:4", postId: "502", floorId: 4, viewed: false, serverViewed: false, ts: 200, title: "Unread B", author: "B", url: "/post-502-1" },
    { id: 200, rowKey: "reply-me:200:500:1", postId: "500", floorId: 1, viewed: true, serverViewed: true, ts: 400, title: "Read Newer", author: "C", url: "/post-500-1" },
  ];

  ctx.renderTopicList();
  const initialNodes = scrollEl.children.slice();
  assert.equal(initialNodes.length, 3);
  assert.equal(initialNodes[0].dataset.rowKey, "reply-me:201:501:3");
  const nodeA = initialNodes[0];
  const nodeB = initialNodes[1];

  // Pointerdown guard defers background renderTopicList until pointerup
  scrollEl.dispatchEvent({ type: "pointerdown" });
  state.notifData["reply-me"].items[1].title = "Unread B Updated";
  ctx.renderTopicList();
  // Still deferred while pointer is down; DOM node identity preserved
  assert.strictEqual(scrollEl.children[0], nodeA);
  assert.strictEqual(scrollEl.children[1], nodeB);

  // Release pointer -> deferred flush reconciles in place keeping exact DOM nodes
  const upFn = timers.find((t) => !t.cleared && t.delay >= 300);
  assert.ok(upFn, "pointerdown guard should schedule safety timeout");
  ctx.renderTopicList({ force: true });
  assert.strictEqual(scrollEl.children[0], nodeA, "reconcileKeyedRows must preserve existing row DOM node A");
  assert.strictEqual(scrollEl.children[1], nodeB, "reconcileKeyedRows must preserve existing row DOM node B");

  // Click unread row A: opens post immediately, anchors row A in place (no violent jump below B/C), and marks .is-read/.is-selected
  nodeA.click();
  assert.equal(openedPosts.length, 1, "clicking notification row must open post immediately");
  assert.equal(String(openedPosts[0].meta.targetFloor), "3");
  assert.equal(nodeA.classList.contains("is-read"), true);
  assert.equal(nodeA.classList.contains("is-selected"), true);
  assert.ok(state._sessionReadAnchorKeys.size > 0, "clicked unread row must register a session-read anchor");

  // Re-sorting with session anchor keeps row A anchored above older read row even after viewed=true
  state.notifData["reply-me"].items[0].viewed = true;
  const anchoredOrder = ctx.sortNotificationRows(state.notifData["reply-me"].items, "reply-me").map((r) => r.id);
  assert.equal(anchoredOrder[0], 201, "session-read anchor keeps just-clicked row in place during session");

  // Clearing session anchors (channel switch / [最新]) drops row A behind unread B
  ctx.clearSessionReadAnchors();
  const freshOrder = ctx.sortNotificationRows(state.notifData["reply-me"].items, "reply-me").map((r) => r.id);
  assert.deepEqual(freshOrder, [202, 200, 201], "after clearing anchors, unread B comes first then read rows chronologically");
  // Let click-triggered async mark settle cleanly inside test scope
  await new Promise((r) => setTimeout(r, 15));
});

test("v7.29.54: reading-area performance — same-post fast paths, abort non-destruction, idempotent composer sync & idle readMap mirror", async () => {
  // 1) Same-post no-floor fast path & jumpToFloor abort returns null (never triggers abortAllPostPageRequests / room teardown)
  const msgsEl = makeEl("div");
  msgsEl.id = "nsc-chat-messages";
  msgsEl.scrollTop = 420;
  const titleEl = makeEl("h2");
  titleEl.id = "nsc-chat-title";
  const subEl = makeEl("div");
  subEl.id = "nsc-chat-subtitle";
  let abortAllCount = 0;
  let fetchDocCount = 0;
  let resolveSlowPage = null;

  const state = {
    currentPostId: "555",
    currentPostUrl: "/post-555-1",
    activePmPeer: null,
    chatViewSeq: 5,
    loadedPages: new Set([1]),
    currentRoom: {
      postId: "555",
      title: "Same Post",
      totalPages: 3,
      currentPageNum: 1,
      pages: [{ num: 1, href: "/post-555-1", cur: true }, { num: 2, href: "/post-555-2", cur: false }, { num: 3, href: "/post-555-3", cur: false }],
      op: { floorId: "0", author: "OP", html: "hi" },
      opObj: { floorId: "0", author: "OP", html: "hi" },
      comments: [{ floorId: "1", author: "U1", html: "c1" }],
      flatComments: [{ floorId: "1", author: "U1", html: "c1" }],
      pageMap: new Map([[1, [{ floorId: "1", author: "U1", html: "c1" }]]]),
    },
    roomCache: new Map(),
    registry: { bubbleEnhancers: [] },
    readMap: {},
    channelData: { home: { items: [{ postId: "777", replies: 3 }] } },
    blacklistNameSet: new Set(),
  };

  let idleScheduled = 0;
  let leftNavRenders = 0;
  const ctx = vm.createContext({
    state,
    LS: { READ_MAP: "nsc_v7_read_map" },
    ICONS: {},
    URL,
    CSS: { escape: String },
    AbortController,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-555-1" },
    document: {
      body: makeEl("body"),
      createElement: makeEl,
      getElementById: (id) =>
        id === "nsc-chat-messages" ? msgsEl : id === "nsc-chat-title" ? titleEl : id === "nsc-chat-subtitle" ? subEl : null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    window: {
      requestIdleCallback: (fn) => {
        idleScheduled += 1;
        fn();
        return idleScheduled;
      },
      cancelIdleCallback() {},
    },
    requestIdleCallback: (fn) => {
      idleScheduled += 1;
      fn();
      return idleScheduled;
    },
    cancelIdleCallback() {},
    setTimeout,
    clearTimeout,
    safeGetLs: () => "",
    safeSetLs() {},
    safeDelLs() {},
    nscIdbPut: async () => {},
    renderLeftNav: () => {
      leftNavRenders += 1;
    },
    abortAllPostPageRequests: () => {
      abortAllCount += 1;
    },
    fetchHtmlDoc: async () => {
      fetchDocCount += 1;
      return new Promise((resolve) => {
        resolveSlowPage = resolve;
      });
    },
    registerBubbleEnhancer() {},
    updateTopicListSelection() {},
    syncBrowserUrl() {},
    isBrowsePath: () => true,
  });
  vm.runInContext(utilsSrc + "\n" + postChatSrc, ctx);

  // Fast path 1: re-clicking same post without targetFloor scrolls to top without rebuilding or calling abortAllPostPageRequests
  await ctx.openPostInChat({ postId: "555", url: "/post-555-1", title: "Same Post" });
  assert.equal(msgsEl.scrollTop, 0, "same-post click without targetFloor must scroll smoothly to top");
  assert.equal(abortAllCount, 0, "same-post click must NOT tear down room or abort requests");
  assert.equal(fetchDocCount, 0, "same-post click must NOT re-fetch page 1");

  // Fast path 2: cross-page jump probe aborted by clearActiveJumpTarget() returns null and does NOT fall through to room teardown
  const jumpPromise = ctx.openPostInChat({ postId: "555", url: "/post-555-1", targetFloor: "25" });
  await new Promise((r) => setTimeout(r, 15));
  assert.match(subEl.innerHTML, /定位 #25 楼中/, "cross-page jump must give immediate subtitle feedback");
  ctx.clearActiveJumpTarget();
  if (resolveSlowPage) resolveSlowPage(null);
  await jumpPromise;
  assert.equal(abortAllCount, 0, "aborted cross-page jump must NOT fall through to abortAllPostPageRequests()");
  assert.ok(state.currentRoom, "aborted cross-page jump must preserve currentRoom intact");

  // markPostOpenedAsRead schedules mirror via requestIdleCallback and skips redundant renderLeftNav on unchanged re-open
  ctx.markPostOpenedAsRead({ postId: "777", title: "P", author: "A", replies: 3 });
  const firstRenders = leftNavRenders;
  const firstIdle = idleScheduled;
  assert.ok(firstIdle >= 1, "markPostOpenedAsRead must schedule LS mirror via requestIdleCallback");
  ctx.markPostOpenedAsRead({ postId: "777", title: "P", author: "A", replies: 3 });
  assert.equal(leftNavRenders, firstRenders, "re-opening already-read post with same reply count must skip redundant renderLeftNav()");

  // Structural invariants on composer fast-path & two-phase blockquote flush
  assert.match(composerSrc, /_activeComposerMode === "post"/, "syncComposerMode must fast-path idempotent post->post switches");
  assert.match(
    postChatSrc,
    /applyMessageFilters\(\);\s*if \(typeof flushPendingBlockquoteMeasures === "function"\) flushPendingBlockquoteMeasures\(\);/,
    "applyMessageFilters must run before flushPendingBlockquoteMeasures"
  );
});

test("v7.29.54: refined macOS list selection, floor glow, focus-visible & switching fade CSS invariants across Light/Dusk/Dark", () => {
  // 1) Shell-scoped Light/Dark/Dusk highlight tokens
  assert.match(stylesSrc, /:is\(#nsc-app-shell,\s*#nsc-hub-backdrop\)\s*\{[\s\S]*?--nsc-item-sel-bg:[\s\S]*?--nsc-flash-self-rim:/);
  assert.match(stylesSrc, /body:is\(\.dark-layout,\s*\[data-nsc-theme="dark"\]\)\s*:is\(#nsc-app-shell,\s*#nsc-hub-backdrop\)\s*\{[\s\S]*?--nsc-item-sel-bar:/);
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk\s*:is\(#nsc-app-shell,\s*#nsc-hub-backdrop\)\s*\{[\s\S]*?--nsc-item-sel-bg:/);

  // 2) macOS list selection bar, user-select: none, stable font-weight 600 on read selected title
  assert.match(stylesSrc, /:is\(\.nsc-topic-item,\s*\.nsc-sn-card\)::before\s*\{[\s\S]*?width:\s*2\.5px;/);
  assert.match(stylesSrc, /\.nsc-topic-item\.is-selected\.is-read \.nsc-topic-title\s*\{\s*color:\s*var\(--nsc-text\);\s*font-weight:\s*600;\s*\}/);
  assert.match(stylesSrc, /\.nsc-sn-card\s*\{[\s\S]*?user-select:\s*none;/);

  // 3) Refined floor highlight: narrowed floor-tag selector, self-thread included, gentle switching fade & focus-visible suppression
  assert.match(stylesSrc, /\.nsc-msg\.nsc-flash > \.nsc-msg-main > \.nsc-msg-meta > \.nsc-floor-tag/);
  assert.match(stylesSrc, /\.nsc-chat-messages\.is-switching\s*\{[\s\S]*?opacity:\s*0\.78;[\s\S]*?transition-delay:\s*80ms;/);
  assert.match(stylesSrc, /#nsc-app-shell :is\(button,\s*a,\s*\[tabindex\]\):focus:not\(:focus-visible\)\s*\{\s*outline:\s*none;\s*\}/);
  assert.doesNotMatch(configSrc, /NOTIF_SORT|notifSortUnreadFirst/);
  assert.doesNotMatch(profileSrc, /notif-sort-\$\{kind\}/);
});
