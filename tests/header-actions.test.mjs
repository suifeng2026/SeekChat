import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const source = readCoreModule("05-shell-composer");

function load(globals) {
  const ctx = vm.createContext({ registerBubbleEnhancer() {}, ...globals });
  vm.runInContext(source, ctx);
  return ctx;
}

const styles = readCoreModule("03-styles");

function element() {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  return {
    dataset: {},
    classList: {
      contains: (name) => classes.has(name),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
    },
    setAttribute: (name, value) => attrs.set(name, value),
    getAttribute: (name) => attrs.get(name),
    addEventListener: (name, cb) => listeners.set(name, cb),
    fire: (name, e) => listeners.get(name)?.(e),
    click() { this.fire("click"); },
    focus() { this.focused = true; },
  };
}

test("desktop recovery lives in the existing reading title and mobile reuses its navigation row", () => {
  const mobileBar = source.match(/<div class="nsc-mobile-bar"[\s\S]*?<div class="nsc-shell-panes">/)?.[0];
  const titleRow = source.match(/<div class="nsc-chat-title-row">[\s\S]*?<div class="nsc-chat-meta-bar">/)?.[0];
  assert.ok(mobileBar && titleRow);
  assert.match(mobileBar, /id="nsc-mobile-head-toggle-btn" aria-controls="nsk-head"/);
  assert.match(mobileBar, /id="nsc-mobile-native-fallback-btn"[^>]+aria-label="切回原版"/);
  assert.match(mobileBar, /id="nsc-mobile-nav-btn" aria-controls="nsc-shell-nav" aria-expanded="false"/);
  assert.match(mobileBar, /id="nsc-mobile-list-btn" aria-controls="nsc-shell-list" aria-expanded="false"[^>]*title="展开帖子列表"/);
  assert.match(mobileBar, /<button[^>]+id="nsc-mobile-post-btn"/);
  assert.match(titleRow, /id="nsc-chat-head-expand-btn" aria-controls="nsk-head" hidden/);
  assert.match(titleRow, /id="nsc-head-native-fallback-btn"[^>]+aria-label="切回原版"/);
  assert.doesNotMatch(source + styles, /nsc-(?:head|chat)-native-post-btn|syncHeaderNativePostBtn/);
  assert.match(styles, /\.nsc-mobile-bar \{ display: none; \}/);
  assert.doesNotMatch(source + styles, /nsc-mobile-compose-btn|focusMobileComposer/);
  assert.match(mobileBar, /id="nsc-mobile-right-btn" aria-controls="nsc-shell-right" aria-expanded="false"/);
  assert.doesNotMatch(source + styles, /nsc-mobile-nav-backdrop|is-mobile-nav-open|is-mobile-list-collapsed|36dvh/);
  const mobileStyles = styles.split("@media (max-width: 768px)")[1].split("@media")[0];
  assert.match(mobileStyles, /\.nsc-mobile-bar \{\s*display: flex/);
  assert.match(mobileStyles, /#nsc-app-shell \.nsc-shell-panes > :is\([^)]*\.nsc-pane-nav[^)]*\.nsc-pane-list[^)]*\.nsc-pane-right[^)]*\.nsc-pane-divider[^)]*\) \{\s*display: none;\s*\}/);
  assert.doesNotMatch(mobileStyles, /\.nsc-pane-divider\.for-list\s*\{\s*display:\s*flex/);
  const mobileChatRule = mobileStyles.match(/#nsc-app-shell #nsc-shell-chat\s*\{[^}]+\}/)?.[0] || "";
  assert.match(mobileChatRule, /width:\s*100%\s*!important/);
  assert.match(mobileChatRule, /height:\s*100%\s*!important/);
  assert.match(mobileChatRule, /flex:\s*1 1 0%\s*!important/);
  assert.match(mobileStyles, /data-mobile-drawer="nav"[^{}]+data-mobile-drawer="list"[^{}]+data-mobile-drawer="right"[^{}]+\{[^}]+position:\s*absolute;[^}]+z-index:\s*60;/);
  const listDrawerCss = (mobileStyles.match(/[^{}]*data-mobile-drawer="list"[^{}]*\{[^}]*\}/g) || []).join("\n");
  assert.match(listDrawerCss, /width:\s*min\(320px,\s*84%\)/);
  assert.match(listDrawerCss, /left:\s*0/);
  const reader = source.match(/<main class="nsc-pane-chat"[\s\S]*?<\/main>/)?.[0];
  assert.match(reader, /id="nsc-chat-title"[\s\S]*?id="nsc-chat-messages"[\s\S]*?id="nsc-composer-body"/);
  assert.match(mobileStyles, /:is\(#nsc-chat-head-expand-btn, #nsc-head-native-fallback-btn\)/);
  assert.doesNotMatch(source + styles, /nsc-head-grip|nsc-shell-actions/);
  assert.match(source, /\["#nsc-qb-post", "#nsc-mobile-post-btn"\][\s\S]*?addEventListener\("click", openNewPostModal\)/);
  assert.match(styles, /body\.nsc-app-active #nsk-head :is\(\.search-box, #search-site2, \.search-hint\) \{ display: none !important; \}/);
  assert.match(styles, /#nsc-composer-dock\.is-compact :is\(\.topic-select, \.nsc-composer-footer\) \{ display: flex !important; \}/);
  assert.doesNotMatch(source, /nscSearchBound|hint\.style\.display/);
});

function setupHeader(matches) {
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const ids = ["chat-head-expand-btn", "mobile-head-toggle-btn", "head-native-fallback-btn", "mobile-native-fallback-btn"];
  const nodes = Object.fromEntries(ids.map((id) => [`nsc-${id}`, element()]));
  const [expand, mobile, fallback, mobileFallback] = Object.values(nodes);
  const head = element();
  const color = { parentNode: head };
  const search = { parentNode: head };
  const children = [search, color];
  head.querySelector = (sel) => sel === ".color-theme-switcher" ? color : children.find((el) => `#${el.id}` === sel);
  head.insertBefore = (el, ref) => children.splice(ref ? children.indexOf(ref) : children.length, 0, el);
  const state = { enabled: true, headCollapsed: false };
  const writes = [];
  const toggles = [];
  const ctx = load({
    state, ICONS: { doorIn: "in", doorOut: "out", chevronUp: "up", chevronDown: "down" },
    LS: { ENABLED: "mode", HEAD_COLLAPSED: "fold" },
    isForumBrowseRoute: () => true,
    window: { matchMedia: () => ({ matches }), dispatchEvent: (event) => toggles.push(event.detail.collapsed) },
    CustomEvent: class { constructor(type, opts) { Object.assign(this, { type, ...opts }); } },
    safeSetLs: (...args) => writes.push(args),
    toggleAppMode: (enabled) => {
      body.classList.toggle("nsc-app-active", enabled);
      ctx.syncHeadCollapseUi();
    },
    document: { body, createElement: element, getElementById: (id) => id === "nsk-head" ? head : nodes[id] || head.querySelector(`#${id}`) },
  });
  ctx.ensureHeaderSwitch();
  ctx.ensureHeaderSwitch();
  const [, mode, collapse] = children;
  assert.deepEqual(children.map((el) => el.id), [undefined, "nsc-mode-switch-btn", "nsc-head-collapse-btn", undefined]);
  assert.equal(children[0], search);
  assert.equal(search.parentNode, head);
  ctx.bindHeadCollapseButton(expand);
  ctx.bindHeadCollapseButton(mobile);
  fallback.addEventListener("click", ctx.switchHeaderModeFromShell);
  mobileFallback.addEventListener("click", ctx.switchHeaderModeFromShell);
  return { body, mode, collapse, expand, mobile, fallback, mobileFallback, state, writes, toggles };
}

test("desktop chevrons move focus to the visible control and preserve the fold on mode exit", () => {
  const { body, mode, collapse, expand, fallback, state, writes, toggles } = setupHeader(false);
  assert.equal(collapse.getAttribute("aria-controls"), "nsk-head");
  assert.equal(collapse.title, "收起顶栏");
  assert.equal(collapse.innerHTML, "up");
  assert.equal(expand.hidden, true);
  assert.equal(fallback.hidden, true);
  collapse.click();
  assert.ok(body.classList.contains("nsc-head-collapsed"));
  assert.equal(collapse.hidden, true);
  assert.equal(expand.hidden, false);
  assert.equal(expand.getAttribute("aria-expanded"), "false");
  assert.equal(expand.getAttribute("aria-label"), "展开顶栏");
  assert.equal(expand.innerHTML, "down");
  assert.ok(expand.focused);
  assert.equal(fallback.hidden, false);
  assert.equal(mode.getAttribute("aria-label"), "切回原版");
  assert.equal(mode.innerHTML, "out");
  fallback.click();
  assert.ok(!body.classList.contains("nsc-head-collapsed"));
  assert.ok(state.headCollapsed);
  assert.equal(mode.title, "回到 SeekChat");
  assert.equal(mode.innerHTML, "in");
  assert.ok(mode.focused);
  mode.click();
  assert.ok(body.classList.contains("nsc-head-collapsed"));
  assert.ok(fallback.focused);
  expand.click();
  assert.equal(collapse.hidden, false);
  assert.equal(collapse.getAttribute("aria-expanded"), "true");
  assert.ok(collapse.focused);
  assert.equal(expand.hidden, true);
  assert.equal(fallback.hidden, true);
  assert.deepEqual(toggles, [true, false]);
  assert.deepEqual(writes, [["fold", "1"], ["mode", "0"], ["mode", "1"], ["fold", "0"]]);
});

test("mobile uses one toggle and focuses the navigation-row mode exit on re-entry", () => {
  const { body, mode, mobile, fallback, mobileFallback, toggles } = setupHeader(true);
  assert.equal(mobile.getAttribute("aria-expanded"), "true");
  mobile.click();
  assert.ok(body.classList.contains("nsc-head-collapsed"));
  assert.equal(mobile.getAttribute("aria-expanded"), "false");
  assert.equal(mobile.innerHTML, "down");
  assert.ok(mobile.focused);
  mobileFallback.click();
  assert.ok(!body.classList.contains("nsc-head-collapsed"));
  mode.click();
  assert.ok(mobileFallback.focused);
  assert.ok(!fallback.focused);
  mobile.click();
  assert.equal(mobile.getAttribute("aria-expanded"), "true");
  assert.equal(mobile.innerHTML, "up");
  assert.deepEqual(toggles, [true, false]);
});

test("mobile defaults to full-screen reader, uses three exclusive overlay drawers, auto-closes list, and preserves desktop collapse state", async () => {
  const shell = element();
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const media = Object.assign(element(), { matches: true });
  const ids = ["shell-nav", "mobile-nav-btn", "mobile-list-btn", "shell-right", "mobile-right-btn", "shell-list", "shell-chat", "chat-title", "chat-copy-tip", "chat-messages"];
  const nodes = Object.fromEntries(ids.map((id) => [`#nsc-${id}`, element()]));
  const [nav, navBtn, listBtn, right, rightBtn, list, chat, title, copyTip, messages] = Object.values(nodes);
  const doc = Object.assign(element(), { body, getElementById: (id) => id === "nsc-app-shell" ? shell : nodes[`#${id}`] });
  doc.removeEventListener = (name) => doc.addEventListener(name, undefined);
  for (const node of Object.values(nodes)) {
    node.focus = () => { doc.activeElement = node; node.focused = true; };
    node.contains = (target) => node === target;
    node.classList.remove = (name) => node.classList.toggle(name, false);
    node.removeAttribute = (name) => node.setAttribute(name, null);
  }
  shell.querySelector = (id) => nodes[id];
  shell.contains = (node) => Object.values(nodes).includes(node);
  const paneCollapsed = { nav: true, list: true, right: false };
  const state = { chatViewSeq: 0, paneCollapsed };
  const ctx = load({ state, queueMicrotask, ICONS: { sidebarList: "<list/>" }, document: doc, window: { matchMedia: (query) => {
    assert.equal(query, "(max-width: 768px)");
    return media;
  } } });
  const makeTarget = (matchedSelector, matchedEl = {}) => ({
    closest: (selector) => selector.split(",").map((s) => s.trim()).includes(matchedSelector) ? matchedEl : null,
  });

  ctx.bindMobileShell(shell);
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(shell.classList.contains("is-mobile-list-collapsed"), false);
  assert.equal(shell._nscIsReadingVisible(), true);
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.title, "展开帖子列表");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");

  // Mutual exclusion across nav <-> list <-> right drawers with synced aria-expanded
  listBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "list");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "true");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");
  assert.equal(doc.activeElement, list);
  listBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(doc.activeElement, listBtn);

  // List drawer auto-closes on topic/notice selection, even when seq === state.chatViewSeq
  listBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "list");
  list.fire("click", { target: { closest: () => null } });
  await Promise.resolve();
  assert.equal(shell.dataset.mobileDrawer, "list");

  title.textContent = "旧帖子";
  title.classList.toggle("is-copyable", true);
  copyTip.classList.toggle("is-show", true);
  messages.innerHTML = "旧帖正文";
  messages.classList.toggle("is-switching", true);
  list.fire("click", { target: makeTarget(".nsc-topic-item", { querySelector: () => ({ textContent: "新帖子" }) }) });
  state.currentPostId = "17";
  state.chatViewSeq++;
  await Promise.resolve();
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(title.textContent, "新帖子");
  assert.equal(title.classList.contains("is-copyable"), false);
  assert.equal(copyTip.classList.contains("is-show"), false);
  assert.match(messages.innerHTML, /正在载入帖子/);
  assert.equal(messages.classList.contains("is-switching"), false);

  for (const selector of [".nsc-topic-item", ".nsc-sn-card", ".nsc-sn-post"]) {
    listBtn.fire("click");
    assert.equal(shell.dataset.mobileDrawer, "list");
    const seqBefore = state.chatViewSeq;
    list.fire("click", { target: makeTarget(selector, { querySelector: () => null }) });
    await Promise.resolve();
    assert.equal(state.chatViewSeq, seqBefore);
    assert.equal(shell.dataset.mobileDrawer, undefined, `expected ${selector} click to close drawer even when seq is unchanged`);
    assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  }

  // _nscSyncMobileReading closes open drawer when reading key changes
  listBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "list");
  state.currentPostId = "99";
  shell._nscSyncMobileReading();
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");

  // nav <-> list <-> right switching, outside click and Escape
  navBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "nav");
  assert.ok(!list.inert && !chat.inert && nav.focused);
  assert.equal(navBtn.getAttribute("aria-expanded"), "true");
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");

  doc.fire("click", { target: listBtn });
  listBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "list");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "true");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");

  doc.fire("click", { target: rightBtn });
  rightBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "right");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "true");
  assert.equal(doc.activeElement, right);
  doc.fire("click", { target: right });
  assert.equal(shell.dataset.mobileDrawer, "right");
  doc.fire("click", { target: chat });
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");

  rightBtn.fire("click");
  doc.fire("keydown", { key: "Escape", target: right, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(doc.activeElement, rightBtn);
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");

  rightBtn.fire("click");
  doc.fire("click", { target: title });
  assert.equal(shell.dataset.mobileDrawer, undefined);

  // Clicking a nav item switches nav drawer directly into list drawer
  navBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "nav");
  nav.fire("click", { target: makeTarget("#nsc-pane-nav .nsc-nav-item") });
  assert.equal(shell.dataset.mobileDrawer, "list");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "true");
  assert.equal(doc.activeElement, list);

  // Crossing 768px boundary clears drawer and preserves desktop state.paneCollapsed
  media.matches = false;
  media.fire("change");
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");
  assert.deepEqual(state.paneCollapsed, { nav: true, list: true, right: false });
  assert.equal(state.paneCollapsed, paneCollapsed);
});

