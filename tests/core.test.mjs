import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

function loadUtilsContext() {
  const lsMap = new Map();
  const sandbox = {
    console,
    Math,
    Date,
    RegExp,
    JSON,
    URL,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    Error,
    TextDecoder,
    TextEncoder,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: (k) => lsMap.delete(k),
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: {
      createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, querySelectorAll: () => [] }),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      head: null,
      body: null,
      documentElement: null,
    },
    LS: {
      READ_MAP: "nsc_v7_read_map",
      RULE_POSTS: "nsc_v7_rule_posts",
      RULE_PRESETS_INIT: "nsc_v7_rule_presets_init",
      BLACKLIST: "nsc_v7_blacklist",
      FRIENDS: "nsc_v7_friends",
      REMOVED_FRIENDS: "nsc_v7_removed_friends",
      COLLECTIONS: "nsc_v7_collections",
      UI_PRESETS: "nsc_v7_ui_presets",
      USER_PLUGINS: "nsc_v7_user_plugins",
      DISABLED_ENHANCERS: "nsc_v7_disabled_enhancers",
      DISABLED_PLUGINS: "nsc_v7_disabled_plugins",
      UPDATE_CHECK: "nsc_v7_update_check",
    },
    CHANNELS: [{ id: "home", name: "首页", path: "/" }],
    state: {
      readMap: {},
      friends: [],
      removedFriends: new Set(),
      blacklist: [],
      blacklistNameSet: new Set(),
      rulePosts: [],
      userCache: {},
      userPlugins: [],
      runtimeUserPlugins: [],
      disabledEnhancers: new Set(),
      disabledPlugins: new Set(),
      uiPresets: {},
      registry: { themes: [], hubTabs: [], hubSubViews: {}, bubbleEnhancers: [], userActions: [], navItems: [] },
      updateInfo: { current: "7.29.0", latest: "", hasUpdate: false },
    },
  };
  sandbox.window = sandbox;
  const utilsSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "02-utils-api.js"), "utf8");
  vm.runInNewContext(utilsSrc, sandbox, { filename: "src/02-utils-api.js" });
  return sandbox;
}

const ctx = loadUtilsContext();

test("computePagerWindow handles <= 7 pages without ellipsis", () => {
  const res = ctx.computePagerWindow(2, 5);
  assert.deepEqual(
    JSON.parse(JSON.stringify(res)),
    [
      { type: "page", page: 1 },
      { type: "page", page: 2 },
      { type: "page", page: 3 },
      { type: "page", page: 4 },
      { type: "page", page: 5 },
    ]
  );
});

test("computePagerWindow handles multi-page middle, start, and end windows", () => {
  const startWin = JSON.parse(JSON.stringify(ctx.computePagerWindow(1, 20)));
  assert.deepEqual(
    startWin.map((x) => (x.type === "ellipsis" ? "..." : x.page)),
    [1, 2, 3, 4, 5, "...", 20]
  );

  const midWin = JSON.parse(JSON.stringify(ctx.computePagerWindow(10, 20)));
  assert.deepEqual(
    midWin.map((x) => (x.type === "ellipsis" ? "..." : x.page)),
    [1, "...", 9, 10, 11, "...", 20]
  );

  const endWin = JSON.parse(JSON.stringify(ctx.computePagerWindow(20, 20)));
  assert.deepEqual(
    endWin.map((x) => (x.type === "ellipsis" ? "..." : x.page)),
    [1, "...", 16, 17, 18, 19, 20]
  );
});

