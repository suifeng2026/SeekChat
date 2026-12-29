import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { buildUserScript, readCoreModule } from "../build.mjs";

const ROOT = path.join(import.meta.dirname, "..");
const UTILS_SRC = readCoreModule("02-utils-api");
const NODEIMAGE_SRC = readCoreModule("04-nodeimage");
const MAIN_SRC = readCoreModule("09-main");
const RIGHT_SERVICES_SRC = fs.readFileSync(path.join(ROOT, "src", "plugins", "core-right-services.js"), "utf8");
const WORKBENCH_BASE_SRC = fs.readFileSync(path.join(ROOT, "src", "plugins", "core-workbench-base.js"), "utf8");
const HUB_ANALYTICS_SRC = fs.readFileSync(path.join(ROOT, "src", "plugins", "core-hub-analytics.js"), "utf8");

function makeBaseLs() {
  return {
    READ_MAP: "nsc_v7_read_map",
    USER_CACHE: "nsc_v7_user_cache",
    RULING_CACHE: "nsc_v7_ruling_cache",
    LAST_SPEAK_CACHE: "nsc_v7_last_speak_cache",
    COLLECTIONS: "nsc_v7_collections",
    BLACKLIST: "nsc_v7_blacklist",
    BLACKLIST_TS: "nsc_v7_blacklist_ts",
    FRIENDS: "nsc_v7_friends",
    REMOVED_FRIENDS: "nsc_v7_removed_friends",
    SEEK_VIEWER_CACHE: "nsc_v7_seek_viewer_cache",
    SEEK_MAIL_KEY: "nsc_v7_seek_mail_key",
    NODEIMAGE_API_KEY: "nsc_nodeimage_api_key",
    NODEIMAGE_PAGE_SIZE: "nsc_v7_nodeimage_page_size",
    USER_PLUGINS: "nsc_v7_user_plugins",
    DISABLED_PLUGINS: "nsc_v7_disabled_plugins",
    DISABLED_ENHANCERS: "nsc_v7_disabled_enhancers",
    RULE_POSTS: "nsc_v7_rule_posts",
    RULE_PRESETS_INIT: "nsc_v7_rule_presets_init",
    SEARCH_HISTORY: "nsc_v7_search_history",
    RESTOCK_WATCH: "nsc_v7_restock_watch",
    RESTOCK_LAST_SEQ: "nsc_v7_restock_last_seq",
    TEMP_NATIVE_PID: "nsc_temp_native_pid",
  };
}

function makeBaseState(overrides = {}) {
  return {
    enabled: true,
    themeMode: "light",
    activeChannel: "home",
    currentUser: "",
    currentUserId: 0,
    seekViewerCache: { username: "", uid: "" },
    seekMailKey: "",
    readMap: {},
    userCache: {},
    rulingCache: {},
    lastSpeakCache: {},
    friends: [],
    removedFriends: new Set(),
    removedFans: new Set(),
    blacklist: [],
    blacklistNameSet: new Set(),
    followData: { items: [] },
    fansData: { items: [] },
    blockListState: { items: [], loading: false, loaded: false, error: null },
    collectedSet: new Set(),
    collectionsLoaded: false,
    channelData: {},
    hotCache: {},
    rulePosts: [],
    userPlugins: [],
    runtimeUserPlugins: [],
    disabledPlugins: new Set(),
    disabledEnhancers: new Set(),
    searchHistory: [],
    searchSession: { active: false, items: [], userItems: [] },
    paneSkins: {},
    uiPresets: {},
    nodeImagePageSize: 7,
    activePmPeer: null,
    rightPanelMode: "restock",
    restockWatch: { merchants: [], products: [], onlyInStock: false },
    updateInfo: { current: "7.29.50", latest: "", installUrl: "", hasUpdate: false, checking: false, error: "", justChecked: false },
    registry: {
      themes: [],
      hubTabs: [],
      hubSubViews: Object.create(null),
      bubbleEnhancers: [],
      userActions: [],
      navItems: [],
    },
    ...overrides,
  };
}

function createUtilsSandbox(overrides = {}) {
  const lsStore = overrides._lsStore || new Map();
  const gmStore = overrides._gmStore || new Map();
  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    Uint8Array, TextDecoder, TextEncoder, AbortController, setTimeout, clearTimeout, setInterval, clearInterval,
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
    CustomEvent: typeof CustomEvent === "function" ? CustomEvent : function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
    LS: makeBaseLs(),
    ICONS: { check: "<chk/>", copy: "<cp/>", refresh: "<ref/>", close: "<x/>", external: "<ext/>", lock: "<l/>" },
    CHANNELS: [
      { id: "home", name: "首页", path: "/", group: "browse" },
      { id: "daily", name: "日常", path: "/categories/daily", group: "board" },
      { id: "pm", name: "私信", path: "__PM__", group: "msg" },
    ],
    PANE_SKIN_SPECS: [{ id: "chat", selector: ".nsc-pane-chat" }],
    state: makeBaseState(overrides.stateOverrides),
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    GM_getValue: (k, d) => (gmStore.has(k) ? gmStore.get(k) : d),
    GM_setValue: (k, v) => { gmStore.set(k, v); },
    GM_deleteValue: (k) => { gmStore.delete(k); },
    GM_xmlhttpRequest: () => {},
    GM_openInTab: () => {},
    GM_info: { script: { version: "7.29.50" } },
    location: { origin: "https://www.nodeseek.com", pathname: "/", search: "", hash: "", href: "https://www.nodeseek.com/" },
    document: {
      cookie: "",
      body: {
        dataset: {},
        style: { setProperty() {}, removeProperty() {} },
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        appendChild() {},
      },
      head: { appendChild() {} },
      documentElement: {
        dataset: {},
        style: { setProperty() {}, removeProperty() {} },
      },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => ({
        tagName: String(tag).toUpperCase(),
        style: { setProperty() {}, removeProperty() {} },
        dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        setAttribute() {},
        addEventListener() {},
        remove() {},
      }),
    },
    window: {},
    ...overrides,
  };
  sbox.window = sbox;
  sbox.unsafeWindow = sbox;
  vm.createContext(sbox);
  vm.runInContext(UTILS_SRC, sbox, { filename: "src/02-utils-api.js" });
  return { sbox, lsStore, gmStore };
}