test("reading toolbar keeps Original after Share across redraws, but drops it for PMs and failed post loads", async () => {
  const makeNode = () => {
    const el = element();
    el.children = [];
    el.appendChild = (child) => el.children.push(child);
    el.replaceChildren = () => { el.children = []; };
    el.classList.add = el.classList.remove = () => {};
    el.removeAttribute = () => {};
    el.querySelector = (sel) => sel === "input" || sel === "button" ? element() : null;
    Object.defineProperty(el, "innerHTML", {
      get: () => el.html,
      set: (html) => { el.html = html; el.replaceChildren(); },
    });
    return el;
  };
  const actions = makeNode(), messages = makeNode(), title = makeNode();
  const nodes = { "nsc-chat-actions": actions, "nsc-chat-messages": messages, "nsc-chat-title": title };
  const room = { pid: "17", title: "Post", currentPageNum: 3, pages: [], flatComments: [] };
  const state = { enabled: true, currentRoom: room, currentPostId: room.pid, chatViewSeq: 0, collectedSet: new Set(), loadedPages: new Set([3]) };
  const location = { origin: "https://www.nodeseek.com", pathname: "/", href: "/" };
  const ctx = load({
    state, location, isPostPath: () => false, createLatestGuard: () => ({}),
    LS: {}, ICONS: { share: "<share/>", external: "<external/>", doorOut: "<door/>" },
    escHtml: String, detectCurrentUser() {}, markPostOpenedAsRead() {}, apiGetJson: async () => ({}),
    document: { createElement: makeNode, getElementById: (id) => nodes[id], querySelector: () => null,
      body: { classList: { contains: (cls) => cls === "nsc-app-active" } } },
  });
  for (const file of ["06-channels-messages", "07-post-chat"]) {
    vm.runInContext(readCoreModule(file), ctx);
  }
  for (const fn of ["syncChatSubtitleStats", "syncChatPagerUi", "syncPageRailUi", "applyMessageFilters", "enrichVisibleMemberBadges", "renderPmMessages"]) ctx[fn] = () => {};
  const buttons = () => actions.children.flatMap((group) => group.children);
  assert.equal(buttons().length, 0);
  let original;
  for (const collapsed of [false, true]) {
    state.headCollapsed = collapsed;
    ctx.renderChatRoom(room);
    const next = buttons().filter((el) => el.id === "nsc-open-original-post-btn");
    assert.equal(next.length, 1);
    assert.notEqual(next[0], original);
    original = next[0];
    assert.deepEqual(actions.children.at(-1).children.map((el) => el.id), ["nsc-share-post-btn", original.id]);
    assert.equal(original.innerHTML, "<external/><span>原帖</span>");
    assert.equal(original.title, "打开原帖");
  }
  room.currentPageNum = 4;
  original.click();
  assert.equal(location.href, "/post-17-4");
  location.href = "/";
  await ctx.openPmConversation({ uid: "8" }, { silent: true });
  assert.equal(buttons().some((el) => el.id === original.id), false);
  original.click();
  assert.equal(location.href, "/");

  Object.assign(state, { activePmPeer: null, currentRoom: room, currentPostId: room.pid });
  ctx.renderChatRoom(room);
  ctx.fetchPostPageDoc = async () => { throw new Error("offline"); };
  const opening = ctx.openPostInChat({ postId: "18" });
  assert.deepEqual(actions.children, []);
  await opening;
  assert.match(messages.innerHTML, /加载失败/);
  assert.deepEqual(actions.children, []);
});

