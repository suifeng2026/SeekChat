import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../src/05-shell-composer.js", import.meta.url), "utf8");

function load(globals) {
  const ctx = vm.createContext({ registerBubbleEnhancer() {}, ...globals });
  vm.runInContext(source, ctx);
  return ctx;
}

const styles = readFileSync(new URL("../src/03-styles.js", import.meta.url), "utf8");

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
  assert.match(mobileBar, /id="nsc-mobile-list-btn" aria-controls="nsc-shell-list" aria-expanded="true"/);
  assert.match(mobileBar, /<button[^>]+id="nsc-mobile-post-btn"/);
  assert.match(titleRow, /id="nsc-chat-head-expand-btn" aria-controls="nsk-head" hidden/);
  assert.match(titleRow, /id="nsc-head-native-fallback-btn"[^>]+aria-label="切回原版"/);
  assert.doesNotMatch(source + styles, /nsc-(?:head|chat)-native-post-btn|syncHeaderNativePostBtn/);
  assert.match(styles, /\.nsc-mobile-bar, #nsc-mobile-compose-btn \{ display: none; \}/);
  assert.match(mobileBar, /id="nsc-mobile-right-btn" aria-controls="nsc-shell-right" aria-expanded="false"/);
  assert.doesNotMatch(source + styles, /nsc-mobile-nav-backdrop|is-mobile-nav-open/);
  const mobileStyles = styles.split("@media (max-width: 768px)")[1].split("@media")[0];
  assert.match(mobileStyles, /\.nsc-mobile-bar \{\s*display: flex/);
  assert.match(mobileStyles, /#nsc-app-shell\.is-mobile-list-collapsed #nsc-shell-list \{ display: none !important; \}/);
  assert.match(mobileStyles, /\.nsc-pane-divider\.for-list \{\s*display: flex;/);
  assert.match(mobileStyles, /data-mobile-drawer="nav"[^{}]+data-mobile-drawer="right"[^{}]+\{[^}]+position: absolute;[^}]+width: min\(320px, 78%\)/);
  const reader = source.match(/<main class="nsc-pane-chat"[\s\S]*?<\/main>/)?.[0];
  assert.match(reader, /id="nsc-chat-title"[\s\S]*?id="nsc-mobile-compose-btn"[\s\S]*?id="nsc-chat-messages"[\s\S]*?id="nsc-composer-body"/);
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

test("mobile supports collapsible list + reader split, three persistent grabbers, and exclusive drawers", async () => {
  const shell = element();
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const media = Object.assign(element(), { matches: true });
  const ids = ["shell-nav", "mobile-nav-btn", "mobile-list-btn", "pane-toggle-list", "shell-right", "mobile-right-btn", "shell-list", "shell-chat", "mobile-compose-btn", "chat-title", "chat-copy-tip", "chat-messages"];
  const nodes = Object.fromEntries(ids.map((id) => [`#nsc-${id}`, element()]));
  const [nav, navBtn, listBtn, listToggleBtn, right, rightBtn, list, chat, compose, title, copyTip, messages] = Object.values(nodes);
  const selectedBoard = element();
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
  ctx.bindMobileShell(shell);
  const listCollapsed = () => shell.classList.contains("is-mobile-list-collapsed");
  assert.equal(listCollapsed(), false);
  assert.equal(listBtn.getAttribute("aria-expanded"), "true");
  assert.equal(shell._nscIsReadingVisible(), true);
  listBtn.fire("click");
  assert.equal(listCollapsed(), true);
  assert.equal(listBtn.getAttribute("aria-expanded"), "false");
  assert.match(listToggleBtn.innerHTML, /▾/);
  listBtn.fire("click");
  assert.equal(listCollapsed(), false);
  assert.equal(listBtn.getAttribute("aria-expanded"), "true");
  assert.match(listToggleBtn.innerHTML, /▴/);

  const click = { target: { closest: () => null } };
  const rowClick = { target: { closest: (selector) => selector === ".nsc-topic-item" ? { querySelector: () => ({ textContent: "新帖子" }) } : null } };
  list.fire("click", click);
  await Promise.resolve();
  assert.equal(listCollapsed(), false);
  title.textContent = "旧帖子";
  title.classList.toggle("is-copyable", true);
  copyTip.classList.toggle("is-show", true);
  messages.innerHTML = "旧帖正文";
  messages.classList.toggle("is-switching", true);
  list.fire("click", rowClick);
  state.currentPostId = "17";
  state.chatViewSeq++;
  await Promise.resolve();
  assert.equal(listCollapsed(), false);
  assert.equal(title.textContent, "新帖子");
  assert.equal(title.classList.contains("is-copyable"), false);
  assert.equal(copyTip.classList.contains("is-show"), false);
  assert.match(messages.innerHTML, /正在载入帖子/);
  assert.equal(messages.classList.contains("is-switching"), false);

  const input = element();
  input.focus = () => { doc.activeElement = input; input.focused = true; };
  const dock = Object.assign(element(), { querySelector: () => null });
  dock.classList.toggle("is-compact", true);
  dock.classList.remove = (name) => dock.classList.toggle(name, false);
  let writeMode = false;
  nodes["#nsc-composer-dock"] = dock;
  nodes["#nsc-composer-body"] = { querySelector: () => null };
  nodes["#nsc-unified-composer"] = { style: {}, _ensureWriteMode: () => { writeMode = true; }, querySelector: () => input };
  navBtn.fire("click");
  assert.ok(!list.inert && !chat.inert && nav.focused);
  assert.equal(navBtn.getAttribute("aria-expanded"), "true");
  doc.fire("click", { target: rightBtn });
  rightBtn.fire("click");
  assert.equal(shell.dataset.mobileDrawer, "right");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(rightBtn.getAttribute("aria-expanded"), "true");
  assert.equal(doc.activeElement, right);
  doc.fire("click", { target: right });
  assert.equal(shell.dataset.mobileDrawer, "right");
  doc.fire("keydown", { key: "Escape", target: right, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  assert.equal(doc.activeElement, rightBtn);
  assert.equal(rightBtn.getAttribute("aria-expanded"), "false");
  rightBtn.fire("click");
  compose.focus();
  doc.fire("click", { target: compose });
  compose.click();
  assert.equal(writeMode, true);
  assert.equal(input.focused, true);
  assert.equal(dock.classList.contains("is-compact"), false);
  assert.equal(doc.activeElement, input);
  delete nodes["#nsc-composer-body"];
  assert.equal(shell.dataset.mobileDrawer, undefined);

  listBtn.fire("click");
  assert.equal(listCollapsed(), true);
  navBtn.fire("click");
  nav.fire("click", { target: { closest: () => selectedBoard } });
  assert.equal(doc.activeElement, list);
  assert.equal(listCollapsed(), false);

  navBtn.fire("click");
  media.matches = false;
  media.fire("change");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.equal(listCollapsed(), false);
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
    vm.runInContext(readFileSync(new URL(`../src/${file}.js`, import.meta.url), "utf8"), ctx);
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
  vm.runInContext(readFileSync(new URL("../src/06-channels-messages.js", import.meta.url), "utf8"), ctx);
  assert.equal(ctx.resolveChannelIdFromPath("/categories/tech/"), "tech");
  assert.equal(ctx.resolveChannelIdFromPath("/page-3"), "home");
  assert.equal(ctx.resolveChannelIdFromPath("/post-100-1"), null);
});
