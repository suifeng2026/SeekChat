import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const shellSrc = readCoreModule("05-shell-composer");
const channelsSrc = readCoreModule("06-channels-messages");
const postChatSrc = readCoreModule("07-post-chat");
const profileSrc = readCoreModule("08-profile-right");

function makeTextNode(value) {
  return {
    nodeType: 3,
    nodeValue: String(value),
    parentNode: null,
    get textContent() { return this.nodeValue; },
    set textContent(v) { this.nodeValue = String(v); },
  };
}

function makeDomNode(tag = "div", opts = {}) {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  let _html = "";
  let _measureCount = 0;
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    id: "",
    title: "",
    value: "",
    disabled: false,
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = String(v); },
      removeProperty(k) { delete this[k]; },
    },
    childNodes: [],
    parentNode: null,
    isConnected: true,
    _w: opts.offsetWidth ?? 48,
    _h: opts.offsetHeight ?? 16,
    get _measureCount() { return _measureCount; },
    set _measureCount(v) { _measureCount = v; },
    get offsetWidth() { _measureCount++; return this._w; },
    set offsetWidth(v) { this._w = v; },
    get offsetHeight() { return this._h; },
    set offsetHeight(v) { this._h = v; },
    get children() {
      return this.childNodes.filter((c) => c && c.nodeType === 1);
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    set className(v) {
      classes.clear();
      String(v || "").trim().split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    get textContent() {
      if (this.childNodes.length === 0) return _html;
      return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.tagName === "CANVAS" ? "" : c.textContent)).join("");
    },
    set textContent(v) {
      _html = "";
      this.childNodes = [];
      if (v !== "" && v !== null && v !== undefined) {
        const tn = makeTextNode(v);
        tn.parentNode = node;
        this.childNodes.push(tn);
      }
    },
    get innerHTML() {
      return _html;
    },
    set innerHTML(v) {
      _html = String(v ?? "");
      this.childNodes = [];
    },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "class") node.className = v;
      if (k === "id") node.id = String(v);
    },
    getAttribute(k) {
      if (k === "class") return node.className;
      if (k === "id") return node.id;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode && Array.isArray(child.parentNode.childNodes)) {
        const idx = child.parentNode.childNodes.indexOf(child);
        if (idx >= 0) child.parentNode.childNodes.splice(idx, 1);
      }
      child.parentNode = node;
      this.childNodes.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (child.parentNode && Array.isArray(child.parentNode.childNodes)) {
        const oldIdx = child.parentNode.childNodes.indexOf(child);
        if (oldIdx >= 0) child.parentNode.childNodes.splice(oldIdx, 1);
      }
      child.parentNode = node;
      const idx = this.childNodes.indexOf(ref);
      if (idx >= 0) this.childNodes.splice(idx, 0, child);
      else this.childNodes.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) this.childNodes.splice(idx, 1);
      child.parentNode = null;
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    replaceChildren() {
      this.childNodes = [];
    },
    normalize() {},
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === node) return true;
        cur = cur.parentNode;
      }
      return false;
    },
    matches(sel) {
      const parts = sel.split(",").map((s) => s.trim()).filter(Boolean);
      return parts.some((single) => {
        const tokens = single.split(/\s+/);
        const leaf = tokens[tokens.length - 1];
        const matchLeaf = (el, expr) => {
          if (!el || el.nodeType !== 1) return false;
          let clean = expr.replace(/^:scope\s*>\s*/, "");
          const notMatches = [...clean.matchAll(/:not\(\.([a-z0-9_-]+)\)/gi)].map((m) => m[1]);
          clean = clean.replace(/:not\([^)]+\)/gi, "");
          for (const nc of notMatches) {
            if (el.classList.contains(nc)) return false;
          }
          const idM = clean.match(/#([a-z0-9_-]+)/i);
          if (idM && el.id !== idM[1]) return false;
          clean = clean.replace(/#[a-z0-9_-]+/gi, "");
          const tagM = clean.match(/^([a-z0-9_-]+)/i);
          if (tagM && el.tagName !== tagM[1].toUpperCase()) return false;
          const clsMatches = [...clean.matchAll(/\.([a-z0-9_-]+)/gi)].map((m) => m[1]);
          for (const c of clsMatches) {
            if (!el.classList.contains(c)) return false;
          }
          const attrMatches = [...clean.matchAll(/\[([^\]=*]+)(\*)?="([^"]+)"\]/g)];
          for (const [, k, star, val] of attrMatches) {
            const actual = el.getAttribute(k) || "";
            if (star ? !actual.includes(val) : actual !== val) return false;
          }
          const bareAttrMatches = [...clean.matchAll(/\[([a-z0-9_-]+)\]/gi)];
          for (const [, k] of bareAttrMatches) {
            if (k.startsWith("data-")) {
              const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
              if (!(camel in el.dataset) && el.getAttribute(k) === null) return false;
            } else if (el.getAttribute(k) === null) {
              return false;
            }
          }
          return true;
        };
        if (!matchLeaf(node, leaf)) return false;
        let ancestor = node.parentNode;
        for (let i = tokens.length - 2; i >= 0; i--) {
          if (tokens[i] === ">" || tokens[i] === ":scope") continue;
          let matched = false;
          while (ancestor) {
            if (matchLeaf(ancestor, tokens[i])) {
              matched = true;
              ancestor = ancestor.parentNode;
              break;
            }
            ancestor = ancestor.parentNode;
          }
          if (!matched) return false;
        }
        return true;
      });
    },
    closest(sel) {
      let cur = node;
      while (cur) {
        if (cur.nodeType === 1 && cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => {
        for (const ch of el.children) {
          if (sel.startsWith(":scope >")) {
            const sub = sel.replace(/^:scope\s*>\s*/, "");
            if (ch.matches(sub)) out.push(ch);
          } else {
            if (ch.matches(sel)) out.push(ch);
            walk(ch);
          }
        }
      };
      walk(node);
      return out;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    addEventListener(ev, fn) {
      const arr = listeners.get(ev) || [];
      arr.push(fn);
      listeners.set(ev, arr);
    },
    removeEventListener(ev, fn) {
      const arr = listeners.get(ev) || [];
      listeners.set(ev, arr.filter((f) => f !== fn));
    },
    dispatch(ev, evObj = {}) {
      const arr = listeners.get(ev) || [];
      for (const fn of arr) fn({ target: node, currentTarget: node, preventDefault() {}, stopPropagation() {}, ...evObj });
    },
    focus() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: node._w, height: node._h }),
  };

  if (node.tagName === "CANVAS") {
    node.width = 0;
    node.height = 0;
    node.getContext = (kind) => (kind === "2d" ? {
      fillStyle: "",
      globalAlpha: 1,
      save() {},
      restore() {},
      setTransform() {},
      clearRect() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      beginPath() {},
      arc() {},
      fill() {},
    } : null);
  }
  return node;
}