test("the shared original-post action reads the current page only from the matching room", () => {
  const state = { enabled: true, currentPostId: "17", currentRoom: { pid: 17, currentPageNum: 3 } };
  const location = { pathname: "/", href: "/" };
  const ctx = load({
    state, location, isPostPath: () => false,
    document: { body: { classList: { contains: () => true } } },
  });
  ctx.openCurrentPostInNative();
  assert.equal(location.href, "/post-17-3");
  state.currentRoom.currentPageNum = 4;
  ctx.openCurrentPostInNative();
  assert.equal(location.href, "/post-17-4");
  state.currentPostId = "18";
  ctx.openCurrentPostInNative();
  assert.equal(location.href, "/post-18-1");
  state.activePmPeer = {};
  location.href = "/";
  ctx.openCurrentPostInNative();
  assert.equal(location.href, "/");
});

test("native navigation preserves temporary mode and explicit page and floor targets", () => {
  const location = { pathname: "/post-17-3", href: "/post-17-3", hash: "#27" };
  const storage = [], mode = [], scroll = [];
  const ctx = load({
    location, LS: { TEMP_NATIVE_PID: "temp" }, sessionStorage: { setItem: (...args) => storage.push(args) },
    isPostPath: (path) => path.startsWith("/post-"), getPostIdFromPath: () => "17",
    toggleAppMode: (active) => mode.push(active), document: { getElementById: (id) => ({ scrollIntoView: () => scroll.push(id) }) },
  });
  ctx.ensureHeaderSwitch = () => {};
  ctx.triggerNativePostView("17", { page: 3, floorId: 27 });
  assert.equal(location.href, "/post-17-3");
  assert.deepEqual(mode, [false]);
  assert.deepEqual(scroll, ["27"]);
  ctx.triggerNativePostView("17", { page: 4, floorId: 37 });
  assert.equal(location.href, "/post-17-4#37");
  assert.deepEqual(storage, [["temp", "17"], ["temp", "17"]]);
});

