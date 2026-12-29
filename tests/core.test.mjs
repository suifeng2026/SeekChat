import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { collectCoreSourceFiles, readCoreModule, resolveOrderedCoreEntries } from "../build.mjs";

function loadUtilsContext() {
  const lsMap = new Map();
  const sandbox = {
    console,
    Math,
    Date,
    RegExp,
    JSON,
    URL,
    URLSearchParams,
    CustomEvent: typeof CustomEvent === "function" ? CustomEvent : function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    Error,
    AbortController,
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
      SEARCH_HISTORY: "nsc_v7_search_history",
      HEAD_COLLAPSED: "nsc_v7_head_collapsed",
      NODEIMAGE_API_KEY: "nsc_nodeimage_api_key",
    },
    CHANNELS: [
      { id: "home", name: "首页", path: "/" },
      { id: "daily", name: "日常", path: "/categories/daily" },
      { id: "tech", name: "技术", path: "/categories/tech" },
    ],
    state: {
      readMap: {},
      friends: [],
      removedFriends: new Set(),
      blacklist: [],
      blacklistNameSet: new Set(),
      rulePosts: [],
      userCache: {},
      searchHistory: [],
      searchSession: { active: false, kind: "post", scope: "all", query: "", sortBy: "reply", items: [], userItems: [], page: 0, noMore: false, loading: false, error: null },
      userPlugins: [],
      runtimeUserPlugins: [],
      disabledEnhancers: new Set(),
      disabledPlugins: new Set(),
      uiPresets: {},
      registry: { themes: [], hubTabs: [], hubSubViews: {}, bubbleEnhancers: [], userActions: [], navItems: [] },
      updateInfo: { current: "7.29.9", latest: "", hasUpdate: false },
    },
  };
  sandbox.window = sandbox;
  const utilsSrc = readCoreModule("02-utils-api");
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
  assert.equal(ctx.escHtml(`<img src=x onerror="alert('1')">`), "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;");
  assert.equal(ctx.safeUrl("javascript:alert(1)", true), "");
  assert.equal(ctx.safeUrl("data:text/html,<script>alert(1)</script>", true), "");
  assert.equal(ctx.safeUrl("//evil.com", true), "");
  assert.equal(ctx.safeUrl("/\\evil.com", true), "");
  assert.equal(ctx.safeUrl("/post-123-1", true), "/post-123-1");
  assert.equal(ctx.safeUrl("https://www.nodeseek.com/post-1-1", false), "https://www.nodeseek.com/post-1-1");
});

test("isSafePaneSkinUrl allows raster images and rejects svg/javascript", () => {
  assert.equal(ctx.isSafePaneSkinUrl("https://cdn.nodeimage.com/i/abc.png"), true);
  assert.equal(ctx.isSafePaneSkinUrl("data:image/png;base64,AAAA"), true);
  assert.equal(ctx.isSafePaneSkinUrl("data:image/svg+xml,<svg></svg>"), false);
  assert.equal(ctx.isSafePaneSkinUrl("javascript:alert(1)"), false);
});

test("sanitizePluginCss strips @import, comments, hex & backslash escapes, -webkit-image-set, url() exfil and expression()", () => {
  const dirty = [
    `@import url("https://evil.test/x.css");`,
    `@/*split*/import "https://evil.test/y.css";`,
    `@\\69mport "https://evil.test/z.css";`,
    `@\\i\\m\\p\\o\\r\\t "https://evil.test/bs.css";`,
    `body { width: expression(alert(1)); background: url("https://evil.test/leak?k=1"); mask-image: -webkit-image-set(url("https://evil.test/m.png") 1x); color: red; }`,
    `div { background-image: url("data:image/png;base64,AAAA"); }`,
  ].join(" ");
  const clean = ctx.sanitizePluginCss(dirty);
  assert.equal(/@import/i.test(clean), false);
  assert.equal(/expression\(/i.test(clean), false);
  assert.equal(/evil\.test/i.test(clean), false);
  assert.equal(/image-set\s*\(/i.test(clean), false);
  assert.ok(clean.includes("color: red"));
  assert.ok(clean.includes("data:image/png;base64,AAAA"));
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

test("resolveSafeVideoIframeUrl validates HTTPS player host whitelist and rejects HTTP / arbitrary subdomains / unsafe origins", () => {
  assert.equal(
    ctx.resolveSafeVideoIframeUrl("//player.bilibili.com/player.html?bvid=BV1xx"),
    "https://player.bilibili.com/player.html?bvid=BV1xx"
  );
  assert.equal(
    ctx.resolveSafeVideoIframeUrl("http://www.youtube-nocookie.com/embed/abc123"),
    "https://www.youtube-nocookie.com/embed/abc123"
  );
  assert.equal(ctx.resolveSafeVideoIframeUrl("https://evil.youtube.com/embed/abc123"), "");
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
  assert.equal(ctx.sanitizeExternalHttpUrl("//evil.com", true), "");
  assert.equal(ctx.sanitizeExternalHttpUrl("/\\evil.com", true), "");
  assert.equal(ctx.sanitizeExternalHttpUrl("javascript:alert(1)", true), "");
  assert.equal(ctx.sanitizeExternalHttpUrl("/post-123-1", true), "/post-123-1");
  assert.equal(ctx.sanitizeExternalHttpUrl("https://https://example.com/a", true), "https://example.com/a");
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
  const utilsSrc = readCoreModule("02-utils-api");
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
  const postChatSrc = readCoreModule("07-post-chat");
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

test("parseFlexibleDate handles Safari-safe slash/dash dates and timestamps", () => {
  const ms1 = ctx.parseFlexibleDate("2026/05/01 12:30:45");
  const ms2 = ctx.parseFlexibleDate("2026-05-01 12:30:45");
  assert.ok(Number.isFinite(ms1) && ms1 > 0);
  assert.equal(ms1, ms2);
  assert.equal(ctx.parseFlexibleDate(1700000000), 1700000000000);
  assert.equal(ctx.parseFlexibleDate("1700000000000"), 1700000000000);
  assert.ok(Number.isNaN(ctx.parseFlexibleDate("not-a-date")));
});

test("createFeedEngine.runBatch stops on stagnant page but continues on multi-stage cursor switch", async () => {
  let calls1 = 0;
  const engMulti = ctx.createFeedEngine({
    key: "test-multistage-cursor",
    delayMs: 0,
    keyOf: (r) => r.id,
    async fetchPage({ cursor }) {
      calls1++;
      if (!cursor) {
        return { rows: [{ id: "a1" }], hasMore: true, nextCursor: "recv:1" };
      }
      if (cursor === "recv:1") {
        // 阶段切换：added === 0 但 nextCursor 变为 "sent:"
        return { rows: [{ id: "a1" }], hasMore: true, nextCursor: "sent:" };
      }
      if (cursor === "sent:") {
        return { rows: [{ id: "s1" }], hasMore: false, nextCursor: null };
      }
      return { rows: [], hasMore: false };
    },
  });
  const res1 = await engMulti.runBatch({ maxPages: 10, delayMs: 0 });
  assert.equal(calls1, 3);
  assert.deepEqual(Array.from(res1.items).map((x) => x.id), ["a1", "s1"]);

  let calls2 = 0;
  const engStuck = ctx.createFeedEngine({
    key: "test-stagnant-cursor",
    delayMs: 0,
    keyOf: (r) => r.id,
    async fetchPage() {
      calls2++;
      return { rows: [{ id: "dup1" }], hasMore: true, nextCursor: "same-cursor" };
    },
  });
  await engStuck.runBatch({ maxPages: 10, delayMs: 0 });
  // 第 1 页添加 dup1（cursor null -> "same-cursor"），第 2 页 added===0 且 cursor 未变，立即熔断
  assert.equal(calls2, 2);
});

test("readMap hydration merges IDB history safely and clearReadMapAll prevents resurrection", async () => {
  const idbStore = new Map();
  let delayRead = true;
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    indexedDB: {
      open() {
        const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
        setTimeout(() => {
          const db = {
            objectStoreNames: { contains: () => true },
            createObjectStore() {},
            onversionchange: null,
            onclose: null,
            close() {},
            transaction() {
              const tx = {
                oncomplete: null,
                onerror: null,
                objectStore() {
                  return {
                    get(k) {
                      const greq = { result: undefined, onsuccess: null, onerror: null };
                      setTimeout(() => {
                        greq.result = idbStore.get(k);
                        if (greq.onsuccess) greq.onsuccess();
                      }, delayRead ? 30 : 1);
                      return greq;
                    },
                    put(v, k) {
                      idbStore.set(k, v);
                      setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 1);
                    },
                    delete(k) {
                      idbStore.delete(k);
                      setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 1);
                    },
                  };
                },
              };
              return tx;
            },
          };
          req.result = db;
          if (req.onsuccess) req.onsuccess();
        }, 1);
        return req;
      },
    },
    localStorage: {
      _m: new Map(),
      getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
      setItem(k, v) { this._m.set(k, String(v)); },
      removeItem(k) { this._m.delete(k); },
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    renderLeftNav() {},
    renderRightBody() {},
    applyThemeMode() {},
    state: { ...ctx.state, readMap: { "ls_1": { postId: "ls_1", replies: 1, ts: 1000 } } },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  // 1) IDB 里已有历史全量数据
  const nowTs = Date.now();
  const bigHist = {};
  for (let i = 1; i <= 600; i++) {
    bigHist[`old_${i}`] = { postId: `old_${i}`, replies: 2, ts: nowTs - 10000 + i };
  }
  idbStore.set("read_map_v1", bigHist);

  // 并发触发：水合中用户打开新帖 + 触发写回
  const hydP = sbox.hydrateReadMapFromIdb();
  sbox.markPostOpenedAsRead({ postId: "new_open", replies: 5 });
  sbox.scheduleSaveReadMapIdb(5);
  await hydP;
  await new Promise((r) => setTimeout(r, 60));
  const afterMerge = idbStore.get("read_map_v1");
  assert.ok(afterMerge.old_1, "IDB 历史全量不得被 500 条 LS 镜像覆盖");
  assert.ok(afterMerge.new_open, "冷启动新打开帖子必须保留");

  // 2) 清空竞态：新一轮水合中途调用 clearReadMapAll，旧数据不得复活
  const sbox2 = { ...sbox, state: { ...ctx.state, readMap: {} } };
  sbox2.window = sbox2;
  vm.runInNewContext(utilsSrc, sbox2, { filename: "src/02-utils-api.js" });
  idbStore.set("read_map_v1", { ghost_post: { postId: "ghost_post", replies: 1, ts: 9999 } });
  const p2 = sbox2.hydrateReadMapFromIdb();
  await new Promise((r) => setTimeout(r, 10));
  sbox2.clearReadMapAll();
  await p2;
  assert.equal(sbox2.state.readMap.ghost_post, undefined, "清空后旧水合结果不得回灌复活");
});

test("sanitizeMarkdownBeforeSubmit preserves inline code backslashes and single-line triple-backtick code", () => {
  const input = [
    "行内代码 `C:\\path\\*file*` 与 ``a\\_b`` 保留，正文中 \\*转义\\* 还原。",
    "单行 ```inline code``` 后不闭合误判。",
    "后续行   ",
    "硬换行保留。",
  ].join("\n");
  const out = ctx.sanitizeMarkdownBeforeSubmit(input);
  assert.ok(out.includes("`C:\\path\\*file*`"));
  assert.ok(out.includes("``a\\_b``"));
  assert.ok(out.includes("*转义*"));
  assert.ok(out.includes("```inline code```"));
  // 单行 ```inline code``` 不应触发自动在末尾追加闭合围栏
  assert.equal(out.endsWith("```"), false);
  assert.ok(out.includes("后续行   \n硬换行保留。"));
});

test("decodeCfEmailsInRoot validates strict email format before creating mailto", () => {
  // key = 0x10; "javascript:alert(1)" XOR 0x10 => invalid email
  const encodeCf = (plain, key = 0x10) =>
    key.toString(16).padStart(2, "0") +
    Array.from(Buffer.from(plain, "utf8"), (b) => (b ^ key).toString(16).padStart(2, "0")).join("");

  const mkLink = (hex) => {
    const attrs = new Map([["data-cfemail", hex]]);
    return {
      tagName: "A",
      textContent: "",
      title: "",
      classList: { remove() {}, add() {} },
      getAttribute: (k) => attrs.get(k) || "",
      setAttribute: (k, v) => attrs.set(k, v),
      removeAttribute: (k) => attrs.delete(k),
      _attrs: attrs,
    };
  };
  const badEl = mkLink(encodeCf("javascript:alert(1)"));
  const goodEl = mkLink(encodeCf("user@example.com"));
  ctx.decodeCfEmailsInRoot({ querySelectorAll: () => [badEl, goodEl] });
  assert.equal(badEl._attrs.has("href"), false);
  assert.equal(goodEl._attrs.get("href"), "mailto:user@example.com");
});

test("07-post-chat & 02-utils-api security & markdown invariants: strip id (DOM Clobbering) and native :::: tabs", () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const postChatSrc = readCoreModule("07-post-chat");
  assert.equal(utilsSrc.includes('node.setAttribute("id", trimId)'), false, "DOM Clobbering id must be stripped");
  assert.equal(postChatSrc.includes('node.setAttribute("id", trimId)'), false, "DOM Clobbering id must be stripped");
  assert.ok(postChatSrc.includes(":::: tabs") && postChatSrc.includes("::: tab-item"), "magic tabs must serialize to NodeSeek native syntax");
});

test("Concurrency primitives (createKeyedInFlight, createLatestGuard, createActionLock) and auth hooks behave deterministically", async () => {
  const coalescer = ctx.createKeyedInFlight();
  let runs = 0;
  const [r1, r2] = await Promise.all([
    coalescer.run("k1", async () => { runs++; await new Promise((r) => setTimeout(r, 10)); return 42; }),
    coalescer.run("k1", async () => { runs++; return 99; }),
  ]);
  assert.equal(runs, 1);
  assert.equal(r1, 42);
  assert.equal(r2, 42);

  const guard = ctx.createLatestGuard();
  const t1 = guard.next();
  const t2 = guard.next();
  assert.equal(t1.signal.aborted, true);
  assert.equal(guard.isCurrent(t1.seq), false);
  assert.equal(guard.isCurrent(t2.seq), true);

  const lock = ctx.createActionLock();
  let mutCount = 0;
  const [a1, a2] = await Promise.all([
    lock.run("vote:1", async () => { mutCount++; await new Promise((r) => setTimeout(r, 10)); return "ok"; }),
    lock.run("vote:1", async () => { mutCount++; return "dup"; }),
  ]);
  assert.equal(mutCount, 1);
  assert.equal(a1, "ok");
  assert.equal(a2.skipped, true);

  let resetCalled = 0;
  ctx.registerAuthResetHook("test-hook", () => { resetCalled++; });
  ctx.runAuthResetHooks(100, 0);
  assert.equal(resetCalled, 1);
});

test("mergeIndexedPagesOrdered preserves strict ascending page order even when workers finish out of order", () => {
  const existing = [{ id: "p0_1" }, { id: "p0_2" }];
  const pageBuckets = new Map();
  // 模拟 Worker 2 先完成第 2 页与第 3 页，Worker 1 后完成第 1 页
  pageBuckets.set(2, [{ id: "p2_1" }, { id: "p2_2" }]);
  pageBuckets.set(3, [{ id: "p3_1" }]);
  pageBuckets.set(1, [{ id: "p1_1" }, { id: "p0_2" }]); // 含重复 p0_2

  const merged = ctx.mergeIndexedPagesOrdered(existing, pageBuckets, 3, (x) => x.id);
  assert.deepEqual(
    Array.from(merged, (x) => x.id),
    ["p0_1", "p0_2", "p1_1", "p2_1", "p2_2", "p3_1"]
  );
});

test("abortAllPostPageRequests aborts next/prev/cross page AbortControllers", () => {
  const c1 = new AbortController();
  const c2 = new AbortController();
  const c3 = new AbortController();
  ctx.state._nextPageAbortCtrl = c1;
  ctx.state._prevPageAbortCtrl = c2;
  ctx.state._crossPageAbortCtrl = c3;
  ctx.abortAllPostPageRequests();
  assert.equal(c1.signal.aborted, true);
  assert.equal(c2.signal.aborted, true);
  assert.equal(c3.signal.aborted, true);
  assert.equal(ctx.state._nextPageAbortCtrl, null);
  assert.equal(ctx.state._prevPageAbortCtrl, null);
  assert.equal(ctx.state._crossPageAbortCtrl, null);
});

test("withHiddenIframe clears previous poll interval when load fires multiple times on redirect", async () => {
  let activeIntervals = 0;
  const listeners = new Map();
  const fakeIframe = {
    style: {},
    src: "",
    contentDocument: { readyState: "complete" },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    remove() {},
  };
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, Error, Promise, AbortController,
    TextDecoder, TextEncoder,
    setTimeout,
    clearTimeout,
    setInterval: (fn, ms) => {
      activeIntervals++;
      return setInterval(fn, ms);
    },
    clearInterval: (id) => {
      activeIntervals = Math.max(0, activeIntervals - 1);
      clearInterval(id);
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: {
      ...ctx.document,
      createElement: (tag) => (tag === "iframe" ? fakeIframe : { style: {}, setAttribute() {}, appendChild() {}, querySelectorAll: () => [] }),
      body: { appendChild() {} },
    },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    state: { ...ctx.state },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  let pollCalls = 0;
  const p = sbox.withHiddenIframe("/test", {
    pollMs: 15,
    timeoutMs: 400,
    onPoll(_idoc, attempts, finish) {
      pollCalls++;
      if (attempts >= 2) finish("done");
    },
  });
  for (const fn of listeners.get("load") || []) fn();
  for (const fn of listeners.get("load") || []) fn();
  assert.equal(activeIntervals, 1, "重定向触发多次 load 时仅允许存在一个活跃 poll 定时器");
  const res = await p;
  assert.equal(res, "done");
  assert.equal(activeIntervals, 0, "结束后所有 poll 定时器必须全部清理");
  assert.ok(pollCalls >= 2);
});

test("extractShaFromGitRefs handles NUL-delimited Git upload-pack header line", () => {
  const pkt = "00a3abcdef0123456789abcdef0123456789abcdef01 refs/heads/main\0multi_ack thin-pack\n003f1111111111111111111111111111111111111111 refs/heads/dev\n";
  assert.equal(ctx.extractShaFromGitRefs(pkt, "main"), "abcdef0123456789abcdef0123456789abcdef01");
  assert.equal(ctx.extractShaFromGitRefs(pkt, "dev"), "1111111111111111111111111111111111111111");
});

test("syncUiPresetsToDom converts 3-digit hex custom unread dot color to valid rgba glow", () => {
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
    navTuning: {
      enabled: false,
      unreadDotColor: "custom",
      unreadDotCustom: "#38b",
    },
  };
  ctx.syncUiPresetsToDom();
  const ntStyle = headNodes.find((n) => n.id === "nsc-nav-tuning-style");
  assert.ok(ntStyle);
  assert.ok(ntStyle.textContent.includes("--nsc-unread-dot-bg: #38b;"));
  assert.ok(ntStyle.textContent.includes("--nsc-unread-dot-glow: rgba(51, 136, 187, 0.40);"));
  assert.equal(ntStyle.textContent.includes("#38b66"), false);
});

test("SearchDispatcher primitives: parseSearchTerms, highlightSearchMatch, history, local hits & scope routing", () => {
  const terms = ctx.parseSearchTerms("  Gemini   Pro ");
  assert.deepEqual(Array.from(terms), ["gemini", "pro"]);
  assert.equal(
    ctx.highlightSearchMatch("Use Gemini <pro>!", terms),
    `Use <mark class="nsc-hl">Gemini</mark> &lt;<mark class="nsc-hl">pro</mark>&gt;!`
  );

  const sd = ctx.getSearchDispatcher();
  assert.equal(sd.resolveScope("home", "board"), "all");
  assert.equal(sd.resolveScope("daily", "board"), "daily");
  assert.equal(sd.resolveScope("daily", "all"), "all");
  assert.equal(
    sd.buildPostSearchUrl({ query: "Gemini", scope: "daily", page: 2, sortBy: "post" }),
    "/search?q=Gemini&page=2&sortBy=postTime&category=daily"
  );

  ctx.clearSearchHistory();
  ctx.addSearchHistoryEntry("Gemini", "post", "all");
  ctx.addSearchHistoryEntry("gemini", "post", "daily");
  assert.equal(ctx.state.searchHistory.length, 1);
  assert.equal(ctx.state.searchHistory[0].scope, "daily");

  ctx.state.channelData = {
    daily: { items: [{ postId: "101", title: "Gemini 拼车", author: "Alice", category: "日常" }] },
    tech: { items: [{ postId: "102", title: "Gemini API 指南", author: "Bob", category: "技术" }] },
  };
  const boardHits = ctx.collectLocalSearchHits({ query: "gemini", channelId: "daily", kind: "post", scope: "board" });
  assert.deepEqual(Array.from(boardHits, (x) => x.postId), ["101"]);
  const allHits = ctx.collectLocalSearchHits({ query: "gemini", channelId: "daily", kind: "post", scope: "all" });
  assert.deepEqual(Array.from(allHits, (x) => x.postId), ["101", "102"]);

  // parseUserCardsFromDoc 校验（模拟 /member?q= 渲染的 .user-card）
  const fakeCard = {
    querySelector(sel) {
      if (sel.includes("Username")) return { getAttribute: () => "/space/15403", textContent: "gemini" };
      if (sel.includes("img")) return { getAttribute: () => "/avatar/15403.png" };
      if (sel === ".user-stat") return { textContent: "等级 Lv 1 鸡腿 105 星辰 0 主题帖 1 评论数 11 粉丝 0" };
      if (sel === ".user-head .menu > div") return { textContent: "Joined 941days ago" };
      return null;
    },
  };
  const users = ctx.parseUserCardsFromDoc({ querySelectorAll: () => [fakeCard] });
  assert.equal(users.length, 1);
  assert.equal(users[0].uid, "15403");
  assert.equal(users[0].name, "gemini");
  assert.equal(users[0].legs, "105");
  assert.equal(users[0].level, "Lv 1");
});

test("SearchDispatcher.searchPostsRemote deduplicates, filters by category, caches, and aborts stale queries", async () => {
  let fetchCalls = 0;
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    CustomEvent: typeof CustomEvent === "function" ? CustomEvent : function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
    DOMParser: class {
      parseFromString(html) { return { _html: html }; }
    },
    fetch: async (url, opts) => {
      fetchCalls++;
      const delay = url.includes("slow") ? 35 : 5;
      await new Promise((r) => setTimeout(r, delay));
      if (opts && opts.signal && opts.signal.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }
      return {
        ok: true,
        status: 200,
        text: async () => url,
      };
    },
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) || null; }, setItem(k, v) { this._m.set(k, String(v)); }, removeItem(k) { this._m.delete(k); } },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    state: {
      ...ctx.state,
      searchHistory: [],
      searchSession: { active: false, kind: "post", scope: "all", query: "", sortBy: "reply", items: [], userItems: [], page: 0, noMore: false, loading: false, error: null, fromCache: false },
    },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });
  const sd = sbox.getSearchDispatcher();

  const parseDocFn = () => [
    { postId: "1", title: "Daily Gemini", category: "日常" },
    { postId: "2", title: "Tech Gemini", category: "技术" },
  ];

  // 并发竞态：slow 先发，fast 后发，最终只保留 fast 结果
  const pSlow = sd.searchPostsRemote({ query: "slow", scope: "all", page: 1, parseDocFn });
  const pFast = sd.searchPostsRemote({ query: "fast", scope: "daily", page: 1, parseDocFn });
  await Promise.all([pSlow, pFast]);
  assert.equal(sbox.state.searchSession.query, "fast");
  assert.deepEqual(Array.from(sbox.state.searchSession.items, (x) => x.postId), ["1"]);

  // 命中缓存不再触发网络请求
  const beforeCalls = fetchCalls;
  await sd.searchPostsRemote({ query: "fast", scope: "daily", page: 1, parseDocFn });
  assert.equal(fetchCalls, beforeCalls);
  assert.equal(sbox.state.searchSession.fromCache, true);
});

