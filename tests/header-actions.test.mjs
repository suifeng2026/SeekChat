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
  assert.match(mobileBar, /id="nsc-mobile-back-btn" aria-controls="nsc-shell-list"/);
  assert.match(mobileBar, /<button[^>]+id="nsc-mobile-post-btn"/);
  assert.match(titleRow, /id="nsc-chat-head-expand-btn" aria-controls="nsk-head" hidden/);
  assert.match(titleRow, /id="nsc-head-native-fallback-btn"[^>]+aria-label="切回原版"/);
  assert.match(titleRow, /id="nsc-chat-native-post-btn"/);
  assert.match(styles, /\.nsc-mobile-bar, #nsc-mobile-nav-backdrop \{ display: none; \}/);
  const mobileStyles = styles.split("@media (max-width: 768px)")[1].split("@media")[0];
  assert.match(mobileStyles, /\.nsc-mobile-bar \{\s*display: flex/);
  assert.match(mobileStyles, /:is\(#nsc-chat-head-expand-btn, #nsc-head-native-fallback-btn\)/);
  assert.doesNotMatch(source + styles, /nsc-head-grip|nsc-shell-actions/);
  assert.match(source, /\["#nsc-qb-post", "#nsc-mobile-post-btn"\][\s\S]*?addEventListener\("click", openNewPostModal\)/);
  assert.match(source, /nativeBtn\.addEventListener\("click", openCurrentPostInNative\)/);
  assert.match(source, /chatNativePostBtn\.addEventListener\("click", openCurrentPostInNative\)/);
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
  const [, mode, nativePost, collapse] = children;
  assert.deepEqual(children.map((el) => el.id), [undefined, "nsc-mode-switch-btn", "nsc-head-native-post-btn", "nsc-head-collapse-btn", undefined]);
  assert.equal(children[0], search);
  assert.equal(search.parentNode, head);
  ctx.bindHeadCollapseButton(expand);
  ctx.bindHeadCollapseButton(mobile);
  fallback.addEventListener("click", ctx.switchHeaderModeFromShell);
  mobileFallback.addEventListener("click", ctx.switchHeaderModeFromShell);
  return { body, mode, nativePost, collapse, expand, mobile, fallback, mobileFallback, state, writes, toggles };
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

test("mobile selection follows existing reading intents, preserves the list on late renders, and reuses navigation", async () => {
  const shell = element();
  const body = element();
  body.classList.toggle("nsc-app-active", true);
  const media = Object.assign(element(), { matches: true });
  const ids = ["shell-nav", "mobile-nav-btn", "mobile-nav-backdrop", "shell-list", "shell-chat", "mobile-back-btn"];
  const nodes = Object.fromEntries(ids.map((id) => [`#nsc-${id}`, element()]));
  const [nav, navBtn, backdrop, list, chat, back] = Object.values(nodes);
  const selectedBoard = element();
  nav.querySelector = () => selectedBoard;
  shell.querySelector = (id) => nodes[id];
  const paneCollapsed = { nav: true, list: true, right: false };
  const state = { chatViewSeq: 0, paneCollapsed };
  const ctx = load({ state, queueMicrotask, document: { body }, window: { matchMedia: (query) => {
    assert.equal(query, "(max-width: 768px)");
    return media;
  } } });
  ctx.bindMobileShell(shell);
  const reading = () => shell.classList.contains("is-mobile-reading");
  assert.equal(reading(), false);
  list.fire("click"); // filters and unrelated buttons do not select a view
  await Promise.resolve();
  assert.equal(reading(), false);
  list.fire("click");
  state.currentPostId = "17";
  state.chatViewSeq++;
  await Promise.resolve();
  assert.equal(reading(), true);
  assert.ok(back.focused);
  back.fire("click");
  shell._nscSyncMobileReading(); // a pending post load finishes after the user went back
  assert.equal(reading(), false);
  assert.equal(state.currentPostId, "17");
  assert.ok(list.focused);
  list.fire("click");
  state.chatViewSeq++; // reopening the same post still enters reading
  await Promise.resolve();
  assert.equal(reading(), true);
  navBtn.fire("click");
  assert.ok(list.inert && chat.inert && selectedBoard.focused);
  assert.equal(navBtn.getAttribute("aria-expanded"), "true");
  nav.fire("click", { target: { closest: () => selectedBoard } });
  assert.ok(!list.inert && !chat.inert && navBtn.focused);
  assert.equal(reading(), false);
  navBtn.fire("click");
  backdrop.fire("click");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  // A system notification can open a reading view without any post or PM.
  list.fire("click");
  state.currentPostId = null;
  state.chatViewSeq++;
  shell._nscSyncMobileReading();
  await Promise.resolve();
  assert.equal(reading(), true);
  back.fire("click");
  state.activePmPeer = { uid: "8" };
  shell._nscSyncMobileReading();
  assert.equal(reading(), true);
  navBtn.fire("click");
  media.matches = false;
  media.fire("change");
  assert.equal(navBtn.getAttribute("aria-expanded"), "false");
  assert.deepEqual(state.paneCollapsed, { nav: true, list: true, right: false });
  assert.equal(state.paneCollapsed, paneCollapsed);
});

test("both original-post buttons follow the same post context regardless of folding", () => {
  const buttons = { "nsc-head-native-post-btn": {}, "nsc-chat-native-post-btn": {} };
  const state = { enabled: true, currentPostId: "17", headCollapsed: false };
  let active = true;
  const ctx = load({
    state,
    document: {
      getElementById: (id) => buttons[id],
      body: { classList: { contains: (cls) => cls === "nsc-app-active" && active } },
    },
  });
  function check(hidden) {
    ctx.syncHeaderNativePostBtn();
    assert.deepEqual(Object.values(buttons).map((btn) => btn.hidden), [hidden, hidden]);
  }
  check(false);
  state.headCollapsed = true;
  check(false);
  state.activePmPeer = {};
  check(true);
  state.activePmPeer = null;
  state.currentPostId = null;
  check(true);
  state.currentPostId = "17";
  active = false;
  check(true);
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