test("resolveChannelIdFromPath maps category routes including trailing slashes", () => {
  const ctx = load({
    CHANNELS: [
      { id: "home", path: "/" },
      { id: "tech", path: "/categories/tech" },
      { id: "history", path: "__history__" },
    ],
    createLatestGuard: () => ({}), createKeyedInFlight: () => ({}), createActionLock: () => ({}),
    registerAuthResetHook() {}, LS: {},
  });
  vm.runInContext(readCoreModule("06-channels-messages"), ctx);
  assert.equal(ctx.resolveChannelIdFromPath("/categories/tech/"), "tech");
  assert.equal(ctx.resolveChannelIdFromPath("/page-3"), "home");
  assert.equal(ctx.resolveChannelIdFromPath("/post-100-1"), null);
});

test("mobile edge handles, scrim, pinned split list mode, and 769-860px right drawer work and match CSS", () => {
  assert.match(styles, /#nsc-edge-nav-btn\s*\{\s*top:\s*44%;\s*\}/);
  assert.match(styles, /#nsc-edge-list-btn\s*\{\s*top:\s*64%;\s*\}/);
  assert.match(styles, /#nsc-edge-right-btn\s*\{[^}]*top:\s*52%;\s*\}/);
  assert.match(styles, /\.nsc-edge-handle\s*\{[^}]*width:\s*24px;\s*height:\s*48px;\s*min-height:\s*44px;/);
  assert.match(styles, /\.nsc-mobile-scrim/);
  assert.match(styles, /#nsc-app-shell\.is-mobile-list-pinned #nsc-shell-list\s*\{[^}]*height:\s*34dvh;\s*min-height:\s*150px;\s*max-height:\s*42dvh;/);
  assert.match(styles, /\.nsc-search-hist-chips\s*\{[^}]*flex-wrap:\s*wrap;[^}]*max-height:\s*76px;\s*overflow-y:\s*auto;\s*overflow-x:\s*hidden;/);
  assert.match(styles, /\.nsc-search-hist-foot\b/);
  assert.match(styles, /#nsc-search-hist-clear-all\b/);

  const shell = element();
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const media = Object.assign(element(), { matches: true });
  const ids = [
    "shell-nav", "mobile-nav-btn", "mobile-list-btn", "shell-right", "mobile-right-btn",
    "shell-list", "shell-chat", "mobile-compose-btn", "chat-title", "chat-copy-tip", "chat-messages",
    "edge-nav-btn", "edge-list-btn", "edge-right-btn", "mobile-list-pin-btn", "mobile-scrim",
  ];
  const nodes = Object.fromEntries(ids.map((id) => [`#nsc-${id}`, element()]));
  const [nav, navBtn, listBtn, right, rightBtn, list, , , , , , edgeNavBtn, edgeListBtn, edgeRightBtn, listPinBtn, scrim] = Object.values(nodes);
  const doc = Object.assign(element(), { body, getElementById: (id) => id === "nsc-app-shell" ? shell : nodes[`#${id}`] });
  doc.removeEventListener = (name) => doc.addEventListener(name, undefined);
  for (const node of Object.values(nodes)) {
    node.focus = () => { doc.activeElement = node; node.focused = true; };
    node.contains = (target) => node === target;
    node.classList.remove = (name) => node.classList.toggle(name, false);
    node.removeAttribute = (name) => node.setAttribute(name, null);
  }
  shell.querySelector = (id) => nodes[id];
  shell.contains = (node) => Object.values(nodes).includes(node);
  const lsWrites = [];
  const win = {
    innerWidth: 390,
    matchMedia: () => media,
    addEventListener: (ev, cb) => { win[`_on_${ev}`] = cb; },
  };
  const state = { chatViewSeq: 0, paneCollapsed: {} };
  const ctx = load({
    state,
    queueMicrotask,
    LS: { MOBILE_LIST_PINNED: "nsc_v7_mobile_list_pinned" },
    safeGetLs: () => "",
    safeSetLs: (...args) => lsWrites.push(args),
    ICONS: { sidebarList: "<list/>", pin: "<pin/>" },
    document: doc,
    window: win,
  });

  ctx.bindMobileShell(shell);
  assert.equal(shell.classList.contains("is-mobile-list-pinned"), false);

  // Edge handle opens nav drawer and syncs aria-expanded + .is-active
  edgeNavBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "nav");
  assert.equal(edgeNavBtn.getAttribute("aria-expanded"), "true");
  assert.equal(edgeNavBtn.classList.contains("is-active"), true);
  assert.equal(navBtn.getAttribute("aria-expanded"), "true");

  // Scrim click closes open drawer
  scrim.fire("click");
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(edgeNavBtn.getAttribute("aria-expanded"), "false");
  assert.equal(edgeNavBtn.classList.contains("is-active"), false);

  // Pinning topic list switches to split mode and clicking a topic keeps list pinned
  edgeListBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "list");
  listPinBtn.fire("click");
  assert.equal(state.mobileListPinned, true);
  assert.equal(shell.classList.contains("is-mobile-list-pinned"), true);
  assert.equal(shell.dataset.mobileDrawer, undefined);
  assert.equal(listPinBtn.getAttribute("aria-pressed"), "true");
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_mobile_list_pinned", "1"]);

  // Clicking topic in pinned split mode does not unpin
  list.fire("click", { target: { closest: (sel) => sel.includes(".nsc-topic-item") ? {} : null } });
  assert.equal(shell.classList.contains("is-mobile-list-pinned"), true);

  // Unpinning restores overlay drawer mode
  listPinBtn.fire("click");
  assert.equal(state.mobileListPinned, false);
  assert.equal(shell.classList.contains("is-mobile-list-pinned"), false);
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_mobile_list_pinned", "0"]);

  // 769-860px landscape/tablet gap: mobile.matches is false, innerWidth is 820 -> edgeRightBtn still opens right drawer and closes on resize > 860
  media.matches = false;
  media.fire("change");
  win.innerWidth = 820;
  edgeRightBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "right");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "true");
  assert.equal(edgeRightBtn.getAttribute("aria-expanded"), "true");
  win.innerWidth = 1024;
  win._on_resize?.();
  assert.equal(shell.dataset.mobileDrawer, undefined);
});