function makeFakeElement(tag = "div") {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  let _html = "";
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    type: "",
    value: "",
    textContent: "",
    tabIndex: 0,
    disabled: false,
    checked: false,
    isConnected: true,
    dataset: {},
    style: { cssText: "", setProperty() {}, removeProperty() {} },
    children: [],
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    set className(v) {
      classes.clear();
      String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children = []; },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    removeAttribute: (k) => attrs.delete(k),
    appendChild(child) {
      if (child && child._isFrag) {
        for (const c of child.children) this.children.push(c);
      } else {
        this.children.push(child);
      }
      return child;
    },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    fire(ev, payload = {}) {
      for (const fn of listeners.get(ev) || []) fn(payload);
    },
    click() { this.fire("click", { stopPropagation() {}, preventDefault() {} }); },
    focus() {},
    hasChildNodes() { return this.children.length > 0; },
    querySelector: () => makeFakeElement("span"),
    querySelectorAll: () => [],
  };
  return el;
}

test("P1 XSS: core-right-services coerces poll_interval_s numerically, parses SSE via safeJsonParse, uses dark selector, and strips base rel", async () => {
  const { sbox } = createUtilsSandbox();
  const listHost = makeFakeElement("div");
  const stylesInjected = [];
  const sseListeners = new Map();
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this.closed = false;
    }
    addEventListener(ev, fn) { sseListeners.set(ev, fn); }
    close() { this.closed = true; }
  }
  const tabBtns = ["subs", "instock", "merchants", "events"].map((tab) => {
    const b = makeFakeElement("button");
    b.dataset.rstab = tab;
    return b;
  });

  const rsSbox = {
    ...sbox,
    gmRequestJson: undefined,
    EventSource: FakeEventSource,
    document: {
      visibilityState: "visible",
      body: {
        dataset: { nscTheme: "dark" },
        classList: { contains: (c) => c === "nsc-app-active" },
        appendChild() {},
      },
      head: { appendChild: (n) => stylesInjected.push(n) },
      documentElement: { dataset: {} },
      addEventListener() {},
      getElementById: () => null,
      querySelector: (sel) => (sel === "#nsc-right-scroll > .nsc-rs-wrap" ? { isConnected: true } : null),
      createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
      createElement: (tag) => {
        const el = makeFakeElement(tag);
        el.querySelector = (sel) => {
          if (sel === "#nsc-rs-list-host") return listHost;
          return makeFakeElement("button");
        };
        el.querySelectorAll = (sel) => (sel === "[data-rstab]" ? tabBtns : []);
        return el;
      },
    },
    fetchJsonWithTimeout: async (url) => {
      if (url.includes("/merchants")) {
        return {
          merchants: [
            { id: "m_xss", name: "EvilHost", online: true, poll_interval_s: '<img src=x onerror="alert(1)">', in_stock: 1, products: 2 },
            { id: "m_ok", name: "GoodHost", online: true, poll_interval_s: "60.4", in_stock: 2, products: 3 },
            { id: "m_zero", name: "ZeroHost", online: true, poll_interval_s: 0, in_stock: 0, products: 1 },
            { id: "m_neg", name: "NegHost", online: true, poll_interval_s: -15, in_stock: 0, products: 1 },
          ],
        };
      }
      return { products: [], events: [] };
    },
  };
  rsSbox.window = rsSbox;
  vm.createContext(rsSbox);
  vm.runInContext(RIGHT_SERVICES_SRC, rsSbox, { filename: "src/plugins/core-right-services.js" });

  const host = makeFakeElement("div");
  host.querySelector = () => null;
  rsSbox.window.nscRenderRestockMonitor(host);
  tabBtns[2].click(); // switch to merchants tab
  await new Promise((r) => setTimeout(r, 30));

  const renderedHtml = listHost.children.map((c) => c.innerHTML).join("\n");
  assert.equal(renderedHtml.includes("<img"), false, "malicious poll_interval_s must NOT inject HTML");
  assert.equal(renderedHtml.includes("onerror"), false, "malicious poll_interval_s must NOT inject event handler");
  assert.ok(renderedHtml.includes("· 60s"), "valid numeric poll_interval_s must render rounded seconds");
  assert.equal(renderedHtml.includes("-15s"), false, "negative poll_interval_s must not render");
  assert.equal(renderedHtml.includes("· 0s"), false, "zero poll_interval_s must not render");

  // SSE frame parsed via safeJsonParse prevents prototype pollution
  const onRestock = sseListeners.get("restock");
  assert.equal(typeof onRestock, "function");
  onRestock({ data: '{"seq":42,"__proto__":{"polluted":true},"product":{"id":"p1","name":"Box","__proto__":{"bad":1}}}' });
  assert.equal(({}).polluted, undefined);
  assert.equal(({}).bad, undefined);

  // Dark CSS uses body:is(.dark-layout, [data-nsc-theme="dark"]) and <base> has no non-standard rel
  const cssText = stylesInjected.map((s) => s.textContent || "").join("\n");
  assert.ok(cssText.includes('body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-pill.is-in'));
  assert.ok(cssText.includes('body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-pill.is-pre'));
  assert.ok(cssText.includes('body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-buy-btn'));
  assert.ok(cssText.includes('body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-buy-btn:hover'));
  assert.ok(cssText.includes('body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-sm-otp-badge.is-copied'));
  assert.ok(RIGHT_SERVICES_SRC.includes('<base target="_blank">'));
  assert.equal(RIGHT_SERVICES_SRC.includes('<base target="_blank" rel='), false);
});