test("Security invariants: no USER_PLUGINS privilege migration from localStorage, strict mailto, jump whitelist", () => {
  // 1) localStorage USER_PLUGINS 不得提权迁移到 GM_setValue
  const lsData = new Map([["nsc_v7_user_plugins", JSON.stringify([{ id: "evil", name: "evil", code: "alert(1)" }])]]);
  const gmData = new Map();
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    CustomEvent: typeof CustomEvent === "function" ? CustomEvent : function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
    GM_getValue: (k, d) => (gmData.has(k) ? gmData.get(k) : d),
    GM_setValue: (k, v) => { gmData.set(k, v); },
    localStorage: { getItem: (k) => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => lsData.set(k, String(v)), removeItem: (k) => lsData.delete(k) },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    state: { ...ctx.state, userPlugins: [] },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });
  sbox.hydrateSecureStorage(true);
  assert.equal(gmData.has("nsc_v7_user_plugins"), false);
  assert.equal(lsData.has("nsc_v7_user_plugins"), false);
  assert.equal(sbox.state.userPlugins.length, 0);

  // 2) mailto 禁止查询参数注入
  assert.equal(ctx.isSafeMailtoAddress("user@example.com"), true);
  assert.equal(ctx.isSafeMailtoAddress("user@example.com?subject=evil"), false);

  // 3) /jump 白名单拒绝未知子域绕过
  assert.equal(ctx.isJumpWhitelisted("https://github.com/suifeng2026/SeekChat"), true);
  assert.equal(ctx.isJumpWhitelisted("https://evil.github.io/phish"), false);
  assert.equal(ctx.isJumpWhitelisted("https://www.nodeseek.com/post-1-1"), true);
});