test("bindMobileShell tracks visualViewport soft-keyboard height (--nsc-mobile-vh, .nsc-mobile-kbd-open), prevents ghost scroll gap, and cleans up on exit", () => {
  const media = Object.assign(element(), { matches: true });
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const docElStyles = {};
  const docEl = {
    scrollTop: 0,
    style: {
      setProperty: (k, v) => { docElStyles[k] = String(v); },
      removeProperty: (k) => { delete docElStyles[k]; },
    },
  };
  const ids = [
    "shell-nav", "shell-list", "shell-right", "mobile-nav-btn", "mobile-list-btn", "mobile-right-btn",
    "edge-nav-btn", "edge-list-btn", "edge-right-btn", "mobile-list-pin-btn", "mobile-scrim",
    "chat-title", "chat-copy-tip", "chat-messages",
  ];
  const nodes = Object.fromEntries(ids.map((id) => [`#nsc-${id}`, element()]));
  const shell = element();
  shell.querySelector = (sel) => nodes[sel] || null;
  shell.contains = (node) => Object.values(nodes).includes(node);

  const vvListeners = new Map();
  const visualViewport = {
    height: 844,
    width: 390,
    offsetTop: 0,
    addEventListener: (ev, cb) => {
      if (!vvListeners.has(ev)) vvListeners.set(ev, []);
      vvListeners.get(ev).push(cb);
    },
    removeEventListener: () => {},
    fire: (ev) => { for (const cb of vvListeners.get(ev) || []) cb(); },
  };
  const scrollCalls = [];
  const win = {
    innerWidth: 390,
    innerHeight: 844,
    scrollY: 0,
    visualViewport,
    matchMedia: () => media,
    addEventListener: (ev, cb) => { win[`_on_${ev}`] = cb; },
    scrollTo: (x, y) => { scrollCalls.push([x, y]); win.scrollY = y; docEl.scrollTop = y; },
  };
  const doc = Object.assign(element(), {
    body,
    documentElement: docEl,
    activeElement: body,
    getElementById: (id) => (id === "nsc-app-shell" ? shell : nodes[`#${id}`] || null),
    querySelector: () => null,
  });
  doc.removeEventListener = () => {};

  const ctx = load({
    state: { chatViewSeq: 0, paneCollapsed: {} },
    queueMicrotask,
    LS: { MOBILE_LIST_PINNED: "nsc_v7_mobile_list_pinned" },
    safeGetLs: () => "",
    safeSetLs: () => {},
    document: doc,
    window: win,
  });

  ctx.bindMobileShell(shell);
  assert.equal(body.classList.contains("nsc-mobile-kbd-open"), false);
  assert.equal(docElStyles["--nsc-mobile-vh"], undefined, "when keyboard closed, native 100dvh applies without locking --nsc-mobile-vh");

  // 1) Android Edge / Chrome / iOS Safari resizes-visual keyboard open (vv.height shrinks from 844 -> 460 while innerHeight stays 844)
  visualViewport.height = 460;
  visualViewport.offsetTop = 120;
  win.scrollY = 120;
  visualViewport.fire("resize");
  assert.equal(docElStyles["--nsc-mobile-vh"], "460px", "must lock --nsc-mobile-vh to exact visualViewport.height when keyboard opens");
  assert.equal(docElStyles["--nsc-mobile-vt"], "120px", "must lock --nsc-mobile-vt to visualViewport.offsetTop when browser does not reset visual pan");
  assert.equal(body.classList.contains("nsc-mobile-kbd-open"), true, "must toggle .nsc-mobile-kbd-open when keyboard opens");
  assert.equal(body.classList.contains("nsc-mobile-vv-locked"), true, "must lock body to visualViewport when keyboard opens");
  assert.deepEqual(scrollCalls.at(-1), [0, 0], "must reset ghost window scroll offset when visualViewport shifts");

  // 1b) Pinch-zoom (vv.scale > 1.05) must not falsely lock keyboard viewport
  visualViewport.scale = 1.25;
  visualViewport.fire("resize");
  assert.equal(body.classList.contains("nsc-mobile-vv-locked"), false, "pinch-zoom must not trigger keyboard viewport lock");
  visualViewport.scale = 1;

  // 2) Keyboard closes -> releases --nsc-mobile-vh, --nsc-mobile-vt and removes keyboard classes
  visualViewport.height = 844;
  visualViewport.offsetTop = 0;
  visualViewport.fire("resize");
  assert.equal(docElStyles["--nsc-mobile-vh"], undefined);
  assert.equal(docElStyles["--nsc-mobile-vt"], undefined);
  assert.equal(body.classList.contains("nsc-mobile-kbd-open"), false);
  assert.equal(body.classList.contains("nsc-mobile-vv-locked"), false);

  // 3) Android resizes-content keyboard open (BOTH innerHeight & vv.height drop from 844 -> 460 at same width 390)
  win.innerHeight = 460;
  visualViewport.height = 460;
  visualViewport.fire("resize");
  assert.equal(body.classList.contains("nsc-mobile-kbd-open"), true, "resizes-content keyboard open must also activate .nsc-mobile-kbd-open");

  // 4) Switching back to Native Mode cleans up mobile keyboard state and CSS var
  shell._nscSyncMobileLayout(false);
  assert.equal(docElStyles["--nsc-mobile-vh"], undefined);
  assert.equal(body.classList.contains("nsc-mobile-kbd-open"), false);

  // 5) CSS rules wire var(--nsc-mobile-vh, 100dvh), compact mobile composer height, single-row keyboard toolbar, and nowrap .nsc-u-tab
  assert.match(styles, /height:\s*var\(--nsc-mobile-vh,\s*100dvh\)\s*!important/);
  assert.match(styles, /body\.nsc-app-active\.nsc-mobile-kbd-open/);
  assert.match(styles, /\.nsc-u-tab\s*\{[^}]*white-space:\s*nowrap/);
});