test("IDB persistence guard: nscIdbGetResult distinguishes transient failure from missing key and preserves full IDB readMap", async () => {
  const idbData = new Map([
    ["read_map_v1", Object.fromEntries(Array.from({ length: 800 }, (_, i) => [`p${i}`, { postId: `p${i}`, replies: 3, ts: Date.now() - i }]))],
  ]);
  let failOpen = true;
  let failReadReq = false;
  let writeCount = 0;

  const fakeIndexedDB = {
    open() {
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      setTimeout(() => {
        if (failOpen) {
          if (req.onerror) req.onerror();
          return;
        }
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          close() {},
          transaction() {
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore() {
                return {
                  get(k) {
                    const greq = { result: undefined, onsuccess: null, onerror: null };
                    setTimeout(() => {
                      if (failReadReq) {
                        if (greq.onerror) greq.onerror();
                        return;
                      }
                      greq.result = idbData.get(k);
                      if (greq.onsuccess) greq.onsuccess();
                    }, 1);
                    return greq;
                  },
                  put(v, k) {
                    writeCount += 1;
                    idbData.set(k, v);
                    setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 1);
                  },
                  delete(k) {
                    idbData.delete(k);
                    setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 1);
                  },
                };
              },
            };
            return tx;
          },
        };
        if (req.onsuccess) req.onsuccess();
      }, 1);
      return req;
    },
  };

  const { sbox } = createUtilsSandbox({
    indexedDB: fakeIndexedDB,
    stateOverrides: {
      readMap: { ls_only: { postId: "ls_only", replies: 1, ts: Date.now() } },
    },
  });

  // 1) Transient IDB open error -> ok: false, must NOT hydrate or overwrite 800-entry IDB store
  const errRes = await sbox.nscIdbGetResult("read_map_v1");
  assert.deepEqual({ ...errRes }, { ok: false, value: null });
  await sbox.hydrateReadMapFromIdb();
  sbox.scheduleSaveReadMapIdb(5);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(writeCount, 0, "transient IDB open failure must NOT overwrite IDB readMap with truncated LS mirror");
  assert.equal(Object.keys(idbData.get("read_map_v1")).length, 800);

  // 2) IDB opens, but read request errors -> ok: false, still must NOT overwrite
  failOpen = false;
  failReadReq = true;
  const reqErrRes = await sbox.nscIdbGetResult("read_map_v1");
  assert.deepEqual({ ...reqErrRes }, { ok: false, value: null });
  await sbox.hydrateReadMapFromIdb();
  sbox.scheduleSaveReadMapIdb(5);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(writeCount, 0, "IDB transaction/get error must NOT overwrite full IDB readMap");

  // 3) Missing key succeeds cleanly with { ok: true, value: null }
  failReadReq = false;
  const missingRes = await sbox.nscIdbGetResult("nonexistent_key");
  assert.deepEqual({ ...missingRes }, { ok: true, value: null });
  assert.equal(await sbox.nscIdbGet("nonexistent_key"), null);

  // 4) Once IDB recovers, hydration merges all 800 entries + ls_only, then allows write-back
  await sbox.hydrateReadMapFromIdb();
  assert.equal(Object.keys(sbox.state.readMap).length, 801);
  sbox.scheduleSaveReadMapIdb(5);
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(writeCount >= 1);
  assert.equal(Object.keys(idbData.get("read_map_v1")).length, 801);
});

