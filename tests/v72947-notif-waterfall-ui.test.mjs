import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const configSrc = readCoreModule("01-config-icons");
const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const shellSrc = readCoreModule("05-shell-composer");
const channelsSrc = readCoreModule("06-channels-messages");
const postChatSrc = readCoreModule("07-post-chat");
const profileSrc = readCoreModule("08-profile-right");

function makeMockEl(tag = "div") {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    innerHTML: "",
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    },
    children: [],
    parentNode: null,
    isConnected: true,
    offsetWidth: 100,
    offsetHeight: 80,
    clientHeight: 80,
    scrollHeight: 80,
    scrollTop: 0,
    get childElementCount() { return this.children.length; },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      if (child && typeof child === "object") child.parentNode = el;
      this.children.push(child);
      return child;
    },
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    },
    insertBefore(child, ref) {
      if (child && typeof child === "object") child.parentNode = el;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    },
    replaceChildren(...nodes) {
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    },
    remove() {
      if (this.parentNode && Array.isArray(this.parentNode.children)) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
      }
      this.parentNode = null;
    },
    addEventListener(ev, fn) { listeners.set(ev, fn); },
    click() { listeners.get("click")?.({ stopPropagation() {}, preventDefault() {} }); },
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ top: 0, bottom: 80, height: 80 }),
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

