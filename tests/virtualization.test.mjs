import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

function makeMiniEl(tag = "div", id = "") {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const styles = {};
  styles.setProperty = (k, v) => { styles[k] = String(v); };
  const el = {
    tagName: String(tag || "div").toUpperCase(),
    id,
    dataset: {},
    style: styles,
    children: [],
    parentNode: null,
    isConnected: true,
    scrollTop: 0,
    scrollHeight: 0,
    clientHeight: 0,
    clientWidth: 0,
    offsetWidth: 0,
    offsetHeight: 64,
    offsetTop: 0,
    _text: "",
    _innerHTML: "",
    get className() {
      return Array.from(classes).join(" ");
    },
    set className(v) {
      classes.clear();
      String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        const next = force === undefined ? !classes.has(c) : Boolean(force);
        if (next) classes.add(c);
        else classes.delete(c);
        return next;
      },
    },
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v ?? ""); },
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) {
      this._innerHTML = String(v ?? "");
      if (this._innerHTML === "") {
        for (const c of this.children) c.parentNode = null;
        this.children.length = 0;
      }
    },
    get firstChild() { return this.children[0] || null; },
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 ? (this.parentNode.children[idx + 1] || null) : null;
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
    },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      if (!child) return child;
      if (child._isFragment) {
        const list = child.children.slice();
        child.children.length = 0;
        for (const c of list) this.appendChild(c);
        return child;
      }
      if (child.parentNode && child.parentNode !== this) {
        const p = child.parentNode;
        const i = p.children.indexOf(child);
        if (i >= 0) p.children.splice(i, 1);
      }
      const existing = this.children.indexOf(child);
      if (existing >= 0) this.children.splice(existing, 1);
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    },
    insertBefore(child, ref) {
      if (!child) return child;
      if (child._isFragment) {
        const list = child.children.slice();
        child.children.length = 0;
        for (const c of list) this.insertBefore(c, ref);
        return child;
      }
      if (child.parentNode) {
        const p = child.parentNode;
        const oi = p.children.indexOf(child);
        if (oi >= 0) p.children.splice(oi, 1);
      }
      child.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    },
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) {
        this.children.splice(i, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
      this.isConnected = false;
    },
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children.length = 0;
      for (const n of nodes) this.appendChild(n);
    },
    replaceWith(next) {
      if (!this.parentNode) return;
      const p = this.parentNode;
      const i = p.children.indexOf(this);
      if (i >= 0) {
        p.children[i] = next;
        next.parentNode = p;
        this.parentNode = null;
      }
    },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatch(ev, payload = {}) {
      for (const fn of listeners.get(ev) || []) fn(payload);
    },
    getBoundingClientRect() {
      const h = parseFloat(this.style.height) || this.offsetHeight || 100;
      return { top: this._rectTop || 0, bottom: (this._rectTop || 0) + h, height: h, width: this.clientWidth || 300 };
    },
    scrollTo({ top = 0 } = {}) {
      this.scrollTop = top;
    },
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (matchesSimpleSelector(cur, sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node.children || []) {
          if (matchesSimpleSelector(c, sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    },
  };
  return el;
}

function matchesPart(el, part) {
  const s = part.trim();
  if (!s) return false;
  if (s === ".nsc-topic-title" || s === ".nsc-topic-meta span:first-child") {
    return false;
  }
  const notMatches = [...s.matchAll(/:not\(([^)]+)\)/g)].map((m) => m[1]);
  const clean = s.replace(/:not\([^)]+\)/g, "");
  for (const neg of notMatches) {
    if (matchesPart(el, neg)) return false;
  }
  const idMatch = clean.match(/#([A-Za-z0-9_-]+)/);
  if (idMatch && el.id !== idMatch[1]) return false;
  for (const cm of clean.matchAll(/\.([A-Za-z0-9_-]+)/g)) {
    if (!el.classList.contains(cm[1])) return false;
  }
  for (const am of clean.matchAll(/\[([A-Za-z0-9_-]+)(?:="([^"]*)")?\]/g)) {
    const attrName = am[1];
    const attrVal = am[2];
    const dsKey = attrName.startsWith("data-")
      ? attrName.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
      : null;
    const actual = dsKey ? el.dataset?.[dsKey] : el.getAttribute(attrName);
    if (attrVal === undefined) {
      if (actual === undefined || actual === null || actual === "") return false;
    } else if (String(actual ?? "") !== attrVal) {
      return false;
    }
  }
  return Boolean(idMatch || clean.includes(".") || clean.includes("["));
}

function matchesSimpleSelector(el, sel) {
  return String(sel || "").split(",").some((part) => matchesPart(el, part));
}

test("06-channels-messages and 07-post-chat are cleanly split into 4-file domain directories", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "src", "06-channels-messages.js")), false);
  assert.equal(fs.existsSync(path.join(ROOT, "src", "07-post-chat.js")), false);
  const files06 = fs.readdirSync(path.join(ROOT, "src", "06-channels-messages")).sort();
  const files07 = fs.readdirSync(path.join(ROOT, "src", "07-post-chat")).sort();
  assert.deepEqual(files06, [
    "01-nav-shell-search.js",
    "02-notifications-unread.js",
    "03-pm-sysnotice.js",
    "04-topic-feed-render.js",
  ]);
  assert.deepEqual(files07, [
    "01-parse-thread-model.js",
    "02-room-render-bubbles.js",
    "03-pagination-waterfall-nav.js",
    "04-interactions-pin-edit.js",
  ]);
  assert.equal(readCoreModule("06-channels-messages"), readCoreModule("06-channels-messages.js"));
  assert.equal(readCoreModule("07-post-chat"), readCoreModule("07-post-chat.js"));
});