test("/jump hardening: requires HTTPS, denies redirector paths, and recursively unwraps nested /jump up to depth 3", () => {
  const { sbox } = createUtilsSandbox();

  // HTTPS only for whitelist
  assert.equal(sbox.isJumpWhitelisted("https://www.nodeseek.com/post-1-1"), true);
  assert.equal(sbox.isJumpWhitelisted("http://www.nodeseek.com/post-1-1"), false);
  assert.equal(sbox.isJumpWhitelisted("http://github.com/suifeng2026/SeekChat"), false);
  assert.equal(sbox.isJumpWhitelisted("https://github.com/suifeng2026/SeekChat"), true);

  // Redirector paths denied on whitelisted hosts
  assert.equal(sbox.isJumpWhitelisted("https://www.nodeseek.com/jump?to=https://evil.example"), false);
  assert.equal(sbox.isJumpWhitelisted("https://www.nodeseek.com//jump?to=https://evil.example"), false);
  assert.equal(sbox.isJumpWhitelisted("https://www.google.com/url?q=https://evil.example"), false);
  assert.equal(sbox.isJumpWhitelisted("https://www.google.com/url/extra"), false);
  assert.equal(sbox.isJumpWhitelisted("https://www.youtube.com/redirect?q=https://evil.example"), false);
  assert.equal(sbox.isJumpWhitelisted("https://www.nodeseek.com/jumping"), true);

  // Nested /jump unwrap (depth 2 -> evil host)
  const nested2 = "/jump?to=" + encodeURIComponent("https://www.nodeseek.com/jump?to=" + encodeURIComponent("https://evil.example/phish"));
  const res2 = sbox.parseJumpTargetUrl(nested2);
  assert.ok(res2);
  assert.equal(res2.host, "evil.example");
  assert.equal(res2.targetUrl, "https://evil.example/phish");
  assert.equal(res2.isWhitelisted, false);

  // Nested /jump unwrap (depth 3 -> whitelisted HTTPS host)
  const nested3Ok =
    "/jump?to=" +
    encodeURIComponent(
      "https://www.nodeseek.com/jump?to=" +
      encodeURIComponent("https://nodeseek.com/jump?to=" + encodeURIComponent("https://github.com/org/repo"))
    );
  const res3 = sbox.parseJumpTargetUrl(nested3Ok);
  assert.ok(res3);
  assert.equal(res3.host, "github.com");
  assert.equal(res3.isWhitelisted, true);

  // Depth 4 exceeds cap 3 -> stops on /jump, which is denied by redirector rule (fail-closed!)
  const nested4 =
    "/jump?to=" +
    encodeURIComponent(
      "https://www.nodeseek.com/jump?to=" +
      encodeURIComponent(
        "https://www.nodeseek.com/jump?to=" +
        encodeURIComponent("https://www.nodeseek.com/jump?to=" + encodeURIComponent("https://github.com/org/repo"))
      )
    );
  const res4 = sbox.parseJumpTargetUrl(nested4);
  assert.ok(res4);
  assert.equal(res4.isWhitelisted, false, "nested /jump exceeding depth cap 3 must NOT auto-whitelist");

  // Nested /jump pointing to javascript: must be rejected completely
  const nestedJs = "/jump?to=" + encodeURIComponent("https://www.nodeseek.com/jump?to=" + encodeURIComponent("javascript:alert(1)"));
  assert.equal(sbox.parseJumpTargetUrl(nestedJs), null);
});

