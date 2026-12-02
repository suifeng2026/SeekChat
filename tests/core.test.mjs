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
    atob,
    btoa,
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
  assert.ok(ctStyle.textContent.includes("--nsc-sel-bg: rgba(16, 185, 129, 0.24);"));
  assert.ok(ctStyle.textContent.includes("--nsc-sel-fg: #1d1d1f;"));
  assert.ok(ctStyle.textContent.includes("--nsc-sel-self-fg: #111827;"));
  assert.ok(ctStyle.textContent.includes("--nsc-sel-code-fg: #1e293b;"));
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
  // 绕过向量：引号后无空格属性、HTML5 命名实体、高危 SVG 子标签
  const noSpaceEvt = ctx.sanitizeNavIconHtml(`<svg id="x"onload="alert(1)"><path d="M0 0"onmouseover="alert(2)"/></svg>`);
  assert.equal(/on(?:load|mouseover)/i.test(noSpaceEvt), false);
  assert.equal(ctx.sanitizeNavIconHtml(`<svg><style>body{display:none}</style></svg>`), "");
  assert.equal(ctx.sanitizeNavIconHtml(`<svg><animate attributeName="href" values="javascript&colon;alert(1)"/></svg>`), "");
  assert.equal(ctx.sanitizeNavIconHtml(`<svg><set attributeName="xlink:href" to="javascript:alert(1)"/></svg>`), "");
  assert.equal(ctx.sanitizeNavIconHtml(`<svg><use href="javascript&colon;alert(1)"/></svg>`), "");
});

test("sanitizeExternalHttpUrl blocks // and /\\ pseudo-relative redirects", () => {
  const fnSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "08-profile-right.js"), "utf8");
  const match = fnSrc.match(/function sanitizeExternalHttpUrl\([\s\S]*?\n  \}/);
  assert.ok(match, "sanitizeExternalHttpUrl must exist in 08-profile-right.js");
  const localCtx = { URL, location: { origin: "https://www.nodeseek.com" } };
  vm.runInNewContext(match[0], localCtx);
  assert.equal(localCtx.sanitizeExternalHttpUrl("//evil.com", true), "");
  assert.equal(localCtx.sanitizeExternalHttpUrl("/\\evil.com", true), "");
  assert.equal(localCtx.sanitizeExternalHttpUrl("javascript:alert(1)", true), "");
  assert.equal(localCtx.sanitizeExternalHttpUrl("/post-123-1", true), "/post-123-1");
  assert.equal(localCtx.sanitizeExternalHttpUrl("https://https://example.com/a", true), "https://example.com/a");
});

test("hydrateSecureStorage migrates legacy localStorage keys to GM_setValue and removes plaintext", () => {
  const lsData = new Map([
    ["nsc_v7_seek_mail_key", "sk_test_123"],
    ["nsc_nodeimage_api_key", "ni_test_456"],
    ["nsc_v7_user_plugins", JSON.stringify([{ id: "p1", name: "t", code: "// ok" }])],
  ]);
  const gmData = new Map();
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, Error, Promise,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    GM_getValue: (k, d) => (gmData.has(k) ? gmData.get(k) : d),
    GM_setValue: (k, v) => { gmData.set(k, v); },
    localStorage: {
      getItem: (k) => (lsData.has(k) ? lsData.get(k) : null),
      setItem: (k, v) => lsData.set(k, String(v)),
      removeItem: (k) => lsData.delete(k),
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: ctx.document,
    LS: { ...ctx.LS, SEEK_MAIL_KEY: "nsc_v7_seek_mail_key" },
    CHANNELS: ctx.CHANNELS,
    state: { ...ctx.state, seekMailKey: "", userPlugins: [] },
  };
  sbox.window = sbox;
  const utilsSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "02-utils-api.js"), "utf8");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });
  sbox.hydrateSecureStorage();
  assert.equal(gmData.get("nsc_v7_seek_mail_key"), "sk_test_123");
  assert.equal(gmData.get("nsc_nodeimage_api_key"), "ni_test_456");
  assert.equal(lsData.has("nsc_v7_seek_mail_key"), false);
  assert.equal(lsData.has("nsc_nodeimage_api_key"), false);
  assert.equal(lsData.has("nsc_v7_user_plugins"), false);
});

test("extractPostMetaFromTempScript extracts rawMarkdown for OP and comments", () => {
  const payload = {
    postData: {
      markdown: "# 主题标题\n\n> [!TIP]\n> 原文保留",
      comments: [
        { floorIndex: 0, commentId: 10, upvoteCount: 2, likeCount: 3, dislikeCount: 0 },
        { floorIndex: 1, commentId: 11, upvoteCount: 1, likeCount: 0, dislikeCount: 0, markdown: "**加粗** 与 `代码`" },
      ],
    },
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const fakeDoc = {
    getElementById: (id) => (id === "temp-script" ? { textContent: b64 } : null),
  };
  const metaMap = ctx.extractPostMetaFromTempScript(fakeDoc);
  assert.equal(metaMap.get("0").rawMarkdown, "# 主题标题\n\n> [!TIP]\n> 原文保留");
  assert.equal(metaMap.get("1").rawMarkdown, "**加粗** 与 `代码`");
  assert.equal(metaMap.get("0").legs, 3);
});

test("parsePagesFromDoc detects ..N last page links and temp-script postPageCount", () => {
  const postChatSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "07-post-chat.js"), "utf8");
  const match = postChatSrc.match(/function parsePagesFromDoc\([\s\S]*?\n  \}/);
  assert.ok(match, "parsePagesFromDoc must exist in 07-post-chat.js");
  const localCtx = {
    Map,
    Number,
    String,
    Array,
    parseTempScriptConfig: ctx.parseTempScriptConfig,
  };
  vm.runInNewContext(match[0], localCtx);

  const mkEl = (text, href = "", isCur = false) => ({
    textContent: text,
    getAttribute: (k) => (k === "href" ? href : null),
    classList: { contains: (c) => isCur && c === "pager-cur" },
  });
  const fakeDoc = {
    querySelectorAll: () => [
      mkEl("1", "/post-999-1", true),
      mkEl("2", "/post-999-2"),
      mkEl("3", "/post-999-3"),
      mkEl("4", "/post-999-4"),
      mkEl("5", "/post-999-5"),
      mkEl("..9", "/post-999-9"),
    ],
    getElementById: () => null,
  };
  const pages = localCtx.parsePagesFromDoc(fakeDoc, "999");
  assert.equal(pages.length, 9);
  assert.equal(pages[8].num, 9);
  assert.equal(pages[8].href, "/post-999-9");

  const payload = { postData: { postPageCount: 12 } };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const fakeDocTemp = {
    querySelectorAll: () => [mkEl("1", "/post-888-1", true)],
    getElementById: (id) => (id === "temp-script" ? { textContent: b64 } : null),
  };
  const pagesFromTemp = localCtx.parsePagesFromDoc(fakeDocTemp, "888");
  assert.equal(pagesFromTemp.length, 12);
});