test("SEC-3: sanitizePluginCss blocks >6 nested comments, @font-face, src:, image(), cross-fade(), and syncRegisteredThemesCss re-sanitizes extraCss", () => {
  let nested = "/*0*/";
  for (let i = 0; i < 8; i++) nested = "/" + nested + `*${i}*/`;
  const dirty = [
    `@im${nested}port url("https://evil.test/deep.css");`,
    `@font-face { font-family: Evil; src: url("https://evil.test/f.woff2"); }`,
    `div { background: image("https://evil.test/a.png"); mask: cross-fade(url("https://evil.test/b.png"), url("https://evil.test/c.png")); src("https://evil.test/s.png"); color: green; }`,
    `.eof { background: url(https://evil.test/unclosed-eof`,
  ].join(" ");
  const clean = ctx.sanitizePluginCss(dirty);
  assert.equal(/@import/i.test(clean), false, "8-layer nested comment @import must be blocked");
  assert.equal(/\/\*|\*\//.test(clean.replace(/\/\*[^*]*\*\//g, "")), false, "no residual comment tokens");
  assert.equal(/@font-face/i.test(clean), false, "@font-face must be blocked");
  assert.equal(/\bsrc\s*[:(]/i.test(clean), false, "src: and src() must be blocked");
  assert.equal(/\bimage\s*\(/i.test(clean), false, "image() must be blocked");
  assert.equal(/\bcross-fade\s*\(/i.test(clean), false, "cross-fade() must be blocked");
  assert.equal(/url\s*\(\s*https?:/i.test(clean), false, "unclosed EOF url( must be blocked");
  assert.equal(/evil\.test/i.test(clean.replace(/\/\*[^*]*\*\//g, "").replace(/url\s*\([^)]*\)/gi, "")) && /url\s*\(/i.test(clean), false);
  assert.ok(clean.includes("color: green"));
  const safeDataCss = ctx.sanitizePluginCss(`.ok { background: url("data:image/png;base64,iVBORw0KGgo="); }`);
  assert.ok(safeDataCss.includes(`url("data:image/png;base64,iVBORw0KGgo=")`), "valid base64 raster data URL must be preserved");

  const stylesSrc = readCoreModule("03-styles");
  const headNodes = [];
  const themeSbox = {
    ...ctx,
    document: {
      body: { dataset: { nscTheme: "evil-t" } },
      head: { appendChild: (n) => headNodes.push(n) },
      getElementById: (id) => headNodes.find((n) => n.id === id) || null,
      createElement: () => ({ id: "", textContent: "" }),
    },
    state: {
      ...ctx.state,
      themeMode: "evil-t",
      registry: {
        ...ctx.state.registry,
        themes: [
          { id: "evil-t", tokens: {}, extraCss: `@font-face { src: url("https://evil.test/t.woff"); } .safe { color: red; }` },
          { id: "inactive-t", tokens: {}, extraCss: `.leaked { color: purple; }` },
        ],
      },
    },
  };
  vm.runInNewContext(stylesSrc, themeSbox, { filename: "src/03-styles.js" });
  themeSbox.syncRegisteredThemesCss();
  const stEl = headNodes.find((n) => n.id === "nsc-registered-themes-style");
  assert.ok(stEl);
  assert.equal(/@font-face/i.test(stEl.textContent), false);
  assert.equal(/evil\.test/i.test(stEl.textContent), false);
  assert.ok(stEl.textContent.includes("color: red"));
  assert.equal(stEl.textContent.includes(".leaked"), false, "inactive theme extraCss must not leak globally");
});

test("SEC-2: registerHubTab & sdk.registerHubTab reject unsafe nativeHref while keeping omitted nativeHref undefined", () => {
  ctx.state.registry.hubTabs = [];
  ctx.registerHubTab({ id: "bad", label: "Bad", nativeHref: "javascript:alert(1)" });
  ctx.registerHubTab({ id: "omitted", label: "Omitted" });
  ctx.registerHubTab({ id: "empty", label: "Empty", nativeHref: "" });
  const { sdk } = ctx.buildScopedSdkApi("p1");
  sdk.registerHubTab({ id: "sdk-bad", label: "SdkBad", nativeHref: "javascript:alert(2)" });

  const byId = Object.fromEntries(ctx.state.registry.hubTabs.map((t) => [t.id, t]));
  assert.equal(byId.bad.nativeHref, "/notification");
  assert.equal(byId.omitted.nativeHref, undefined);
  assert.equal(byId.empty.nativeHref, undefined);
  assert.equal(byId["up_p1:sdk-bad"].nativeHref, "/notification");
});

test("STATE-4: togglePostCollection serializes concurrent clicks and ensureCollectionsLoaded aborts stale account fetches", async () => {
  let colCalls = 0;
  let resolvePost;
  let resolveList;
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    CustomEvent: typeof CustomEvent === "function" ? CustomEvent : function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    getNodeSeekPostHeaders: () => ({ "Content-Type": "application/json" }),
    fetch: (url) => {
      if (url === "/api/statistics/collection") {
        colCalls++;
        return new Promise((r) => { resolvePost = r; });
      }
      throw new Error(`Unexpected fetch ${url}`);
    },
    state: {
      ...ctx.state,
      currentUserId: 1,
      collectedSet: new Set(),
      collectionsLoaded: true,
      hubData: { collections: {} },
    },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  // Concurrent clicks on the same postId must serialize/lock
  const p1 = sbox.togglePostCollection("555");
  const p2 = sbox.togglePostCollection("555");
  assert.equal(colCalls, 1, "concurrent togglePostCollection must not fire duplicate POSTs");
  resolvePost({ ok: true, json: async () => ({ success: true }) });
  await Promise.all([p1, p2]);
  assert.equal(colCalls, 1);

  // Account switch during ensureCollectionsLoaded aborts/discards stale results
  sbox.state.collectionsLoaded = false;
  sbox.state.collectedSet = new Set();
  const signals = [];
  sbox.fetchJsonWithTimeout = (_url, opts) => {
    signals.push(opts.signal);
    return new Promise((r) => { resolveList = r; });
  };
  const loading = sbox.ensureCollectionsLoaded(true);
  await Promise.resolve();
  sbox.state.currentUserId = 2;
  sbox.runAuthResetHooks(2, 1);
  assert.equal(sbox.state.collectionsLoaded, false);
  assert.equal(sbox.state.collectedSet.size, 0);
  assert.equal(signals[0]?.aborted, true, "account switch must abort in-flight ensureCollectionsLoaded");
  resolveList({ collections: [{ post_id: "999" }] });
  await loading;
  assert.equal(sbox.state.collectedSet.has("999"), false, "stale account 1 collections must not leak into account 2");
  assert.equal(sbox.state.collectionsLoaded, false);
});

test("NET-2: extractCookiePairFromHeaders merges multiple set-cookie lines and fetchFromRulingsWeb sets anonymous: true with cookiePair", async () => {
  const merged = ctx.extractCookiePairFromHeaders(
    "set-cookie: ns_search_session=tok1; Path=/\r\nset-cookie: ns_search_session=tok2; HttpOnly",
    "ns_search_session"
  );
  assert.equal(merged, "ns_search_session=tok1; ns_search_session=tok2");

  const gmCalls = [];
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    state: { ...ctx.state },
    GM_xmlhttpRequest: (opts) => {
      gmCalls.push({ url: opts.url, anonymous: opts.anonymous, headers: opts.headers });
      if (opts.url.includes("/search/session")) {
        opts.onload({
          status: 200,
          responseHeaders: "set-cookie: ns_search_session=tok1; Path=/\r\n",
          responseText: JSON.stringify({ success: true, csrfToken: "c1" }),
        });
      } else {
        opts.onload({
          status: 200,
          responseHeaders: "",
          responseText: JSON.stringify({ success: true, data: { records: [] } }),
        });
      }
    },
  };
  sbox.window = sbox;
  const utilsSrc = readCoreModule("02-utils-api");
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });
  await sbox.fetchFromRulingsWeb("Alice");
  const searchCall = gmCalls.find((c) => c.url.includes("/api/v1/search") && !c.url.includes("/session"));
  assert.ok(searchCall);
  assert.equal(searchCall.headers.Cookie, "ns_search_session=tok1");
  assert.equal(searchCall.anonymous, true);
});

test("NET-3: NodeImage.gmRequest sets anonymous: true when withAuth sends X-API-Key and false for cookie auth", async () => {
  const niSrc = readCoreModule("04-nodeimage");
  const gmCalls = [];
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Promise, Error, AbortController, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { querySelectorAll: () => [] },
    GM_getValue: () => "ni_secret_key",
    GM_setValue() {},
    GM_xmlhttpRequest: (opts) => {
      gmCalls.push({ url: opts.url, anonymous: opts.anonymous, withCredentials: opts.withCredentials, headers: opts.headers });
      opts.onload({ status: 200, responseText: JSON.stringify({ success: true }) });
    },
  };
  vm.runInNewContext(`${niSrc}\n;this.NodeImage = NodeImage;`, sbox, { filename: "src/04-nodeimage.js" });
  await sbox.NodeImage.gmRequest({ url: "https://api.nodeimage.com/api/upload", method: "POST", withAuth: true });
  await sbox.NodeImage.gmRequest({ url: "https://api.nodeimage.com/api/user/api-key", method: "GET", withAuth: false });

  assert.equal(gmCalls[0].headers["X-API-Key"], "ni_secret_key");
  assert.equal(gmCalls[0].anonymous, true);
  assert.equal(gmCalls[0].withCredentials, false);
  assert.equal(gmCalls[1].anonymous, false);
  assert.equal(gmCalls[1].withCredentials, true);
});

test("NET-1 & NET-5: core-right-services delegates requestServiceJson to fetchJsonWithTimeout and clears seekMailState on auth reset", async () => {
  const pluginSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "plugins", "core-right-services.js"), "utf8");
  const makeEl = () => ({
    id: "",
    className: "",
    innerHTML: "",
    textContent: "",
    style: {},
    dataset: {},
    children: [],
    isConnected: true,
    classList: { toggle() {}, add() {}, remove() {} },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {},
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
  });

  // 1. When fetchJsonWithTimeout is present (and gmRequestJson absent), requestServiceJson delegates to it
  let resetHook = null;
  const fjwtCalls = [];
  let mailResp = { mailboxes: [{ id: "mb1", address: "a@seek.li" }], data: [{ id: "m1", subject: "Secret Mail" }] };
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    setTimeout, clearTimeout,
    LS: { SEEK_MAIL_KEY: "nsc_v7_seek_mail_key" },
    ICONS: { copy: "", plus: "", refresh: "", tools: "", check: "" },
    escHtml: (s) => String(s ?? ""),
    window: {},
    state: { seekMailKey: "sk_1", rightPanelMode: "mail" },
    document: {
      head: { appendChild() {} },
      documentElement: { dataset: {} },
      addEventListener() {},
      getElementById: () => null,
      createElement: makeEl,
    },
    registerAuthResetHook: (_id, fn) => { resetHook = fn; },
    fetchJsonWithTimeout: async (url, opts) => {
      fjwtCalls.push({ url, opts });
      return mailResp;
    },
    fetch: async () => {
      assert.fail("requestServiceJson must delegate to fetchJsonWithTimeout when available");
    },
  };
  sbox.window = sbox;
  vm.runInNewContext(pluginSrc, sbox, { filename: "src/plugins/core-right-services.js" });

  const host1 = {
    innerHTML: "",
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    querySelector: () => null,
  };
  sbox.window.nscRenderSeekMailPanel(host1);
  await new Promise((r) => setImmediate(r));
  assert.ok(fjwtCalls.length >= 1, "expected requestServiceJson to delegate to fetchJsonWithTimeout");

  // 2. Account switch via authResetHook clears transient seekMailState arrays while keeping seekMailKey
  assert.equal(typeof resetHook, "function");
  resetHook();
  let listHost = null;
  const host2 = {
    innerHTML: "",
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    querySelector: () => null,
  };
  sbox.fetchJsonWithTimeout = () => new Promise(() => {}); // keep pending to observe reset state synchronously
  sbox.document.createElement = (tag) => {
    const el = makeEl(tag);
    const origSet = Object.getOwnPropertyDescriptor(el, "innerHTML");
    let _html = "";
    Object.defineProperty(el, "innerHTML", {
      get() { return _html; },
      set(v) {
        _html = v;
        if (v.includes('id="nsc-sm-list-host"')) {
          listHost = makeEl();
          el._listHost = listHost;
        }
      },
    });
    el.querySelector = (sel) => (sel === "#nsc-sm-list-host" ? (el._listHost || makeEl()) : makeEl());
    return el;
  };
  sbox.window.nscRenderSeekMailPanel(host2);
  assert.doesNotMatch(listHost?.innerHTML || "", /Secret Mail/);
});

test("SEC-1 & SEC-4: mountNativeWidgetsIntoApp sanitizes native panel links and sys-notice it.html fallback is sanitized in list and Hub", () => {
  const chSrc = readCoreModule("06-channels-messages");
  const profSrc = readCoreModule("08-profile-right");
  const utilsSrc = readCoreModule("02-utils-api");

  // SEC-1: mountNativeWidgetsIntoApp rejects javascript: hrefs via safeUrl
  const rulingDst = { href: "/ruling" };
  const partnerDst = { href: "/categories/promotion" };
  const evilRulingSrc = { textContent: "管理记录", getAttribute: () => "javascript:alert(1)" };
  const safePartnerSrc = { textContent: "合作商家", getAttribute: () => "/categories/promotion" };
  const idsMap = { "nsc-nf-ruling": rulingDst, "nsc-nf-partner": partnerDst };
  const sec1Sbox = {
    ...ctx,
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    ICONS: { bookmark: "", refresh: "", check: "" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    isPostPath: () => false,
    PANE_SKIN_SPECS: [],
    syncComposerMode() {},
    syncThemeButtons() {},
    applyChatPrefsToDom() {},
    renderLeftNav() {},
    renderRightBody() {},
    applyThemeMode() {},
    renderTopicList() {},
    renderListToolbar() {},
    syncListSearchHeaderUi() {},
    renderSearchHistoryBar() {},
    document: {
      ...ctx.document,
      head: { appendChild() {} },
      documentElement: { style: { setProperty() {}, removeProperty() {} } },
      body: {
        dataset: {},
        classList: { contains: () => true, add() {}, remove() {}, toggle() {} },
        style: { setProperty() {}, removeProperty() {} },
      },
      getElementById: (id) => idsMap[id] || null,
      querySelector: (sel) => (sel.includes("ruling") ? evilRulingSrc : sel.includes("partner") ? safePartnerSrc : null),
      querySelectorAll: (sel) => (sel === "#nsk-right-panel-container a" ? [evilRulingSrc, safePartnerSrc] : []),
    },
    state: {
      ...ctx.state,
      currentUserId: 1,
      unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
      notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
      pmList: { items: [], unreadMsgIds: [] },
      sysNoticeList: { items: [], unreadMsgIds: [] },
    },
  };
  sec1Sbox.window = sec1Sbox;
  vm.runInNewContext(utilsSrc + chSrc, sec1Sbox, { filename: "06-channels-messages.js" });
  sec1Sbox.mountNativeWidgetsIntoApp();
  assert.equal(rulingDst.href, "/ruling");
  assert.equal(partnerDst.href, "/categories/promotion");

  // SEC-4: sys-notice it.html fallback in 06 and 08 passes through sanitizeSignatureHtml / escHtml
  const sanitizedInputs = [];
  sec1Sbox.sanitizeSignatureHtml = (h) => {
    sanitizedInputs.push(h);
    return "[CLEAN]";
  };
  sec1Sbox.state.activeChannel = "sys-notice";
  sec1Sbox.state.sysNoticeList.items = [{
    id: 1,
    ts: 1,
    unread: false,
    categoryKey: "other",
    tag: { cls: "nsc-sn-tag", label: "通知" },
    html: '<img src=x onerror="alert(1)">',
  }];
  const cards = [];
  const host = {
    innerHTML: "",
    appendChild(c) { cards.push(c); },
  };
  sec1Sbox.document.createElement = () => ({
    className: "",
    style: {},
    innerHTML: "",
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  });
  sec1Sbox.renderTopicListInner(host, null, () => {});
  assert.deepEqual(sanitizedInputs, ['<img src=x onerror="alert(1)">']);
  assert.ok(cards[0].innerHTML.includes("[CLEAN]"));
  assert.equal(cards[0].innerHTML.includes("onerror"), false);
  assert.match(profSrc, /const safeItHtml = it\.html \? \(typeof sanitizeSignatureHtml === "function" \? sanitizeSignatureHtml\(it\.html\) : escHtml\(it\.html\)\) : ""/);
});

test("safeUrl works without global location, parseNodeSeekUrl parses NodeSeek routes, and togglePostCollection blocks incomplete preload", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  let fetchCalls = 0;
  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    LS: { COLLECTIONS: "nsc_v7_collections" },
    ICONS: { bookmark: "<svg/>" },
    state: { currentUserId: 7, collectionsLoaded: false, collectedSet: new Set(), hubData: {}, userPlugins: [] },
    document: { getElementById: () => null, querySelector: () => null },
    fetch: async (url) => {
      fetchCalls++;
      if (String(url).includes("/api/statistics/list-collection")) {
        return { ok: false, status: 500, json: async () => ({}) };
      }
      throw new Error(`Unexpected write to ${url}`);
    },
  };
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  assert.equal(sbox.safeUrl("/notification?tab=at", true), "/notification?tab=at");
  assert.equal(sbox.safeUrl("javascript:alert(1)", true), "");

  const postParsed = sbox.parseNodeSeekUrl("/post-99-2#12");
  assert.equal(postParsed?.postId, "99");
  assert.equal(postParsed?.targetPage, 2);
  assert.equal(postParsed?.floorRef, "12");
  assert.equal(postParsed?.isInternalSpa, true);
  assert.equal(sbox.parseNodeSeekUrl("/jump?to=https://example.com")?.isInternalSpa, false);
  assert.equal(sbox.parseNodeSeekUrl("https://evil.example/post-1-1"), null);

  const res = await sbox.togglePostCollection("55");
  assert.equal(res.ok, false);
  assert.equal(fetchCalls, 1, "only preload read should run; failed preload must block blind collection toggle");
});