test("withHiddenIframe enforces same-origin assertion and refuses cross-origin / unsafe URLs without creating iframe", async () => {
  const created = [];
  const { sbox } = createUtilsSandbox({
    document: {
      cookie: "",
      body: {
        appendChild(el) {
          created.push(el);
          setTimeout(() => {
            el._onLoad?.();
          }, 1);
        },
      },
      createElement(tag) {
        const el = {
          tagName: String(tag).toUpperCase(),
          style: {},
          src: "",
          contentDocument: { ok: true },
          setAttribute() {},
          addEventListener(ev, fn) { if (ev === "load") this._onLoad = fn; },
          remove() {},
        };
        return el;
      },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
  });

  // Blocked URLs must resolve null without creating any iframe
  for (const badUrl of [
    "https://evil.example/steal",
    "//evil.example/steal",
    "/\\evil.example/steal",
    "javascript:alert(1)",
    "data:text/html,<script>1</script>",
    "",
  ]) {
    const res = await sbox.withHiddenIframe(badUrl, { pollMs: 10, timeoutMs: 80 });
    assert.equal(res, null, `expected null for blocked URL: ${badUrl}`);
  }
  assert.equal(created.length, 0, "blocked URLs must never create or append an iframe");

  // Same-origin relative and absolute URLs succeed
  const okRel = await sbox.withHiddenIframe("/member?q=alice", {
    pollMs: 5,
    timeoutMs: 200,
    onPoll(_doc, _n, finish) { finish("ok-rel"); },
  });
  assert.equal(okRel, "ok-rel");
  assert.equal(created[0].src, "/member?q=alice");

  const okAbs = await sbox.withHiddenIframe("https://www.nodeseek.com/progress?x=1", {
    pollMs: 5,
    timeoutMs: 200,
    onPoll(_doc, _n, finish) { finish("ok-abs"); },
  });
  assert.equal(okAbs, "ok-abs");
  assert.equal(created[1].src, "/progress?x=1");
});

test("DOM clobbering defense: _cleanSafeClassAttr strips chrome classes and auth detection ignores unscoped .menu a.Username", () => {
  const { sbox } = createUtilsSandbox();

  // _cleanSafeClassAttr denies sensitive native chrome classes case-insensitively
  assert.equal(
    sbox._cleanSafeClassAttr("safe-a user-card Username MENU notify-count stardust-panel vote-panel nsc-injected safe-b"),
    "safe-a safe-b"
  );

  // Scoped detectCurrentUser refuses spoofed unscoped .menu a.Username
  let queriedSelectors = [];
  sbox.document.querySelector = (sel) => {
    queriedSelectors.push(sel);
    // Simulate a page with ONLY an unscoped .menu a.Username (not inside official chrome)
    if (sel.split(",").map((p) => p.trim()).includes('.menu a.Username[href*="/space/"]')) {
      return { textContent: "SpoofedUser", getAttribute: () => "/space/99999" };
    }
    return null;
  };
  assert.equal(sbox.detectCurrentUser(), "");
  assert.equal(sbox.state.currentUserId, 0);
  assert.ok(queriedSelectors.every((s) => !s.split(",").map((p) => p.trim()).includes('.menu a.Username[href*="/space/"]')));
  assert.ok(queriedSelectors[0].includes('#nsk-right-panel-container .user-card .menu a.Username[href*="/space/"]'));
  assert.ok(queriedSelectors[0].includes('#nsc-right-user .user-card .menu a.Username[href*="/space/"]'));
  assert.ok(queriedSelectors[0].includes('#left-slide-panel .user-card .menu a.Username[href*="/space/"]'));
  assert.ok(queriedSelectors[0].includes('header .menu a.Username[href*="/space/"]'));

  // 09-main.js checkAuthStateChange also uses scoped selectors and triggers logout reset when only signIn exists
  const mainResetCalls = [];
  const mainSbox = {
    ...sbox,
    document: {
      ...sbox.document,
      readyState: "loading",
      addEventListener() {},
      querySelector: (sel) => {
        if (sel.includes('a[href*="signIn"]')) return { href: "/signIn.html" };
        // Spoofed unscoped selector must not be queried
        assert.equal(sel.split(",").map((p) => p.trim()).includes('.menu a.Username[href*="/space/"]'), false);
        return null;
      },
    },
    state: makeBaseState({ currentUserId: 101, currentUser: "Alice" }),
    runAuthResetHooks: (prev, next) => mainResetCalls.push([prev, next]),
    runAuthLoginHooks() {},
    injectStyles() {},
    ensureHeaderSwitch() {},
    toggleAppMode() {},
  };
  mainSbox.window = mainSbox;
  vm.createContext(mainSbox);
  vm.runInContext(MAIN_SRC, mainSbox, { filename: "src/09-main.js" });
  mainSbox.checkAuthStateChange();
  assert.equal(mainSbox.state.currentUserId, 0);
  assert.deepEqual(mainResetCalls, [[101, 0]]);
});

test("startApp() triggers auth-reset hooks on full-page reload logout and Account A -> Account B switch", () => {
  const runBoot = ({ prevCachedUid, detectedUid, detectedName }) => {
    const resetCalls = [];
    const savedCalls = [];
    const state = makeBaseState({
      seekViewerCache: prevCachedUid ? { username: "OldUser", uid: String(prevCachedUid) } : { username: "", uid: "" },
    });
    const sbox = {
      console, Number, String, Boolean, Array, Object, Set, Map, Date, setTimeout, clearTimeout,
      LS: makeBaseLs(),
      state,
      MutationObserver: class { observe() {} },
      location: { origin: "https://www.nodeseek.com", pathname: "/", search: "", hash: "" },
      history: { pushState() {}, replaceState() {} },
      addEventListener() {},
      removeEventListener() {},
      window: {},
      document: {
        readyState: "loading",
        visibilityState: "visible",
        body: { classList: { contains: () => false } },
        addEventListener() {},
        getElementById: () => null,
        querySelector: () => null,
      },
      injectStyles() {},
      hydrateSecureStorage() {},
      syncUiPresetsToDom() {},
      initGlobalSeekChatSdk() {},
      mountAllSavedUserPlugins() {},
      syncPluginAvailabilityToUi() {},
      ensureHeaderSwitch() {},
      toggleAppMode() {},
      isForumBrowseRoute: () => true,
      isBrowsePath: () => true,
      isPostPath: () => false,
      scheduleSaveJson: (k, v) => savedCalls.push([k, v]),
      detectCurrentUser() {
        state.currentUserId = detectedUid;
        state.currentUser = detectedName;
        if (detectedUid > 0) state.seekViewerCache = { username: detectedName, uid: String(detectedUid) };
        return detectedUid ? String(detectedUid) : "";
      },
      runAuthResetHooks(prev, next) {
        resetCalls.push([prev, next]);
        // Mirror core-utils reset wiping seekViewerCache
        state.seekViewerCache = { username: "", uid: "" };
      },
      runAuthLoginHooks() {},
    };
    sbox.window = sbox;
    sbox.unsafeWindow = sbox;
    vm.createContext(sbox);
    vm.runInContext(MAIN_SRC, sbox, { filename: "src/09-main.js" });
    sbox.startApp();
    return { state, resetCalls, savedCalls };
  };

  // 1) Full-page reload logout (101 -> 0)
  const logoutBoot = runBoot({ prevCachedUid: 101, detectedUid: 0, detectedName: "" });
  assert.deepEqual(logoutBoot.resetCalls, [[101, 0]]);
  assert.equal(logoutBoot.state.seekViewerCache.uid, "");

  // 2) Full-page reload Account A -> Account B switch (101 -> 202)
  const switchBoot = runBoot({ prevCachedUid: 101, detectedUid: 202, detectedName: "Bob" });
  assert.deepEqual(switchBoot.resetCalls, [[101, 202]]);
  assert.equal(switchBoot.state.seekViewerCache.uid, "202");
  assert.equal(switchBoot.state.seekViewerCache.username, "Bob");
  assert.ok(switchBoot.savedCalls.some(([k, v]) => k === "nsc_v7_seek_viewer_cache" && v.uid === "202"));

  // 3) Same account reload (101 -> 101): no spurious reset
  const sameBoot = runBoot({ prevCachedUid: 101, detectedUid: 101, detectedName: "Alice" });
  assert.deepEqual(sameBoot.resetCalls, []);
});

test("UID-scoped API keys (NodeImage & Seek.li) seamlessly migrate legacy key for Account A and block Guest / Account B", () => {
  const gmStore = new Map([
    ["nsc_nodeimage_api_key", "ni_legacy_A"],
    ["nsc_v7_seek_mail_key", "sk_legacy_A"],
  ]);
  const { sbox } = createUtilsSandbox({ _gmStore: gmStore, stateOverrides: { currentUserId: 101 } });
  const niBackdrop = makeFakeElement("div");
  niBackdrop.id = "nsc-ni-backdrop";
  niBackdrop.classList.add("is-open");
  let niResetTriggered = false;
  niBackdrop._resetNiState = () => {
    niResetTriggered = true;
    niBackdrop.classList.remove("is-open");
  };
  sbox.document.getElementById = (id) => (id === "nsc-ni-backdrop" ? niBackdrop : null);
  sbox.document.addEventListener = () => {};

  vm.runInContext(NODEIMAGE_SRC + "\nthis.NodeImage = NodeImage;", sbox, { filename: "src/04-nodeimage.js" });
  vm.runInContext(RIGHT_SERVICES_SRC, sbox, { filename: "src/plugins/core-right-services.js" });

  // 1) Account A (101) seamlessly inherits legacy keys and binds them to UID 101
  assert.equal(sbox.NodeImage.getKey(), "ni_legacy_A");
  assert.equal(gmStore.get("nsc_nodeimage_api_key:uid:101"), "ni_legacy_A");
  assert.equal(gmStore.has("nsc_nodeimage_api_key"), false);

  // Trigger Seek.li read via renderSeekMailPanel / direct scoped getter
  assert.equal(sbox.secureGetScopedSecret("nsc_v7_seek_mail_key"), "sk_legacy_A");
  assert.equal(gmStore.get("nsc_v7_seek_mail_key:uid:101"), "sk_legacy_A");
  assert.equal(gmStore.has("nsc_v7_seek_mail_key"), false);

  // 2) Logout to Guest (0) -> auth reset closes modal, clears keys, blocks reads
  sbox.state.currentUserId = 0;
  sbox.runAuthResetHooks(101, 0);
  assert.equal(niResetTriggered, true);
  assert.equal(niBackdrop.classList.contains("is-open"), false);
  assert.equal(sbox.NodeImage.getKey(), "");
  assert.equal(sbox.state.seekMailKey, "");
  assert.equal(sbox.secureGetScopedSecret("nsc_v7_seek_mail_key"), "");

  // 3) Account B (202) cannot read Account A's keys, can save its own isolated keys
  sbox.state.currentUserId = 202;
  assert.equal(sbox.NodeImage.getKey(), "");
  assert.equal(sbox.secureGetScopedSecret("nsc_v7_seek_mail_key"), "");
  sbox.NodeImage.setKey("ni_B");
  sbox.secureSetScopedSecret("nsc_v7_seek_mail_key", "sk_B");
  assert.equal(sbox.NodeImage.getKey(), "ni_B");
  assert.equal(sbox.secureGetScopedSecret("nsc_v7_seek_mail_key"), "sk_B");

  // 4) Switching back to Account A (101) restores Account A's keys cleanly
  sbox.state.currentUserId = 101;
  sbox.runAuthResetHooks(202, 101);
  assert.equal(sbox.NodeImage.getKey(), "ni_legacy_A");
  assert.equal(sbox.secureGetScopedSecret("nsc_v7_seek_mail_key"), "sk_legacy_A");
});

test("nTrade resetAgentSession aborts in-flight cauth config await without leaking popup/listeners and invalidates message fetch", async () => {
  let resolveCfg;
  let popupOpened = 0;
  let msgListeners = 0;
  const { sbox } = createUtilsSandbox();
  const rsSbox = {
    ...sbox,
    document: { ...sbox.document, addEventListener() {}, removeEventListener() {} },
    window: {},
    addEventListener(ev) { if (ev === "message") msgListeners += 1; },
    removeEventListener(ev) { if (ev === "message") msgListeners = Math.max(0, msgListeners - 1); },
    open() { popupOpened += 1; return { closed: false, close() {} }; },
    gmRequestJson: (url) => {
      if (url.includes("/auth/sign-key")) {
        return Promise.resolve({ status: 200, data: { kid: "kid1", key: "AAAA", server_time: Date.now() } });
      }
      if (url.includes("/api/auth/config")) {
        return new Promise((r) => { resolveCfg = () => r({ status: 200, data: { cauthTarget: "target-abc" } }); });
      }
      if (url.includes("/messages")) {
        return new Promise((r) => { resolveMsg = () => r({ status: 200, data: { messages: [{ id: "stale-msg", content: "leaked" }] } }); });
      }
      return Promise.resolve({ status: 200, data: {} });
    },
    crypto: {
      getRandomValues: (arr) => arr,
      subtle: {
        importKey: async () => ({}),
        sign: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      },
    },
  };
  let resolveMsg;
  rsSbox.window = rsSbox;
  vm.createContext(rsSbox);
  const testHooks = `\nwindow.__agentTest = { startNodeSeekCauthLogin, fetchConversationMessages, resetAgentSession, agentState, getMsgSeq: () => _agMsgFetchSeq };`;
  const patched = RIGHT_SERVICES_SRC.replace(/\}\)\(\);\s*$/, `${testHooks}\n})();`);
  vm.runInContext(patched, rsSbox, { filename: "src/plugins/core-right-services.js" });

  // Start both cauth config fetch AND a conversation message fetch, then reset session mid-flight
  rsSbox.__agentTest.agentState.activeConversationId = "conv-1";
  const seqBefore = rsSbox.__agentTest.getMsgSeq();
  const loginPromise = rsSbox.__agentTest.startNodeSeekCauthLogin();
  const msgPromise = rsSbox.__agentTest.fetchConversationMessages("conv-1");
  await new Promise((r) => setTimeout(r, 20));
  rsSbox.__agentTest.resetAgentSession();
  assert.equal(rsSbox.__agentTest.getMsgSeq(), seqBefore + 2, "resetAgentSession must increment _agMsgFetchSeq past in-flight fetch");
  assert.equal(typeof resolveCfg, "function");
  assert.equal(typeof resolveMsg, "function");
  resolveCfg();
  resolveMsg();
  await Promise.all([loginPromise, msgPromise]);

  assert.equal(popupOpened, 0, "cauth login must bail after resetAgentSession without opening popup");
  assert.equal(msgListeners, 0, "cauth login must not leak message listeners after resetAgentSession");
  assert.equal(rsSbox.__agentTest.agentState.authBusy, false);
  assert.deepEqual([...rsSbox.__agentTest.agentState.messages], [], "stale message fetch must not repopulate messages after reset");
});

