import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const shellSrc = readCoreModule("05-shell-composer");
const channelsSrc = readCoreModule("06-channels-messages");
const postChatSrc = readCoreModule("07-post-chat");
const profileSrc = readCoreModule("08-profile-right");
const hubAnalyticsSrc = fs.readFileSync(new URL("../src/plugins/core-hub-analytics.js", import.meta.url), "utf8");
const rightServicesSrc = fs.readFileSync(new URL("../src/plugins/core-right-services.js", import.meta.url), "utf8");

function makeMockEl(tag = "div") {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  let _html = "";
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    title: "",
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    nextSibling: null,
    isConnected: true,
    clientHeight: 0,
    scrollHeight: 0,
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c);
          return true;
        }
        if (force) { classes.add(c); return true; }
        classes.delete(c);
        return false;
      },
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatch(ev, eventObj = {}) {
      const fns = listeners.get(ev) || [];
      for (const fn of fns) fn(eventObj);
    },
    click(eventObj = {}) {
      this.dispatch("click", { stopPropagation() {}, preventDefault() {}, target: this, ...eventObj });
    },
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      if (this.children.length > 0) this.children[this.children.length - 1].nextSibling = child;
      this.children.push(child);
      return child;
    },
    insertAdjacentElement(pos, child) {
      if (pos === "afterend" && this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        child.parentNode = this.parentNode;
        this.parentNode.children.splice(idx + 1, 0, child);
      }
      return child;
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children = []; },
  };
  return el;
}