test("v7.29.51 P1 Persistence Integrity: saveContentIndexToIdb blocks partial downgrades and Hub/Space refresh routes indexed stores to incremental sync", async () => {
  const idb = new Map();
  const fetchedUrls = [];
  const spaceBackdrop = makeDomNode("div");
  spaceBackdrop.id = "nsc-space-backdrop";
  spaceBackdrop.classList.add("is-open");
  const hubBackdrop = makeDomNode("div");
  hubBackdrop.id = "nsc-hub-backdrop";
  hubBackdrop.classList.add("is-open");

  const state = {
    currentUserId: 77,
    currentUser: "Alice",
    hubTab: "posts",
    collectedSet: new Set(),
    collectionsLoaded: false,
    userCache: {},
    lastSpeakCache: {},
    followData: { items: [], loading: false, loaded: false, error: null },
    fansData: { items: [], loading: false, loaded: false, error: null },
    hubData: {
      posts: { items: [], page: 0, loading: false, noMore: false, error: null, fullIndexed: false, fullLoading: false },
      comments: { items: [], page: 0, loading: false, noMore: false, error: null, fullIndexed: false, fullLoading: false },
      collections: { items: [], page: 0, loading: false, noMore: false, error: null, fullIndexed: false, fullLoading: false },
      credit: { items: [], page: 0, loading: false, noMore: false, error: null },
      stardust: { items: [], cursor: null, mode: "recv", loading: false, noMore: false, error: null },
      progress: { data: null, loading: false, error: null },
      board: { items: [], page: 0, loading: false, noMore: false, error: null },
    },
    registry: { hubTabs: [], hubSubViews: {}, userActions: [], navItems: [], bubbleEnhancers: [], themes: [] },
  };

  const ctx = vm.createContext({
    state,
    LS: { COLLECTIONS: "nsc_v7_col", CHECKIN_TODAY: "nsc_v7_ck", AUTO_CHECKIN_DATE: "nsc_v7_ack" },
    ICONS: { close: "<x/>", refresh: "<r/>", doorOut: "<d/>" },
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    document: {
      body: makeDomNode("body"),
      createElement: makeDomNode,
      getElementById: (id) => (id === "nsc-space-backdrop" ? spaceBackdrop : id === "nsc-hub-backdrop" ? hubBackdrop : null),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    saveJson() {},
    safeSetLs() {},
    safeRemoveLs() {},
    detectCurrentUser() {},
    renderRightBody() {},
    renderUserSpaceModal() {},
    renderUserHub() {},
  });

  vm.runInContext(utilsSrc + profileSrc, ctx);
  ctx.nscIdbGet = async (k) => (idb.has(k) ? idb.get(k) : null);
  ctx.nscIdbSet = async (k, v) => { idb.set(k, v); return true; };

  // Seed a full 40-item IDB record for uid 77 posts
  const fullItems = Array.from({ length: 40 }, (_, i) => ({ post_id: 2000 - i, title: `Post ${2000 - i}` }));
  idb.set("idx_77_posts", { items: fullItems.slice(), page: 2, noMore: true, fullIndexed: true, ts: Date.now() });

  // 1) Direct saveContentIndexToIdb with a partial page-1 snapshot MUST refuse overwrite
  const savedPartial = await ctx.saveContentIndexToIdb("77", "posts", {
    items: fullItems.slice(0, 15),
    page: 1,
    noMore: false,
    fullIndexed: false,
  });
  assert.equal(savedPartial, false, "partial page-1 snapshot must not overwrite fullIndexed IDB cache");
  assert.equal(idb.get("idx_77_posts").items.length, 40);
  assert.equal(idb.get("idx_77_posts").fullIndexed, true);

  // 2) Partial downgrade of a larger non-full multi-page IDB cache MUST also be refused
  const partial3Pages = Array.from({ length: 45 }, (_, i) => ({ post_id: 3000 - i, title: `Cmt ${i}` }));
  idb.set("idx_77_comments", { items: partial3Pages.slice(), page: 3, noMore: false, fullIndexed: false, ts: Date.now() });
  const savedSmaller = await ctx.saveContentIndexToIdb("77", "comments", {
    items: partial3Pages.slice(0, 15),
    page: 1,
    noMore: false,
    fullIndexed: false,
  });
  assert.equal(savedSmaller, false, "1-page reset must not overwrite 3-page IDB cache");
  assert.equal(idb.get("idx_77_comments").items.length, 45);

  // 3) Explicit fullIndexed=true save IS allowed (e.g., completed full re-index or synced full index)
  const savedFull = await ctx.saveContentIndexToIdb("77", "posts", {
    items: [{ post_id: 2001, title: "Brand New" }, ...fullItems],
    page: 2,
    noMore: true,
    fullIndexed: true,
  });
  assert.equal(savedFull, true, "fullIndexed update must persist");
  assert.equal(idb.get("idx_77_posts").items.length, 41);

  // 4) Hub refresh (loadHubPosts(true)) on an already fullIndexed store routes to incremental "sync",
  //    merging new page-1 posts WITHOUT wiping the 40 existing items or fullIndexed=true
  state.hubData.posts = {
    items: fullItems.slice(),
    page: 2,
    loading: false,
    noMore: true,
    error: null,
    fullIndexed: true,
    fullLoading: false,
    fullProgress: "",
  };
  ctx.apiGetJson = async (url) => {
    fetchedUrls.push(url);
    return {
      discussions: [
        { post_id: 2002, title: "Newest Post 2002" },
        ...fullItems.slice(0, 14),
      ],
    };
  };
  await ctx.loadHubPosts(true);
  assert.equal(state.hubData.posts.fullIndexed, true, "Hub refresh must preserve fullIndexed=true");
  assert.equal(state.hubData.posts.items.length, 41, "Hub refresh must merge new post without wiping 40 existing items");
  assert.equal(state.hubData.posts.items[0].post_id, 2002, "New post prepended at head");
  assert.equal(idb.get("idx_77_posts").items.length, 41, "IDB cache updated with merged 41-item full index");
  assert.equal(idb.get("idx_77_posts").fullIndexed, true);

  // 5) Space refresh (loadSpaceTabPage(store, "posts", true)) on a multi-page (page > 1) store also routes to incremental "sync"
  const spaceStore = ctx.getOrCreateUserSpaceStore({ uid: "88", name: "Bob" });
  const bobItems = Array.from({ length: 30 }, (_, i) => ({ post_id: 5000 - i, title: `Bob ${5000 - i}` }));
  spaceStore.posts.items = bobItems.slice();
  spaceStore.posts.page = 2;
  spaceStore.posts.fullIndexed = false;
  spaceStore.posts.noMore = false;
  idb.set("idx_88_posts", { items: bobItems.slice(), page: 2, noMore: false, fullIndexed: false, ts: Date.now() });
  vm.runInContext(`_spaceModalState.uid = "88"; _spaceModalState.tab = "posts";`, ctx);
  ctx.apiGetJson = async (url) => {
    fetchedUrls.push(url);
    return {
      discussions: [
        { post_id: 5001, title: "Bob New 5001" },
        ...bobItems.slice(0, 14),
      ],
    };
  };
  await ctx.loadSpaceTabPage(spaceStore, "posts", true);
  assert.equal(spaceStore.posts.items.length, 31, "Space refresh on multi-page store must merge without wiping page 2");
  assert.equal(spaceStore.posts.items[0].post_id, 5001);
  assert.equal(spaceStore.posts.page, 2, "Space refresh preserves multi-page watermark");
  assert.equal(idb.get("idx_88_posts").items.length, 31);
  assert.ok(fetchedUrls.some((u) => u.includes("uid=77&page=1")));
  assert.ok(fetchedUrls.some((u) => u.includes("uid=88&page=1")));
});

test("v7.29.51 P1 Native-Exit Teardown: restoreNativeWidgets closes all modals and invokes all async/observer cleanup hooks", () => {
  const calls = [];
  const body = makeDomNode("body");
  body.classList.add("nsc-app-active", "nsc-theme-dusk", "nsc-head-collapsed");

  const makeBackdrop = (id, hookName = "") => {
    const el = makeDomNode("div");
    el.id = id;
    el.classList.add("is-open");
    if (hookName) {
      el[hookName] = () => {
        calls.push(`${id}:${hookName}`);
        el.classList.remove("is-open");
      };
    }
    body.appendChild(el);
    return el;
  };

  const editBd = makeBackdrop("nsc-edit-backdrop", "_nscCloseEdit");
  const niBd = makeBackdrop("nsc-ni-backdrop", "_nscCloseNi");
  const baseBd = makeBackdrop("nsc-base-backdrop");
  const jumpBd = makeBackdrop("nsc-jump-backdrop", "_nscCloseJump");
  const appSdBd = makeBackdrop("nsc-app-sd-backdrop");
  const appVoteBd = makeBackdrop("nsc-app-vote-backdrop");
  const mailBd = makeBackdrop("nsc-mail-detail-backdrop", "_nscCloseModal");
  const agentBd = makeBackdrop("nsc-agent-backdrop", "_nscCloseModal");
  const npBd = makeBackdrop("nsc-newpost-backdrop", "_nscCloseNp");
  const lb = makeBackdrop("nsc-lightbox");

  const byId = new Map(body.children.map((c) => [c.id, c]));

  const ctx = vm.createContext({
    state: {
      nickPrivacy: false,
      activeChannel: "home",
      currentUserId: 1,
      unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
      notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
      pmList: { items: [], unreadMsgIds: [] },
      sysNoticeList: { items: [], unreadMsgIds: [] },
      channelData: {},
      searchSession: { active: false },
      registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    },
    CHANNELS: [],
    LS: {},
    ICONS: {},
    URL,
    AbortController,
    document: {
      body,
      documentElement: makeDomNode("html"),
      getElementById: (id) => byId.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
    },
    window: {},
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    closeUserHubModal: () => calls.push("closeUserHubModal"),
    closeUserSpaceModal: () => calls.push("closeUserSpaceModal"),
    closeUserProfileModal: () => calls.push("closeUserProfileModal"),
    closeLightbox: () => { calls.push("closeLightbox"); lb.classList.remove("is-open"); },
    abortAllPostPageRequests: () => calls.push("abortAllPostPageRequests"),
    abortPmConversationFetch: () => calls.push("abortPmConversationFetch"),
    closeBatchRatePopover: () => calls.push("closeBatchRatePopover"),
    cancelFloorFlashTimer: () => calls.push("cancelFloorFlashTimer"),
    clearPendingBlockquoteMeasures: () => calls.push("clearPendingBlockquoteMeasures"),
    disconnectBadgeObserver: () => calls.push("disconnectBadgeObserver"),
    clearStardustPollTimers: () => calls.push("clearStardustPollTimers"),
  });

  vm.runInContext(utilsSrc + channelsSrc, ctx);
  ctx.abortAllPostPageRequests = () => calls.push("abortAllPostPageRequests");
  ctx.abortPmConversationFetch = () => calls.push("abortPmConversationFetch");
  ctx.restoreNativeWidgets();

  for (const expected of [
    "closeUserHubModal",
    "closeUserSpaceModal",
    "closeUserProfileModal",
    "closeLightbox",
    "abortAllPostPageRequests",
    "abortPmConversationFetch",
    "closeBatchRatePopover",
    "cancelFloorFlashTimer",
    "clearPendingBlockquoteMeasures",
    "disconnectBadgeObserver",
    "clearStardustPollTimers",
    "nsc-edit-backdrop:_nscCloseEdit",
    "nsc-ni-backdrop:_nscCloseNi",
    "nsc-jump-backdrop:_nscCloseJump",
    "nsc-mail-detail-backdrop:_nscCloseModal",
    "nsc-agent-backdrop:_nscCloseModal",
    "nsc-newpost-backdrop:_nscCloseNp",
  ]) {
    assert.ok(calls.includes(expected), `restoreNativeWidgets must invoke ${expected}`);
  }
  for (const bd of [editBd, niBd, baseBd, jumpBd, appSdBd, appVoteBd, mailBd, agentBd, npBd, lb]) {
    assert.equal(bd.classList.contains("is-open"), false, `${bd.id} must have .is-open removed`);
  }
});

test("v7.29.51 P1 Cross-Post Race: triggerReplyOrVote drops stale API & native vote DOM updates when chatViewSeq/currentPostId changes mid-flight", async () => {
  let renderPillCalls = 0;
  let pendingResolve = null;
  let pendingReject = null;
  const scheduledTimeouts = [];

  const postBFloor = makeDomNode("div");
  postBFloor.id = "nsc-floor-1";
  const postBMain = makeDomNode("div");
  postBMain.className = "nsc-msg-main";
  const postBMeta = makeDomNode("div");
  postBMeta.className = "nsc-msg-meta";
  postBMain.appendChild(postBMeta);
  const hoverBar = makeDomNode("div");
  hoverBar.className = "nsc-hover-bar";
  const hoverLike = makeDomNode("button");
  hoverLike.className = "nsc-hb-btn";
  hoverLike.setAttribute("data-act", "like");
  hoverBar.appendChild(hoverLike);
  postBFloor.appendChild(postBMain);
  postBFloor.appendChild(hoverBar);

  const reactionsEl = makeDomNode("div");
  const state = {
    currentUserId: 10,
    chatViewSeq: 1,
    currentPostId: "100",
    currentPostUrl: "/post-100-1",
    loadedPages: new Set([1]),
    members: [],
    signatureCache: {},
    registry: { bubbleEnhancers: [] },
  };

  const ctx = vm.createContext({
    state,
    LS: {},
    ICONS: {},
    CSS: { escape: (s) => String(s) },
    URL,
    AbortController,
    window: { confirm: () => true },
    document: {
      body: makeDomNode("body"),
      createElement: makeDomNode,
      getElementById: (id) => (id === "nsc-floor-1" ? postBFloor : null),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/post-100-1", href: "" },
    setTimeout: (fn) => { scheduledTimeouts.push(fn); return scheduledTimeouts.length; },
    clearTimeout() {},
    renderReactionPills: () => { renderPillCalls++; },
  });

  vm.runInContext(utilsSrc + postChatSrc, ctx);
  ctx.renderReactionPills = () => { renderPillCalls++; };

  // 1) API vote success after switching to Post B (chatViewSeq=2, currentPostId="200")
  ctx.apiPostJson = () => new Promise((res) => { pendingResolve = res; });
  const objA = { floorId: "1", commentId: "9001", uid: "20", likes: 0, legs: 0, dislikes: 0, upvoted: false };
  const p1 = ctx.triggerReplyOrVote(objA, "点赞", false, reactionsEl);
  state.chatViewSeq = 2;
  state.currentPostId = "200";
  pendingResolve({ current: 1 });
  await p1;
  assert.equal(renderPillCalls, 0, "stale API vote success must NOT call renderReactionPills");
  assert.equal(hoverLike.classList.contains("is-active"), false, "stale API vote must NOT toggle Post B's #nsc-floor-1 hover button");

  // 2) API vote error after switching to Post C (chatViewSeq=3, currentPostId="300")
  ctx.apiPostJson = () => new Promise((_, rej) => { pendingReject = rej; });
  const objB = { floorId: "1", commentId: "9002", uid: "20", likes: 0, legs: 0, dislikes: 0 };
  const p2 = ctx.triggerReplyOrVote(objB, "点赞", false, reactionsEl);
  state.chatViewSeq = 3;
  state.currentPostId = "300";
  pendingReject(new Error("点数不足"));
  await p2;
  assert.equal(postBMeta.querySelector(".nsc-vote-tip"), null, "stale API vote failure must NOT inject .nsc-vote-tip into Post C's floor");

  // 3) Native vote (350ms setTimeout) after switching to Post D (chatViewSeq=4, currentPostId="400")
  const nativeLi = makeDomNode("li");
  nativeLi.className = "content-item";
  const menu = makeDomNode("div");
  menu.className = "comment-menu";
  const likeItem = makeDomNode("span");
  likeItem.className = "menu-item";
  likeItem.setAttribute("title", "点赞");
  const likeCnt = makeDomNode("span");
  likeCnt.textContent = "5";
  likeItem.appendChild(likeCnt);
  likeItem.click = () => { likeItem.classList.add("clicked"); likeCnt.textContent = "6"; };
  menu.appendChild(likeItem);
  nativeLi.appendChild(menu);
  ctx.document.querySelector = (sel) => (sel.includes("content-item") ? nativeLi : null);

  scheduledTimeouts.length = 0;
  const objC = { floorId: "1", commentId: "9003", uid: "20", likes: 5, upvoted: false };
  const p3 = ctx.triggerReplyOrVote(objC, "点赞", true, reactionsEl);
  state.chatViewSeq = 4;
  state.currentPostId = "400";
  while (scheduledTimeouts.length > 0) scheduledTimeouts.shift()();
  await p3;
  assert.equal(renderPillCalls, 0, "stale native vote timeout must NOT mutate new post DOM");
  assert.equal(hoverLike.classList.contains("is-active"), false);

  // 4) Same-post API vote DOES update DOM normally
  ctx.apiPostJson = async () => ({ current: 9 });
  const objD = { floorId: "1", commentId: "9004", uid: "20", likes: 8, upvoted: false };
  await ctx.triggerReplyOrVote(objD, "点赞", false, reactionsEl);
  assert.equal(renderPillCalls, 1, "active-room vote must update reaction pills");
  assert.equal(hoverLike.classList.contains("is-active"), true, "active-room vote must activate hover button");
  assert.equal(objD.likes, 9);
});

test("v7.29.51 P2 Security: fetchHotPosts drops malformed IDs and blocks avatar path traversal", async () => {
  const state = {
    hotTab: "realtime",
    hotCache: {},
    hotLoading: false,
    hotError: null,
    rightTab: "hot",
    channelData: {},
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
    pmList: { items: [], unreadMsgIds: [] },
    sysNoticeList: { items: [], unreadMsgIds: [] },
    searchSession: { active: false },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
  };
  const ctx = vm.createContext({
    state,
    CHANNELS: [],
    LS: { HOT_CACHE: "nsc_v7_hot" },
    ICONS: {},
    URL,
    AbortController,
    document: { body: makeDomNode("body"), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    scheduleSaveJson() {},
    renderRightBody() {},
  });
  vm.runInContext(utilsSrc + channelsSrc + profileSrc, ctx);
  ctx.fetchJsonWithTimeout = async () => ({
    updated_at: 1700000000,
    posts: [
      { post: { id: 12345, title: "Valid Post", author: "Alice", author_id: 42, views: 100, comments: 5 }, score: 99 },
      { post: { id: "67890", title: "Bad Author Traversal", author: "Bob", author_id: "../admin", views: 50, comments: 2 }, score: 50 },
      { post: { id: "../evil", title: "Traversal Post ID", author: "Mallory", author_id: 11 }, score: 10 },
      { post: { id: "0", title: "Zero ID", author: "Zero", author_id: 0 }, score: 10 },
      { post: { id: "__proto__", title: "Proto ID", author: "Proto", author_id: "99/../../x" }, score: 10 },
      { post: { id: null, title: "Null ID", author: "Null", author_id: 5 }, score: 10 },
    ],
  });

  await ctx.fetchHotPosts("realtime", true);
  const items = state.hotCache.realtime?.items || [];
  assert.equal(items.length, 2, "must keep only entries with valid positive integer post IDs");
  assert.equal(items[0].postId, "12345");
  assert.equal(items[0].uid, "42");
  assert.equal(items[0].avatar, "/avatar/42.png");
  assert.equal(items[1].postId, "67890");
  assert.equal(items[1].uid, "", "malformed author_id must fall back to empty string");
  assert.equal(items[1].avatar, "", "malformed author_id must NOT interpolate into /avatar/<val>.png");
});

test("v7.29.51 P1 Auth-Reset Hooks: clears channelData, aborts PM/space/hub fetches, calls disconnectBadgeObserver & closeUserSpaceModal, resets _synthCardHydratedUid & _todayCheckinSyncDate", async () => {
  const authResetHooks = new Map();
  const events = [];
  const spaceBackdrop = makeDomNode("div");
  spaceBackdrop.id = "nsc-space-backdrop";
  spaceBackdrop.classList.add("is-open");

  const state = {
    currentUserId: 101,
    currentUser: "UserA",
    activeChannel: "inside",
    channelData: {
      inside: {
        items: [{ postId: "999", title: "Secret Inside Post" }],
        _abortCtrl: new AbortController(),
      },
    },
    currentRoom: { pid: "1" },
    currentPostId: "1",
    currentPostUrl: "/post-1-1",
    loadedPages: new Set([1]),
    opAuthor: "UserA",
    members: [{ name: "UserA" }],
    signatureCache: { "101": "sig" },
    unreadCounts: { atMe: 1, reply: 2, message: 3, sysNotice: 4 },
    notifData: { "at-me": { items: [1], loaded: true }, "reply-me": { items: [2], loaded: true } },
    pmList: { items: [3], loaded: true, unreadMsgIds: [1] },
    sysNoticeList: { items: [4], loaded: true, unreadMsgIds: [2] },
    followData: { items: [{ uid: "2" }], loaded: true },
    fansData: { items: [{ uid: "3" }], loaded: true },
    checkinToday: { date: "", gain: null, current: null, mode: "" },
    autoCheckinDate: "",
    hubData: {
      posts: { items: [1], page: 1, _pageAbortCtrl: new AbortController() },
      comments: { items: [2], page: 1, _pageAbortCtrl: new AbortController() },
      collections: { items: [], page: 0 },
      credit: { items: [], page: 0, _pageAbortCtrl: new AbortController() },
      stardust: { items: [], cursor: null, mode: "recv" },
      progress: { data: null },
      board: { items: [], page: 0 },
    },
    searchSession: { active: false },
    collectedSet: new Set(),
    userCache: {},
    lastSpeakCache: {},
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
  };

  let creditFetchCount = 0;
  let profileFetchCount = 0;
  const chAbort = state.channelData.inside._abortCtrl;
  const hubPostsAbort = state.hubData.posts._pageAbortCtrl;
  const hubCreditAbort = state.hubData.credit._pageAbortCtrl;

  const ctx = vm.createContext({
    state,
    CHANNELS: [{ id: "inside", path: "/categories/inside", name: "内版" }],
    LS: { CHECKIN_TODAY: "nsc_v7_ck", AUTO_CHECKIN_DATE: "nsc_v7_ack", HOT_CACHE: "nsc_v7_hot" },
    ICONS: { layers: "<svg/>", close: "<x/>", refresh: "<r/>", doorOut: "<d/>" },
    URL,
    AbortController,
    sessionStorage: { removeItem() {} },
    document: {
      body: makeDomNode("body"),
      createElement: makeDomNode,
      getElementById: (id) => (id === "nsc-space-backdrop" ? spaceBackdrop : null),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
    },
    window: {},
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    setTimeout,
    clearTimeout,
    safeSetLs() {},
    safeRemoveLs() {},
    saveJson() {},
    renderRightBody() {},
    renderUserHub() {},
    renderTopicList() {},
  });

  vm.runInContext(utilsSrc, ctx);
  ctx.registerAuthResetHook = (name, fn) => { authResetHooks.set(name, fn); };
  vm.runInContext(channelsSrc + postChatSrc + profileSrc, ctx);

  // Wrap hooks to observe calls from auth-reset
  const origAbortPm = ctx.abortPmConversationFetch;
  ctx.abortPmConversationFetch = () => { events.push("abortPmConversationFetch"); return origAbortPm(); };
  const origDisconnectBadge = ctx.disconnectBadgeObserver;
  ctx.disconnectBadgeObserver = () => { events.push("disconnectBadgeObserver"); return origDisconnectBadge(); };
  const origCloseSpace = ctx.closeUserSpaceModal;
  ctx.closeUserSpaceModal = () => { events.push("closeUserSpaceModal"); return origCloseSpace(); };

  // Seed _userSpaceCache entry with active index & page AbortControllers
  const cachedSpace = ctx.getOrCreateUserSpaceStore({ uid: "555", name: "Someone" });
  const spaceIndexCtrl = new AbortController();
  const spacePageCtrl = new AbortController();
  cachedSpace.posts._indexAbortCtrl = spaceIndexCtrl;
  cachedSpace.comments._pageAbortCtrl = spacePageCtrl;

  // Prime _todayCheckinSyncDate by calling syncTodayCheckinGainIfNeeded once
  ctx.apiGetJson = async (url) => {
    if (url.includes("/api/account/credit/page-1")) {
      creditFetchCount++;
      return { data: [] };
    }
    return {};
  };
  await ctx.syncTodayCheckinGainIfNeeded();
  assert.equal(creditFetchCount, 1);
  // Second call for same UID same day is deduped by _todayCheckinSyncDate
  await ctx.syncTodayCheckinGainIfNeeded();
  assert.equal(creditFetchCount, 1, "before reset, _todayCheckinSyncDate dedupes same-day sync");

  // Prime _synthCardHydratedUid via hydrateSyntheticRightUserCard
  ctx.document.body.classList.add("nsc-app-active");
  const rightHost = makeDomNode("div");
  ctx.fetchUserProfile = async () => { profileFetchCount++; return { uid: "101", name: "UserA" }; };
  ctx.renderFallbackRightUserCard = () => {};
  ctx.hydrateSyntheticRightUserCard(rightHost, "101");
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(profileFetchCount, 1);
  ctx.hydrateSyntheticRightUserCard(rightHost, "101");
  assert.equal(profileFetchCount, 1, "before reset, _synthCardHydratedUid dedupes hydration");

  // Run all auth-reset hooks!
  for (const fn of authResetHooks.values()) fn();

  assert.equal(chAbort.signal.aborted, true, "channels-messages reset must abort in-flight channel fetch");
  assert.deepEqual(Object.keys(state.channelData), [], "channels-messages reset must clear state.channelData");
  assert.ok(events.includes("abortPmConversationFetch"), "channels-messages reset must call abortPmConversationFetch()");
  assert.ok(events.includes("disconnectBadgeObserver"), "post-chat reset must call disconnectBadgeObserver()");
  assert.ok(events.includes("closeUserSpaceModal"), "profile-right reset must call closeUserSpaceModal()");
  assert.equal(spaceBackdrop.classList.contains("is-open"), false, "space modal must close on auth reset");
  assert.equal(spaceIndexCtrl.signal.aborted, true, "space indexer AbortController must be aborted before cache clear");
  assert.equal(spacePageCtrl.signal.aborted, true, "space page AbortController must be aborted before cache clear");
  assert.equal(hubPostsAbort.signal.aborted, true, "hubData.posts._pageAbortCtrl must be aborted on auth reset");
  assert.equal(hubCreditAbort.signal.aborted, true, "hubData.credit._pageAbortCtrl must be aborted on auth reset");

  // Verify _todayCheckinSyncDate was reset (re-login as same UID can sync today's checkin again)
  await ctx.syncTodayCheckinGainIfNeeded();
  assert.equal(creditFetchCount, 2, "_todayCheckinSyncDate must reset on auth switch so re-login syncs checkin");

  // Verify _synthCardHydratedUid was reset (re-login as same UID re-hydrates synthetic user card)
  ctx.hydrateSyntheticRightUserCard(rightHost, "101");
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(profileFetchCount, 2, "_synthCardHydratedUid must reset on auth switch");
});

test("v7.29.51 Performance: Firefly privacy Canvas rAF pauses when right pane is collapsed or mobile drawer closed, resumes when expanded, and throttles measureSpoilerBox", () => {
  let rafSeq = 1;
  const rafQueue = new Map();
  let nowMs = 1000;
  let winWidth = 1280;

  const body = makeDomNode("body");
  body.classList.add("nsc-app-active");
  const shell = makeDomNode("div");
  shell.id = "nsc-app-shell";
  const rightPane = makeDomNode("aside");
  rightPane.id = "nsc-shell-right";
  const host = makeDomNode("div");
  host.id = "nsc-right-user";
  const card = makeDomNode("div");
  card.className = "user-card";
  const head = makeDomNode("div");
  head.className = "user-head";
  const uname = makeDomNode("a");
  uname.className = "Username";
  uname.textContent = "FireflyUser";
  head.appendChild(uname);
  card.appendChild(head);
  host.appendChild(card);
  rightPane.appendChild(host);
  shell.appendChild(rightPane);
  body.appendChild(shell);

  const state = {
    nickPrivacy: true,
    paneCollapsed: { nav: false, list: false, right: true },
    activeChannel: "home",
    currentUserId: 42,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
    pmList: { items: [], unreadMsgIds: [] },
    sysNoticeList: { items: [], unreadMsgIds: [] },
    channelData: {},
    searchSession: { active: false },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
  };

  const byId = new Map([
    ["nsc-app-shell", shell],
    ["nsc-shell-right", rightPane],
    ["nsc-right-user", host],
  ]);

  const ctx = vm.createContext({
    state,
    CHANNELS: [],
    LS: { NICK_PRIVACY: "nsc_v7_nick_privacy" },
    ICONS: { eye: "<svg/>", eyeOff: "<svg/>", pm: "<svg/>" },
    URL,
    AbortController,
    performance: { now: () => nowMs },
    window: {
      get innerWidth() { return winWidth; },
      devicePixelRatio: 2,
      matchMedia: () => ({ matches: false }),
      addEventListener() {},
      removeEventListener() {},
    },
    document: {
      visibilityState: "visible",
      body,
      createElement: makeDomNode,
      createTextNode: makeTextNode,
      getElementById: (id) => byId.get(id) || null,
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
      addEventListener() {},
      removeEventListener() {},
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    requestAnimationFrame: (fn) => {
      const id = rafSeq++;
      rafQueue.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => {
      rafQueue.delete(id);
    },
    setTimeout: () => 0,
    clearTimeout() {},
  });

  vm.runInContext(utilsSrc + channelsSrc, ctx);

  // 1) Right pane collapsed on desktop => 0 rAF scheduled!
  ctx.syncRightNickPrivacyUi();
  assert.equal(rafQueue.size, 0, "firefly Canvas rAF must NOT run while state.paneCollapsed.right is true");

  // 2) Expand right pane => rAF resumes!
  state.paneCollapsed.right = false;
  ctx.syncRightNickPrivacyUi();
  assert.equal(rafQueue.size, 1, "firefly Canvas rAF must resume when right pane expands");

  // 3) Measure throttling: run 10 frames within 400ms (40ms apart) => offsetWidth read 0 extra times!
  uname._measureCount = 0;
  for (let i = 0; i < 10; i++) {
    nowMs += 40;
    const entries = Array.from(rafQueue.entries());
    rafQueue.clear();
    for (const [, fn] of entries) fn(nowMs);
  }
  assert.equal(uname._measureCount, 0, "measureSpoilerBox must be throttled inside 500ms window");

  // Advance past 500ms => exactly 1 re-measure occurs
  nowMs += 200;
  const entriesAfter = Array.from(rafQueue.entries());
  rafQueue.clear();
  for (const [, fn] of entriesAfter) fn(nowMs);
  assert.equal(uname._measureCount, 1, "measureSpoilerBox runs once after >=500ms");

  // 4) Narrow viewport <= 860px without right drawer open => rAF pauses on tick / sync
  winWidth = 768;
  ctx.syncRightNickPrivacyUi();
  assert.equal(rafQueue.size, 0, "firefly Canvas rAF must pause on <=860px when right drawer is closed");

  // Opening right drawer (data-mobile-drawer="right") resumes rAF
  shell.dataset.mobileDrawer = "right";
  ctx.syncRightNickPrivacyUi();
  assert.equal(rafQueue.size, 1, "firefly Canvas rAF must resume when mobile right drawer opens");
});

test("v7.29.51 Composer, Rich Enhancers & Styles hygiene: cleanupNativeEditor preserves Vue button, Stardust poll clears prior interval, Vote catch guards disconnect, styles deduplicated", async () => {
  // 1) Styles & dead code static verification
  const shellListCss = fs.readFileSync(path.resolve("src/03-styles/02-shell-list.js"), "utf8");
  const rightHubCss = fs.readFileSync(path.resolve("src/03-styles/04-right-hub-mobile.js"), "utf8");
  const shellBuildSrc = fs.readFileSync(path.resolve("src/05-shell-composer/02-shell-build.js"), "utf8");
  const richEnhSrc = fs.readFileSync(path.resolve("src/05-shell-composer/04-rich-content-enhancers.js"), "utf8");
  assert.match(shellListCss, /mark\.nsc-hl\s*\{/, "single authoritative mark.nsc-hl lives in 02-shell-list.js");
  assert.doesNotMatch(rightHubCss, /mark\.nsc-hl/, "duplicate mark.nsc-hl removed from 04-right-hub-mobile.js");
  assert.match(
    rightHubCss,
    /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*#nsc-space-backdrop \*[\s\S]*#nsc-edit-backdrop \*[\s\S]*#nsc-base-backdrop \*[\s\S]*#nsc-newpost-backdrop \*/
  );
  assert.doesNotMatch(postChatSrc, /function syncBlockquoteOverflow\b/, "orphaned syncBlockquoteOverflow removed");
  assert.doesNotMatch(shellBuildSrc, /navigator\.clipboard\.writeText/, "02-shell-build.js uses copyTextToClipboard()");
  assert.doesNotMatch(richEnhSrc, /navigator\.clipboard\.writeText/, "04-rich-content-enhancers.js uses copyTextToClipboard()");
  assert.match(shellBuildSrc, /const submitUid = Number\(state\.currentUserId\) \|\| 0;/, "submitNewPost captures submitUid");
  assert.match(shellBuildSrc, /\(Number\(state\.currentUserId\) \|\| 0\) !== submitUid \|\| !document\.body\.classList\.contains\("nsc-app-active"\)/, "submitNewPost guards navigation");

  // 2) cleanupNativeEditor preserves Vue's .editor-top-button innerHTML and title
  const activeIntervals = new Set();
  let intervalSeq = 1;
  const clearedIntervals = [];
  const makeCardAwareEl = (tag) => {
    const el = makeDomNode(tag);
    const origSetHtml = Object.getOwnPropertyDescriptor(el, "innerHTML").set;
    const origGetHtml = Object.getOwnPropertyDescriptor(el, "innerHTML").get;
    Object.defineProperty(el, "innerHTML", {
      get: origGetHtml,
      set(v) {
        origSetHtml.call(this, v);
        const s = String(v || "");
        if (s.includes("nsc-sd-pay-btn")) {
          for (const [cls, t] of [
            ["nsc-sd-peer", "div"],
            ["nsc-sd-name", "span"],
            ["nsc-sd-status-text", "span"],
            ["nsc-sd-refresh", "button"],
            ["nsc-sd-pay-btn", "button"],
          ]) {
            const c = makeDomNode(t);
            c.className = cls;
            this.appendChild(c);
          }
        }
        if (s.includes("nsc-vote-body")) {
          for (const [cls, t] of [
            ["nsc-sd-refresh", "button"],
            ["nsc-vote-body", "div"],
            ["nsc-vote-foot", "div"],
          ]) {
            const c = makeCardAwareEl(t);
            c.className = cls;
            this.appendChild(c);
          }
        }
        if (s.includes("nsc-vote-submit-btn")) {
          const btn = makeDomNode("button");
          btn.className = "nsc-send-btn nsc-vote-submit-btn";
          this.appendChild(btn);
        }
        if (s.includes("nsc-vote-do-submit")) {
          const cBtn = makeDomNode("button");
          cBtn.className = "nsc-mini-btn nsc-vote-cancel";
          const sBtn = makeDomNode("button");
          sBtn.className = "nsc-send-btn nsc-vote-do-submit";
          this.appendChild(cBtn);
          this.appendChild(sBtn);
        }
      },
    });
    return el;
  };
  let rejectVoteSubmit = null;
  const ctx = vm.createContext({
    state: { currentUserId: 10, userCache: {}, registry: { bubbleEnhancers: [] } },
    LS: {},
    ICONS: { fullscreen: "<svg data-nsc='fs'/>", refresh: "<r/>", copy: "<c/>", check: "<ok/>", stardust: "<s/>", external: "<e/>" },
    URL,
    AbortController,
    document: { body: makeDomNode("body"), createElement: makeCardAwareEl, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} },
    window: { open: () => ({ closed: false }) },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    setInterval: () => { const id = intervalSeq++; activeIntervals.add(id); return id; },
    clearInterval: (id) => { activeIntervals.delete(id); clearedIntervals.push(id); },
    setTimeout,
    clearTimeout,
    cancelAnimationFrame() {},
    registerBubbleEnhancer() {},
    registerAuthResetHook() {},
  });
  vm.runInContext(utilsSrc + shellSrc, ctx);
  ctx.signedApiFetchJson = (url, opts) => {
    if (opts && opts.method === "POST") {
      return new Promise((_, rej) => { rejectVoteSubmit = rej; });
    }
    return Promise.resolve({
      vote: {
        id: 55,
        title: "Test Vote",
        multiple: false,
        isPublic: true,
        locked: false,
        items: [{ vote_item_id: 1, text: "Option A", voted: false }],
      },
    });
  };

  const editor = makeDomNode("div");
  const fsBtn = makeDomNode("button");
  fsBtn.className = "editor-top-button";
  fsBtn.dataset.nscScreenBound = "1";
  fsBtn.style.display = "none";
  fsBtn.title = "Vue Original Fullscreen";
  fsBtn.innerHTML = `<span class="vue-original-icon">ORIG</span>`;
  editor.appendChild(fsBtn);

  ctx.cleanupNativeEditor(editor);
  assert.equal(fsBtn.dataset.nscScreenBound, undefined);
  assert.equal(fsBtn.style.display, "");
  assert.equal(fsBtn.title, "Vue Original Fullscreen", "cleanupNativeEditor must NOT overwrite Vue button title");
  assert.equal(fsBtn.innerHTML, `<span class="vue-original-icon">ORIG</span>`, "cleanupNativeEditor must NOT overwrite Vue button innerHTML");

  // 3) Stardust popup poll clears prior setInterval on repeated clicks and via clearStardustPollTimers()
  ctx.fetchStardustReceiptStatus = async () => ({ count: 0, total: 0, paid: false, guest: false });
  ctx.openStardustPayment = () => ({ closed: false });
  const sdCard = ctx.createStardustCardElement({
    rawUrl: "nsapp://stardust-receive?id=1&diff=5",
    memberId: "22",
    diff: 5,
    refId: "1",
    mode: "reward",
  });
  await new Promise((r) => setTimeout(r, 10));
  const payBtn = sdCard.querySelector(".nsc-sd-pay-btn");
  assert.ok(payBtn, "stardust card must mount pay button");
  assert.equal(payBtn.disabled, false);
  payBtn.dispatch("click");
  payBtn.dispatch("click");
  assert.equal(activeIntervals.size, 1, "repeated clicks must replace prior poll interval instead of stacking");
  assert.ok(clearedIntervals.length >= 1, "prior interval must be cleared on second click");
  ctx.clearStardustPollTimers();
  assert.equal(activeIntervals.size, 0, "clearStardustPollTimers clears all active poll intervals");

  // 4) Detached vote card does NOT re-render in catch after submit failure
  const voteCard = ctx.createVoteCardElement(55);
  await new Promise((r) => setTimeout(r, 10));
  const optBtn = voteCard.querySelector(".nsc-vote-opt");
  assert.ok(optBtn, "vote card rendered option button");
  optBtn.dispatch("click");
  const submitBtn = voteCard.querySelector(".nsc-vote-submit-btn");
  assert.ok(submitBtn, "vote card rendered submit button");
  submitBtn.dispatch("click");
  const confirmBtn = voteCard.querySelector(".nsc-vote-do-submit");
  assert.ok(confirmBtn, "vote card rendered confirm button");
  confirmBtn.dispatch("click");
  const htmlBeforeDetach = voteCard.innerHTML;
  voteCard.isConnected = false;
  rejectVoteSubmit(new Error("network boom"));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(voteCard.innerHTML, htmlBeforeDetach, "detached vote card must NOT call renderState in catch");
});