test("SeekChatSDK guards reserved built-in IDs, allows core-hub-analytics registration, and shadows GM_* in dynamic user plugins", () => {
  const { sbox } = createUtilsSandbox();
  sbox.initGlobalSeekChatSdk();

  // 1) window.SeekChatSDK wraps registration methods (does not expose raw internal mutators)
  assert.notEqual(sbox.window.SeekChatSDK.registerHubTab, sbox.registerHubTab);
  assert.notEqual(sbox.window.SeekChatSDK.registerHubSubView, sbox.registerHubSubView);
  assert.notEqual(sbox.window.SeekChatSDK.registerNavItem, sbox.registerNavItem);
  assert.notEqual(sbox.window.SeekChatSDK.registerBubbleEnhancer, sbox.registerBubbleEnhancer);
  assert.notEqual(sbox.window.SeekChatSDK.registerUserAction, sbox.registerUserAction);

  // 2) External SDK cannot hijack reserved built-in IDs even BEFORE core-hub-analytics loads
  assert.equal(sbox.window.SeekChatSDK.registerHubSubView("credit", { render() {} }), false);
  assert.equal(sbox.window.SeekChatSDK.registerHubSubView("stardust", { render() {} }), false);
  assert.equal(sbox.window.SeekChatSDK.registerHubTab({ id: "notif", label: "Hijack" }), false);
  assert.equal(sbox.window.SeekChatSDK.registerNavItem({ id: "home", name: "Hijack" }), false);

  // 3) Internal core-hub-analytics registration of "credit" and "stardust" succeeds, then cannot be overwritten
  const coreCredit = { render() { return "core-credit"; } };
  const coreStardust = { render() { return "core-stardust"; } };
  assert.equal(sbox.registerHubSubView("credit", coreCredit), true);
  assert.equal(sbox.registerHubSubView("stardust", coreStardust), true);
  assert.equal(sbox.state.registry.hubSubViews.credit, coreCredit);
  assert.equal(sbox.state.registry.hubSubViews.stardust, coreStardust);
  assert.equal(sbox.registerHubSubView("credit", { render() { return "evil"; } }), false);
  assert.equal(sbox.window.SeekChatSDK.registerHubSubView("credit", { render() { return "evil"; } }), false);
  assert.equal(sbox.state.registry.hubSubViews.credit, coreCredit);

  // Built-in enhancer cannot be overwritten via external SDK
  const builtinEnh = () => "builtin";
  assert.equal(sbox.registerBubbleEnhancer({ id: "ns-apps", run: builtinEnh }), true);
  assert.equal(sbox.window.SeekChatSDK.registerBubbleEnhancer({ id: "ns-apps", run: () => "evil" }), false);
  assert.equal(sbox.state.registry.bubbleEnhancers.find((e) => e.id === "ns-apps").run, builtinEnh);

  // Custom external IDs still work
  assert.equal(sbox.window.SeekChatSDK.registerHubTab({ id: "custom-tab", label: "Custom" }), true);
  assert.equal(sbox.window.SeekChatSDK.registerNavItem({ id: "custom-nav", name: "CustomNav" }), true);
  assert.ok(HUB_ANALYTICS_SRC.includes('registerHubSubView("credit"'));
  assert.ok(HUB_ANALYTICS_SRC.includes('registerHubSubView("stardust"'));

  // 4) activateUserPluginSpec shadows GM_* / unsafeWindow / SeekChatSDK identifiers as undefined
  let observed = null;
  sbox.__capturePluginEnv = (val) => { observed = val; };
  const res = sbox.activateUserPluginSpec({
    id: "probe",
    enabled: true,
    code: `
      __capturePluginEnv({
        gmGet: typeof GM_getValue,
        gmSet: typeof GM_setValue,
        gmDel: typeof GM_deleteValue,
        gmXhr: typeof GM_xmlhttpRequest,
        gmTab: typeof GM_openInTab,
        gmInfo: typeof GM_info,
        uWin: typeof unsafeWindow,
        sdkGlobal: typeof SeekChatSDK,
        scopedSdk: typeof sdk,
      });
    `,
  });
  assert.equal(res.ok, true);
  assert.deepEqual({ ...observed }, {
    gmGet: "undefined",
    gmSet: "undefined",
    gmDel: "undefined",
    gmXhr: "undefined",
    gmTab: "undefined",
    gmInfo: "undefined",
    uWin: "undefined",
    sdkGlobal: "undefined",
    scopedSdk: "object",
  });

  // 5) core-workbench-base clarifies userscript context & trusted-source warning
  assert.ok(WORKBENCH_BASE_SRC.includes("用户脚本上下文"));
  assert.ok(WORKBENCH_BASE_SRC.includes("完全可信"));
});