test("createVirtualWindowModel computes accurate O(log N) ranges, keyed height cache, append, and reset", () => {
  const ctx = vm.createContext({
    console,
    Date,
    Math,
    URL,
    Set,
    Map,
    Float32Array,
    Float64Array,
    Uint8Array,
    LS: {},
    CHANNELS: [],
    state: {
      readMap: {},
      userCache: {},
      rulingCache: {},
      lastSpeakCache: {},
      collectedSet: new Set(),
      collectionsLoaded: false,
      hubData: { collections: {} },
      blockListState: {},
      blacklist: [],
      friends: [],
      removedFriends: new Set(),
      removedFans: new Set(),
      seekViewerCache: {},
      searchHistory: [],
      searchSession: { active: false, kind: "post", scope: "all", query: "", sortBy: "reply", items: [], userItems: [], page: 0, loading: false, noMore: false, error: null },
    },
    safeGetLs: () => "",
    safeSetLs: () => {},
    safeRemoveLs: () => {},
    loadJson: (_k, d) => d,
    saveJson: () => {},
    scheduleSaveJson: () => {},
    window: { dispatchEvent() {} },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: { createElement: () => ({ innerHTML: "", content: { querySelectorAll: () => [], textContent: "" } }) },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    DOMParser: class { parseFromString() { return { querySelectorAll: () => [], querySelector: () => null }; } },
    fetch: async () => ({ ok: false, status: 500, text: async () => "" }),
    setTimeout,
    clearTimeout,
  });
  vm.runInContext(readCoreModule("02-utils-api"), ctx);

  assert.equal(vm.runInContext("TOPIC_VIRTUAL_THRESHOLD", ctx), 500);
  assert.equal(vm.runInContext("CHAT_CV_FLOOR_THRESHOLD", ctx), 120);
  assert.equal(vm.runInContext("CHAT_PRUNE_FLOOR_THRESHOLD", ctx), 300);

  const model = ctx.createVirtualWindowModel({ estimateHeight: 66, overscan: 10 });
  const items = Array.from({ length: 1000 }, (_, i) => ({ postId: `p-${i}`, title: `Topic ${i}` }));
  model.setItems(items, (it) => it.postId);

  const topRange = model.getRange(0, 600);
  assert.equal(topRange.start, 0);
  assert.equal(topRange.firstVisible, 0);
  assert.ok(topRange.end <= 22 && topRange.end >= 18);
  assert.equal(topRange.topPad, 0);
  assert.equal(topRange.totalHeight, 66000);

  const midRange = model.getRange(33000, 600);
  assert.equal(midRange.firstVisible, 500);
  assert.equal(midRange.start, 490);
  assert.ok(midRange.end >= 518 && midRange.end <= 522);
  assert.equal(midRange.topPad, 490 * 66);

  // Measure row 495 as 80px (+14px delta) and confirm offset shifts cleanly
  const delta = model.recordHeight(495, 80);
  assert.equal(delta, 14);
  assert.equal(model.isMeasured(495), true);
  assert.equal(model.getOffset(496), 495 * 66 + 80);
  assert.equal(model.getTotalHeight(), 66014);

  // Reordering preserves keyed height cache
  const reversed = [...items].reverse();
  model.setItems(reversed, (it) => it.postId);
  const newIdx = reversed.findIndex((x) => x.postId === "p-495");
  assert.equal(model.isMeasured(newIdx), true);
  assert.equal(model.getOffset(newIdx + 1) - model.getOffset(newIdx), 80);

  // Append extends prefix seamlessly
  model.appendItems([{ postId: "p-1000", title: "Extra" }], (it) => it.postId);
  assert.equal(model.getCount(), 1001);
  assert.equal(model.getTotalHeight(), 66014 + 66);

  // Invalidate resets heights
  model.invalidateHeights();
  assert.equal(model.isMeasured(newIdx), false);
  assert.equal(model.getTotalHeight(), 1001 * 66);

  // computePageChunkPlan hysteresis & tiers
  const pages40 = Array.from({ length: 40 }, (_, i) => i + 1);
  const smallPlan = ctx.computePageChunkPlan({ pages: [1, 2, 3], activePage: 1, totalFloors: 30, currentlyMounted: new Set([1, 2, 3]) });
  assert.equal(smallPlan.useContentVisibility, false);
  assert.equal(smallPlan.usePruning, false);

  const cvOnlyPlan = ctx.computePageChunkPlan({ pages: pages40.slice(0, 15), activePage: 5, totalFloors: 150, currentlyMounted: new Set([1, 2, 3]) });
  assert.equal(cvOnlyPlan.useContentVisibility, true);
  assert.equal(cvOnlyPlan.usePruning, false);

  const mountedBefore = new Set([1, 2, 13, 14, 15, 16, 17, 18, 19, 20, 26, 27, 28, 35]);
  const prunePlan = ctx.computePageChunkPlan({
    pages: pages40,
    activePage: 20,
    totalFloors: 400,
    currentlyMounted: mountedBefore,
    hydrateRadius: 4,
    dehydrateRadius: 7,
  });
  assert.equal(prunePlan.useContentVisibility, true);
  assert.equal(prunePlan.usePruning, true);
  // Pages 16..24 must be kept (21..24 hydrated since not mounted)
  assert.deepEqual([...prunePlan.toHydrate], [21, 22, 23, 24]);
  // Pages 13..15 and 26..27 stay mounted due to hysteresis (dist <= 7)
  assert.equal(prunePlan.keepSet.has(13), true);
  assert.equal(prunePlan.keepSet.has(27), true);
  // Pages outside dist > 7 are dehydrated
  assert.deepEqual([...prunePlan.toDehydrate], [1, 2, 28, 35]);

  // binarySearchVisiblePage matches linear scan across 60 chunks
  const chunkNodes = Array.from({ length: 60 }, (_, i) => ({
    dataset: { page: String(i + 1) },
    getBoundingClientRect: () => ({ top: -1500 + i * 100 }),
  }));
  assert.equal(ctx.binarySearchVisiblePage(chunkNodes, 56), 16);
  assert.equal(ctx.binarySearchVisiblePage(chunkNodes, -2000), 0);
});