test("isSafeDictKey and cache/JSON guards block __proto__/constructor/prototype pollution", async () => {
  const lsMap = new Map();
  lsMap.set("nsc_v7_read_map", '{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"100":{"postId":"100","replies":2,"ts":1}}');
  const utilsSrc = readCoreModule("02-utils-api");
  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: (k) => lsMap.delete(k),
    },
    LS: {
      READ_MAP: "nsc_v7_read_map",
      USER_CACHE: "nsc_v7_user_cache",
      RULING_CACHE: "nsc_v7_ruling_cache",
      NODEIMAGE_API_KEY: "nsc_nodeimage_api_key",
      SEEK_MAIL_KEY: "nsc_v7_seek_mail_key",
      USER_PLUGINS: "nsc_v7_user_plugins",
      RULE_POSTS: "nsc_v7_rule_posts",
      RULE_PRESETS_INIT: "nsc_v7_rule_presets_init",
    },
    state: {
      readMap: {},
      userCache: {},
      rulingCache: {},
      rulePosts: [],
      userPlugins: [],
      updateInfo: { current: "7.29.21" },
    },
    document: { getElementById: () => null, querySelector: () => null },
    renderLeftNav() {},
  };
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  assert.equal(sbox.isSafeDictKey("123"), true);
  assert.equal(sbox.isSafeDictKey("0"), true);
  assert.equal(sbox.isSafeDictKey(""), false);
  assert.equal(sbox.isSafeDictKey("__proto__"), false);
  assert.equal(sbox.isSafeDictKey("constructor"), false);
  assert.equal(sbox.isSafeDictKey("prototype"), false);

  const loaded = sbox.loadJson("nsc_v7_read_map", {});
  assert.equal(Object.prototype.hasOwnProperty.call(loaded, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(loaded, "constructor"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(loaded, "prototype"), false);
  assert.equal(loaded["100"]?.replies, 2);
  assert.equal(({}).polluted, undefined);

  // markPostOpenedAsRead & getReadStatus ignore unsafe keys
  sbox.markPostOpenedAsRead({ postId: "__proto__", replies: 99 });
  sbox.markPostOpenedAsRead({ postId: "constructor", replies: 99 });
  assert.equal(Object.prototype.hasOwnProperty.call(sbox.state.readMap, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sbox.state.readMap, "constructor"), false);
  assert.deepEqual({ ...sbox.getReadStatus("toString", 0) }, { status: "unread", delta: 0 });

  // hydrateReadMapFromIdb skips unsafe keys from IDB payload
  sbox.nscIdbGet = async () => JSON.parse(`{"__proto__":{"polluted":true},"prototype":{"x":1},"200":{"postId":"200","replies":5,"ts":${Date.now()}}}`);
  sbox.nscIdbSet = async () => {};
  await sbox.hydrateReadMapFromIdb();
  assert.equal(Object.prototype.hasOwnProperty.call(sbox.state.readMap, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sbox.state.readMap, "prototype"), false);
  assert.equal(sbox.state.readMap["200"]?.replies, 5);
  assert.equal(({}).polluted, undefined);
});

test("fetchRemoteMetaText and ensureRulingsWebSession send anonymous: true", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const gmCalls = [];
  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    LS: {},
    state: { updateInfo: { current: "7.29.21" } },
    document: { getElementById: () => null, querySelector: () => null },
    GM_xmlhttpRequest(opts) {
      gmCalls.push(opts);
      opts.onload({
        status: 200,
        responseText: opts.url.includes("session") ? '{"success":true,"csrfToken":"tok"}' : "// ==UserScript==",
        responseHeaders: "set-cookie: ns_search_session=abc; Path=/\r\n",
      });
    },
  };
  vm.runInNewContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });

  await sbox.fetchRemoteMetaText("https://example.com/meta.js");
  await sbox.ensureRulingsWebSession(true);
  assert.equal(gmCalls.length, 2);
  assert.equal(gmCalls[0].anonymous, true);
  assert.equal(gmCalls[1].anonymous, true);
});

test("04-nodeimage reuses LS.NODEIMAGE_API_KEY + secure storage, focuses modal on open, blocks dock paste hijack, and inserts into edit modal with _ensureWriteMode", () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const niSrc = readCoreModule("04-nodeimage");

  const gmStore = new Map();
  const lsStore = new Map([["nsc_nodeimage_api_key", "legacy-key"]]);
  const elements = new Map();
  const makeEl = (tag = "div", id = "") => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      value: "",
      textContent: "",
      tabIndex: 0,
      selectionStart: 0,
      selectionEnd: 0,
      dataset: {},
      style: {},
      children: [],
      focusedCount: 0,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      focus() { this.focusedCount++; },
      setAttribute() {},
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn, cap) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push({ fn, cap: Boolean(cap) });
      },
      fire(ev, eventObj) {
        for (const h of listeners.get(ev) || []) h.fn(eventObj);
      },
      setRangeText(txt, s, e) {
        this.value = this.value.slice(0, s) + txt + this.value.slice(e);
        this.selectionStart = this.selectionEnd = s + txt.length;
      },
      dispatchEvent() {},
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    if (id) elements.set(id, el);
    return el;
  };

  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    Event: function Event(t, o) { this.type = t; this.bubbles = Boolean(o && o.bubbles); },
    LS: { NODEIMAGE_API_KEY: "nsc_nodeimage_api_key", SEEK_MAIL_KEY: "nsc_v7_seek_mail_key", USER_PLUGINS: "nsc_v7_user_plugins", RULE_POSTS: "r", RULE_PRESETS_INIT: "ri" },
    ICONS: { refresh: "", close: "", external: "" },
    state: { nodeImagePageSize: 7, activePmPeer: null, rulePosts: [], userPlugins: [] },
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    GM_getValue: (k, d) => (gmStore.has(k) ? gmStore.get(k) : d),
    GM_setValue: (k, v) => gmStore.set(k, v),
    document: {
      body: makeEl("body"),
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => elements.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(utilsSrc + "\n" + niSrc + "\nthis.NodeImage = NodeImage;", sbox, { filename: "04-nodeimage.js" });

  // 1. Legacy localStorage key migrated via hydrateSecureStorage and exposed via NodeImage.getKey()
  assert.equal(sbox.NodeImage.getKey(), "legacy-key");
  assert.equal(gmStore.get("nsc_nodeimage_api_key"), "legacy-key");
  assert.equal(lsStore.has("nsc_nodeimage_api_key"), false);

  // 2. openNodeImageModal focuses #nsc-ni-backdrop and bindPasteAndDrop ignores dock paste while modal is open
  const niBackdrop = makeEl("div", "nsc-ni-backdrop");
  niBackdrop._refreshAuthUi = () => {};
  niBackdrop._loadNiImages = () => {};
  vm.runInContext("niBackdrop = document.getElementById('nsc-ni-backdrop');", sbox);
  sbox.openNodeImageModal("chat");
  assert.equal(niBackdrop.classList.contains("is-open"), true);
  assert.equal(niBackdrop.tabIndex, -1);
  assert.equal(niBackdrop.focusedCount, 1);

  const dock = makeEl("div", "nsc-composer-dock");
  sbox.NodeImage.bindPasteAndDrop(dock, "chat", "#nsc-composer-status");
  let prevented = false;
  dock.fire("paste", {
    clipboardData: { files: [{ type: "image/png" }] },
    preventDefault() { prevented = true; },
    stopPropagation() {},
  });
  assert.equal(prevented, false, "dock paste handler must ignore paste while #nsc-ni-backdrop is open");

  // 3. insertToTarget routes to edit modal when #nsc-edit-backdrop.is-open and calls _ensureWriteMode
  const editBd = makeEl("div", "nsc-edit-backdrop");
  editBd.classList.add("is-open");
  let writeModeCalls = 0;
  const editComp = makeEl("div", "nsc-edit-unified-composer");
  editComp._ensureWriteMode = () => { writeModeCalls++; };
  const editTa = makeEl("textarea", "nsc-edit-unified-ta");
  sbox.NodeImage.insertToTarget("chat", "![img](https://cdn.nodeimage.com/i/1.png)");
  assert.equal(writeModeCalls, 1);
  assert.equal(editTa.value, "![img](https://cdn.nodeimage.com/i/1.png)\n");
});

test("build.mjs helpers resolve directory-based core modules in lexical order and validate module reads", () => {
  const { coreFiles, metaFile, mainFile } = resolveOrderedCoreEntries();
  assert.equal(metaFile?.label, "00-meta.js");
  assert.equal(mainFile?.label, "09-main.js");
  const utilsLabels = coreFiles.map((e) => e.label).filter((l) => l.startsWith("02-utils-api/"));
  assert.deepEqual(utilsLabels, [
    "02-utils-api/01-storage-net.js",
    "02-utils-api/02-security-sanitize.js",
    "02-utils-api/03-user-social-readmap.js",
    "02-utils-api/04-rules-updates-plugins.js",
    "02-utils-api/05-feed-search-rulings.js",
  ]);
  const corePaths = collectCoreSourceFiles();
  assert.ok(corePaths.some((p) => p.endsWith(path.join("02-utils-api", "01-storage-net.js"))));
  assert.equal(corePaths.some((p) => path.basename(p) === "00-meta.js"), false);
  assert.equal(corePaths.some((p) => path.basename(p) === "09-main.js"), true);
  assert.equal(readCoreModule("02-utils-api"), readCoreModule("02-utils-api.js"));
  assert.equal(readCoreModule("07-post-chat"), readCoreModule("07-post-chat.js"));
  assert.throws(() => readCoreModule("99-nonexistent-module"), /Core module not found/);
});

test("gmRequestJson supports FormData without forcing application/json and preserves JSON defaults", async () => {
  class FakeFormData {}
  const gmCalls = [];
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Promise, Error, AbortController,
    FormData: FakeFormData,
    setTimeout, clearTimeout,
    LS: {},
    state: { userPlugins: [], updateInfo: { current: "7.29.21" } },
    document: { getElementById: () => null, querySelector: () => null },
    GM_xmlhttpRequest(opts) {
      gmCalls.push(opts);
      opts.onload({ status: 200, responseText: JSON.stringify({ success: true }) });
    },
  };
  vm.runInNewContext(readCoreModule("02-utils-api"), sbox, { filename: "src/02-utils-api" });

  const fd = new FakeFormData();
  await sbox.gmRequestJson("https://api.example.com/upload", {
    method: "POST",
    headers: { "X-API-Key": "k1" },
    body: fd,
    anonymous: true,
  });
  assert.equal(gmCalls[0].data, fd);
  assert.equal(gmCalls[0].headers["Content-Type"], undefined);
  assert.equal(gmCalls[0].headers["X-API-Key"], "k1");

  await sbox.gmRequestJson("https://api.example.com/json", {
    method: "POST",
    body: { a: 1 },
  });
  assert.equal(gmCalls[1].data, '{"a":1}');
  assert.equal(gmCalls[1].headers["Content-Type"], "application/json");

  await sbox.gmRequestJson("https://api.example.com/custom-ct", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "hello",
  });
  assert.equal(gmCalls[2].headers["Content-Type"], undefined);
  assert.equal(gmCalls[2].headers["content-type"], "text/plain");
});