test("v7.29.46: Stardust Full Analytics deduplicates double-entry transfer mirrors, respects diff sign, avoids system self-attribution, and invalidates legacy v1 IDB cache", async () => {
  const idbStore = new Map();
  const state = {
    currentUserId: 48852,
    currentUser: "Target48852",
    hubTab: "stardust",
    hubStardustView: "analytics",
    userCache: {},
    registry: { hubSubViews: {}, hubTabs: [], navItems: [], userActions: [], bubbleEnhancers: [], themes: [] },
  };
  const ctx = vm.createContext({
    state,
    LS: {},
    ICONS: { external: "<ext/>", close: "<x/>", refresh: "<r/>", copy: "<c/>", stardust: "<s/>" },
    AbortController,
    document: {
      createElement: makeMockEl,
      getElementById: () => null,
      querySelector: () => null,
    },
    window: {},
    setTimeout,
    clearTimeout,
    escHtml: String,
    registerHubSubView(tab, spec) { state.registry.hubSubViews[tab] = spec; },
    registerAuthResetHook() {},
    renderUserHubIfOpen() {},
    detectCurrentUser() {},
    ensureCurrentUserId: async () => 48852,
    nscIdbGet: async (k) => idbStore.get(k) || null,
    nscIdbSet: async (k, v) => { idbStore.set(k, v); },
    fetchWithTimeout: async () => ({ ok: true, json: async () => ({ records: [], exist_more: false }) }),
  });
  vm.runInContext(utilsSrc, ctx);
  ctx.nscIdbGet = async (k) => idbStore.get(k) || null;
  ctx.nscIdbSet = async (k, v) => { idbStore.set(k, v); };
  // Expose internal helpers from core-hub-analytics for direct behavioral verification
  const instrumented = hubAnalyticsSrc.replace(
    "    registerHubSubView(\"stardust\", {",
    "    globalThis.__sdTest = { normalizeStardustRecords, computeStardustSummary, buildStardustRankList, loadStardustCacheFromIdb, saveStardustCache, setStardustMemCache, _stardustUidCache, _sdIdbChecked, STARDUST_CACHE_SCHEMA_VERSION };\n    registerHubSubView(\"stardust\", {"
  );
  vm.runInContext(instrumented, ctx);
  const sd = ctx.__sdTest;
  assert.ok(sd, "plugin test hooks must mount");

  // Double-entry fixture: member_id=48852 has both +150 received and -40/-60 sent;
  // peer_id=48852 has distinct-ID mirror rows (-150, +40, +60) PLUS 3 sent upvotes (ref_id=10).
  const rawRows = [
    // member_id=48852 (_querySide: "recv")
    { id: 1001, member_id: 48852, peer_id: 101, diff: 1, ref_id: 10, created_at: "2026-12-28T10:00:00Z" },
    { id: 1002, member_id: 48852, peer_id: 102, diff: 1, ref_id: 10, created_at: "2026-12-28T10:01:00Z" },
    { id: 2001, member_id: 48852, peer_id: 201, diff: 150, ref_id: 100, created_at: "2026-12-28T10:02:00Z" },
    { id: 2002, member_id: 48852, peer_id: 202, diff: -40, ref_id: 100, created_at: "2026-12-28T10:03:00Z" },
    { id: 2003, member_id: 48852, peer_id: 203, diff: -60, ref_id: 100, created_at: "2026-12-28T10:04:00Z" },
    // System adjustment row with peer_id=0 (must NOT attribute to self 48852!)
    { id: 2004, member_id: 48852, peer_id: 0, diff: 10, ref_id: 100, created_at: "2026-12-28T10:04:30Z" },
    // peer_id=48852 (_querySide: "sent") - counterparty mirror rows with DIFFERENT IDs + sent upvotes
    { id: 3001, member_id: 201, peer_id: 48852, diff: -150, ref_id: 100, _querySide: "sent", created_at: "2026-12-28T10:02:00Z" },
    { id: 3002, member_id: 202, peer_id: 48852, diff: 40, ref_id: 100, _querySide: "sent", created_at: "2026-12-28T10:03:00Z" },
    { id: 3003, member_id: 203, peer_id: 48852, diff: 60, ref_id: 100, _querySide: "sent", created_at: "2026-12-28T10:04:00Z" },
    { id: 4001, member_id: 301, peer_id: 48852, diff: 1, ref_id: 10, _querySide: "sent", created_at: "2026-12-28T10:05:00Z" },
    { id: 4002, member_id: 301, peer_id: 48852, diff: 1, ref_id: 10, _querySide: "sent", created_at: "2026-12-28T10:06:00Z" },
    { id: 4003, member_id: 302, peer_id: 48852, diff: 1, ref_id: 10, _querySide: "sent", created_at: "2026-12-28T10:07:00Z" },
  ];
  const normalized = sd.normalizeStardustRecords(rawRows, "48852");
  const summary = sd.computeStardustSummary(normalized, "48852");

  assert.equal(summary.upvoteInCount, 2);
  assert.equal(summary.upvoteOutCount, 3);
  assert.equal(summary.transferInCount, 2, "only genuine member_id diff>0 transfers (201 + system)");
  assert.equal(summary.transferInStardust, 160);
  assert.equal(summary.transferOutCount, 2, "only genuine member_id diff<0 transfers (202 + 203), never mirrored");
  assert.equal(summary.transferOutStardust, 100);
  assert.equal(summary.totalIncome, 162);
  assert.equal(summary.totalExpense, 100);
  assert.equal(summary.displayBal, 62, "net calculated balance = 2 + 160 - 100 = 62");

  const sysRec = normalized.find((r) => r.rawId === "2004");
  assert.equal(sysRec.targetUid, "", "system row with peer_id=0 must not self-attribute to 48852");
  const sentTransferRec = normalized.find((r) => r.rawId === "2002");
  assert.equal(sentTransferRec.side, "recv", "transfer_out comes from member_id query and keeps side='recv'");

  const inRank = sd.buildStardustRankList(normalized, "transfer_in");
  const outRank = sd.buildStardustRankList(normalized, "transfer_out");
  assert.deepEqual(JSON.parse(JSON.stringify(inRank.map((r) => [r.uid, r.totalAmount]))), [["201", 150]]);
  assert.deepEqual(JSON.parse(JSON.stringify(outRank.map((r) => [r.uid, r.totalAmount]))), [["203", 60], ["202", 40]]);

  // Self-transfer order independence: even if sent mirror arrives first, recv row must survive
  const selfRows = [
    { id: 9001, member_id: 48852, peer_id: 48852, diff: -5, ref_id: 100, _querySide: "sent", created_at: "2026-12-28T11:00:00Z" },
    { id: 9001, member_id: 48852, peer_id: 48852, diff: -5, ref_id: 100, _querySide: "recv", created_at: "2026-12-28T11:00:00Z" },
  ];
  const selfNorm = sd.normalizeStardustRecords(selfRows, "48852");
  assert.equal(selfNorm.length, 1);
  assert.equal(selfNorm[0].category, "transfer_out");

  // Legacy unversioned IDB cache must be ignored; schemaVersion: 2 hydrates cleanly
  idbStore.set("sd_ledger_777", {
    uid: "777",
    records: [{ id: "recv:1", rawId: "1", category: "transfer_in", amount: 999 }],
    fullFetched: true,
    lastSyncTs: Date.now(),
  });
  await sd.loadStardustCacheFromIdb("777");
  assert.equal(sd._stardustUidCache.has("777"), false, "legacy unversioned corrupted cache must be skipped");

  sd.saveStardustCache("888", normalized, true);
  assert.equal(idbStore.get("sd_ledger_888").schemaVersion, 2);
  sd._stardustUidCache.clear();
  sd._sdIdbChecked.clear();
  await sd.loadStardustCacheFromIdb("888");
  assert.equal(sd._stardustUidCache.has("888"), true, "schemaVersion 2 cache must hydrate");

  // LRU eviction (>20 users) must also clear _sdIdbChecked so evicted users can reload from IDB
  for (let i = 1; i <= 25; i++) {
    const k = String(50000 + i);
    sd._sdIdbChecked.add(k);
    sd.setStardustMemCache(k, { uid: k, records: [] });
  }
  assert.equal(sd._stardustUidCache.has("50001"), false);
  assert.equal(sd._sdIdbChecked.has("50001"), false, "evicted user must be cleared from _sdIdbChecked");
});