test("v7.29.47: Hub skipCounts fetchNotifications survives concurrent fetchUnreadCounts, chronological sort + lowercase z date + serverOrder tie-break + 100-row cap notice work", async () => {
  const atDeferred = deferred();
  const state = {
    activeChannel: "at-me",
    currentUserId: 9,
    unreadLoaded: true,
    totalMessageUnread: null,
    unreadCounts: { atMe: 2, reply: 0, message: 0, sysNotice: 0 },
    notifData: {
      "at-me": { items: [], loaded: false, loading: false },
      "reply-me": { items: [], loaded: false, loading: false },
    },
    pmList: { items: [], loaded: false, loading: false, unreadMsgIds: [] },
    sysNoticeList: { items: [], loaded: false, loading: false, unreadMsgIds: [] },
    readNotifs: {},
    channelData: {},
    searchSession: { active: false },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
  };

  const makeNotifRow = (id, viewed, createdAt) => ({
    id,
    viewed,
    post_id: 1000 + id,
    floor_id: id,
    created_at: createdAt,
    title: `帖子 ${id}`,
    commenter_name: "Alice",
    commenter_id: 55,
  });

  const sysBatch = Array.from({ length: 100 }, (_, i) => ({
    id: 5000 - i,
    viewed: false,
    sender_id: 5230,
    receiver_id: 9,
    content: `通知 ${i}`,
    created_at: "2026-12-29T10:00:00z",
  }));

  const ctx = vm.createContext({
    state,
    CHANNELS: [
      { id: "at-me", name: "@我", group: "msg" },
      { id: "reply-me", name: "回复", group: "msg" },
      { id: "pm", name: "私信", group: "msg" },
      { id: "sys-notice", name: "通知", group: "msg" },
    ],
    LS: { READ_NOTIFS: "nsc_v7_read_notifs" },
    ICONS: { check: "<svg/>", refresh: "<svg/>", bell: "<svg/>", pm: "<svg/>", at: "<svg/>", reply: "<svg/>" },
    URL,
    AbortController,
    document: {
      visibilityState: "visible",
      body: makeMockEl("body"),
      createElement: makeMockEl,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    window: {},
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    setTimeout: () => 0,
    clearTimeout() {},
    escHtml: String,
    safeGetLs: () => "",
    safeSetLs() {},
    loadJson: () => ({}),
    saveJson() {},
    detectCurrentUser() {},
    formatChineseTime: () => "刚刚",
    renderTopicList() {},
    renderListToolbar() {},
    updateNavBadges() {},
    renderUserHubIfOpen() {},
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx);
  ctx.fetchJsonWithTimeout = async (url) => {
    if (url === "/api/notification/unread-count") {
      return { unreadCount: { atMe: 2, reply: 0, message: 812 } };
    }
    if (url === "/api/notification/at-me/list") {
      return atDeferred.promise;
    }
    if (url.startsWith("/api/notification/message/with/5230")) {
      // Simulates official server ignoring ?page=2 and returning the same 100 rows
      return { msgArray: sysBatch };
    }
    if (url.startsWith("/api/notification/message/list")) {
      return { msgArray: [] };
    }
    return { data: [] };
  };

  // 1) Lowercase 'z' UTC date parses identically to uppercase 'Z'
  assert.equal(
    ctx.parseFlexibleDate("2026-12-29T12:34:56z"),
    ctx.parseFlexibleDate("2026-12-29T12:34:56Z"),
    "parseFlexibleDate must treat lowercase z as UTC"
  );

  // 2) Hub skipCounts race: fetchNotifications(skipCounts: true) starts while fetchUnreadCounts("at-me") resolves faster
  const listPromise = ctx.fetchNotifications("at-me", false, null, { skipCounts: true });
  await ctx.fetchUnreadCounts("at-me");
  atDeferred.resolve({
    data: [
      makeNotifRow(10, true, "2026-12-29T12:00:00z"),
      makeNotifRow(12, false, "2026-12-29T11:00:00z"),
      makeNotifRow(11, false, "2026-12-29T11:00:00z"),
    ],
  });
  await listPromise;

  assert.equal(state.notifData["at-me"].loaded, true, "Hub skipCounts fetch must NOT be dropped by concurrent fetchUnreadCounts");
  assert.equal(state.notifData["at-me"].items.length, 3);

  // 3) Permanent unread-first sorting + deterministic serverOrder tie-breaker (and ignoreAnchors read-only chronological view)
  const unreadFirst = ctx.sortNotificationRows(state.notifData["at-me"].items);
  assert.deepEqual(
    Array.from(unreadFirst, (x) => x.id),
    [12, 11, 10],
    "unread-first permanently puts unread rows ahead of newer read rows and preserves serverOrder on equal timestamps"
  );

  // 4) Official with/5230 100-row cap detection:
  //    - When PM scan completed cleanly (0 unread PMs), full remaining count (812) attributes to sys-notice with 0 unassigned.
  //    - When PM scan is incomplete/errored, unassignedMessageNotice still explains the 100-row server window cap.
  assert.equal(state.sysNoticeList.cappedByServer, true, "repeated page 2 rows from with/5230 must set cappedByServer");
  assert.equal(state.unreadCounts.sysNotice, 812);
  assert.equal(state.unassignedMessageUnread, 0);
  state.pmList.scanComplete = false;
  ctx.projectMessageUnread();
  assert.equal(state.unreadCounts.sysNotice, 100);
  assert.equal(state.unassignedMessageUnread, 712);
  assert.match(ctx.unassignedMessageNotice(), /另有 712 条较早未读消息超出官方接口单次返回窗口（100 条）/);

  // 5) Redundant LS.NOTIF_SORT & sort-mode toggles removed; in-place timestamp patch & full Hub sys-notice preserved
  assert.doesNotMatch(configSrc, /NOTIF_SORT:\s*"nsc_v7_notif_sort"/);
  assert.doesNotMatch(channelsSrc, /toolbarAction\s*=\s*"sort-mode"/);
  assert.match(channelsSrc, /if \(timeMetaEl\.textContent !== nextMeta\) timeMetaEl\.textContent = nextMeta;/);
  assert.doesNotMatch(profileSrc, /notif-sort-\$\{kind\}/);
  assert.doesNotMatch(profileSrc, /grouped\.slice\(0,\s*100\)/, "Hub sys-notice list must not hard-slice at 100");
});

test("v7.29.47: flashFloorElement clears .is-switching, swaps previous highlight, replays after smooth scroll, and cleans up after timer", () => {
  const timers = [];
  let timerSeq = 1;
  const msgsEl = makeMockEl("div");
  msgsEl.id = "nsc-chat-messages";
  msgsEl.classList.add("is-switching");

  const floorA = makeMockEl("div");
  const floorB = makeMockEl("div");

  const ctx = vm.createContext({
    state: { currentRoom: null, loadedPages: new Set(), chatViewSeq: 1, registry: { bubbleEnhancers: [] } },
    LS: {},
    ICONS: {},
    URL,
    CSS: { escape: String },
    AbortController,
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    document: {
      body: makeMockEl("body"),
      createElement: makeMockEl,
      getElementById: (id) => (id === "nsc-chat-messages" ? msgsEl : null),
      querySelector: () => null,
    },
    setTimeout: (fn, delay) => {
      const id = timerSeq++;
      timers.push({ id, fn, delay, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    },
    registerBubbleEnhancer() {},
  });
  vm.runInContext(utilsSrc + postChatSrc, ctx);

  ctx.flashFloorElement(floorA, { replayAfterSmooth: true });
  assert.equal(msgsEl.classList.contains("is-switching"), false, "flashFloorElement must clear .is-switching so spotlight isn't dimmed");
  assert.equal(floorA.classList.contains("nsc-flash"), false, "smooth jump waits 220ms before single-play glow (no double twitch)");
  const delayedStart = timers.find((t) => !t.cleared && t.delay === 220);
  assert.ok(delayedStart, "smooth jump must schedule 220ms delayed single-play start");
  assert.ok(timers.some((t) => !t.cleared && t.delay === 1720), "smooth jump must schedule 1720ms cleanup");
  delayedStart.fn();
  assert.equal(floorA.classList.contains("nsc-flash"), true, "target floor must receive .nsc-flash once smooth scroll settles");

  // Flashing floor B immediately removes floor A's highlight and cancels floor A's timers
  ctx.flashFloorElement(floorB, { replayAfterSmooth: false });
  assert.equal(floorA.classList.contains("nsc-flash"), false, "previous floor highlight must be cleared on new flash");
  assert.equal(floorB.classList.contains("nsc-flash"), true);

  // Firing floor B's 1550ms cleanup timer removes .nsc-flash cleanly
  const cleanupTimer = timers.find((t) => !t.cleared && t.delay === 1550);
  assert.ok(cleanupTimer, "instant jump must schedule 1550ms cleanup timer");
  cleanupTimer.fn();
  assert.equal(floorB.classList.contains("nsc-flash"), false, ".nsc-flash must auto-remove after spotlight completes");
});

test("v7.29.47: Multi-page prefetch cache hit, promotable in-flight dedup, no-store invalidation, pager memoization, and batched blockquote flush", async () => {
  const timers = [];
  let timerSeq = 1;
  const fetchCalls = [];
  const p2Deferred = deferred();
  let useDeferredP2 = false;

  const makePageDoc = (pageNum, floors, totalPages = 3) => ({
    title: "测试多页帖",
    _pages: Array.from({ length: totalPages }, (_, i) => ({ num: i + 1, href: `/post-888-${i + 1}`, cur: i + 1 === pageNum })),
    querySelector: (sel) => (sel === ".nsk-post .content-item" && pageNum === 1 ? { id: "0" } : null),
    querySelectorAll: (sel) => (sel === "ul.comments li.content-item" ? floors.map((f) => ({ id: String(f) })) : []),
  });

  const msgsEl = makeMockEl("div");
  msgsEl.id = "nsc-chat-messages";
  const pagerHost = makeMockEl("div");
  pagerHost.id = "nsc-header-pager-host";
  let pagerBuilds = 0;

  const state = {
    activePmPeer: null,
    currentPostId: "888",
    currentPostUrl: "/post-888-1",
    currentRoom: null,
    loadedPages: new Set(),
    loadingNextPage: false,
    loadingPrevPage: false,
    chatViewSeq: 1,
    nativePostId: "",
    opAuthor: "Op",
    currentUser: "Me",
    currentUserId: "7",
    blacklist: [],
    onlyOp: false,
    onlyMember: "",
    threadsCollapsed: false,
    registry: { bubbleEnhancers: [] },
  };

  const ctx = vm.createContext({
    state,
    LS: {},
    ICONS: {},
    URL,
    CSS: { escape: String },
    AbortController,
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    document: {
      visibilityState: "visible",
      body: makeMockEl("body"),
      createElement: makeMockEl,
      createDocumentFragment: () => makeMockEl("frag"),
      getElementById: (id) => {
        if (id === "nsc-chat-messages") return msgsEl;
        if (id === "nsc-header-pager-host") return pagerHost;
        return null;
      },
      querySelector: () => null,
    },
    setTimeout: (fn, delay) => {
      const id = timerSeq++;
      timers.push({ id, fn, delay, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    },
    requestAnimationFrame: (fn) => fn(),
    escHtml: String,
    registerBubbleEnhancer() {},
    markPostOpenedAsRead() {},
    updateTopicListSelection() {},
    syncBrowserUrl() {},
    isBrowsePath: () => false,
    hidePageRail() {},
    syncPageRailUi() {},
    syncChatSubtitleStats() {},
    applyMessageFilters() {},
    observeMemberBadgesIn() {},
    reconcileChatPageChunks() {},
  });
  vm.runInContext(utilsSrc + postChatSrc, ctx);
  ctx.markPostOpenedAsRead = () => {};
  ctx.parsePagesFromDoc = (doc) => doc._pages || [];
  ctx.extractPostMetaFromTempScript = () => new Map();
  ctx.extractCommentObject = (el, isOp, pNum) => ({
    floorId: isOp ? "0" : String(el.id),
    author: isOp ? "Op" : "User",
    uid: isOp ? "1" : "2",
    pageNum: pNum,
    bodyHtml: "<p>msg</p>",
    replyToFloor: "",
  });
  ctx.renderChatRoom = () => {};
  ctx.appendRoomCommentsIncrementally = (room, doc, pNum) => {
    state.loadedPages.add(pNum);
    room.flatComments.push({ floorId: String(pNum * 10), author: "User", pageNum: pNum });
    return 1;
  };
  const origRenderPager = ctx.renderChatPagerInto;
  ctx.renderChatPagerInto = (wrap, room) => {
    pagerBuilds++;
    return origRenderPager(wrap, room);
  };
  ctx.fetchPostPageDoc = async (url, opts = {}) => {
    fetchCalls.push({ url, cache: opts.cache || "" });
    if (url === "/post-888-2" && useDeferredP2) return p2Deferred.promise;
    const m = url.match(/\/post-888-(\d+)/);
    const p = m ? Number(m[1]) : 1;
    return makePageDoc(p, [p * 10 - 1, p * 10], 3);
  };

  // 1) renderPostDocument with skipPrefetch: true does NOT fire prefetch; default schedules prefetch
  timers.length = 0;
  ctx.renderPostDocument(makePageDoc(1, [1, 2], 3), "/post-888-1", false, { title: "测试" }, { bumpSeq: false, skipPrefetch: true });
  assert.equal(timers.filter((t) => !t.cleared).length, 0, "skipPrefetch: true must not schedule background prefetch");

  ctx.renderPostDocument(makePageDoc(1, [1, 2], 3), "/post-888-1", false, { title: "测试" }, { bumpSeq: false });
  const prefetchTimer = timers.find((t) => !t.cleared && t.delay === 450);
  assert.ok(prefetchTimer, "multi-page renderPostDocument must schedule adjacent page prefetch");

  // 2) Promotable in-flight deduplication: start prefetch for page 2, then call tryAutoLoadNextPage while still in-flight
  useDeferredP2 = true;
  prefetchTimer.fn();
  await Promise.resolve();
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, "/post-888-2");
  assert.equal(ctx.hasPrefetchedPostPage(state.currentRoom, "next"), true, "in-flight prefetch must count as warm");

  const loadNextPromise = ctx.tryAutoLoadNextPage();
  // Cancelling background prefetches must NOT abort the promoted foreground load!
  ctx.cancelPostPagePrefetches();
  assert.equal(fetchCalls.length, 1, "tryAutoLoadNextPage must share the in-flight prefetch instead of issuing a second request");
  p2Deferred.resolve(makePageDoc(2, [19, 20], 3));
  await loadNextPromise;
  assert.equal(state.loadedPages.has(2), true, "promoted prefetch must complete and mark page 2 loaded");

  // 3) Prefetch cache hit: fire scheduled page-3 prefetch, let it land in cache, then tryAutoLoadNextPage hits 0 extra fetches
  useDeferredP2 = false;
  const p3Timer = timers.find((t) => !t.cleared && t.delay === 260);
  assert.ok(p3Timer, "tryAutoLoadNextPage must schedule next-next page prefetch");
  p3Timer.fn();
  await new Promise((r) => setImmediate(r));
  const callsAfterWarm = fetchCalls.length;
  assert.equal(callsAfterWarm, 2, "page 3 prefetch should fetch once into cache");
  assert.equal(fetchCalls[1].url, "/post-888-3");

  await ctx.tryAutoLoadNextPage();
  assert.equal(fetchCalls.length, callsAfterWarm, "tryAutoLoadNextPage must consume prefetched page 3 with zero extra network calls");
  assert.equal(state.loadedPages.has(3), true);

  // 4) cache: "no-store" bypasses & invalidates prefetched cache
  await ctx.loadPostPageDoc("/post-888-2", { prefetch: true });
  const callsBeforeNoStore = fetchCalls.length;
  await ctx.loadPostPageDoc("/post-888-2", { cache: "no-store" });
  assert.equal(fetchCalls.length, callsBeforeNoStore + 1, "cache: no-store must bypass prefetch cache and hit network");
  assert.equal(fetchCalls[fetchCalls.length - 1].cache, "no-store");

  // 5) syncChatPagerUi memoizes by signature and skips redundant rebuilds
  pagerBuilds = 0;
  ctx.syncChatPagerUi(state.currentRoom);
  ctx.syncChatPagerUi(state.currentRoom);
  ctx.syncChatPagerUi(state.currentRoom);
  assert.equal(pagerBuilds, 1, "syncChatPagerUi must memoize unchanged pager state across scroll ticks");

  // 6) Batched blockquote flush queues detached fragment nodes and executes all in one read-then-write pass
  const bq1 = makeMockEl("blockquote");
  bq1.clientHeight = 76;
  bq1.scrollHeight = 180;
  const bq2 = makeMockEl("blockquote");
  bq2.clientHeight = 76;
  bq2.scrollHeight = 200;
  const box = makeMockEl("div");
  box.isConnected = false;
  box.querySelectorAll = (sel) => (sel === "blockquote" ? [bq1, bq2] : []);
  // Hold rAF so we can flush synchronously on demand after fragment mount
  let queuedRaf = null;
  ctx.requestAnimationFrame = (fn) => { queuedRaf = fn; return 1; };
  ctx.bindCollapsibleBlockquotes(box);
  assert.equal(bq1.classList.contains("is-collapsible"), false, "detached fragment blockquotes should defer until batch flush/rAF");
  box.isConnected = true;
  ctx.flushPendingBlockquoteMeasures();
  assert.equal(bq1.classList.contains("is-collapsible"), true);
  assert.equal(bq2.classList.contains("is-collapsible"), true);
  assert.ok(queuedRaf !== null, "rAF was scheduled before synchronous flush");
});

test("v7.29.47: Hub minimal/glass/neon redesign and .nsc-flash spotlight CSS invariants hold across Light, Dusk & Dark", () => {
  // 1) Neon obsidian stage locally rebinds --nsc-* tokens & color-scheme: dark
  assert.match(stylesSrc, /body\[data-nsc-kpi-style="neon"\] \.nsc-hub-body:has\(> \.nsc-progress-card\),\s*body\[data-nsc-feed-style="neon"\] \.nsc-hub-body:has\(> \.nsc-hub-feed-list\)\s*\{[\s\S]*?color-scheme:\s*dark;[\s\S]*?--nsc-text:\s*#f1f5f9;[\s\S]*?--nsc-seg-thumb-bg:/);

  // 2) Neon Lv1-Lv9 fluorescent overrides have higher specificity than Dusk rules in 03-chat-editor.js
  for (let lv = 1; lv <= 9; lv++) {
    assert.ok(
      stylesSrc.includes(`body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="${lv}"]`),
      `Neon must override Lv ${lv} pill color inside obsidian progress card`
    );
  }

  // 3) Dark + Glass KPI chip hover has dedicated dark override (no harsh white border flash)
  assert.match(stylesSrc, /body:is\(\.dark-layout,\s*\[data-nsc-theme="dark"\]\)\[data-nsc-kpi-style="glass"\] \.nsc-progress-card \.nsc-hub-kpi-chip:hover/);

  // 4) Feed rows elevate z-index on hover so contain: layout style never clips glow
  assert.match(stylesSrc, /\.nsc-hub-feed-list \.nsc-hub-row:hover\s*\{\s*z-index:\s*2;\s*\}/);

  // 5) .nsc-flash spotlight has refined macOS hold plateau, self-bubble & self-thread adaptive rim/halo (zero #f59e0b), thread row wash, scoped floor badge pop, and reduced-motion fallback
  assert.match(stylesSrc, /@keyframes nscFlashBubble[\s\S]*?14%,\s*54%/);
  assert.match(stylesSrc, /@keyframes nscFlashSelfBubble[\s\S]*?--nsc-flash-self-rim[\s\S]*?--nsc-flash-self-halo/);
  assert.doesNotMatch(stylesSrc, /@keyframes nscFlashSelfBubble[\s\S]*?#f59e0b/);
  assert.match(stylesSrc, /\.nsc-thread-item\.nsc-flash\.is-self-thread > \.nsc-thread-body > \.nsc-thread-content/);
  assert.match(stylesSrc, /@keyframes nscFlashRowWash/);
  assert.match(stylesSrc, /@keyframes nscFlashFloorBadge/);
  assert.match(stylesSrc, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.nsc-msg\.nsc-flash:not\(\.is-self\)/);

  // 6) Scroll handler passes read metrics to syncActivePageFromScroll and gates upward prepend on scrollingUp
  assert.match(shellSrc, /syncActivePageFromScroll\(\{ scrollTop: curTop, scrollHeight: curH, clientHeight: viewH \}\)/);
  assert.match(shellSrc, /if \(scrollingUp\)\s*\{[\s\S]*?tryAutoLoadPrevPage\(\);/);
  assert.match(shellSrc, /if \(!img\.getAttribute\("decoding"\)\) img\.setAttribute\("decoding", "async"\);/);
  assert.match(shellSrc, /if \(!isOpCard && !img\.getAttribute\("loading"\)\) img\.setAttribute\("loading", "lazy"\);/);
});