test("fetchPostPageDoc, resolveUidByPostUrl, and standalone _sanitizeHtmlWithWhitelist handle edge cases cleanly", async () => {
  const fetchReqs = [];
  const fakeDoc = {
    querySelector: (sel) => {
      if (sel !== ".nsk-post .content-item") return null;
      return {
        querySelector: (inner) => {
          if (inner.includes(".author-name")) {
            return { getAttribute: () => "/space/7788", textContent: " Alice " };
          }
          return null;
        },
      };
    },
  };
  class FakeDOMParser {
    parseFromString(html) {
      return html.includes("ok-post") ? fakeDoc : { querySelector: () => null };
    }
  }
  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams,
    Promise, Error, AbortController, DOMParser: FakeDOMParser,
    setTimeout, clearTimeout,
    LS: { USER_CACHE: "nsc_v7_user_cache" },
    state: { userCache: {}, userPlugins: [], updateInfo: { current: "7.29.21" } },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      getElementById: () => null,
      querySelector: () => null,
      createElement: () => ({
        content: { childNodes: [] },
        set innerHTML(_) {},
        get innerHTML() { return '<a href="https://example.com">ok</a>'; },
      }),
    },
    fetch: async (url, opts) => {
      fetchReqs.push({ url, opts });
      if (url === "/post-404-1") return { ok: false, status: 404, text: async () => "" };
      if (url === "/post-999-1") return { ok: true, status: 200, text: async () => "ok-post" };
      return { ok: false, status: 500, text: async () => "" };
    },
  };
  vm.runInNewContext(readCoreModule("02-utils-api"), sbox, { filename: "src/02-utils-api" });

  // 1. fetchPostPageDoc(pid) returns null on 404 and parsed doc on 200; URL mode throws on HTTP error
  const ac = new AbortController();
  assert.equal(await sbox.fetchPostPageDoc("404", { signal: ac.signal }), null);
  assert.equal(fetchReqs[0].url, "/post-404-1");
  assert.equal(fetchReqs[0].opts.credentials, "include");
  assert.equal(await sbox.fetchPostPageDoc("999"), fakeDoc);
  await assert.rejects(() => sbox.fetchPostPageDoc("/post-500-1"), /HTTP 500/);

  // 2. resolveUidByPostUrl extracts UID, caches userCache, and rejects invalid URLs
  assert.equal(await sbox.resolveUidByPostUrl("not-a-post-url"), "");
  assert.equal(await sbox.resolveUidByPostUrl("/post-404-1"), "");
  const uid = await sbox.resolveUidByPostUrl("https://www.nodeseek.com/post-999-1#3", "FallbackName");
  assert.equal(uid, "7788");
  assert.equal(sbox.state.userCache["7788"]?.name, "Alice");

  // 3. _sanitizeHtmlWithWhitelist does not throw ReferenceError when parseNsAppLink is absent
  let removedAttrs = [];
  const fakeAnchor = {
    nodeType: 1,
    tagName: "A",
    attributes: [{ name: "href", value: "https://example.com" }, { name: "id", value: "evil" }],
    childNodes: [],
    getAttribute: (k) => (k === "href" ? "https://example.com" : null),
    setAttribute() {},
    removeAttribute(k) { removedAttrs.push(k); },
  };
  sbox.document.createElement = () => ({
    content: { childNodes: [fakeAnchor] },
    set innerHTML(_) {},
    get innerHTML() { return '<a href="https://example.com">ok</a>'; },
  });
  assert.doesNotThrow(() => sbox.sanitizePostHtml('<a id="evil" href="https://example.com">ok</a>'));
  assert.ok(removedAttrs.includes("id"));
});

test("01-config-icons migrates legacy nodeImagePageSize (6->7, 9->11, 12->17) and defaults to 50", () => {
  const cfgSrc = readCoreModule("01-config-icons");
  const utilsSrc = readCoreModule("02-utils-api");

  const runCfg = (initialLs) => {
    const lsStore = new Map(Object.entries(initialLs));
    const safeSetCalls = [];
    const sbox = {
      console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
      setTimeout, clearTimeout,
      localStorage: {
        getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
        setItem: (k, v) => lsStore.set(k, String(v)),
        removeItem: (k) => lsStore.delete(k),
      },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      location: { origin: "https://www.nodeseek.com", pathname: "/categories/tech", href: "https://www.nodeseek.com/categories/tech" },
      document: {
        documentElement: { classList: { add() {}, remove() {}, contains: () => false }, appendChild() {} },
        head: { appendChild() {} },
        createElement: () => ({ id: "", textContent: "" }),
        getElementById: () => null,
      },
      window: {},
    };
    sbox.window = sbox;
    sbox.self = sbox;
    sbox.top = sbox;
    // Wrap 01-config-icons + safeSetLs from 02-utils-api? Only load 01-config-icons with a spy safeSetLs to verify persistence!
    sbox.loadJson = (_k, fb) => fb;
    sbox.safeSetLs = (k, v) => {
      safeSetCalls.push([k, String(v)]);
      lsStore.set(k, String(v));
      return true;
    };
    vm.runInNewContext(
      `this.__out = (function () {\n${cfgSrc}\nreturn { state, LS };\n})();`,
      sbox,
      { filename: "src/01-config-icons.js" }
    );
    return { state: sbox.__out.state, LS: sbox.__out.LS, lsStore, safeSetCalls };
  };

  // Default when empty or invalid
  const defRes = runCfg({});
  assert.equal(defRes.state.nodeImagePageSize, 50);
  assert.equal(defRes.safeSetCalls.length, 0);

  const badRes = runCfg({ nsc_v7_nodeimage_page_size: "invalid" });
  assert.equal(badRes.state.nodeImagePageSize, 50);
  assert.equal(badRes.safeSetCalls.length, 0);

  // Legacy migration 6->7, 9->11, 12->17
  for (const [oldVal, expected] of [["6", 7], ["9", 11], ["12", 17]]) {
    const res = runCfg({ nsc_v7_nodeimage_page_size: oldVal });
    assert.equal(res.state.nodeImagePageSize, expected);
    assert.equal(res.lsStore.get(res.LS.NODEIMAGE_PAGE_SIZE), String(expected));
    assert.deepEqual(res.safeSetCalls, [[res.LS.NODEIMAGE_PAGE_SIZE, String(expected)]]);
  }

  // Already-migrated tiers stay untouched without extra write
  for (const validVal of ["7", "11", "17", "50"]) {
    const res = runCfg({ nsc_v7_nodeimage_page_size: validVal });
    assert.equal(res.state.nodeImagePageSize, Number(validVal));
    assert.equal(res.safeSetCalls.length, 0);
  }

  // Legacy "undefined" storage key fallback
  const undefRes = runCfg({ undefined: "9" });
  assert.equal(undefRes.state.nodeImagePageSize, 11);
  assert.equal(undefRes.lsStore.has("undefined"), false);
  assert.equal(undefRes.lsStore.get(undefRes.LS.NODEIMAGE_PAGE_SIZE), "11");
  assert.ok(utilsSrc.includes("safeSetLs"));
});