test("v7.29.46: Hub simple Stardust tabs respect signed diff and upvote_out neutral display; closeUserHubModal closes #nsc-sd-drawer", () => {
  const modal = makeMockEl("div");
  const subbar = makeMockEl("div");
  const body = makeMockEl("div");
  const drawer = makeMockEl("div");
  drawer.id = "nsc-sd-drawer";
  drawer.classList.add("is-open");
  const bd = makeMockEl("div");
  bd.id = "nsc-hub-backdrop";
  bd.classList.add("is-open");
  bd.querySelector = (sel) => (sel === "#nsc-sd-drawer" ? drawer : sel === ".nsc-hub-modal" ? modal : null);
  modal.dataset.nscShellInit = "1";
  modal.dataset.nscTabSig = "notif,posts,comments,collections,credit,stardust,fans,attendance,progress,setting";
  modal.querySelector = (sel) => ({
    "#nsc-hub-subbar": subbar,
    "#nsc-hub-body": body,
    "#nsc-sd-drawer": drawer,
    "#nsc-hub-tabs": makeMockEl("div"),
    "#nsc-hub-native-link": makeMockEl("a"),
  })[sel] || null;
  modal.querySelectorAll = () => [];

  const state = {
    currentUserId: 48852,
    currentUser: "Target48852",
    hubTab: "stardust",
    hubStardustView: "recv",
    uiPresets: { feedStyle: "card", feedLayout: "center" },
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    userCache: {},
    registry: { hubSubViews: {}, hubTabs: [], navItems: [], userActions: [], bubbleEnhancers: [], themes: [] },
    hubData: {
      stardust: {
        mode: "recv",
        loading: false,
        noMore: true,
        items: [
          { id: 1, member_id: 48852, peer_id: 201, diff: -25, ref_id: 100 },
          { id: 2, member_id: 48852, peer_id: 202, diff: 40, ref_id: 100 },
        ],
      },
      posts: {}, comments: {}, collections: {},
    },
  };
  const ctx = vm.createContext({
    state,
    LS: { UI_PRESETS: "uiPresets" },
    ICONS: { refresh: "<r/>", doorOut: "<d/>", close: "<x/>" },
    document: {
      activeElement: null,
      body: { classList: { contains: () => true } },
      createElement: makeMockEl,
      getElementById: (id) => (id === "nsc-hub-backdrop" ? bd : null),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    window: {},
    CSS: { escape: String },
    escHtml: String,
    safeUrl: (u) => u,
    saveJson() {},
    safeSetLs() {},
    formatChineseTime: () => "",
    registerAuthResetHook() {},
    registerUserAction() {},
    isPluginEnabled: () => false,
    fetchUserProfile: async () => null,
  });
  vm.runInContext(utilsSrc + profileSrc, ctx);

  // 1) In recv mode: diff=-25 => 送出转账 -25, diff=+40 => 收到转账 +40; drawer auto-closes on non-analytics view
  ctx.renderUserHub();
  assert.equal(drawer.classList.contains("is-open"), false, "switching away from analytics must close #nsc-sd-drawer");
  const recvList = body.children.find((c) => c.className.includes("nsc-hub-feed-list"));
  assert.equal(recvList.children.length, 2);
  assert.match(recvList.children[0].innerHTML, /送出转账/);
  assert.match(recvList.children[0].innerHTML, /nsc-hub-delta neg[^>]*>-25</);
  assert.match(recvList.children[1].innerHTML, /收到转账/);
  assert.match(recvList.children[1].innerHTML, /nsc-hub-delta pos[^>]*>\+40</);

  // 2) In sent mode (peer_id=uid): upvote_out shows neutral "赞" (never -1), mirror diff<0 shows 收到转账 +15, diff>0 shows 送出转账 -30
  state.hubStardustView = "sent";
  state.hubData.stardust.mode = "sent";
  state.hubData.stardust.items = [
    { id: 3, member_id: 301, peer_id: 48852, diff: 1, ref_id: 10 },
    { id: 4, member_id: 302, peer_id: 48852, diff: -15, ref_id: 100 },
    { id: 5, member_id: 303, peer_id: 48852, diff: 30, ref_id: 100 },
  ];
  ctx.renderUserHub();
  const sentList = body.children.find((c) => c.className.includes("nsc-hub-feed-list"));
  assert.match(sentList.children[0].innerHTML, /送出点赞/);
  assert.match(sentList.children[0].innerHTML, />赞</);
  assert.doesNotMatch(sentList.children[0].innerHTML, />-1</);
  assert.match(sentList.children[1].innerHTML, /收到转账/);
  assert.match(sentList.children[1].innerHTML, /\+15</);
  assert.match(sentList.children[2].innerHTML, /送出转账/);
  assert.match(sentList.children[2].innerHTML, /-30</);

  // 3) closeUserHubModal closes #nsc-sd-drawer even if still open
  drawer.classList.add("is-open");
  ctx.closeUserHubModal();
  assert.equal(drawer.classList.contains("is-open"), false);
  assert.equal(bd.classList.contains("is-open"), false);
});

test("v7.29.46: @me single-click jump handles overshoot 404 fallback, guided downward deletion scan, same-post instant jump, and preserves notification selection & DOM nodes", async () => {
  // 1) Notification selection + in-place reconciliation + floorId=0 preservation
  const state1 = {
    activeChannel: "at-me",
    selectedNotifKey: "at-me:10:888:0",
    notifSortUnreadFirst: true,
    notifFilterReadOnly: false,
    unreadCounts: { atMe: 1, reply: 0, message: 0, sysNotice: 0 },
    notifData: {
      "at-me": {
        loaded: true,
        loading: false,
        items: [
          { id: 10, rowKey: "at-me:10:888:0", postId: "888", floorId: 0, hasFloorId: true, commentId: 0, viewed: false, title: "OP艾特", author: "Alice", url: "/post-888-1", ts: 100 },
        ],
      },
      "reply-me": { loaded: true, loading: false, items: [] },
    },
    pmList: { items: [] },
    sysNoticeList: { items: [] },
    channelData: {},
    searchSession: { active: false },
    readNotifs: {},
    mutedMembers: new Set(),
    blockedUsers: new Set(),
    officialBlockSet: new Set(),
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
  };
  const opened = [];
  const scrollEl = makeMockEl("div");
  scrollEl.querySelectorAll = (sel) => {
    if (sel.includes(".nsc-topic-item")) {
      return scrollEl.children.filter((c) => c.className.includes("nsc-topic-item"));
    }
    return [];
  };
  const ctx1 = vm.createContext({
    state: state1,
    CHANNELS: [{ id: "at-me", name: "@我", group: "msg" }],
    LS: { READ_NOTIFS: "readNotifs" },
    ICONS: { check: "<chk/>", refresh: "<r/>" },
    AbortController,
    document: {
      body: { classList: { contains: () => true } },
      createElement: (tag) => {
        const el = makeMockEl(tag);
        el.querySelector = () => makeMockEl("span");
        return el;
      },
      getElementById: (id) => (id === "nsc-topic-scroll" ? scrollEl : null),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    window: { addEventListener() {} },
    escHtml: String,
    safeUrl: (u) => u,
    formatChineseTime: () => "",
    parseFlexibleDate: Number,
    isMemberHidden: () => false,
    registerAuthResetHook() {},
    openPostInChat: (p) => opened.push(p),
    markNotificationViewed() {},
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx1);
  ctx1.isMemberHidden = () => false;
  assert.equal(ctx1.resolveNotificationTargetFloor({ floorId: 0, hasFloorId: true, commentId: 0 }), "0");
  assert.equal(ctx1.resolveNotificationTargetFloor({ floorId: 0, hasFloorId: false, commentId: 999999 }), "999999");

  ctx1.renderTopicListInner(scrollEl, null, () => {});
  const firstRowNode = scrollEl.children[0];
  assert.ok(firstRowNode);
  // Re-rendering with same rowKey order patches IN PLACE without destroying the DOM node
  state1.notifData["at-me"].items[0].viewed = true;
  ctx1.renderTopicListInner(scrollEl, null, () => {});
  assert.equal(scrollEl.children[0], firstRowNode, "unchanged notification list must reuse existing row DOM node so clicks are never swallowed");
  assert.equal(firstRowNode.classList.contains("is-read"), true);

  // updateTopicListSelection must preserve .is-selected for active notification rowKey
  firstRowNode.classList.add("is-selected");
  ctx1.updateTopicListSelection("888");
  assert.equal(firstRowNode.classList.contains("is-selected"), true, "updateTopicListSelection must keep notification row selected");

  firstRowNode.click();
  assert.equal(opened.length, 1);
  assert.equal(opened[0].targetFloor, "0");

  // 2) openPostInChat overshoot 404 fallback + guided downward scan without wiping flatComments
  const fetchedUrls = [];
  const state2 = {
    currentPostId: "",
    currentRoom: null,
    currentUserId: 9,
    currentUser: "Me",
    chatViewSeq: 1,
    loadedPages: new Set(),
    registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] },
  };
  const makePageDoc = (pageNum, floorIds, totalPages = 21) => {
    const items = floorIds.map((fid) => ({
      id: String(fid),
      dataset: {},
      querySelector: () => null,
      querySelectorAll: () => [],
    }));
    const pages = Array.from({ length: totalPages }, (_, i) => ({ num: i + 1, href: `/post-500-${i + 1}` }));
    return {
      _pages: pages,
      querySelector: (sel) => {
        if (sel === ".nsk-post .content-item") return pageNum === 1 ? { id: "0" } : null;
        const m = sel.match(/li\.content-item\[id="(\d+)"\]/);
        if (m) return items.find((it) => it.id === m[1]) || null;
        return null;
      },
      querySelectorAll: (sel) => (sel === "ul.comments li.content-item" ? items : []),
    };
  };
  // Suppose floor #215 is on page 20 due to deletions, while notification URL overshoots to page 22 (HTTP 404!)
  const pageData = {
    1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    19: [195, 198, 200, 204],
    20: [208, 211, 215, 219],
    21: [224, 228, 232],
  };
  const targetNode = makeMockEl("div");
  targetNode.dataset.floor = "215";
  targetNode.getBoundingClientRect = () => ({ top: 120, height: 40 });
  const msgsEl = makeMockEl("div");
  msgsEl.scrollTop = 0;
  msgsEl.clientHeight = 500;
  msgsEl.getBoundingClientRect = () => ({ top: 0 });
  msgsEl.scrollTo = ({ top }) => { msgsEl.scrollTop = top; };
  msgsEl.querySelector = (sel) => {
    if (sel.includes('data-floor="215"') && state2.currentRoom?.flatComments.some((c) => c.floorId === "215")) {
      return targetNode;
    }
    return null;
  };
  const ctx2 = vm.createContext({
    state: state2,
    LS: {},
    ICONS: { lock: "<l/>" },
    URL,
    CSS: { escape: String },
    AbortController,
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    document: {
      body: { classList: { contains: () => true } },
      createElement: makeMockEl,
      getElementById: (id) => (id === "nsc-chat-messages" ? msgsEl : null),
      querySelector: () => null,
    },
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout() {},
    requestAnimationFrame: (fn) => fn(),
    escHtml: String,
    registerBubbleEnhancer() {},
    markPostOpenedAsRead() {},
    hideChatPager() {},
    hidePageRail() {},
    syncComposerMode() {},
    syncBrowserUrl() {},
    isBrowsePath: () => false,
    updateTopicListSelection() {},
  });
  vm.runInContext(utilsSrc + postChatSrc, ctx2);
  ctx2.parsePagesFromDoc = (doc) => doc._pages || [];
  ctx2.extractPostMetaFromTempScript = () => new Map();
  ctx2.extractCommentObject = (el, isOp, pNum) => ({
    floorId: isOp ? "0" : String(el.id),
    author: "Bob",
    uid: "22",
    pageNum: pNum,
    bodyHtml: "<p>hi</p>",
    replyToFloor: "",
  });
  ctx2.renderChatRoom = () => {};
  ctx2.fetchPostPageDoc = async (url) => {
    fetchedUrls.push(url);
    const m = url.match(/\/post-500-(\d+)/);
    const pNum = m ? Number(m[1]) : 1;
    if (pNum > 21) {
      const err = new Error("HTTP 404");
      err.status = 404;
      throw err;
    }
    const floors = pageData[pNum] || [pNum * 10 - 5, pNum * 10];
    return makePageDoc(pNum, floors, 21);
  };

  // Single openPostInChat call with overshoot URL /post-500-22 & targetFloor 215
  await ctx2.openPostInChat({ postId: "500", url: "/post-500-22", title: "测试帖", targetFloor: "215" });
  assert.ok(state2.currentRoom, "must recover from overshoot 404 by falling back to page 1");
  assert.equal(state2.currentRoom.currentPageNum, 20, "guided downward scan must locate deletion-shifted floor #215 on page 20");
  assert.ok(state2.currentRoom.flatComments.some((c) => c.floorId === "215"));
  assert.ok(fetchedUrls.length <= 5, `guided search must locate page 20 in a few requests, not linear 1..15 (got ${fetchedUrls.length}: ${fetchedUrls.join(", ")})`);

  // Clicking again on the SAME open post with targetFloor 215 uses same-post fast path (0 extra fetches!)
  const beforeCount = fetchedUrls.length;
  await ctx2.openPostInChat({ postId: "500", url: "/post-500-22", title: "测试帖", targetFloor: "215" });
  assert.equal(fetchedUrls.length, beforeCount, "same-post targetFloor click must jump in-place with zero network re-fetch");
});

test("v7.29.46: Expandable blockquotes detect overflow, mount toggle pill, ignore short/alert/OP quotes, and sync chunk height", () => {
  let syncedChunk = null;
  const ctx = vm.createContext({
    state: { currentRoom: { pid: "42" }, registry: { bubbleEnhancers: [] } },
    LS: {},
    document: { createElement: makeMockEl, body: { classList: { contains: () => true } } },
    window: { getSelection: () => ({ toString: () => "" }) },
    requestAnimationFrame: (fn) => fn(),
    registerBubbleEnhancer() {},
  });
  vm.runInContext(utilsSrc + postChatSrc, ctx);
  ctx.syncChunkEstimatedHeight = (room, el, page) => { syncedChunk = { pid: room.pid, page }; };

  const container = makeMockEl("div");
  const chunk = makeMockEl("div");
  chunk.dataset.page = "2";
  const longBq = makeMockEl("blockquote");
  longBq.clientHeight = 76;
  longBq.scrollHeight = 190;
  longBq.closest = (sel) => (sel === ".nsc-page-chunk[data-page]" ? chunk : null);

  const shortBq = makeMockEl("blockquote");
  shortBq.clientHeight = 28;
  shortBq.scrollHeight = 28;

  const alertBq = makeMockEl("blockquote");
  alertBq.classList.add("markdown-alert");
  alertBq.clientHeight = 76;
  alertBq.scrollHeight = 200;

  container.appendChild(longBq);
  container.appendChild(shortBq);
  container.appendChild(alertBq);
  container.querySelectorAll = (sel) => (sel === "blockquote" ? [longBq, shortBq, alertBq] : []);

  ctx.bindCollapsibleBlockquotes(container);

  assert.equal(longBq.classList.contains("is-collapsible"), true, "overflowing quote must be collapsible");
  assert.ok(longBq._nscBqToggleBtn, "overflowing quote must mount a toggle button");
  assert.equal(longBq._nscBqToggleBtn.textContent, "展开完整引用 ▾");
  assert.equal(longBq._nscBqToggleBtn.getAttribute("aria-expanded"), "false");

  assert.equal(shortBq.classList.contains("is-collapsible"), false, "short quote must NOT show toggle");
  assert.equal(shortBq._nscBqToggleBtn || null, null);
  assert.equal(alertBq.classList.contains("is-collapsible"), false, "callout alert must NOT collapse");

  // Click toggle pill expands & syncs chunk height
  longBq._nscBqToggleBtn.click();
  assert.equal(longBq.classList.contains("is-expanded"), true);
  assert.equal(longBq._nscBqToggleBtn.textContent, "收起引用 ▴");
  assert.equal(longBq._nscBqToggleBtn.getAttribute("aria-expanded"), "true");
  assert.deepEqual(syncedChunk, { pid: "42", page: 2 });

  // Non-empty text selection inside expanded quote must NOT collapse it
  ctx.window.getSelection = () => ({ toString: () => "selected text" });
  longBq.click();
  assert.equal(longBq.classList.contains("is-expanded"), true, "selecting text must not collapse quote");

  // Clicking quote with empty selection collapses it back
  ctx.window.getSelection = () => ({ toString: () => "" });
  longBq.click();
  assert.equal(longBq.classList.contains("is-expanded"), false);
  assert.equal(longBq._nscBqToggleBtn.textContent, "展开完整引用 ▾");

  // PM bubble renderer invokes bindCollapsibleBlockquotes
  assert.match(channelsSrc, /runBubbleEnhancers\(pmBubble, \{ isPm: true \}\);\s*if \(typeof bindCollapsibleBlockquotes === "function"\) bindCollapsibleBlockquotes\(pmBubble\);/);
});

test("v7.29.46: Privacy mask shrink-wraps Username, Level/Feed presets are isolated & ordered properly, and cross-component conflicts are fixed", () => {
  // 1) Privacy mask shrink-wrap & separated active transform
  assert.match(stylesSrc, /\.nsc-right-user \.user-card \.user-head \.Username\s*\{[\s\S]*?align-self:\s*flex-start !important;[\s\S]*?width:\s*fit-content !important;/);
  assert.doesNotMatch(stylesSrc, /\.menu > div > button:hover,\s*\.nsc-right-user \.user-card \.user-head \.menu > div > button\.is-active\s*\{[^}]*translateY/);

  // 2) No Dusk kpi-style glass hijack onto .nsc-hub-feed-list
  assert.doesNotMatch(stylesSrc, /body\.nsc-theme-dusk\[data-nsc-kpi-style="glass"\] \.nsc-hub-feed-list/);

  // 3) Gradient rules appear AFTER style-specific .nsc-lv-cell rules so gradient works in minimal/glass/neon
  const neonCellIdx = stylesSrc.indexOf('body[data-nsc-kpi-style="neon"] .nsc-lv-cell.is-filled');
  const gradCellIdx = stylesSrc.indexOf('body[data-nsc-kpi-style="glass"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled');
  assert.ok(neonCellIdx > 0 && gradCellIdx > neonCellIdx, "gradient cell overrides must follow style cell rules");

  // 4) Semantic feed tone stripes use --nsc-tone-color so glass/neon preserve border-left colors
  assert.match(stylesSrc, /\.nsc-hub-row\.has-tone\s*\{[\s\S]*?border-left-color:\s*var\(--nsc-tone-color/);

  // 5) Dusk self-bubble h1-h3 and Dusk/Dark self-bubble pre specificity fixes + New Post ctrl wrap hidden + mobile screen-seg selector fix
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk \.nsc-bubble:where\(\.nsc-msg\.is-self/);
  assert.match(stylesSrc, /body\.nsc-app-active:not\(\.nsc-custom-theme-on\) \.nsc-msg\.is-self > \.nsc-msg-main > \.nsc-bubble-row > \.nsc-bubble pre:not\(\.nsc-ansi-pre\)/);
  assert.match(stylesSrc, /\.nsc-newpost-modal \.nsc-np-editor-host \.nsc-composer-ctrl-wrap/);
  assert.doesNotMatch(stylesSrc, /\.nsc-screen-seg-btn/);

  // 6) Scoped autoCheckinDate, Escape stack unification, Restock nsc-app-active check, dark buy-btn hover
  assert.doesNotMatch(profileSrc, /state\.autoCheckinDate === todayStr/);
  assert.doesNotMatch(profileSrc, /feature:hub-analytics/);
  assert.match(shellSrc, /const mailBd = document\.getElementById\("nsc-mail-detail-backdrop"\)/);
  assert.match(shellSrc, /const agBd = document\.getElementById\("nsc-agent-backdrop"\)/);
  assert.doesNotMatch(rightServicesSrc, /nscServicesEscBound/);
  assert.match(rightServicesSrc, /if \(!document\.body \|\| !document\.body\.classList\.contains\("nsc-app-active"\)\) return false;/);
  assert.match(rightServicesSrc, /body\.dark-layout \.nsc-rs-buy-btn:hover/);
  assert.match(shellSrc, /topicScroll\._nscVScrollFallbackBound = true;/);
});