test("v7.29.44: share button reserves zero-reflow width, title rank badge flows inline, and mobile composer restores controls + open toolbar + 5-step heights", () => {
  // 1) Title row wraps #nsc-chat-title + #nsc-chat-rank-badge inline inside .nsc-chat-title-main
  const titleRow = source.match(/<div class="nsc-chat-title-row">[\s\S]*?<div class="nsc-chat-meta-bar">/)?.[0] || "";
  assert.match(titleRow, /<div class="nsc-chat-title-main">\s*<span class="nsc-chat-title" id="nsc-chat-title">[\s\S]*?<span class="nsc-chat-rank-host" id="nsc-chat-rank-badge"/);
  assert.match(styles, /\.nsc-chat-title-main\s*\{[^}]*flex:\s*1 1 auto/);
  assert.match(styles, /\.nsc-chat-title\s*\{[^}]*display:\s*inline;/);
  assert.match(styles, /\.nsc-chat-rank-host\s*\{[^}]*display:\s*inline-flex;/);

  // 2) Share button uses .nsc-share-lbl + ::after sizer and link group stays nowrap
  const postChatSrc = readCoreModule("07-post-chat");
  assert.match(postChatSrc, /<span class="nsc-share-lbl">分享<\/span>/);
  assert.match(postChatSrc, /<span class="nsc-share-lbl">已复制<\/span>/);
  assert.match(postChatSrc, /nsc-chat-link-group/);
  assert.match(styles, /#nsc-share-post-btn > \.nsc-share-lbl::after\s*\{[^}]*content:\s*"已复制"[^}]*height:\s*0/);
  assert.match(styles, /\.nsc-chat-action-group\.nsc-chat-link-group\s*\{[^}]*flex-wrap:\s*nowrap/);

  // 3) Mobile composer keeps controls visible, toolbar open by default, 2-row header, 5-step heights, and visualViewport screen anchoring
  const mobileStyles = styles.split("@media (max-width: 768px)")[1].split("@media")[0];
  assert.doesNotMatch(mobileStyles, /:is\(\.nsc-composer-ctrl-wrap,\s*\.nsc-screen-seg,\s*\.nsc-mde-screen-seg\)\s*\{\s*display:\s*none\s*!important;\s*\}/, "mobile composer controls must NOT be hidden");
  assert.match(mobileStyles, /#nsc-composer-dock \.nsc-unified-editor > \.tab-select\.window_header\s*\{[^}]*flex-wrap:\s*wrap\s*!important/);
  assert.match(mobileStyles, /#nsc-composer-dock\.is-compact :is\(\.mde-toolbar,\s*\.nsc-mde-toolbar\):not\(\.is-toolbar-hidden\)\s*\{\s*display:\s*flex\s*!important;\s*\}/);
  for (const step of ["xs", "sm", "lg", "xl"]) {
    assert.match(mobileStyles, new RegExp(`data-nsc-csize="${step}"`), `mobile composer must define height step ${step}`);
  }
  assert.match(mobileStyles, /data-nsc-screen="wide"[\s\S]*?var\(--nsc-mobile-vt,\s*0px\)[\s\S]*?var\(--nsc-mobile-vh,\s*100dvh\)/);
  assert.match(source, /let tbHiddenByUser = false;/, "unified composer toolbar must default open on mobile too");
  assert.match(source, /dock\.querySelectorAll\("\.nsc-ch-dec"\)/, "applyComposerPrefsToDom must sync all -/+ steppers in dock");
});