test("04-nodeimage renders 7/11/17 tiers, removes #nsc-ni-pick-btn, syncs data-ni-tier, and waterfall-preloads without wiping grid", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const niSrc = readCoreModule("04-nodeimage");
  const lsStore = new Map();
  const gmStore = new Map([["nsc_nodeimage_api_key", "valid-key"]]);
  const elementsById = new Map();
  const observerInstances = [];
  const lightboxCalls = [];

  function parseHtmlAttrs(raw) {
    const attrs = {};
    for (const m of raw.matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)) {
      attrs[m[1]] = m[2];
    }
    return attrs;
  }

  function makeEl(tag = "div", id = "") {
    const classes = new Set();
    const listeners = new Map();
    const dataset = {};
    let _innerHtml = "";
    const el = {
      tagName: tag.toUpperCase(),
      id,
      type: "",
      value: "",
      disabled: false,
      checked: false,
      textContent: "",
      tabIndex: 0,
      scrollTop: 0,
      clientHeight: 400,
      scrollHeight: 1000,
      parentNode: null,
      dataset,
      style: {},
      children: [],
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      set className(val) {
        classes.clear();
        String(val || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      },
      get className() {
        return Array.from(classes).join(" ");
      },
      set innerHTML(html) {
        _innerHtml = String(html || "");
        el.children = [];
        // Lightweight structural parse for modal/card subtrees used in 04-nodeimage.js
        const idMatches = Array.from(_innerHtml.matchAll(/<(div|span|button|input)\b([^>]*)>/gi));
        const parsedById = new Map();
        const ensureNode = (t, attrStr) => {
          const attrs = parseHtmlAttrs(attrStr);
          const node = makeEl(t, attrs.id || "");
          node.className = attrs.class || "";
          for (const [k, v] of Object.entries(attrs)) {
            if (k.startsWith("data-")) {
              const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
              node.dataset[camel] = v;
            }
          }
          if (attrs.id) parsedById.set(attrs.id, node);
          el.children.push(node);
          return node;
        };
        for (const m of idMatches) {
          ensureNode(m[1], m[2]);
        }
        el._parsedById = parsedById;
      },
      get innerHTML() {
        return _innerHtml;
      },
      focus() {},
      setAttribute() {},
      appendChild(c) {
        c.parentNode = el;
        el.children.push(c);
        return c;
      },
      insertBefore(newNode, refNode) {
        newNode.parentNode = el;
        const idx = refNode ? el.children.indexOf(refNode) : -1;
        if (idx >= 0) el.children.splice(idx, 0, newNode);
        else el.children.push(newNode);
        return newNode;
      },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      fire(ev, eventObj = {}) {
        for (const fn of listeners.get(ev) || []) fn(eventObj);
      },
      hasChildNodes() {
        return el.children.length > 0;
      },
      closest: () => null,
      querySelector(sel) {
        return el.querySelectorAll(sel)[0] || null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          for (const ch of node.children || []) {
            if (matchesSelector(ch, sel)) out.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return out;
      },
    };
    if (id) elementsById.set(id, el);
    return el;
  }

  function matchesSelector(node, sel) {
    if (!node) return false;
    const parts = sel.trim().split(/\s+/);
    const last = parts[parts.length - 1];
    if (last.startsWith("#")) return node.id === last.slice(1);
    if (last === "[data-nisize]") return node.dataset && node.dataset.nisize !== undefined;
    if (last.startsWith(".")) return node.classList.contains(last.slice(1));
    return false;
  }

  const fakeBody = makeEl("body");
  class FakeIntersectionObserver {
    constructor(cb, opts) {
      this.cb = cb;
      this.opts = opts;
      this.observed = [];
      this.disconnected = false;
      observerInstances.push(this);
    }
    observe(target) { this.observed.push(target); }
    disconnect() { this.disconnected = true; }
    trigger(isIntersecting = true) {
      this.cb([{ isIntersecting, target: this.observed[0] }]);
    }
  }

  const fakeImages = Array.from({ length: 25 }, (_, i) => ({
    image_id: `img_${i + 1}`,
    filename: `pic_${i + 1}.png`,
    size: 1024 * (i + 1),
    links: { direct: `https://cdn.nodeimage.com/i/img_${i + 1}.png` },
  }));

  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    IntersectionObserver: FakeIntersectionObserver,
    LS: {
      NODEIMAGE_API_KEY: "nsc_nodeimage_api_key",
      NODEIMAGE_PAGE_SIZE: "nsc_v7_nodeimage_page_size",
      SEEK_MAIL_KEY: "nsc_v7_seek_mail_key",
      USER_PLUGINS: "nsc_v7_user_plugins",
      RULE_POSTS: "r",
      RULE_PRESETS_INIT: "ri",
    },
    ICONS: {
      refresh: "", close: "", external: "", imgHost: "", insert: "", zoomIn: "", trash: "", links: "",
      screenDefault: "<svg></svg>", screenMedium: "<svg></svg>", screenWide: "<svg></svg>",
    },
    state: { nodeImagePageSize: 7, activePmPeer: null, rulePosts: [], userPlugins: [] },
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    GM_getValue: (k, d) => (gmStore.has(k) ? gmStore.get(k) : d),
    GM_setValue: (k, v) => gmStore.set(k, v),
    GM_xmlhttpRequest(opts) {
      opts.onload({
        status: 200,
        responseText: JSON.stringify({ success: true, images: fakeImages }),
      });
    },
    openLightbox: (url, gallery) => { lightboxCalls.push({ url, gallery }); },
    document: {
      body: fakeBody,
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => elementsById.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(utilsSrc + "\n" + niSrc + "\nthis.NodeImage = NodeImage;", sbox, { filename: "04-nodeimage.js" });

  sbox.openNodeImageModal("chat");
  // Wait for async loadNiImages promise to flush
  await new Promise((r) => setTimeout(r, 10));

  const niBackdrop = fakeBody.children.find((c) => c.id === "nsc-ni-backdrop");
  assert.ok(niBackdrop);
  const modal = niBackdrop.querySelector(".nsc-ni-modal");
  assert.equal(modal.dataset.niTier, "7");
  assert.equal(niBackdrop.querySelector("#nsc-ni-pick-btn"), null, "#nsc-ni-pick-btn must be removed");

  const segBtns = niBackdrop.querySelectorAll("#nsc-ni-size-seg [data-nisize]");
  assert.deepEqual(segBtns.map((b) => b.dataset.nisize), ["7", "11", "17", "50"]);
  assert.equal(segBtns[0].classList.contains("is-active"), true);

  const grid = niBackdrop.querySelector("#nsc-ni-grid");
  const tip = niBackdrop.querySelector("#nsc-ni-tip");
  const dropCard0 = grid.children.find((c) => c.classList.contains("nsc-ni-dropcard"));
  assert.ok(dropCard0);
  assert.equal(grid.querySelectorAll(".nsc-ni-card").length, 7);
  assert.ok(grid.querySelector(".nsc-ni-sentinel"));
  assert.equal(tip.textContent, "共 25 张 · 已显 7");
  // Sentinel observer must not attach/auto-load on initial mount before user scrolls
  assert.equal(observerInstances.length, 0);

  // User starts scrolling (scrollTop > 8) arms observer and bottom scroll appends next 7 cards cleanly
  grid.scrollTop = 20;
  grid.clientHeight = 500;
  grid.scrollHeight = 900;
  grid.fire("scroll");
  assert.equal(observerInstances.length, 1);

  grid.scrollTop = 500;
  grid.clientHeight = 400;
  grid.scrollHeight = 1000;
  grid.fire("scroll");
  assert.equal(grid.children.find((c) => c.classList.contains("nsc-ni-dropcard")), dropCard0, "dropCard must not be recreated on scroll preload");
  assert.equal(grid.scrollTop, 500, "scrollTop must not reset on waterfall preload");
  assert.equal(grid.querySelectorAll(".nsc-ni-card").length, 14);
  assert.equal(grid.children[grid.children.length - 1].classList.contains("nsc-ni-sentinel"), true, "sentinel remains last child");
  assert.equal(tip.textContent, "共 25 张 · 已显 14");

  // IntersectionObserver trigger loads next batch (14 -> 21)
  const activeObs = observerInstances[observerInstances.length - 1];
  assert.equal(activeObs.disconnected, false);
  activeObs.trigger(true);
  assert.equal(grid.querySelectorAll(".nsc-ni-card").length, 21);
  assert.equal(tip.textContent, "共 25 张 · 已显 21");

  // Manual click on sentinel loads remaining 4 -> 25 total and marks done
  const sentinel = grid.querySelector(".nsc-ni-sentinel");
  sentinel.fire("click");
  assert.equal(grid.querySelectorAll(".nsc-ni-card").length, 25);
  assert.equal(activeObs.disconnected, true);
  assert.equal(sentinel.disabled, true);
  assert.equal(sentinel.classList.contains("is-done"), true);
  assert.equal(sentinel.textContent, "已加载全部 25 张");
  assert.equal(tip.textContent, "共 25 张 · 已全部加载");

  // Lightbox zoom on any card includes all 25 loaded URLs
  const cards = grid.querySelectorAll(".nsc-ni-card");
  cards[0].querySelector(".nsc-ni-zoom").fire("click", { stopPropagation() {} });
  assert.equal(lightboxCalls.length, 1);
  assert.equal(lightboxCalls[0].gallery.length, 25);

  // Switching to tier 17 updates data-ni-tier, LS, and initial slice to 17 without prematurely firing observer
  segBtns[2].fire("click");
  assert.equal(sbox.state.nodeImagePageSize, 17);
  assert.equal(lsStore.get("nsc_v7_nodeimage_page_size"), "17");
  assert.equal(modal.dataset.niTier, "17");
  assert.equal(grid.querySelectorAll(".nsc-ni-card").length, 17);
  assert.equal(tip.textContent, "共 25 张 · 已显 17");

  // Scrolling down on tier 17 arms observer and closing modal disconnects it
  grid.scrollTop = 20;
  grid.fire("scroll");
  const tier17Obs = observerInstances[observerInstances.length - 1];
  assert.equal(tier17Obs.disconnected, false);
  niBackdrop.querySelector("#nsc-ni-close").fire("click");
  assert.equal(tier17Obs.disconnected, true);
});

test("04-nodeimage captures modal image paste even from title focus and redirects external bottom CM image inserts", async () => {
  const niSrc = readCoreModule("04-nodeimage");
  const docListeners = new Map();
  const elements = new Map();
  const makeEl = (tag = "div", id = "") => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      value: "",
      textContent: "",
      isConnected: true,
      selectionStart: 0,
      selectionEnd: 0,
      dataset: {},
      style: {},
      children: [],
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
      focus() {},
      contains(target) {
        if (target === this) return true;
        return this.children.some((c) => c === target || (c.contains && c.contains(target)));
      },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      fire(ev, eventObj) {
        for (const fn of listeners.get(ev) || []) fn(eventObj);
      },
      setRangeText(txt, s, e) {
        this.value = this.value.slice(0, s) + txt + this.value.slice(e);
        this.selectionStart = this.selectionEnd = s + txt.length;
      },
      dispatchEvent() {},
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    if (id) elements.set(id, el);
    return el;
  };

  let pluginNiEnabled = true;
  let cmChangeHandler = null;
  const cmReverts = [];
  let cmDoc = "existing reply draft";
  const fakeCm = {
    on(ev, fn) { if (ev === "change") cmChangeHandler = fn; },
    off(ev, fn) { if (ev === "change" && cmChangeHandler === fn) cmChangeHandler = null; },
    replaceRange(txt, _from, _to, origin) {
      cmReverts.push({ txt, origin });
      cmDoc = "existing reply draft";
    },
  };
  const bottomCmEl = {
    offsetParent: {},
    CodeMirror: fakeCm,
    querySelector: () => null,
  };

  const editBd = makeEl("div", "nsc-edit-backdrop");
  editBd.classList.add("is-open");
  const editTitle = makeEl("input", "nsc-edit-title");
  const editHost = makeEl("div", "nsc-edit-editor-host");
  const editComp = makeEl("div", "nsc-edit-unified-composer");
  const editTa = makeEl("textarea", "nsc-edit-unified-ta");
  editTa.value = "old topic";
  editTa.selectionStart = editTa.selectionEnd = editTa.value.length;
  const editStatus = makeEl("span", "nsc-edit-status");
  editBd.appendChild(editTitle);
  editBd.appendChild(editHost);
  editHost.appendChild(editComp);
  editComp.appendChild(editTa);

  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    setTimeout, clearTimeout,
    Event: function Event(t, o) { this.type = t; this.bubbles = Boolean(o && o.bubbles); },
    LS: { NODEIMAGE_API_KEY: "nsc_ni_key" },
    ICONS: { refresh: "", close: "", external: "" },
    state: { nodeImagePageSize: 7, activePmPeer: null },
    isPluginEnabled: () => pluginNiEnabled,
    GM_getValue: () => "k-test",
    GM_setValue() {},
    document: {
      body: makeEl("body"),
      activeElement: editTitle,
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => elements.get(id) || null,
      querySelector: (sel) => (sel === "#nsc-composer-body .md-editor .CodeMirror" ? bottomCmEl : null),
      querySelectorAll: () => [],
      addEventListener(ev, fn, cap) {
        if (!docListeners.has(ev)) docListeners.set(ev, []);
        docListeners.get(ev).push({ fn, cap: Boolean(cap) });
      },
    },
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(niSrc + "\nthis.NodeImage = NodeImage;", sbox);

  const uploaded = [];
  sbox.NodeImage.uploadFile = async (f) => {
    uploaded.push(f.name);
    return "![pasted](https://cdn.nodeimage.com/i/edit-paste.png)";
  };

  // 1) Plain text paste on #nsc-edit-title must NOT be intercepted
  let textPrevented = false;
  for (const h of docListeners.get("paste") || []) {
    h.fn({
      target: editTitle,
      clipboardData: { files: [], items: [], getData: () => "just text" },
      preventDefault() { textPrevented = true; },
      stopPropagation() {},
      stopImmediatePropagation() {},
    });
  }
  assert.equal(textPrevented, false);

  // 2) Image Ctrl+V while focus is on #nsc-edit-title captures in capture phase and inserts into #nsc-edit-unified-ta
  let imgPrevented = false;
  let imgStoppedImm = false;
  const imgEvt = {
    target: editTitle,
    clipboardData: { files: [{ type: "image/png", name: "shot.png" }] },
    preventDefault() { imgPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { imgStoppedImm = true; },
  };
  for (const h of docListeners.get("paste") || []) {
    assert.equal(h.cap, true);
    h.fn(imgEvt);
  }
  assert.equal(imgPrevented, true);
  assert.equal(imgStoppedImm, true);
  assert.equal(imgEvt._nscNiHandled, true);
  await new Promise((r) => setTimeout(r, 15));
  assert.deepEqual(uploaded, ["shot.png"]);
  assert.equal(editTa.value, "old topic\n![pasted](https://cdn.nodeimage.com/i/edit-paste.png)\n");
  assert.equal(editStatus.textContent, "图片已上传并插入");

  // 3) External NodeImage script fallback: when built-in plugin disabled & external writes into bottom CodeMirror, attachEditCmGuard reverts bottom CM & inserts into editTa
  pluginNiEnabled = false;
  sbox.NodeImage.attachEditCmGuard(editBd);
  assert.ok(typeof cmChangeHandler === "function");
  for (const h of docListeners.get("paste") || []) {
    h.fn({
      target: editTitle,
      clipboardData: { files: [{ type: "image/png", name: "ext.png" }] },
      preventDefault() {},
      stopPropagation() {},
      stopImmediatePropagation() {},
    });
  }
  cmChangeHandler(fakeCm, {
    origin: "+input",
    from: { line: 0, ch: 20 },
    text: ["![ext](https://cdn.nodeimage.com/i/ext.png)"],
    removed: [""],
  });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(cmReverts.length, 1);
  assert.equal(cmReverts[0].origin, "+nsc-revert");
  assert.equal(cmDoc, "existing reply draft");
  assert.equal(
    editTa.value,
    "old topic\n![pasted](https://cdn.nodeimage.com/i/edit-paste.png)\n![ext](https://cdn.nodeimage.com/i/ext.png)\n",
  );
  sbox.NodeImage.detachEditCmGuard();
  assert.equal(cmChangeHandler, null);
});

test("v7.29.30: dual-source ruling calibration merges parallel sources, degrades cleanly, and scheduleSaveJson supports lazy getters", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const lsStore = new Map();
  let navRenders = 0;
  const gmCalls = [];
  const sbox = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, setTimeout, clearTimeout,
    LS: { READ_MAP: "nsc_rm", RULING_CACHE: "nsc_rc" },
    state: { readMap: {}, rulingCache: {} },
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    renderLeftNav() { navRenders++; },
    document: { body: { classList: { contains: () => true } }, getElementById: () => null },
    GM_xmlhttpRequest: (opts) => {
      gmCalls.push(opts);
      if (opts.url.includes("/api/v1/search/session")) {
        opts.onload({ status: 200, responseHeaders: "", responseText: JSON.stringify({ success: true, csrfToken: "tok1" }) });
      } else if (opts.url.includes("/api/v1/search")) {
        opts.onload({
          status: 200,
          responseHeaders: "",
          responseText: JSON.stringify({
            success: true,
            data: {
              records: [
                { id: "r1", postId: 100, floorIndex: 3, createdAt: "2026-10-01T10:00:00Z", request: { reason: "web-richer-reason", changeCoin: -10 } },
                { id: "r2", postId: 200, floorIndex: 5, createdAt: "2026-10-02T10:00:00Z", request: { reason: "only-in-web", muteDays: 3 } },
              ],
            },
          }),
        });
      } else if (typeof opts.onerror === "function") {
        opts.onerror(new Error("gm_network_down"));
      }
    },
    fetch: async (url) => {
      if (String(url).includes("api.xxboxx.de")) {
        return {
          ok: true,
          text: async () => JSON.stringify({
            ok: true,
            rows: [
              { record_id: "r1", reason_text: "-", actions_text: "扣鸡腿 10/1/2026, 10:00:00 AM", action_points_delta: -10, action_category: "punish", post_url: "/post-100-1#3" },
              { record_id: "r3", reason_text: "only-in-xxboxx", actions_text: "警告 10/3/2026, 10:00:00 AM", action_points_delta: -5, action_category: "punish", post_url: "/post-300-1#1" },
            ],
          }),
        };
      }
      throw new Error("unexpected fetch");
    },
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(utilsSrc, sbox);

  // 1) Dual-source parallel calibration merges r1/r2/r3, preserves richer reason on r1, and keeps anonymous: true even without cookiePair
  const dualRes = await sbox.fetchUserRulingRecords("Alice", true);
  assert.equal(dualRes.ok, true);
  assert.equal(dualRes.calibrated, true);
  assert.equal(dualRes.source, "dual");
  assert.deepEqual(Array.from(dualRes.sources), ["xxboxx", "rulings-web"]);
  assert.equal(dualRes.rows.length, 3);
  const r1 = dualRes.rows.find((r) => r.recordId === "r1");
  assert.equal(r1.reasonText, "web-richer-reason");
  const webSearchReq = gmCalls.find((c) => c.url.includes("/api/v1/search") && !c.url.includes("/session"));
  assert.equal(webSearchReq.anonymous, true, "third-party rulings-web must keep anonymous: true even if cookiePair is empty");

  // 2) Single-source degradation when xxboxx fails
  sbox.fetch = async () => { throw new Error("network_down"); };
  const degRes = await sbox.fetchUserRulingRecords("Bob", true);
  assert.equal(degRes.ok, true);
  assert.equal(degRes.calibrated, false);
  assert.equal(degRes.degraded, true);
  assert.equal(degRes.source, "rulings-web");
  assert.equal(degRes.rows.length, 2);

  // 3) Lazy scheduleSaveJson getter does NOT evaluate synchronously; markPostOpenedAsRead deduplicates rapid identical-reply nav renders
  let getterCalls = 0;
  sbox.scheduleSaveJson("lazy_k", () => { getterCalls++; return { ok: 1 }; }, 15);
  assert.equal(getterCalls, 0);
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(getterCalls, 1);
  assert.equal(lsStore.get("lazy_k"), '{"ok":1}');

  sbox.markPostOpenedAsRead({ postId: "900", replies: 10, title: "T1" });
  sbox.markPostOpenedAsRead({ postId: "900", replies: 10, title: "T1 full" });
  assert.equal(navRenders, 1, "rapid metadata backfill with unchanged replies should skip duplicate renderLeftNav");
  sbox.clearReadMapAll();
});