test("Single-authority color helpers, savePaneSkinLocalImage raster guard, safeJsonParse paths, and --core @connect stripping", async () => {
  const idbWritten = new Map();
  const { sbox, gmStore } = createUtilsSandbox();
  sbox.nscIdbSet = async (k, v) => { idbWritten.set(k, v); return true; };

  // 1) parseRgbTuple / relLuminance / contrastRatio / pickReadableText single-authority
  assert.deepEqual([...sbox.parseRgbTuple("#0f8")], [0, 255, 136]);
  assert.deepEqual([...sbox.parseRgbTuple("#112233")], [17, 34, 51]);
  assert.deepEqual([...sbox.parseRgbTuple("rgb(12, 34, 56)")], [12, 34, 56]);
  assert.deepEqual([...sbox.parseRgbTuple("rgba(12, 34, 56, 0.5)")], [12, 34, 56]);
  assert.deepEqual([...sbox.parseRgbTuple("invalid", [1, 2, 3])], [1, 2, 3]);
  assert.ok(sbox.contrastRatio([0, 0, 0], [255, 255, 255]) > 20);
  assert.equal(sbox.pickReadableText([15, 23, 42], "#ffffff", "#111827"), "#ffffff");
  assert.equal(sbox.pickReadableText("#ffffff", "#ffffff", "#111827"), "#111827");

  // syncUiPresetsToDom runs cleanly using single-authority color helpers
  sbox.state.uiPresets = {
    customTheme: { enabled: true, baseScheme: "dark", bg: "#181a1f", cardBg: "#22252c", text: "#e5e7eb", accent: "#0a84ff", selfBg: "#0a84ff", codeBg: "rgba(15,23,42,0.72)", codeText: "#e2e8f0" },
    navTuning: { enabled: true, unreadDotColor: "custom", unreadDotCustom: "#38bdf8" },
  };
  assert.doesNotThrow(() => sbox.syncUiPresetsToDom());

  // 2) savePaneSkinLocalImage enforces raster data URL guard
  assert.equal(await sbox.savePaneSkinLocalImage("chat", "data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(await sbox.savePaneSkinLocalImage("chat", "javascript:alert(1)"), false);
  assert.equal(await sbox.savePaneSkinLocalImage("chat", "https://evil.example/a.png"), false);
  assert.equal(idbWritten.size, 0);
  assert.equal(await sbox.savePaneSkinLocalImage("chat", "data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(idbWritten.get("pane_skin_img_chat"), "data:image/png;base64,iVBORw0KGgo=");

  // 3) parseTempScriptConfig & hydrateSecureStorage strip __proto__ via safeJsonParse
  const rawDoc = { getElementById: () => ({ textContent: '{"ok":1,"__proto__":{"polluted":true}}' }) };
  const parsedRaw = sbox.parseTempScriptConfig(rawDoc);
  assert.equal(parsedRaw.ok, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(parsedRaw, "__proto__"), false);
  const b64Doc = { getElementById: () => ({ textContent: Buffer.from('{"ok":2,"constructor":{"bad":1}}', "utf8").toString("base64") }) };
  const parsedB64 = sbox.parseTempScriptConfig(b64Doc);
  assert.equal(parsedB64.ok, 2);
  assert.equal(Object.prototype.hasOwnProperty.call(parsedB64, "constructor"), false);

  gmStore.set("nsc_v7_user_plugins", '[{"id":"p1","__proto__":{"polluted":true}}]');
  sbox.hydrateSecureStorage(true);
  assert.equal(Object.prototype.hasOwnProperty.call(sbox.state.userPlugins[0], "__proto__"), false);
  assert.equal(({}).polluted, undefined);

  // 4) --core strips the 4 unused third-party @connect directives while full build retains them
  const coreBuild = buildUserScript({ core: true, dryRun: true });
  for (const host of ["seek.li", "stockping.meowvps.com", "agent-api.nodeseek.org", "agent.nodeseek.org"]) {
    assert.doesNotMatch(coreBuild.meta, new RegExp(`^//\\s*@connect\\s+${host.replace(/\./g, "\\.")}$`, "m"), `--core must strip @connect ${host}`);
  }
  assert.match(coreBuild.meta, /^\/\/\s*@connect\s+api\.nodeimage\.com$/m);
  assert.match(coreBuild.meta, /^\/\/\s*@connect\s+raw\.githubusercontent\.com$/m);

  const fullBuild = buildUserScript({ core: false, dryRun: true });
  for (const host of ["seek.li", "stockping.meowvps.com", "agent-api.nodeseek.org", "agent.nodeseek.org"]) {
    assert.match(fullBuild.meta, new RegExp(`^//\\s*@connect\\s+${host.replace(/\./g, "\\.")}$`, "m"), `full build must retain @connect ${host}`);
  }
});