test("06-channels-messages mounts spacer virtual list for >500 topics, preserves flat DOM <=500, and cleans up ResizeObserver", () => {
  let resizeDisconnects = 0;
  let resizeCb = null;
  class FakeResizeObserver {
    constructor(cb) { resizeCb = cb; }
    observe() {}
    disconnect() { resizeDisconnects++; }
  }

  const scrollEl = makeMiniEl("div", "nsc-topic-scroll");
  scrollEl.clientHeight = 600;
  scrollEl.clientWidth = 280;
  scrollEl.offsetWidth = 280;
  const subEl = makeMiniEl("span", "nsc-channel-sub");

  const opened = [];
  const makeItems = (n) => Array.from({ length: n }, (_, i) => ({
    postId: String(10000 + i),
    url: `/post-${10000 + i}-1`,
    title: i % 2 === 0 ? `短标题 ${i}` : `这是一个比较长的帖子标题用于测试双行高度估算与虚拟列表滚动锚点 ${i}`,
    author: `User${i % 10}`,
    category: "日常",
    replies: i % 20,
    timeText: "1分钟前",
    ts: Date.now() - i * 1000,
  }));

  const createRowDoc = {
    getElementById: (id) => (id === "nsc-topic-scroll" ? scrollEl : id === "nsc-channel-sub" ? subEl : id === "nsc-topic-wf-footer" ? scrollEl.querySelector("#nsc-topic-wf-footer") : null),
    createElement: (tag) => {
      const el = makeMiniEl(tag);
      const titleNode = makeMiniEl("div");
      titleNode.className = "nsc-topic-title";
      const metaAuthor = makeMiniEl("span");
      const origQs = el.querySelector.bind(el);
      el.querySelector = (s) => {
        if (s === ".nsc-topic-title") return titleNode;
        if (s === ".nsc-topic-meta span:first-child") return metaAuthor;
        return origQs(s);
      };
      return el;
    },
    createDocumentFragment: () => ({ _isFragment: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
  };

  const state = {
    activeChannel: "home",
    sortMode: "reply",
    readFilterMode: "all",
    boardUnreadTopChannel: "",
    searchKeyword: "",
    listSearchMode: "post",
    searchScope: "all",
    ruleBannerOpen: false,
    currentPostId: "",
    readMap: {},
    blacklist: [],
    blacklistSet: new Set(),
    registry: { bubbleEnhancers: [], themes: [], hubTabs: [], navItems: [], userActions: [] },
    channelData: {
      home: { items: makeItems(40), page: 1, loading: false, error: null, noMore: false },
    },
    notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
    pmList: { items: [] },
    sysNoticeList: { items: [] },
    searchSession: { active: false, kind: "post", scope: "all", query: "", items: [] },
  };

  const ctx = vm.createContext({
    console,
    Date,
    Math,
    Set,
    Map,
    WeakSet,
    Float32Array,
    Float64Array,
    Uint8Array,
    ResizeObserver: FakeResizeObserver,
    window: { innerHeight: 800, dispatchEvent() {} },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: createRowDoc,
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    LS: { HOME_SWR: "nsc_v7_home_swr" },
    CHANNELS: [{ id: "home", name: "首页", path: "/" }],
    ICONS: { ruling: "", arrowLeft: "", like: "", leg: "" },
    state,
    isMemberHidden: () => false,
    getReadStatus: () => ({ status: "unread", delta: 0 }),
    formatRelativeFromMs: () => "刚刚",
    openPostInChat: (it) => opened.push(it.postId),
    safeGetLs: () => "",
    safeSetLs: () => {},
    safeRemoveLs: () => {},
    loadJson: (_k, d) => d,
    saveJson: () => {},
    scheduleSaveJson: () => {},
    setTimeout,
    clearTimeout,
  });

  vm.runInContext(readCoreModule("02-utils-api"), ctx);
  vm.runInContext(readCoreModule("06-channels-messages"), ctx);
  ctx.isMemberHidden = () => false;

  // 1) <= 500 items renders flat DOM directly (no virtual host)
  ctx.renderTopicList();
  assert.equal(scrollEl.querySelector(".nsc-vlist-host"), null);
  assert.equal(scrollEl.querySelectorAll(".nsc-topic-item").length, 40);

  // 2) > 500 items activates spacer virtual windowing (~25-35 mounted DOM nodes instead of 600!)
  state.channelData.home.items = makeItems(600);
  state.channelData.home.page = 20;
  ctx.renderTopicList({ resetScroll: true });
  const vhost = scrollEl.querySelector(".nsc-vlist-host");
  assert.ok(vhost, "virtual list host must mount when items > 500");
  const initialRows = scrollEl.querySelectorAll(".nsc-topic-item");
  assert.ok(initialRows.length >= 15 && initialRows.length <= 45, `expected ~25-35 mounted rows, got ${initialRows.length}`);

  // 3) Scrolling down to middle mounts middle indices & removes old top rows
  scrollEl.scrollTop = 18000;
  ctx.syncTopicVirtualListOnScroll(scrollEl);
  const midRows = scrollEl.querySelectorAll(".nsc-topic-item");
  assert.ok(midRows.length >= 15 && midRows.length <= 45);
  assert.ok(Number(midRows[0].dataset.vidx) > 200, "window must advance to mid indices");
  assert.ok(parseInt(scrollEl._nscVList.topSpacer.style.height, 10) > 10000);

  // 4) Incremental waterfall append (600 -> 630) reuses the same vhost without teardown
  const extra = Array.from({ length: 30 }, (_, j) => ({
    postId: String(10600 + j),
    url: `/post-${10600 + j}-1`,
    title: `新页帖子 ${j}`,
    author: "Tester",
    category: "日常",
    replies: 1,
    timeText: "刚刚",
  }));
  state.channelData.home.items = state.channelData.home.items.concat(extra);
  state.channelData.home.page = 21;
  ctx.renderTopicList();
  assert.equal(scrollEl.querySelector(".nsc-vlist-host"), vhost, "incremental append must reuse existing vhost");
  assert.equal(scrollEl._nscVList.model.getCount(), 630);

  // 5) In-place waterfall footer update works without re-rendering list
  state.channelData.home.loading = true;
  assert.equal(ctx.updateTopicWaterfallFooter("home"), true);
  assert.match(scrollEl.querySelector("#nsc-topic-wf-footer").textContent, /正在瀑布流加载第 22 页/);

  // 6) ResizeObserver width change invalidates cached heights cleanly; destroy cleans up observer
  assert.ok(typeof resizeCb === "function");
  scrollEl.clientWidth = 340;
  resizeCb();
  assert.equal(scrollEl._nscVList.lastWidth, 340);

  // 7) History channel with 700 items virtualizes without 100-item truncation button
  state.activeChannel = "history";
  state.readMap = {};
  for (let i = 0; i < 700; i++) {
    state.readMap[String(20000 + i)] = {
      postId: String(20000 + i),
      url: `/post-${20000 + i}-1`,
      title: `历史足迹 ${i}`,
      author: "Reader",
      category: "日常",
      replies: 2,
      ts: Date.now() - i * 1000,
    };
  }
  ctx.renderTopicList({ resetScroll: true });
  assert.equal(state._readListHasMore, false);
  assert.equal(scrollEl._nscVList.model.getCount(), 700);
  assert.ok(scrollEl.querySelectorAll(".nsc-topic-item").length <= 45);

  ctx.destroyTopicVirtualList(scrollEl);
  assert.equal(scrollEl._nscVList, null);
  assert.ok(resizeDisconnects >= 1);
});

test("07-post-chat >300-floor tall thread applies .is-tall-thread, dehydrates far chunks, hydrates synchronously on jumpToFloor without network fetch, and filters dehydrated chunks", async () => {
  const msgsEl = makeMiniEl("div", "nsc-chat-messages");
  msgsEl.clientHeight = 700;
  msgsEl.clientWidth = 820;
  const titleEl = makeMiniEl("div", "nsc-chat-title");
  const actionsEl = makeMiniEl("div", "nsc-chat-actions");
  const subEl = makeMiniEl("div", "nsc-chat-subtitle");
  let templateCreations = 0;
  let fetchPageCalls = 0;

  const doc = {
    getElementById: (id) => {
      if (id === "nsc-chat-messages") return msgsEl;
      if (id === "nsc-chat-title") return titleEl;
      if (id === "nsc-chat-actions") return actionsEl;
      if (id === "nsc-chat-subtitle") return subEl;
      return msgsEl.querySelector(`#${id}`);
    },
    querySelector: (sel) => (sel === ".nsc-pane-chat" ? null : msgsEl.querySelector(sel)),
    querySelectorAll: (sel) => msgsEl.querySelectorAll(sel),
    createElement: (tag) => {
      if (tag === "template") {
        templateCreations++;
        let html = "";
        return {
          set innerHTML(v) { html = String(v || ""); },
          content: {
            querySelectorAll: () => [],
            get textContent() { return html.replace(/<[^>]+>/g, " "); },
          },
        };
      }
      const el = makeMiniEl(tag);
      const origQs = el.querySelector.bind(el);
      const stubInput = makeMiniEl("input");
      const stubBtn = makeMiniEl("button");
      el.querySelector = (s) => {
        const hit = origQs(s);
        if (hit) return hit;
        if (s === "input" || s.includes("input")) return stubInput;
        if (s === "button" || s === "span") return stubBtn;
        return null;
      };
      return el;
    },
    createDocumentFragment: () => ({ _isFragment: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
  };

  const state = {
    activePmPeer: null,
    currentRoom: null,
    currentPostId: "999",
    currentUser: "Alice",
    currentUserId: 100,
    chatViewSeq: 1,
    loadedPages: new Set(),
    collectedSet: new Set(),
    onlyOp: false,
    onlyMember: "",
    threadsCollapsed: false,
    blacklist: [],
    blacklistSet: new Set(),
    registry: { bubbleEnhancers: [], themes: [], hubTabs: [], navItems: [], userActions: [] },
    members: [],
    userCache: {},
    rulingCache: {},
    lastSpeakCache: {},
    hubData: { collections: {} },
    blockListState: {},
    friends: [],
    removedFriends: new Set(),
    removedFans: new Set(),
    seekViewerCache: {},
    searchHistory: [],
    searchSession: { active: false, kind: "post", scope: "all", query: "", items: [] },
  };

  const ctx = vm.createContext({
    console,
    Date,
    Math,
    Set,
    Map,
    CSS: { escape: (s) => String(s) },
    window: { dispatchEvent() {} },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: doc,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-999-20" },
    LS: { THREADS_COLLAPSED: "nsc_v7_threads_collapsed" },
    ICONS: { edit: "", opOnly: "", layers: "", bookmark: "", share: "", check: "", external: "", pin: "", like: "", leg: "", dislike: "", quote: "", reply: "", trash: "", arrowLeft: "" },
    state,
    isMemberHidden: () => false,
    syncComposerMode: () => {},
    runBubbleEnhancers: () => {},
    saveBool: () => {},
    safeGetLs: () => "",
    safeSetLs: () => {},
    safeRemoveLs: () => {},
    loadJson: (_k, d) => d,
    saveJson: () => {},
    scheduleSaveJson: () => {},
    fetchPostPageDoc: async () => { fetchPageCalls++; throw new Error("unexpected network fetch"); },
    setTimeout,
    clearTimeout,
  });

  vm.runInContext(readCoreModule("02-utils-api"), ctx);
  vm.runInContext(readCoreModule("07-post-chat"), ctx);
  ctx.isMemberHidden = () => false;

  // Stub createMessageNode to return realistic DOM tree without needing full HTML parser
  ctx.createMessageNode = (obj, isOpCard) => {
    const node = makeMiniEl("div", `nsc-floor-${obj.floorId}`);
    node.className = "nsc-msg" + (isOpCard ? " is-op-card nsc-has-op" : (obj.isOp ? " nsc-has-op" : ""));
    node.dataset.floor = String(obj.floorId);
    node.dataset.commentId = String(obj.commentId || "");
    node.dataset.page = String(obj.pageNum || 1);
    node.dataset.author = obj.author || "";
    node.offsetHeight = 120;
    if (Array.isArray(obj.children) && obj.children.length > 0) {
      const wrap = makeMiniEl("div");
      wrap.className = "nsc-thread-wrap is-collapsed";
      for (const ch of obj.children) {
        if (ch.isOp) node.classList.add("nsc-has-op");
        const cNode = makeMiniEl("div", `nsc-floor-${ch.floorId}`);
        cNode.className = "nsc-thread-item";
        cNode.dataset.floor = String(ch.floorId);
        cNode.dataset.commentId = String(ch.commentId || "");
        cNode.dataset.page = String(ch.pageNum || obj.pageNum || 1);
        cNode.dataset.author = ch.author || "";
        wrap.appendChild(cNode);
      }
      node.appendChild(wrap);
    }
    return node;
  };

  // Build a 35-page, 350-floor thread with reply #248 targeting #15 (on page 2) and OP comments only on page 1 & page 30
  const flatComments = [];
  const pages = [];
  for (let p = 1; p <= 35; p++) {
    pages.push({ num: p, label: String(p), href: `/post-999-${p}`, cur: p === 20 });
    state.loadedPages.add(p);
    for (let k = 1; k <= 10; k++) {
      const fid = (p - 1) * 10 + k;
      const isReplyTo15 = fid === 248;
      const isOpReply = p === 30 && k === 1;
      flatComments.push({
        floorId: String(fid),
        commentId: String(50000 + fid),
        pageNum: p,
        author: isOpReply ? "OPUser" : `Member${fid}`,
        uid: String(1000 + fid),
        isOp: isOpReply,
        bodyHtml: isReplyTo15 ? `<p>@Member15 #15 跨页回复</p>` : `<p>楼层 ${fid}</p>`,
        replyToFloor: isReplyTo15 ? "15" : "",
        likes: 0,
        legs: 0,
        dislikes: 0,
        pinned: false,
      });
    }
  }
  const room = {
    pid: "999",
    title: "350楼高楼测试帖",
    category: "日常",
    opObj: { floorId: "0", commentId: "50000", pageNum: 1, author: "OPUser", uid: "1", isOp: true, bodyHtml: "<p>主楼</p>", likes: 0, legs: 0, dislikes: 0, pinned: false },
    flatComments,
    pages,
    currentPageNum: 20,
    isNativePage: false,
  };
  state.currentRoom = room;

  ctx.renderChatRoom(room, false);

  // 1) Tier 1 (.is-tall-thread) & Tier 2 (chunk dehydration) both active
  assert.equal(msgsEl.classList.contains("is-tall-thread"), true);
  const chunks = msgsEl.querySelectorAll(".nsc-page-chunk[data-page]");
  assert.equal(chunks.length, 35);
  const hydratedChunks = chunks.filter((c) => !c.classList.contains("is-dehydrated"));
  const dehydratedChunks = chunks.filter((c) => c.classList.contains("is-dehydrated"));
  assert.equal(hydratedChunks.length, 9, "only activePage(20) ± 4 pages should mount initially");
  assert.equal(dehydratedChunks.length, 26);
  // OP card #0 stays mounted at top
  assert.ok(msgsEl.querySelector("#nsc-floor-0"));
  // Page 2 chunk is initially dehydrated with preserved height
  const chunk2 = msgsEl.querySelector('.nsc-page-chunk[data-page="2"]');
  assert.equal(chunk2.classList.contains("is-dehydrated"), true);
  assert.ok(parseInt(chunk2.style.height, 10) > 100);

  // 2) Floor-ref memoization skips re-parsing unchanged HTML on second pass
  const countAfterFirst = templateCreations;
  ctx.computeRoomFloorColorMap(room, ctx.buildThreadedComments(room.flatComments));
  assert.equal(templateCreations, countAfterFirst, "collectFloorRefsFromHtml must memoize refs per comment");

  // 3) applyMessageFilters hides dehydrated chunks with 0 OP replies (e.g. page 2), keeps page 30 visible
  state.onlyOp = true;
  ctx.applyMessageFilters();
  assert.equal(chunk2.classList.contains("is-hidden-filter"), true);
  const chunk30 = msgsEl.querySelector('.nsc-page-chunk[data-page="30"]');
  assert.equal(chunk30.classList.contains("is-hidden-filter"), false);
  state.onlyOp = false;
  ctx.applyMessageFilters();
  assert.equal(chunk2.classList.contains("is-hidden-filter"), false);

  // 4) jumpToFloor("248") (threaded child of #15 in dehydrated page 2) synchronously hydrates page 2 with ZERO network fetch!
  const jumped = await ctx.jumpToFloor("248", { instant: true });
  assert.equal(jumped, true);
  assert.equal(fetchPageCalls, 0, "must NOT hit network when floor exists in dehydrated page chunk");
  assert.equal(room.flatComments.length, 350, "must NOT wipe flatComments");
  assert.equal(chunk2.classList.contains("is-dehydrated"), false, "page 2 chunk must hydrate synchronously");
  const floor248 = msgsEl.querySelector("#nsc-floor-248");
  assert.ok(floor248, "threaded child #248 must exist after synchronous hydration");
  assert.equal(floor248.classList.contains("nsc-flash"), true);
  assert.equal(floor248.closest(".nsc-thread-wrap").classList.contains("is-collapsed"), false, "collapsed thread around #248 must expand");

  // 5) prependRoomCommentsIncrementally prepends previous page chunk without full renderChatRoom rebuild and preserves anchor
  const room2 = {
    pid: "998",
    title: "向上增量加载测试",
    category: "日常",
    opObj: null,
    flatComments: [
      { floorId: "11", commentId: "60011", pageNum: 2, author: "B", uid: "2", isOp: false, bodyHtml: "<p>11</p>", likes: 0, legs: 0, dislikes: 0, pinned: false },
    ],
    pages: [
      { num: 1, label: "1", href: "/post-998-1", cur: false },
      { num: 2, label: "2", href: "/post-998-2", cur: true },
    ],
    currentPageNum: 2,
    isNativePage: false,
  };
  state.currentRoom = room2;
  state.currentPostId = "998";
  state.loadedPages = new Set([2]);
  ctx.renderChatRoom(room2, false);
  const existingChunk2 = msgsEl.querySelector('.nsc-page-chunk[data-page="2"]');
  assert.ok(existingChunk2);
  let fullRenderCalls = 0;
  const origRender = ctx.renderChatRoom;
  ctx.renderChatRoom = (...args) => { fullRenderCalls++; return origRender(...args); };
  ctx.mergePostPageComments = (r, _doc, pNum, outAdded) => {
    const op = { floorId: "0", commentId: "60000", pageNum: 1, author: "OP", uid: "1", isOp: true, bodyHtml: "<p>OP</p>", likes: 0, legs: 0, dislikes: 0, pinned: false };
    const c1 = { floorId: "1", commentId: "60001", pageNum: 1, author: "A", uid: "3", isOp: false, bodyHtml: "<p>1</p>", likes: 0, legs: 0, dislikes: 0, pinned: false };
    r.opObj = op;
    r.flatComments.push(c1);
    state.loadedPages.add(pNum);
    if (Array.isArray(outAdded)) outAdded.push(c1);
    return 1;
  };
  const prepended = ctx.prependRoomCommentsIncrementally(room2, {}, 1);
  assert.equal(prepended, 1);
  assert.equal(fullRenderCalls, 0, "prependRoomCommentsIncrementally must not trigger full renderChatRoom when promoted list is unchanged");
  assert.equal(msgsEl.querySelector('.nsc-page-chunk[data-page="2"]'), existingChunk2, "existing page 2 chunk must be preserved in DOM");
  assert.ok(msgsEl.querySelector("#nsc-floor-0"), "OP card must be inserted when prepending page 1");
  assert.ok(msgsEl.querySelector('.nsc-page-chunk[data-page="1"]'), "page 1 chunk must be inserted before page 2");
  assert.equal(msgsEl.querySelector("#nsc-prev-waterfall-status"), null, "prev waterfall button must be removed once page 1 is loaded");
});

test("reading area prevents upward scroll bounce on Hot promotion, cross-page nested replies (楼中楼), chunk height bleed, and manual scroll jump cancel", async () => {
  // Build a layout-coupled scroll container mock matching Blink/Chrome scrollTop clamping and geometry:
  // - Clearing innerHTML = "" immediately resets scrollTop = 0 (like real Chrome)
  // - getBoundingClientRect() computes real accumulated Y offset minus msgsEl.scrollTop
  // - Hydrated .nsc-page-chunk has +14px padding offset by -4px/-10px margins (outer footprint = contentH)
  function makeLayoutEnv() {
    const msgsEl = makeMiniEl("div", "nsc-chat-messages");
    msgsEl.clientHeight = 500;
    msgsEl.clientWidth = 800;
    const origInnerDesc = Object.getOwnPropertyDescriptor(msgsEl, "innerHTML");
    Object.defineProperty(msgsEl, "innerHTML", {
      get() { return origInnerDesc.get.call(this); },
      set(v) {
        origInnerDesc.set.call(this, v);
        if (String(v ?? "") === "") this.scrollTop = 0;
      },
      configurable: true,
    });

    const nodeOuterHeight = (el) => {
      if (!el || el.classList.contains("is-hidden-filter") || el.classList.contains("is-collapsed")) return 0;
      if (el.classList.contains("nsc-page-chunk")) {
        if (el.classList.contains("is-dehydrated")) {
          return parseFloat(el.style.height) || 160;
        }
        let sum = 0;
        for (const ch of el.children) sum += nodeOuterHeight(ch);
        return Math.max(40, sum);
      }
      if (el.classList.contains("nsc-msg")) {
        let h = 110;
        const tw = el.querySelector(".nsc-thread-wrap");
        if (tw && !tw.classList.contains("is-collapsed")) {
          for (const ti of tw.children) h += nodeOuterHeight(ti);
        }
        return h;
      }
      if (el.classList.contains("nsc-thread-item")) return 80;
      return 36;
    };

    const layoutRects = () => {
      const rects = new Map();
      let y = 0;
      const visit = (parent, baseY) => {
        let curY = baseY;
        for (const ch of parent.children) {
          if (ch.classList.contains("is-hidden-filter") || ch.classList.contains("is-collapsed")) {
            rects.set(ch, { top: curY - msgsEl.scrollTop, bottom: curY - msgsEl.scrollTop, height: 0, width: 800 });
            continue;
          }
          if (ch.classList.contains("nsc-page-chunk")) {
            const outerH = nodeOuterHeight(ch);
            const isDehydrated = ch.classList.contains("is-dehydrated");
            // Real CSS: hydrated chunk border-box is outerH + 14px (4px top + 10px bottom padding), margins -4px/-10px
            const boxH = isDehydrated ? outerH : outerH + 14;
            const topOffset = isDehydrated ? curY : curY - 4;
            rects.set(ch, { top: topOffset - msgsEl.scrollTop, bottom: topOffset + boxH - msgsEl.scrollTop, height: boxH, width: 800 });
            if (!isDehydrated) visit(ch, curY);
            curY += outerH;
            continue;
          }
          if (ch.classList.contains("nsc-msg")) {
            const msgH = nodeOuterHeight(ch);
            rects.set(ch, { top: curY - msgsEl.scrollTop, bottom: curY + msgH - msgsEl.scrollTop, height: msgH, width: 800 });
            const tw = ch.querySelector(".nsc-thread-wrap");
            if (tw) {
              let ty = curY + 110;
              if (!tw.classList.contains("is-collapsed")) {
                for (const ti of tw.children) {
                  const th = nodeOuterHeight(ti);
                  rects.set(ti, { top: ty - msgsEl.scrollTop, bottom: ty + th - msgsEl.scrollTop, height: th, width: 700 });
                  ty += th;
                }
              }
            }
            curY += msgH;
            continue;
          }
          const h = nodeOuterHeight(ch);
          rects.set(ch, { top: curY - msgsEl.scrollTop, bottom: curY + h - msgsEl.scrollTop, height: h, width: 800 });
          curY += h;
        }
        return curY;
      };
      const totalH = visit(msgsEl, 0);
      msgsEl.scrollHeight = totalH;
      rects.set(msgsEl, { top: 0, bottom: msgsEl.clientHeight, height: msgsEl.clientHeight, width: 800 });
      return rects;
    };

    const patchRects = (el) => {
      el.getBoundingClientRect = () => layoutRects().get(el) || { top: 0, bottom: 0, height: 0, width: 0 };
      return el;
    };
    patchRects(msgsEl);

    const titleEl = makeMiniEl("div", "nsc-chat-title");
    const actionsEl = makeMiniEl("div", "nsc-chat-actions");
    const subEl = makeMiniEl("div", "nsc-chat-subtitle");
    const doc = {
      getElementById: (id) => {
        if (id === "nsc-chat-messages") return msgsEl;
        if (id === "nsc-chat-title") return titleEl;
        if (id === "nsc-chat-actions") return actionsEl;
        if (id === "nsc-chat-subtitle") return subEl;
        return msgsEl.querySelector(`#${id}`);
      },
      querySelector: (sel) => (sel === ".nsc-pane-chat" ? null : msgsEl.querySelector(sel)),
      querySelectorAll: (sel) => msgsEl.querySelectorAll(sel),
      createElement: (tag) => {
        if (tag === "template") {
          let html = "";
          return {
            set innerHTML(v) { html = String(v || ""); },
            content: {
              querySelectorAll: () => [],
              get textContent() { return html.replace(/<[^>]+>/g, " "); },
            },
          };
        }
        const el = patchRects(makeMiniEl(tag));
        const origQs = el.querySelector.bind(el);
        const stubInput = makeMiniEl("input");
        const stubBtn = makeMiniEl("button");
        el.querySelector = (s) => {
          const hit = origQs(s);
          if (hit) return hit;
          if (s === "input" || s.includes("input")) return stubInput;
          if (s === "button" || s === "span") return stubBtn;
          return null;
        };
        return el;
      },
      createDocumentFragment: () => ({ _isFragment: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
    };

    const state = {
      activePmPeer: null,
      currentRoom: null,
      currentPostId: "888",
      currentUser: "Reader",
      currentUserId: 100,
      chatViewSeq: 1,
      loadedPages: new Set([1]),
      collectedSet: new Set(),
      onlyOp: false,
      onlyMember: "",
      threadsCollapsed: false,
      blacklist: [],
      blacklistSet: new Set(),
      registry: { bubbleEnhancers: [], themes: [], hubTabs: [], navItems: [], userActions: [] },
      members: [],
      userCache: {},
      rulingCache: {},
      lastSpeakCache: {},
      hubData: { collections: {} },
      blockListState: {},
      friends: [],
      removedFriends: new Set(),
      removedFans: new Set(),
      seekViewerCache: {},
      searchHistory: [],
      searchSession: { active: false, kind: "post", scope: "all", query: "", items: [] },
    };

    const ctx = vm.createContext({
      console, Date, Math, Set, Map,
      CSS: { escape: (s) => String(s) },
      getComputedStyle: (el) => {
        if (el && el.classList && el.classList.contains("nsc-page-chunk") && !el.classList.contains("is-dehydrated")) {
          return { marginTop: "-4px", marginBottom: "-10px" };
        }
        return { marginTop: "0px", marginBottom: "0px" };
      },
      window: { dispatchEvent() {} },
      CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
      document: doc,
      location: { origin: "https://www.nodeseek.com", pathname: "/post-888-1" },
      LS: {},
      ICONS: { edit: "", opOnly: "", layers: "", bookmark: "", share: "", check: "", external: "", pin: "", like: "", leg: "", dislike: "", quote: "", reply: "", trash: "", arrowLeft: "" },
      state,
      isMemberHidden: () => false,
      fetchUserProfile: async () => null,
      syncComposerMode: () => {},
      runBubbleEnhancers: () => {},
      saveBool: () => {},
      safeGetLs: () => "",
      safeSetLs: () => {},
      safeRemoveLs: () => {},
      loadJson: (_k, d) => d,
      saveJson: () => {},
      scheduleSaveJson: () => {},
      setTimeout,
      clearTimeout,
    });

    vm.runInContext(readCoreModule("02-utils-api"), ctx);
    vm.runInContext(readCoreModule("07-post-chat"), ctx);
    ctx.isMemberHidden = () => false;

    const makeThreadChildNode = (ch, parentObj) => {
      const cNode = patchRects(makeMiniEl("div", `nsc-floor-${ch.floorId}`));
      cNode.className = "nsc-thread-item";
      cNode.dataset.floor = String(ch.floorId);
      cNode.dataset.page = String(ch.pageNum || parentObj.pageNum || 1);
      cNode.dataset.author = ch.author || "";
      return cNode;
    };
    ctx.createThreadItemNode = (ch, parentObj) => makeThreadChildNode(ch, parentObj);
    ctx.createMessageNode = (obj, isOpCard) => {
      const node = patchRects(makeMiniEl("div", `nsc-floor-${obj.floorId}`));
      node.className = "nsc-msg" + (isOpCard ? " is-op-card nsc-has-op" : (obj.isOp ? " nsc-has-op" : ""));
      node.dataset.floor = String(obj.floorId);
      node.dataset.page = String(obj.pageNum || 1);
      node.dataset.author = obj.author || "";
      const mainCol = patchRects(makeMiniEl("div"));
      mainCol.className = "nsc-msg-main";
      const reactionsEl = patchRects(makeMiniEl("div"));
      reactionsEl.className = "nsc-reactions";
      mainCol.appendChild(reactionsEl);
      if (Array.isArray(obj.children) && obj.children.length > 0) {
        node.classList.add("has-thread");
        const wrap = patchRects(makeMiniEl("div"));
        wrap.className = "nsc-thread-wrap";
        for (const ch of obj.children) {
          if (ch.isOp) node.classList.add("nsc-has-op");
          wrap.appendChild(makeThreadChildNode(ch, obj));
        }
        mainCol.appendChild(wrap);
      }
      node.appendChild(mainCol);
      return node;
    };

    return { ctx, state, msgsEl, layoutRects };
  }

  // Scenario A: Page 2 introduces cross-page nested replies (楼中楼) targeting #1 (above viewport) and #4 (currently read)
  // AND must NOT destroy existing parent/thread DOM nodes or shift viewport upward!
  {
    const { ctx, state, msgsEl } = makeLayoutEnv();
    const flatComments = [];
    for (let i = 1; i <= 10; i++) {
      flatComments.push({
        floorId: String(i),
        commentId: String(70000 + i),
        pageNum: 1,
        author: `User${i}`,
        uid: String(i),
        isOp: false,
        bodyHtml: `<p>Floor ${i}</p>`,
        replyToFloor: i === 2 ? "1" : (i === 5 || i === 6 ? "4" : ""),
        likes: 0,
        legs: 0,
        dislikes: 0,
        pinned: false,
      });
    }
    const room = {
      pid: "888",
      title: "楼中楼防回弹测试",
      catName: "日常",
      opObj: { floorId: "0", commentId: "70000", pageNum: 1, author: "OP", uid: "99", isOp: true, bodyHtml: "<p>OP</p>", likes: 0, legs: 0, dislikes: 0, pinned: false },
      flatComments,
      pages: [
        { num: 1, label: "1", href: "/post-888-1", cur: true },
        { num: 2, label: "2", href: "/post-888-2", cur: false },
      ],
      currentPageNum: 1,
      isNativePage: false,
    };
    state.currentRoom = room;
    ctx.renderChatRoom(room, false);

    // User scrolls down to read floor #6 (a nested reply inside #4's 楼中楼)
    const floor1Before = msgsEl.querySelector("#nsc-floor-1");
    const floor4Before = msgsEl.querySelector("#nsc-floor-4");
    const floor6Before = msgsEl.querySelector("#nsc-floor-6");
    assert.ok(floor1Before && floor4Before && floor6Before);
    msgsEl.scrollTop = 520;
    const floor6TopBefore = floor6Before.getBoundingClientRect().top;

    // Page 2 arrives with 3 new replies targeting #1 (above viewport!) and 1 reply targeting #4 (current thread!)
    ctx.mergePostPageComments = (r, _doc, pNum, outAdded) => {
      const added = [
        { floorId: "11", commentId: "70011", pageNum: 2, author: "U11", uid: "11", isOp: false, bodyHtml: "<p>#1 reply A</p>", replyToFloor: "1", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "12", commentId: "70012", pageNum: 2, author: "U12", uid: "12", isOp: false, bodyHtml: "<p>#1 reply B</p>", replyToFloor: "1", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "13", commentId: "70013", pageNum: 2, author: "U13", uid: "13", isOp: false, bodyHtml: "<p>#4 reply C</p>", replyToFloor: "4", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "14", commentId: "70014", pageNum: 2, author: "U14", uid: "14", isOp: false, bodyHtml: "<p>root 14</p>", replyToFloor: "", likes: 0, legs: 0, dislikes: 0, pinned: false },
      ];
      r.flatComments.push(...added);
      state.loadedPages.add(pNum);
      outAdded.push(...added);
      return added.length;
    };
    ctx.appendRoomCommentsIncrementally(room, {}, 2);

    assert.ok(msgsEl.querySelector("#nsc-floor-1") === floor1Before, "parent #1 must update in place without DOM replacement");
    assert.ok(msgsEl.querySelector("#nsc-floor-4") === floor4Before, "parent #4 must update in place without DOM replacement");
    assert.ok(msgsEl.querySelector("#nsc-floor-6") === floor6Before, "existing thread child #6 must stay connected in place");
    assert.ok(msgsEl.querySelector("#nsc-floor-11") && msgsEl.querySelector("#nsc-floor-13"), "new thread children must be appended");
    const floor6TopAfter = floor6Before.getBoundingClientRect().top;
    assert.ok(
      Math.abs(floor6TopAfter - floor6TopBefore) <= 1,
      `viewport bounced! #6 top shifted from ${floor6TopBefore} to ${floor6TopAfter} (scrollTop=${msgsEl.scrollTop})`
    );
  }

  // Scenario B: Page 2 introduces a Hot comment triggering renderChatRoom(room, true) —
  // must NOT bounce scrollTop back to 0 and must keep visible floor #9 anchored!
  {
    const { ctx, state, msgsEl } = makeLayoutEnv();
    const flatComments = Array.from({ length: 10 }, (_, idx) => ({
      floorId: String(idx + 1),
      commentId: String(80000 + idx + 1),
      pageNum: 1,
      author: `U${idx + 1}`,
      uid: String(idx + 1),
      isOp: false,
      bodyHtml: `<p>Floor ${idx + 1}</p>`,
      replyToFloor: "",
      likes: 0,
      legs: 0,
      dislikes: 0,
      pinned: false,
    }));
    const room = {
      pid: "888",
      title: "热评提升防回弹测试",
      catName: "日常",
      opObj: { floorId: "0", commentId: "80000", pageNum: 1, author: "OP", uid: "99", isOp: true, bodyHtml: "<p>OP</p>", likes: 0, legs: 0, dislikes: 0, pinned: false },
      flatComments,
      pages: [
        { num: 1, label: "1", href: "/post-888-1", cur: true },
        { num: 2, label: "2", href: "/post-888-2", cur: false },
      ],
      currentPageNum: 1,
      isNativePage: false,
    };
    state.currentRoom = room;
    ctx.renderChatRoom(room, false);

    msgsEl.scrollTop = 780;
    const floor9Before = msgsEl.querySelector("#nsc-floor-9");
    const floor9TopBefore = floor9Before.getBoundingClientRect().top;

    ctx.mergePostPageComments = (r, _doc, pNum, outAdded) => {
      const hotComment = { floorId: "11", commentId: "80011", pageNum: 2, author: "HotUser", uid: "50", isOp: false, bodyHtml: "<p>Hot!</p>", replyToFloor: "", likes: 5, legs: 2, dislikes: 0, pinned: false };
      r.flatComments.push(hotComment);
      state.loadedPages.add(pNum);
      outAdded.push(hotComment);
      return 1;
    };
    ctx.appendRoomCommentsIncrementally(room, {}, 2);

    assert.ok(msgsEl.scrollTop > 700, `Hot promotion rebuild must NOT reset scrollTop to 0 (got ${msgsEl.scrollTop})`);
    const floor9After = msgsEl.querySelector("#nsc-floor-9");
    const floor9TopAfter = floor9After.getBoundingClientRect().top;
    assert.ok(
      Math.abs(floor9TopAfter - floor9TopBefore) <= 1,
      `Hot promotion shifted #9 from ${floor9TopBefore} to ${floor9TopAfter} (scrollTop=${msgsEl.scrollTop})`
    );
  }

  // Scenario C: dehydratePageChunk excludes hydrated 14px padding/negative-margin bleed so outer layout height never grows by +14px
  {
    const { ctx, state, msgsEl } = makeLayoutEnv();
    const flatComments = Array.from({ length: 10 }, (_, idx) => ({
      floorId: String(idx + 1),
      commentId: String(81000 + idx + 1),
      pageNum: 1,
      author: `U${idx + 1}`,
      uid: String(idx + 1),
      isOp: false,
      bodyHtml: `<p>Floor ${idx + 1}</p>`,
      replyToFloor: "",
      likes: 0,
      legs: 0,
      dislikes: 0,
      pinned: false,
    }));
    const room = {
      pid: "888",
      title: "Chunk高度精确测试",
      catName: "日常",
      opObj: null,
      flatComments,
      pages: [{ num: 1, label: "1", href: "/post-888-1", cur: true }],
      currentPageNum: 1,
      isNativePage: false,
    };
    state.currentRoom = room;
    ctx.renderChatRoom(room, false);
    const chunk1 = msgsEl.querySelector('.nsc-page-chunk[data-page="1"]');
    // Hydrated chunk has 10 floors * 110px = 1100px outer footprint (rect.height = 1114px with -4/-10 margins)
    assert.equal(chunk1.getBoundingClientRect().height, 1114);
    ctx.dehydratePageChunk(room, chunk1);
    assert.equal(parseInt(chunk1.style.height, 10), 1100, "dehydrated chunk height must match 1100px layout footprint, not 1114px border-box");
  }

  // Scenario D: clearActiveJumpTarget prevents stale jumpToFloor from yanking scroll back during prependRoomCommentsIncrementally
  {
    const { ctx, state, msgsEl } = makeLayoutEnv();
    const room = {
      pid: "888",
      title: "手动滚动取消跳转锚点测试",
      catName: "日常",
      opObj: null,
      flatComments: [
        { floorId: "11", commentId: "82011", pageNum: 2, author: "B", uid: "2", isOp: false, bodyHtml: "<p>11</p>", replyToFloor: "1", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "12", commentId: "82012", pageNum: 2, author: "C", uid: "3", isOp: false, bodyHtml: "<p>12</p>", replyToFloor: "", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "13", commentId: "82013", pageNum: 2, author: "D", uid: "4", isOp: false, bodyHtml: "<p>13</p>", replyToFloor: "", likes: 0, legs: 0, dislikes: 0, pinned: false },
      ],
      pages: [
        { num: 1, label: "1", href: "/post-888-1", cur: false },
        { num: 2, label: "2", href: "/post-888-2", cur: true },
      ],
      currentPageNum: 2,
      isNativePage: false,
    };
    state.currentRoom = room;
    state.loadedPages = new Set([2]);
    ctx.renderChatRoom(room, false);

    await ctx.jumpToFloor("13", { instant: true });
    assert.equal(typeof ctx.clearActiveJumpTarget, "function", "expected clearActiveJumpTarget helper");
    ctx.clearActiveJumpTarget();

    // User manually scrolled so floor #12 is near the top; now page 1 loads and pulls #11 into #1's thread
    msgsEl.scrollTop = 100;
    const floor12 = msgsEl.querySelector("#nsc-floor-12");
    const floor12TopBefore = floor12.getBoundingClientRect().top;

    ctx.mergePostPageComments = (r, _doc, pNum, outAdded) => {
      const p1 = [
        { floorId: "1", commentId: "82001", pageNum: 1, author: "A", uid: "1", isOp: false, bodyHtml: "<p>1</p>", replyToFloor: "", likes: 0, legs: 0, dislikes: 0, pinned: false },
        { floorId: "2", commentId: "82002", pageNum: 1, author: "E", uid: "5", isOp: false, bodyHtml: "<p>2</p>", replyToFloor: "", likes: 0, legs: 0, dislikes: 0, pinned: false },
      ];
      r.flatComments.push(...p1);
      state.loadedPages.add(pNum);
      outAdded.push(...p1);
      return p1.length;
    };
    ctx.prependRoomCommentsIncrementally(room, {}, 1);

    const floor12TopAfter = floor12.getBoundingClientRect().top;
    assert.ok(
      Math.abs(floor12TopAfter - floor12TopBefore) <= 1,
      `prependRoomCommentsIncrementally shifted #12 from ${floor12TopBefore} to ${floor12TopAfter} (scrollTop=${msgsEl.scrollTop})`
    );
    // Duplicate #11 must be removed from page 2 chunk so only the threaded child inside page 1 remains
    const all11 = msgsEl.querySelectorAll('[data-floor="11"]');
    assert.equal(all11.length, 1, "moved floor #11 must not leave a duplicate root on page 2");
    assert.equal(all11[0].closest(".nsc-page-chunk")?.dataset?.page, "1");
  }

  // Scenario E: crossing 120-floor CHAT_CV_FLOOR_THRESHOLD measures mounted chunks into --nsc-chunk-est-h BEFORE toggling .is-tall-thread
  {
    const { ctx, state, msgsEl } = makeLayoutEnv();
    const flatComments = [];
    const pages = [];
    for (let p = 1; p <= 12; p++) {
      pages.push({ num: p, label: String(p), href: `/post-888-${p}`, cur: p === 12 });
      state.loadedPages.add(p);
      for (let k = 1; k <= 10; k++) {
        const fid = (p - 1) * 10 + k;
        flatComments.push({
          floorId: String(fid),
          commentId: String(83000 + fid),
          pageNum: p,
          author: `M${fid}`,
          uid: String(fid),
          isOp: false,
          bodyHtml: `<p>${fid}</p>`,
          replyToFloor: "",
          likes: 0,
          legs: 0,
          dislikes: 0,
          pinned: false,
        });
      }
    }
    const room = {
      pid: "888",
      title: "120楼临界测量测试",
      catName: "日常",
      opObj: null,
      flatComments,
      pages: [...pages, { num: 13, label: "13", href: "/post-888-13", cur: false }],
      currentPageNum: 12,
      isNativePage: false,
    };
    state.currentRoom = room;
    ctx.renderChatRoom(room, false);
    assert.equal(msgsEl.classList.contains("is-tall-thread"), false, "120 floors should not yet enable .is-tall-thread");

    const chunk1 = msgsEl.querySelector('.nsc-page-chunk[data-page="1"]');
    chunk1.style.setProperty("--nsc-chunk-est-h", "200px"); // stale underestimate
    msgsEl.scrollTop = 12000;

    // Appending page 13 crosses 120 -> 125 floors
    ctx.mergePostPageComments = (r, _doc, pNum, outAdded) => {
      const added = Array.from({ length: 5 }, (_, idx) => ({
        floorId: String(121 + idx),
        commentId: String(83121 + idx),
        pageNum: 13,
        author: `M${121 + idx}`,
        uid: String(121 + idx),
        isOp: false,
        bodyHtml: `<p>${121 + idx}</p>`,
        replyToFloor: "",
        likes: 0,
        legs: 0,
        dislikes: 0,
        pinned: false,
      }));
      r.flatComments.push(...added);
      state.loadedPages.add(pNum);
      outAdded.push(...added);
      return added.length;
    };
    ctx.appendRoomCommentsIncrementally(room, {}, 13);
    assert.equal(msgsEl.classList.contains("is-tall-thread"), true, "crossing 120 floors must enable .is-tall-thread");
    // 10 floors * 110px + 36px page divider (opObj is null) = 1136px exact layout footprint
    assert.equal(chunk1.style["--nsc-chunk-est-h"], "1136px", "mounted chunk1 must be measured to exact 1136px before .is-tall-thread activates");
  }
});

test("v7.29.42: private/404 post notice renders clean message card without retry or open-original action buttons", async () => {
  const msgsEl = makeMiniEl("div", "nsc-chat-messages");
  const subEl = makeMiniEl("div", "nsc-chat-subtitle");
  const titleEl = makeMiniEl("div", "nsc-chat-title");
  const rankHost = makeMiniEl("span", "nsc-chat-rank-badge");
  const actionsEl = makeMiniEl("div", "nsc-chat-actions");
  actionsEl.replaceChildren = (...nodes) => {
    for (const c of actionsEl.children) c.parentNode = null;
    actionsEl.children.length = 0;
    for (const n of nodes) actionsEl.appendChild(n);
  };
  actionsEl.appendChild(makeMiniEl("button"));
  const byId = {
    "nsc-chat-messages": msgsEl,
    "nsc-chat-subtitle": subEl,
    "nsc-chat-title": titleEl,
    "nsc-chat-rank-badge": rankHost,
    "nsc-chat-actions": actionsEl,
  };
  const state = {
    chatViewSeq: 0,
    currentPostId: "",
    currentPostUrl: "",
    currentRoom: null,
    activePmPeer: null,
    loadedPages: new Set(),
    loadingNextPage: false,
    loadingPrevPage: false,
    onlyOp: false,
    onlyMember: "",
    nativePostId: "",
    _openPostAbortCtrl: null,
  };
  const ctx = vm.createContext({
    console,
    Date,
    Math,
    Set,
    Map,
    URL,
    AbortController: typeof AbortController === "function" ? AbortController : undefined,
    location: { pathname: "/", href: "https://www.nodeseek.com/" },
    window: { addEventListener: () => {}, removeEventListener: () => {} },
    document: {
      getElementById: (id) => byId[id] || null,
      createElement: (tag) => makeMiniEl(tag),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    ICONS: { lock: "<svg></svg>", expose: "<svg></svg>", external: "<svg></svg>" },
    LS: {},
    state,
    registerBubbleEnhancer: () => {},
    registerAuthResetHook: () => {},
    escHtml: (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
    normalizePostUrl: (u, pid) => u || (pid ? `/post-${pid}-1` : ""),
    getPostIdFromPath: (u) => { const m = String(u || "").match(/\/post-(\d+)/); return m ? m[1] : ""; },
    parsePageNumFromUrl: () => 1,
    isBrowsePath: () => true,
    syncBrowserUrl: () => {},
    abortAllPostPageRequests: () => {},
    updateTopicListSelection: () => {},
    syncComposerMode: () => {},
    renderPostRankBadgeHtml: (r) => (r === 255 ? '<span class="nsc-rank-badge is-private">私有</span>' : ""),
    fetchPostPageDoc: async () => {
      const err = new Error("HTTP 404");
      err.status = 404;
      err.bodyText = "404 帖子不存在或私有";
      throw err;
    },
    setTimeout,
    clearTimeout,
  });
  vm.runInContext(readCoreModule("07-post-chat"), ctx);

  await ctx.openPostInChat({ postId: "40401", url: "/post-40401-1", title: "已私有帖子" });
  assert.ok(msgsEl.innerHTML.includes("nsc-post-notice-card"), "notice card must be rendered");
  assert.ok(msgsEl.innerHTML.includes("该帖子为私有或权限受限"), "private notice title must be shown");
  assert.equal(msgsEl.innerHTML.includes("nsc-post-notice-actions"), false, "notice card must not render action button row");
  assert.equal(msgsEl.innerHTML.includes("nsc-notice-retry-btn"), false, "notice card must not render retry button");
  assert.equal(msgsEl.innerHTML.includes("重新检测"), false, "notice card must not contain retry text");
  assert.equal(msgsEl.innerHTML.includes("去原帖确认"), false, "notice card must not contain open-original button");
  assert.equal(actionsEl.children.length, 0, "stale chat header actions must be cleared");

  const chatEditorCss = fs.readFileSync(path.join(ROOT, "src", "03-styles", "03-chat-editor.js"), "utf8");
  assert.equal(chatEditorCss.includes(".nsc-post-notice-actions"), false, "dead .nsc-post-notice-actions CSS must be removed");
});

test("v7.29.44: PC reading-area member level badge pipeline isolates rooms, ignores child thread pills, survives chatViewSeq bumps, upgrades partial cache, and observes scopeEl itself", async () => {
  const mkNode = (tag, cls = "", uid = "") => {
    const el = makeMiniEl(tag);
    el.className = cls;
    if (uid) el.dataset.uid = uid;
    for (const c of cls.split(/\s+/).filter(Boolean)) el.classList.add(c);
    el.closest = (sel) => {
      const want = sel.split(",").map((s) => s.trim().replace(/^\./, ""));
      let cur = el;
      while (cur) {
        if (want.some((c) => cur.classList.contains(c))) return cur;
        cur = cur.parentNode;
      }
      return null;
    };
    el.insertBefore = (child, ref) => {
      const idx = ref ? el.children.indexOf(ref) : -1;
      child.parentNode = el;
      if (idx >= 0) el.children.splice(idx, 0, child);
      else el.children.push(child);
      return child;
    };
    const origQ = el.querySelector.bind(el);
    const origQAll = el.querySelectorAll.bind(el);
    const matchesSimple = (node, part) => {
      const attrMatch = part.match(/^(\.[a-z0-9_-]+)(?:\[data-uid="([^"]+)"\])?$/i);
      if (attrMatch) {
        const clsName = attrMatch[1].slice(1);
        if (!node.classList.contains(clsName)) return false;
        if (attrMatch[2] !== undefined && String(node.dataset?.uid || "") !== attrMatch[2]) return false;
        return true;
      }
      return false;
    };
    el.querySelectorAll = (sel) => {
      const parts = sel.split(",").map((s) => s.trim());
      if (parts.every((p) => /^\.[a-z0-9_-]+(\[data-uid="[^"]+"\])?$/i.test(p))) {
        const res = [];
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (parts.some((p) => matchesSimple(ch, p))) res.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return res;
      }
      return origQAll(sel);
    };
    el.querySelector = (sel) => {
      const list = el.querySelectorAll(sel);
      return list[0] || origQ(sel);
    };
    return el;
  };

  const makeMsg = (uid, hasPill = false, isThread = false) => {
    const node = mkNode("div", isThread ? "nsc-thread-item" : "nsc-msg", uid);
    const body = mkNode("div", isThread ? "nsc-thread-body" : "nsc-msg-body");
    const meta = mkNode("div", isThread ? "nsc-thread-meta" : "nsc-msg-meta");
    const author = mkNode("button", "nsc-msg-author");
    meta.appendChild(author);
    if (hasPill) {
      const pill = mkNode("span", "nsc-lv-pill");
      pill.textContent = "Lv 3 · 100天";
      meta.appendChild(pill);
    }
    body.appendChild(meta);
    node.appendChild(body);
    return { node, meta };
  };

  const msgsEl = mkNode("div", "nsc-chat-messages");
  msgsEl.id = "nsc-chat-messages";
  let ioCallback = null;
  const observed = new Set();
  const unobserved = [];
  class FakeIO {
    constructor(cb) { ioCallback = cb; }
    observe(el) { observed.add(el); }
    unobserve(el) { observed.delete(el); unobserved.push(el); }
    disconnect() { observed.clear(); }
  }

  const pendingFetches = new Map();
  const fetchedUids = [];
  const roomA = { pid: "1001" };
  const roomB = { pid: "1002" };
  const state = {
    chatViewSeq: 1,
    activePmPeer: null,
    currentRoom: roomA,
    userCache: {
      // Partial v1 entry (missing days) MUST be upgraded by fetchUserProfile
      "201": { uid: "201", name: "PartialUser", level: "--", ts: Date.now() },
    },
    loadedPages: new Set([1]),
  };

  const ctx = vm.createContext({
    console, Date, Math, Set, Map, Promise, CSS: { escape: String },
    IntersectionObserver: FakeIO,
    document: {
      getElementById: (id) => (id === "nsc-chat-messages" ? msgsEl : null),
      createElement: (tag) => mkNode(tag),
      querySelectorAll: (sel) => msgsEl.querySelectorAll(sel),
    },
    state,
    registerBubbleEnhancer: () => {},
    registerAuthResetHook: () => {},
    registerAuthLoginHook: () => {},
    resolveEffectiveLevel: (lv) => (lv && lv !== "--" ? { label: lv, tier: 4, tooltip: "" } : null),
    getLevelTierNumber: () => 4,
    fetchUserProfile: (uid) => {
      fetchedUids.push(uid);
      return new Promise((resolve) => {
        pendingFetches.set(uid, resolve);
      });
    },
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
  });
  vm.runInContext(readCoreModule("07-post-chat"), ctx);

  // Build Post A: parent floor (uid=101, NO pill) containing a child thread item (uid=102, HAS pill) + partial cache uid=201
  const parent101 = makeMsg("101", false, false);
  const child102 = makeMsg("102", true, true);
  parent101.node.appendChild(child102.node);
  const partial201 = makeMsg("201", false, false);
  msgsEl.appendChild(parent101.node);
  msgsEl.appendChild(partial201.node);

  ctx.enrichVisibleMemberBadges();
  assert.ok(observed.has(parent101.node), "parent .nsc-msg must NOT be skipped due to descendant .nsc-thread-item pill");
  assert.ok(observed.has(partial201.node), "partial userCache entry with level:'--' must NOT suppress badge observation");

  // Bump chatViewSeq (like intra-room pager/rail navigation) -> observer must stay alive!
  state.chatViewSeq++;
  ioCallback([{ isIntersecting: true, target: parent101.node }, { isIntersecting: true, target: partial201.node }]);
  assert.deepEqual(fetchedUids, ["101", "201"], "intra-room chatViewSeq bump must NOT kill badge observer");

  // Switch from Room A -> Room B while Room A fetches (101, 201) are still in flight (concurrency=2 saturated)
  msgsEl.children.length = 0;
  state.currentRoom = roomB;
  const b301 = makeMsg("301", false, false);
  msgsEl.appendChild(b301.node);
  ctx.enrichVisibleMemberBadges();
  ioCallback([{ isIntersecting: true, target: b301.node }]);
  // Now resolve stale Room A fetches -> MUST NOT wipe Room B's queue and MUST trigger Room B's 301 fetch!
  pendingFetches.get("101")({ v: 2, uid: "101", level: "Lv 4", days: "200天", ts: Date.now() });
  pendingFetches.get("201")({ v: 2, uid: "201", level: "Lv 5", days: "300天", ts: Date.now() });
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.ok(fetchedUids.includes("301"), "stale Room A onBadgeDone must wake Room B queue instead of wiping it");
  pendingFetches.get("301")({ v: 2, uid: "301", level: "Lv 6", days: "500天", ts: Date.now() });
  await new Promise(setImmediate);
  assert.equal(b301.meta.querySelector(".nsc-lv-pill")?.textContent, "Lv 6 · 500天");

  // Direct observation on a single appended .nsc-msg[data-uid] includes scopeEl itself
  const b302 = makeMsg("302", false, false);
  msgsEl.appendChild(b302.node);
  ctx.observeMemberBadgesIn(b302.node, roomB);
  assert.ok(observed.has(b302.node), "observeMemberBadgesIn(msgNode, room) must observe scopeEl itself");
});