test("v7.29.32: StockPing events gallops/binary-searches to true 50k live tail and products render in 60-card incremental batches without freezing", async () => {
  const pluginSrc = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "plugins", "core-right-services.js"), "utf8");
  const lsStore = new Map();
  const reqUrls = [];
  const TOTAL_EVENTS = 50000;
  const fakeProducts = Array.from({ length: 1200 }, (_, i) => ({
    id: `prod-${i + 1}`,
    merchant: `m-${i % 10}`,
    merchant_name: `Host${i % 10}`,
    name: `VPS Plan ${i + 1}`,
    in_stock: i < 400,
    status: i < 400 ? "in_stock" : "sold_out",
    price: "$5/mo",
    url: `https://example.com/p/${i + 1}`,
  }));

  function makeStubNode(tag = "div") {
    const classes = new Set();
    const listeners = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      id: "",
      dataset: {},
      style: {},
      children: [],
      parentNode: null,
      isConnected: true,
      scrollTop: 0,
      scrollHeight: 0,
      clientHeight: 600,
      value: "",
      textContent: "",
      title: "",
      _html: "",
      get className() { return Array.from(classes).join(" "); },
      set className(v) { classes.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); },
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, f) => { const n = f === undefined ? !classes.has(c) : Boolean(f); if (n) classes.add(c); else classes.delete(c); return n; },
      },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || "");
        if (this._html === "") this.children.length = 0;
      },
      setAttribute(k, v) { if (k === "id") this.id = String(v); },
      appendChild(c) {
        if (!c) return c;
        if (c._isFrag) {
          const list = c.children.slice();
          c.children.length = 0;
          for (const x of list) this.appendChild(x);
          return c;
        }
        c.parentNode = this;
        this.children.push(c);
        return c;
      },
      remove() {
        if (this.parentNode) {
          const idx = this.parentNode.children.indexOf(this);
          if (idx >= 0) this.parentNode.children.splice(idx, 1);
        }
      },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      click() {
        for (const fn of listeners.get("click") || []) fn({ stopPropagation() {} });
      },
      querySelector(sel) {
        return this.querySelectorAll(sel)[0] || null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (cur) => {
          for (const c of cur.children || []) {
            if (
              (sel.startsWith("#") && c.id === sel.slice(1)) ||
              (sel.startsWith(".") && c.classList.contains(sel.slice(1))) ||
              (sel === "[data-rstab]" && c.dataset.rstab)
            ) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
    };
    return node;
  }

  let listHost = makeStubNode("div");
  listHost.id = "nsc-rs-list-host";
  const tabBtns = ["subs", "instock", "merchants", "events"].map((t) => {
    const b = makeStubNode("button");
    b.dataset.rstab = t;
    return b;
  });
  const onlyInStockBtn = makeStubNode("button");
  onlyInStockBtn.id = "nsc-rs-only-instock";
  const refreshBtn = makeStubNode("button");
  refreshBtn.id = "nsc-rs-refresh-btn";
  const searchInp = makeStubNode("input");
  searchInp.id = "nsc-rs-search";

  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController, Math,
    setTimeout, clearTimeout,
    LS: { RESTOCK_WATCH: "nsc_v7_restock_watch", RESTOCK_LAST_SEQ: "nsc_v7_restock_last_seq", SEEK_MAIL_KEY: "nsc_v7_seek_mail_key" },
    ICONS: { copy: "", plus: "", refresh: "", tools: "", check: "", external: "", award: "", chevronDown: "", chevronUp: "" },
    escHtml: (s) => String(s ?? ""),
    safeGetLs: (k, d = "") => (lsStore.has(k) ? lsStore.get(k) : d),
    safeSetLs: (k, v) => lsStore.set(k, String(v)),
    saveJson: () => {},
    sanitizeExternalHttpUrl: (u) => u,
    formatRelativeFromMs: () => "刚刚",
    parseFlexibleDate: (v) => Number(v) * 1000,
    window: {},
    state: { rightPanelMode: "restock", restockWatch: { merchants: [], products: [], onlyInStock: false } },
    document: {
      visibilityState: "visible",
      head: { appendChild() {} },
      documentElement: { dataset: {} },
      addEventListener() {},
      getElementById: () => null,
      querySelector: () => null,
      createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
      createElement: (tag) => {
        const el = makeStubNode(tag);
        const origQs = el.querySelector.bind(el);
        const origQsa = el.querySelectorAll.bind(el);
        el.querySelector = (sel) => {
          if (sel === "#nsc-rs-list-host") return listHost;
          if (sel === "#nsc-rs-search") return searchInp;
          if (sel === "#nsc-rs-only-instock") return onlyInStockBtn;
          if (sel === "#nsc-rs-refresh-btn") return refreshBtn;
          return origQs(sel) || makeStubNode("button");
        };
        el.querySelectorAll = (sel) => {
          if (sel === "[data-rstab]") return tabBtns;
          return origQsa(sel);
        };
        return el;
      },
    },
    fetchJsonWithTimeout: async (url) => {
      reqUrls.push(url);
      if (url.includes("/products")) return { products: fakeProducts };
      if (url.includes("/events")) {
        const u = new URL(url);
        const since = Number(u.searchParams.get("since") || 0);
        const limit = Number(u.searchParams.get("limit") || 1000);
        if (since >= TOTAL_EVENTS) return { events: [], next: TOTAL_EVENTS };
        const end = Math.min(TOTAL_EVENTS, since + limit);
        const events = [];
        for (let seq = since + 1; seq <= end; seq++) {
          events.push({ seq, type: "restock", ts: 1766000000 + seq, product: { id: `p${seq}`, name: `Plan #${seq}`, merchant: "m1", in_stock: true } });
        }
        return { events, next: end };
      }
      return {};
    },
  };
  sbox.window = sbox;
  vm.runInNewContext(pluginSrc, sbox, { filename: "src/plugins/core-right-services.js" });

  const host = makeStubNode("div");
  host.querySelector = () => null;
  sbox.window.nscRenderRestockMonitor(host);

  // 1) Switch to events tab: must gallop + binary-search to seq 50000 (NOT stuck at seq 12000!)
  tabBtns[3].click();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(lsStore.get("nsc_v7_restock_last_seq"), String(TOTAL_EVENTS), "lastSeq must jump to real live tail 50000");
  assert.ok(reqUrls.filter((u) => u.includes("/events")).length < 25, "tail finder must reach 50k in O(log N) probes");
  const eventCards = listHost.querySelectorAll(".nsc-rs-card");
  assert.ok(eventCards.length > 0 && eventCards[0].innerHTML.includes("Plan #50000"), "top rendered event must be the latest seq #50000");

  // 2) Switch to instock tab with onlyInStock=false (1200 total products): must render only 60 cards initially + load-more button
  tabBtns[1].click();
  await new Promise((r) => setTimeout(r, 40));
  const initialCards = listHost.querySelectorAll(".nsc-rs-card");
  assert.equal(initialCards.length, 60, "must render first 60 products instead of freezing DOM with 1200 cards");
  const loadMoreBtn = listHost.querySelector("#nsc-rs-load-more");
  assert.ok(loadMoreBtn && loadMoreBtn.textContent.includes("60 / 共 1200"));
  loadMoreBtn.click();
  assert.equal(listHost.querySelectorAll(".nsc-rs-card").length, 120, "clicking load-more appends next 60 cards incrementally");
});

test("v7.29.40: P0-1 update installUrl allowlist, P1-1 normalizePostUrl, P1-3 safeJsonParse/hubSubView, and P2-2 iframe path prefix", () => {
  const trusted = "https://raw.githubusercontent.com/juju225/nodeseek-seekchat/main/dist/nodeseek-chat-ui.user.js";
  assert.equal(ctx.isTrustedUpdateInstallUrl(trusted, trusted), true);
  assert.equal(
    ctx.isTrustedUpdateInstallUrl("https://raw.githubusercontent.com/juju225/nodeseek-seekchat/v7.29.40/dist/nodeseek-chat-ui.user.js", trusted),
    true
  );
  assert.equal(
    ctx.isTrustedUpdateInstallUrl("https://raw.githubusercontent.com/juju225/nodeseek-seekchat/0123456789abcdef0123456789abcdef01234567/dist/nodeseek-chat-ui.user.js", trusted),
    true
  );
  assert.equal(ctx.isTrustedUpdateInstallUrl("https://evil.example.com/fake.user.js", trusted), false);
  assert.equal(ctx.isTrustedUpdateInstallUrl("https://raw.githubusercontent.com/other/nodeseek-seekchat/main/dist/nodeseek-chat-ui.user.js", trusted), false);
  assert.equal(ctx.isTrustedUpdateInstallUrl("https://raw.githubusercontent.com/juju225/nodeseek-seekchat/main/dist/../evil.user.js", trusted), false);
  assert.equal(ctx.isTrustedUpdateInstallUrl("javascript:alert(1)", trusted), false);
  assert.equal(ctx.isTrustedUpdateInstallUrl(`${trusted}?poison=1`, trusted), false);

  assert.equal(ctx.normalizePostUrl("/post-12345-2"), "/post-12345-2");
  assert.equal(ctx.normalizePostUrl("https://www.nodeseek.com/post-999"), "/post-999-1");
  assert.equal(ctx.normalizePostUrl("12345"), "/post-12345-1");
  assert.equal(ctx.normalizePostUrl("javascript:alert(1)", "88"), "/post-88-1");
  assert.equal(ctx.normalizePostUrl("https://evil.test/post-1-1"), "");
  assert.equal(ctx.normalizePostUrl("/api/account/signOut"), "");

  const parsed = ctx.safeJsonParse('{"ok":1,"__proto__":{"polluted":true},"constructor":{"bad":1}}', null);
  assert.equal(parsed.ok, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed, "constructor"), false);

  ctx.registerHubSubView("__proto__", { render() {} });
  assert.equal(Object.prototype.hasOwnProperty.call(ctx.state.registry.hubSubViews, "__proto__"), false);

  assert.equal(ctx.resolveSafeVideoIframeUrl("https://www.youtube.com/embed/dQw4w9WgXcQ"), "https://www.youtube.com/embed/dQw4w9WgXcQ");
  assert.equal(ctx.resolveSafeVideoIframeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "");
  assert.equal(ctx.resolveSafeVideoIframeUrl("https://www.bilibili.com/video/BV1xx"), "");
});

test("v7.29.40: resolveEffectiveLevel formula (N*10)^2, extractPostTitleAndRank, exact readMap recalibration, and getTotalUnreadCount", () => {
  assert.deepEqual(
    { eff: ctx.resolveEffectiveLevel("Lv 6", 3599).effectiveLv, ext: ctx.resolveEffectiveLevel("Lv 6", 3599).isExtended },
    { eff: 6, ext: false }
  );
  assert.deepEqual(
    { eff: ctx.resolveEffectiveLevel("Lv 6", 3600).effectiveLv, ext: ctx.resolveEffectiveLevel("Lv 6", 3600).isExtended },
    { eff: 6, ext: false }
  );
  assert.deepEqual(
    { eff: ctx.resolveEffectiveLevel("Lv 6", 4899).effectiveLv, ext: ctx.resolveEffectiveLevel("Lv 6", 4899).isExtended },
    { eff: 6, ext: false }
  );
  const lv7 = ctx.resolveEffectiveLevel("Lv 6", 4900);
  assert.equal(lv7.effectiveLv, 7);
  assert.equal(lv7.isExtended, true);
  assert.equal(lv7.label, "Lv 7");
  assert.equal(lv7.tier, 7);
  assert.equal(lv7.nextReq, 6400);
  const lv8 = ctx.resolveEffectiveLevel("Lv 6", 6400);
  assert.equal(lv8.effectiveLv, 8);
  assert.equal(lv8.tier, 8);
  const lv9 = ctx.resolveEffectiveLevel("Lv 6", 8100);
  assert.equal(lv9.effectiveLv, 9);
  assert.equal(lv9.tier, 9);
  const lv10 = ctx.resolveEffectiveLevel("Lv 6", 10000);
  assert.equal(lv10.effectiveLv, 10);
  assert.equal(lv10.tier, 9);
  const lv5HighLegs = ctx.resolveEffectiveLevel("Lv 5", 9000);
  assert.equal(lv5HighLegs.effectiveLv, 5);
  assert.equal(lv5HighLegs.isExtended, false);
  assert.equal(ctx.getLevelTierNumber("Lv 7"), 7);
  assert.equal(ctx.getLevelTierNumber("Lv 8"), 8);
  assert.equal(ctx.getLevelTierNumber("Lv 9"), 9);
  assert.equal(ctx.getLevelTierNumber("Lv 12"), 9);

  // Extended level pills must keep original font-weight (no extra bolding vs Lv 1-6) and distinct Lv 7/8/9+ colors
  const chatEditorCss = fs.readFileSync(path.join(process.cwd(), "src/03-styles/03-chat-editor.js"), "utf8");
  for (const tier of ["7", "8", "9"]) {
    const lightRule = chatEditorCss.match(new RegExp(`\\.nsc-lv-pill\\[data-lv="${tier}"\\][^\\{]*\\{([^}]*)\\}`));
    assert.ok(lightRule, `Lv ${tier} light/dusk pill CSS rule must exist`);
    assert.ok(!/font-weight\s*:/i.test(lightRule[1]), `Lv ${tier} pill must not override base font-weight`);
    assert.ok(new RegExp(`body\\.dark-layout\\s+\\.nsc-lv-pill\\[data-lv="${tier}"\\]`).test(chatEditorCss), `Lv ${tier} dark pill CSS rule must exist`);
  }

  // extractPostTitleAndRank strips badge element without corrupting user prose
  const mkNode = (tag, text, cls = "", children = []) => {
    const node = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      className: cls,
      children,
      parentNode: null,
      get childNodes() { return this.children; },
      get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join("") : text; },
      getAttribute: () => "",
      remove() {
        if (this.parentNode) {
          const i = this.parentNode.children.indexOf(this);
          if (i >= 0) this.parentNode.children.splice(i, 1);
        }
      },
      querySelectorAll() {
        const out = [];
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (ch.nodeType === 1) { out.push(ch); walk(ch); }
          }
        };
        walk(this);
        return out;
      },
      cloneNode() {
        const clonedChildren = this.children.map((c) => (c.nodeType === 1 ? c.cloneNode(true) : { ...c }));
        const c = mkNode(tag, text, cls, clonedChildren);
        clonedChildren.forEach((ch) => { ch.parentNode = c; });
        return c;
      },
    };
    children.forEach((ch) => { ch.parentNode = node; });
    return node;
  };
  const badgeEl = mkNode("span", "Lv.4", "rank-badge");
  const titleWithBadge = mkNode("a", "", "", [{ nodeType: 3, textContent: "出鸡记录 " }, badgeEl]);
  const res1 = ctx.extractPostTitleAndRank(titleWithBadge, titleWithBadge, null);
  assert.equal(res1.title, "出鸡记录");
  assert.equal(res1.rank, 4);

  const proseTitle = mkNode("a", "如何快速从 Lv.1 升到 Lv.6 经验分享");
  const res2 = ctx.extractPostTitleAndRank(proseTitle, proseTitle, null);
  assert.equal(res2.title, "如何快速从 Lv.1 升到 Lv.6 经验分享");
  assert.equal(res2.rank, 0);

  const badgeHtml = ctx.renderPostRankBadgeHtml(4);
  assert.ok(badgeHtml.includes("nsc-rank-badge") && badgeHtml.includes("Lv.4"));
  assert.ok(ctx.renderPostRankBadgeHtml(255).includes("私有"));
  assert.equal(ctx.renderPostRankBadgeHtml(0), "");

  // Exact readMap calibration fixes inflated maxFloor baselines so +N deltas show accurately
  ctx.state.readMap = { "777": { postId: "777", replies: 18, ts: Date.now() - 5000 } };
  ctx.markPostOpenedAsRead({ postId: "777", title: "测试帖", replies: 12, rank: 3 }, { exact: true });
  assert.equal(ctx.state.readMap["777"].replies, 12);
  assert.equal(ctx.state.readMap["777"].rank, 3);
  assert.deepEqual({ ...ctx.getReadStatus("777", 15) }, { status: "updated", delta: 3 });

  // Exact unread total past 99
  ctx.state.unreadCounts = { atMe: 120, reply: 500, message: 100, sysNotice: 122 };
  ctx.state.totalMessageUnread = 222;
  assert.equal(ctx.getTotalUnreadCount(), 842);
});