test("computeRailAnchors hides for <= 5 pages and scales accurately > 5 pages", () => {
  assert.deepEqual(Array.from(ctx.computeRailAnchors(1)), []);
  assert.deepEqual(Array.from(ctx.computeRailAnchors(2)), []);
  assert.deepEqual(Array.from(ctx.computeRailAnchors(5)), []);

  assert.deepEqual(Array.from(ctx.computeRailAnchors(6)), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(Array.from(ctx.computeRailAnchors(9)), [1, 2, 3, 4, 5, 6, 7, 8, 9]);

  const large = Array.from(ctx.computeRailAnchors(50, 11));
  assert.equal(large[0], 1);
  assert.equal(large[large.length - 1], 50);
  assert.ok(large.length <= 11);
  for (let i = 1; i < large.length; i++) {
    assert.ok(large[i] > large[i - 1], "rail anchors must be strictly increasing");
  }
});

test("escHtml and safeUrl block XSS payloads", () => {
  assert.equal(ctx.escHtml(`<img src=x onerror="alert(1)">`), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(ctx.safeUrl("javascript:alert(1)", true), "");
  assert.equal(ctx.safeUrl("data:text/html,<script>alert(1)</script>", true), "");
  assert.equal(ctx.safeUrl("/post-123-1", true), "/post-123-1");
  assert.equal(ctx.safeUrl("https://www.nodeseek.com/post-1-1", false), "https://www.nodeseek.com/post-1-1");
});

test("isSafePaneSkinUrl allows raster images and rejects svg/javascript", () => {
  assert.equal(ctx.isSafePaneSkinUrl("https://cdn.nodeimage.com/i/abc.png"), true);
  assert.equal(ctx.isSafePaneSkinUrl("data:image/png;base64,AAAA"), true);
  assert.equal(ctx.isSafePaneSkinUrl("data:image/svg+xml,<svg></svg>"), false);
  assert.equal(ctx.isSafePaneSkinUrl("javascript:alert(1)"), false);
});

test("sanitizePluginCss strips @import and expression()", () => {
  const dirty = `@import url("https://evil.test/x.css"); body { width: expression(alert(1)); color: red; }`;
  const clean = ctx.sanitizePluginCss(dirty);
  assert.equal(/@import/i.test(clean), false);
  assert.equal(/expression\(/i.test(clean), false);
  assert.ok(clean.includes("color: red"));
});

test("syncUiPresetsToDom keeps --nsc-sn-post-color off :root and sanitizes navTuning", () => {
  const rootProps = new Map();
  const bodyProps = new Map();
  const headNodes = [];
  const fakeBody = {
    dataset: {},
    classList: {
      _set: new Set(),
      add: (c) => fakeBody.classList._set.add(c),
      remove: (c) => fakeBody.classList._set.delete(c),
      toggle: (c, f) => (f ? fakeBody.classList._set.add(c) : fakeBody.classList._set.delete(c)),
      contains: (c) => fakeBody.classList._set.has(c),
    },
    style: {
      setProperty: (k, v) => bodyProps.set(k, v),
      removeProperty: (k) => bodyProps.delete(k),
    },
  };
  const prevDoc = ctx.document;
  ctx.document = {
    ...prevDoc,
    documentElement: {
      style: {
        setProperty: (k, v) => rootProps.set(k, v),
        removeProperty: (k) => rootProps.delete(k),
      },
    },
    body: fakeBody,
    head: { appendChild: (n) => headNodes.push(n) },
    getElementById: (id) => headNodes.find((n) => n.id === id) || null,
    createElement: () => ({ id: "", textContent: "", style: {} }),
  };
  ctx.state.uiPresets = {
    sysNoticeTitleColor: "text",
    navTuning: {
      enabled: true,
      browseFg: "red; } body { display:none",
      msgFg: "#ff4499",
      unreadDotColor: "cyan",
    },
  };
  ctx.syncUiPresetsToDom();
  assert.equal(rootProps.has("--nsc-sn-post-color"), false);
  assert.equal(bodyProps.has("--nsc-sn-post-color"), false);
  assert.equal(fakeBody.dataset.nscSnColor, "text");
  const ntStyle = headNodes.find((n) => n.id === "nsc-nav-tuning-style");
  assert.ok(ntStyle);
  assert.equal(ntStyle.textContent.includes("display:none"), false);
  assert.ok(ntStyle.textContent.includes("--nsc-nav-msg-fg: #ff4499;"));
  assert.ok(ntStyle.textContent.includes("--nsc-unread-dot-bg: #38bdf8;"));
});

test("syncUiPresetsToDom customTheme derives readable light/dark self-bubble tokens", () => {
  const headNodes = [];
  const fakeBody = {
    dataset: {},
    classList: {
      _set: new Set(),
      add: (c) => fakeBody.classList._set.add(c),
      remove: (c) => fakeBody.classList._set.delete(c),
      toggle: (c, f) => (f ? fakeBody.classList._set.add(c) : fakeBody.classList._set.delete(c)),
      contains: (c) => fakeBody.classList._set.has(c),
    },
    style: { setProperty() {}, removeProperty() {} },
  };
  ctx.document = {
    ...ctx.document,
    body: fakeBody,
    head: { appendChild: (n) => headNodes.push(n) },
    getElementById: (id) => headNodes.find((n) => n.id === id) || null,
    createElement: () => ({ id: "", textContent: "", style: {} }),
  };
  ctx.state.uiPresets = {
    customTheme: {
      enabled: true,
      baseScheme: "light",
      bg: "#f5f5f7",
      cardBg: "#ffffff",
      text: "#1d1d1f",
      accent: "#10b981",
      selfBg: "#fef08a",
      selfText: "#111827",
      codeBg: "#f1f5f9",
      codeText: "#1e293b",
    },
  };
  ctx.syncUiPresetsToDom();
  const ctStyle = headNodes.find((n) => n.id === "nsc-custom-theme-style");
  assert.ok(ctStyle);
  assert.ok(ctStyle.textContent.includes("--nsc-bubble-self-text: #111827;"));
  assert.ok(ctStyle.textContent.includes("--nsc-bubble-self-chip-bg: rgba(0, 0, 0, 0.08);"));
  assert.ok(ctStyle.textContent.includes("--nsc-accent-soft: rgba(16, 185, 129, 0.13);"));
});

test("resolveSafeVideoIframeUrl validates video host whitelist and rejects unsafe origins", () => {
  assert.equal(
    ctx.resolveSafeVideoIframeUrl("//player.bilibili.com/player.html?bvid=BV1xx"),
    "https://player.bilibili.com/player.html?bvid=BV1xx"
  );
  assert.equal(
    ctx.resolveSafeVideoIframeUrl("https://www.youtube-nocookie.com/embed/abc123"),
    "https://www.youtube-nocookie.com/embed/abc123"
  );
  assert.equal(ctx.resolveSafeVideoIframeUrl("https://evil.example.com/embed"), "");
  assert.equal(ctx.resolveSafeVideoIframeUrl("javascript:alert(1)"), "");
});

test("sanitizeNavIconHtml accepts clean SVG and rejects unsafe HTML/events", () => {
  const okSvg = `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8"/></svg>`;
  assert.ok(ctx.sanitizeNavIconHtml(okSvg).startsWith("<svg"));
  assert.equal(ctx.sanitizeNavIconHtml(`<img src=x onerror=alert(1)>`), "");
  assert.equal(ctx.sanitizeNavIconHtml(`<svg onload="alert(1)"><script>alert(1)</script></svg>`), "");
  assert.equal(ctx.sanitizeNavIconHtml(`<svg><a xlink:href="javascript:alert(1)"></a></svg>`), "");
});