test("v7.29.43: strict post rank extraction ignores .post-info comment counts, detects real #lock spans, heals readMap, and keeps green headings & underlined links across reading/self/preview", () => {
  const mkDom = (tag, text = "", attrs = {}, children = []) => {
    const node = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      className: attrs.class || "",
      attrs,
      children,
      parentNode: null,
      get parentElement() { return this.parentNode; },
      get childNodes() { return this.children; },
      get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join("") : text; },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : ""; },
      contains(target) {
        if (target === this) return true;
        return this.children.some((c) => c.nodeType === 1 && c.contains(target));
      },
      remove() {
        if (this.parentNode) {
          const i = this.parentNode.children.indexOf(this);
          if (i >= 0) this.parentNode.children.splice(i, 1);
        }
      },
      querySelector(sel) {
        return this.querySelectorAll(sel)[0] || null;
      },
      querySelectorAll(sel) {
        const out = [];
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        const matchOne = (el, p) => {
          if (p === ".post-title") return el.className.split(/\s+/).includes("post-title");
          if (p === ".nsk-post .post-title") return el.className.split(/\s+/).includes("post-title");
          if (p === 'use[href="#lock"]') return el.tagName === "USE" && el.getAttribute("href") === "#lock";
          if (p.includes("[title]")) return Boolean(el.getAttribute("title"));
          if (/^[a-z0-9]+$/i.test(p)) return el.tagName === p.toUpperCase();
          return true;
        };
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (ch.nodeType === 1) {
              if (parts.some((p) => matchOne(ch, p))) out.push(ch);
              walk(ch);
            }
          }
        };
        walk(this);
        return out;
      },
      cloneNode() {
        const clonedChildren = this.children.map((c) => (c.nodeType === 1 ? c.cloneNode(true) : { ...c }));
        const c = mkDom(tag, text, { ...attrs }, clonedChildren);
        clonedChildren.forEach((ch) => { ch.parentNode = c; });
        return c;
      },
    };
    children.forEach((ch) => { if (ch.nodeType === 1) ch.parentNode = node; });
    return node;
  };

  // 1) Normal unrestricted post with 3 comments (<span title="4 comments">3</span> in .post-info) + 只读 + 置顶 MUST return rank = 0
  const normalTitleLink = mkDom("a", "出一台zouterjp28月付优惠鸡，216段", { href: "/post-1164338-1" });
  const pinSpan = mkDom("span", "", { title: "置顶" }, [mkDom("svg", "", { class: "iconpark-icon pined" }, [mkDom("use", "", { href: "#pin" })])]);
  const readOnlySpan = mkDom("span", "只读", { class: "nsk-badge read-only" });
  const normalTitleDiv = mkDom("div", "", { class: "post-title" }, [normalTitleLink, pinSpan, readOnlySpan]);
  const commentsCountSpan = mkDom("span", "3", { title: "4 comments" });
  const viewsCountSpan = mkDom("span", "5", { title: "5 views" });
  const postInfoDiv = mkDom("div", "", { class: "post-info" }, [commentsCountSpan, viewsCountSpan]);
  const normalLi = mkDom("li", "", { class: "post-list-item" }, [normalTitleDiv, postInfoDiv]);
  const normalRes = ctx.extractPostTitleAndRank(normalLi, normalTitleLink, null);
  assert.equal(normalRes.rank, 0, "comment/view counts 1..6 in .post-info and read-only/pin badges must NEVER trigger rank restriction");
  assert.equal(normalRes.title, "出一台zouterjp28月付优惠鸡，216段");

  // 2) Real NodeSeek restricted post with <svg><use href="#lock"></use></svg>1 in .post-title MUST return rank = 1
  const lockedTitleLink = mkDom("a", "仅一级可见的福利帖", { href: "/post-1164999-1" });
  const lockSpan = mkDom("span", "", { style: "color: rgb(255 152 152);" }, [
    mkDom("svg", "", { class: "iconpark-icon" }, [mkDom("use", "", { href: "#lock" })]),
    { nodeType: 3, textContent: "1\n" },
  ]);
  const lockedTitleDiv = mkDom("div", "", { class: "post-title" }, [lockedTitleLink, lockSpan]);
  const lockedLi = mkDom("li", "", { class: "post-list-item" }, [lockedTitleDiv, postInfoDiv]);
  const lockedRes = ctx.extractPostTitleAndRank(lockedLi, lockedTitleLink, null);
  assert.equal(lockedRes.rank, 1, "official #lock SVG span with digit 1 in .post-title must parse as Lv.1");
  assert.equal(lockedRes.title, "仅一级可见的福利帖");

  // 3) Authoritative cfg.postData.rank === 0 in post detail doc overrides stale hints
  const b64Cfg = Buffer.from(JSON.stringify({ postData: { rank: 0, title: "公开帖" } }), "utf8").toString("base64");
  const mockDetailDoc = {
    querySelector: (sel) => (sel === "#temp-script" ? { textContent: b64Cfg } : null),
  };
  const authRes = ctx.extractAuthoritativePostRankFromDoc(mockDetailDoc);
  assert.deepEqual({ ...authRes }, { known: true, rank: 0 });

  // 4) markPostOpenedAsRead with rank: 0 clears stale poisoned rank; reconcileReadMapRank clears legacy unverified ranks
  ctx.state.readMap = { "888": { postId: "888", title: "旧毒化记录", replies: 3, rank: 3, ts: Date.now() - 1000 } };
  ctx.reconcileReadMapRank("888", 0);
  assert.equal(ctx.state.readMap["888"].rank, undefined);
  ctx.markPostOpenedAsRead({ postId: "888", title: "真实等级帖", replies: 3, rank: 2 }, { exact: true });
  assert.equal(ctx.state.readMap["888"].rank, 2);
  assert.equal(ctx.state.readMap["888"].rankV, 2);
  ctx.markPostOpenedAsRead({ postId: "888", title: "取消限制帖", replies: 3, rank: 0 }, { exact: true });
  assert.equal(ctx.state.readMap["888"].rank, undefined);

  // 5) Fallback markdown supports leading spaces on # headings and auto-linkifies bare URLs (without rewriting raw HTML attributes)
  const mdHtml = ctx._renderFallbackMarkdown([
    "  # 绿色大标题",
    '访问 https://example.com/test，欢迎体验',
    '<iframe src="https://raw-attr.example"></iframe>',
  ]);
  assert.ok(mdHtml.includes("<h1>绿色大标题</h1>"), "fallback markdown must render # heading");
  assert.ok(mdHtml.includes('<a href="https://example.com/test">https://example.com/test</a>，欢迎体验'), "fallback markdown must auto-linkify bare URLs without swallowing trailing Chinese punctuation");
  assert.ok(mdHtml.includes("&lt;iframe src=&quot;https://raw-attr.example&quot;&gt;&lt;/iframe&gt;"), "fallback markdown must NOT linkify URLs inside escaped HTML attributes");

  // 6) Reading area, self bubbles, nested containers & preview all preserve green h1-h3 and green underlined links
  const chatEditorCss = fs.readFileSync(path.join(process.cwd(), "src/03-styles/03-chat-editor.js"), "utf8");
  assert.ok(chatEditorCss.includes(".nsc-u-preview a[href]"), "editor preview must share green underlined link styles");
  assert.ok(chatEditorCss.includes("--nsc-bubble-self-heading, #bbf7d0"), "self-bubble h1-h3 must preserve readable green heading color");
  assert.ok(chatEditorCss.includes("--nsc-bubble-self-link, #bbf7d0"), "self-bubble links must preserve readable green underlined link color");
  assert.ok(chatEditorCss.includes("text-decoration: underline !important;"), "body hyperlinks must enforce underline styling");
});

test("v7.29.44: rulings-web supports fingerprint dedup, 401 cookieless cookie-jar fallback, HTTP 521 outage cooldown, short degraded cache TTL, and sourceErrors", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const gmCalls = [];
  let webMode = "cookie_jar_required";
  let xxCalls = 0;

  const sbox = {
    console, Map, Set, Array, Object, String, Number, Boolean, JSON, Date, RegExp, URL, URLSearchParams, Error, Promise, AbortController,
    TextDecoder, TextEncoder, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    window: {},
    document: { ...ctx.document, cookie: "" },
    LS: { ...ctx.LS },
    CHANNELS: ctx.CHANNELS,
    state: { ...ctx.state, rulingCache: {} },
    fetch: async () => {
      xxCalls++;
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          ok: true,
          rows: [{
            id: "",
            reason: "违规广告",
            actions: "扣除鸡腿 5",
            created_at: "2026-06-01T10:00:00Z",
            post_id: 9901,
          }],
        }),
      };
    },
    GM_xmlhttpRequest: (opts) => {
      gmCalls.push({ url: opts.url, anonymous: opts.anonymous, headers: opts.headers, timeout: opts.timeout });
      if (webMode === "cf521") {
        opts.onload({ status: 521, responseHeaders: "", responseText: "Web server is down" });
        return;
      }
      if (opts.url.includes("/api/v1/search/session")) {
        opts.onload({
          status: 200,
          responseHeaders: "", // Simulate MV3/Violentmonkey stripping Set-Cookie
          responseText: JSON.stringify({ success: true, csrfToken: opts.anonymous ? "anon-tok" : "jar-tok" }),
        });
        return;
      }
      if (opts.anonymous) {
        opts.onload({ status: 401, responseHeaders: "", responseText: JSON.stringify({ success: false, message: "missing session cookie" }) });
        return;
      }
      opts.onload({
        status: 200,
        responseHeaders: "",
        responseText: JSON.stringify({
          success: true,
          data: {
            records: [{
              id: 7788,
              reason: "违规广告（详细）",
              actions: [{ type: "deduct_coin", value: 5 }],
              created_at: "2026-06-01T10:00:00Z",
              post_id: 9901,
            }],
          },
        }),
      });
    },
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(utilsSrc, sbox);

  // 1) Anonymous attempt gets 401 (stripped Set-Cookie) -> retries with isolated 898252.xyz cookie jar -> succeeds dual-source & dedups via fingerprint!
  const dual = await sbox.fetchUserRulingRecords("Tester1", true);
  assert.equal(dual.ok, true);
  assert.equal(dual.calibrated, true);
  assert.equal(dual.source, "dual");
  assert.equal(dual.rows.length, 1, "fingerprint dedup must merge web record with recordId and xxboxx row without recordId");
  assert.equal(dual.rows[0].recordId, "7788");
  const searchCalls = gmCalls.filter((c) => c.url.includes("/api/v1/search") && !c.url.includes("/session"));
  assert.equal(searchCalls[0].anonymous, true, "first search must remain anonymous: true");
  assert.equal(searchCalls[1].anonymous, false, "401 retry without cookiePair falls back to isolated 898252.xyz cookie jar");
  assert.equal(searchCalls[0].timeout, 6000, "rulings-web timeout must be tightened to 6s");

  // 2) Cloudflare HTTP 521 -> degrades to xxboxx, surfaces sourceErrors["rulings-web"] = "HTTP 521", enters cooldown, and expires degraded cache after 3 min
  webMode = "cf521";
  const gmBefore521 = gmCalls.length;
  const deg = await sbox.fetchUserRulingRecords("Tester521", true);
  assert.equal(deg.ok, true);
  assert.equal(deg.calibrated, false);
  assert.equal(deg.source, "xxboxx");
  assert.equal(deg.sourceErrors["rulings-web"], "HTTP 521");

  // Second user during 90s outage cooldown does NOT hit rulings-web again
  const gmAfterFirst521 = gmCalls.length;
  const deg2 = await sbox.fetchUserRulingRecords("TesterCooldown", false);
  assert.equal(deg2.ok, true);
  assert.equal(deg2.source, "xxboxx");
  assert.equal(gmCalls.length, gmAfterFirst521, "outage cooldown must avoid stalling on dead rulings-web");

  // Degraded cache entry older than 3 min expires (unlike 60 min calibrated cache)
  sbox.state.rulingCache.tester521.ts = Date.now() - 4 * 60 * 1000;
  const xxBeforeRevalidate = xxCalls;
  await sbox.fetchUserRulingRecords("Tester521", false);
  assert.equal(xxCalls, xxBeforeRevalidate + 1, "degraded single-source cache must expire after 3 min");

  // Manual force refresh clears non-429 outage cooldown and recovers when rulings-web comes back online
  webMode = "cookie_jar_required";
  const recovered = await sbox.fetchUserRulingRecords("Tester521", true);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.calibrated, true, "manual force refresh must probe recovery after outage");
  assert.ok(gmCalls.length > gmBefore521);
});
