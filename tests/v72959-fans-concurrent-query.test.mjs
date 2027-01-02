import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const ROOT = path.resolve(".");
const configSrc = readCoreModule("01-config-icons");
const utilsSrc = readCoreModule("02-utils-api");
const profileSrc = readCoreModule("08-profile-right");
const channelsSrc = readCoreModule("06-channels-messages");

function makeMockEl(tag = "div") {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    className: "",
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    isConnected: true,
    _text: "",
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v ?? ""); },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
      if (k === "class") {
        classes.clear();
        String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      }
    },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    addEventListener(ev, fn) { listeners.set(ev, fn); },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node.children) {
          if (matchesSimple(ch, sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
  };
  Object.defineProperty(el, "className", {
    get() { return Array.from(classes).join(" "); },
    set(v) {
      classes.clear();
      String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
  });
  return el;
}

function matchesSimple(el, sel) {
  if (!el) return false;
  const attrM = sel.match(/^\[([^=\]]+)="([^"]*)"\]$/);
  if (attrM) return el.getAttribute(attrM[1]) === attrM[2];
  if (sel.startsWith(".")) return el.classList.contains(sel.slice(1));
  if (sel.startsWith("#")) return el.id === sel.slice(1);
  return false;
}

function buildContext(overrides = {}) {
  const nowRef = { value: Date.parse("2026-04-08T12:00:00Z") };
  const root = makeMockEl("body");
  const lsStore = new Map();
  const backdrop = makeMockEl("div");
  backdrop.id = "nsc-hub-backdrop";
  root.appendChild(backdrop);

  const state = {
    currentUserId: 1000,
    currentUser: "Tester",
    hubTab: "fans",
    _hubFansMode: "fans",
    _hubFansAutoPausedScope: "",
    lastSpeakCache: {},
    fansData: { items: [], loaded: true, loading: false, error: null, sortByActive: false },
    followData: { items: [], loaded: true, loading: false, error: null, sortByActive: false },
    batchQuery: { running: false, done: 0, total: 0, phase: "", cooling: false, auto: false, scopeKey: "", stopRequested: false },
    batchQueryDelayMs: 100,
    userCache: {},
    hubData: {
      posts: { items: [] },
      comments: { items: [] },
      collections: { items: [] },
      credit: { items: [] },
      stardust: { items: [] },
      progress: { data: null },
      board: { items: [] },
    },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    ...(overrides.state || {}),
  };

  const ctx = {
    console, Math, RegExp, JSON, URL, URLSearchParams, Set, Map, WeakMap, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, TextDecoder, TextEncoder,
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [nowRef.value])); }
      static now() { return nowRef.value; }
    },
    setTimeout,
    clearTimeout,
    CSS: { escape: (s) => String(s) },
    LS: { LAST_SPEAK_CACHE: "nsc_v7_last_speak_cache", BATCH_QUERY_DELAY: "nsc_v7_batch_query_delay", USER_CACHE: "nsc_v7_user_cache" },
    ICONS: { eye: "e", pm: "p", trash: "t", refresh: "r", tools: "g", close: "x" },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    document: {
      body: root,
      createElement: (tag) => makeMockEl(tag),
      getElementById: (id) => (id === "nsc-hub-backdrop" ? backdrop : null),
      querySelector: (sel) => root.querySelector(sel),
      querySelectorAll: (sel) => root.querySelectorAll(sel),
      addEventListener() {},
      removeEventListener() {},
    },
    state,
    renderRightBody() {},
    renderUserHub() {},
    renderUserHubIfOpen() {},
    openPostInChat() {},
    ...(overrides.globals || {}),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(`${utilsSrc}\n${profileSrc}`, ctx, { filename: "fans-concurrent-test.js" });
  ctx.scheduleSaveJson = () => {};
  return { ctx, state, root, backdrop, lsStore, nowRef };
}

test("v7.29.59: two-phase batch query runs 3-worker parallel API scan, patches cards in-place, and deduplicates shared post HTML fetches", async () => {
  const { ctx, state, root, nowRef } = buildContext();
  const hourAgo = "2026-04-08T11:00:00Z";
  const twoHoursAgo = "2026-04-08T10:00:00Z";

  // Mount mock Hub cards & batch button in DOM
  const batchBtn = makeMockEl("button");
  batchBtn.setAttribute("data-nsc-batch-btn", "1");
  root.appendChild(batchBtn);
  const cards = new Map();
  for (const uid of ["101", "102", "103", "104", "105", "106"]) {
    const card = makeMockEl("div");
    card.classList.add("nsc-hub-row");
    card.setAttribute("data-nsc-speak-uid", uid);
    card._nscSpeakUser = { uid, name: `User${uid}`, avatar: `/avatar/${uid}.png` };
    const sub = makeMockEl("div");
    sub.classList.add("nsc-hub-row-sub");
    sub.textContent = `UID: ${uid}`;
    card.appendChild(sub);
    root.appendChild(card);
    cards.set(uid, { card, sub });
  }

  // User 106 is already cached fresh within 30min
  state.lastSpeakCache["106"] = { timeStr: "5分钟前", timestampMs: nowRef.value - 300_000, title: "缓存帖", postId: "6", postUrl: "/post-6-1", floorId: 1, ts: nowRef.value - 60_000 };

  let activeApi = 0;
  let peakApiConcurrency = 0;
  const apiCalls = [];
  const apiGates = new Map();

  ctx.readContentPage = (uid, kind, page) => {
    assert.equal(kind, "comments");
    assert.equal(page, 1);
    apiCalls.push(String(uid));
    activeApi++;
    peakApiConcurrency = Math.max(peakApiConcurrency, activeApi);
    return new Promise((resolve) => {
      apiGates.set(String(uid), (rows) => {
        activeApi--;
        resolve(rows);
      });
    });
  };

  const pageCalls = [];
  const pageGates = new Map();
  ctx.fetchSpacePageTimes = (url) => {
    pageCalls.push(url);
    return new Promise((resolve) => {
      pageGates.set(url, resolve);
    });
  };

  let renderHubCount = 0;
  ctx.renderUserHubIfOpen = () => { renderHubCount++; };

  const items = ["101", "102", "103", "104", "105", "106"].map((uid) => ({ uid, name: `User${uid}` }));
  const runPromise = ctx.runBatchLastSpeakQuery(items, { auto: false, scopeKey: "hub:fans" });

  // Immediately verify 3 concurrent API workers started in parallel (not 1-by-1!)
  await Promise.resolve();
  assert.equal(peakApiConcurrency, 3, "Phase 1 must start 3 concurrent API workers immediately");
  assert.deepEqual(apiCalls, ["101", "102", "103"]);
  assert.equal(state.batchQuery.phase, "api");
  assert.equal(batchBtn.textContent, "API 0/5");
  assert.equal(renderHubCount, 0, "must NOT teardown full Hub DOM during active batch progress");

  // Resolve first 3 users:
  // 101 -> empty comments; 102 -> has created_at; 103 -> /post-888-1 floor 2 (needs Phase 2)
  apiGates.get("101")([]);
  apiGates.get("102")([{ post_id: 202, floor_id: 1, title: "带时间贴", created_at: hourAgo }]);
  apiGates.get("103")([{ post_id: 888, floor_id: 2, title: "热门抽奖帖", text: "分母支持" }]);

  // Wait for worker delay (100ms) so workers pick up 104 and 105
  await new Promise((r) => setTimeout(r, 140));
  assert.deepEqual(apiCalls, ["101", "102", "103", "104", "105"], "106 must be skipped from cache");
  assert.equal(cards.get("101").sub.textContent, "发言: 暂无发言", "card 101 patched in-place immediately");
  assert.equal(cards.get("102").sub.textContent, "发言: 1小时前", "card 102 patched in-place immediately");
  assert.equal(cards.get("103").sub.textContent, "发言: 近期发言", "card 103 patched in-place with Phase-1 status");
  assert.equal(cards.get("103").card.querySelector(".nsc-last-speak-title").textContent, "热门抽奖帖");

  // Resolve 104 (SAME post page /post-888-1 floor 5!) and 105 (/post-999-1 floor 3)
  apiGates.get("104")([{ post_id: 888, floor_id: 5, title: "热门抽奖帖", text: "同页回复" }]);
  apiGates.get("105")([{ post_id: 999, floor_id: 3, title: "另一篇帖子", text: "测试" }]);

  // Wait for Phase 2 to launch
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(state.batchQuery.phase, "time", "transitions cleanly to Phase 2 time enrichment");
  assert.deepEqual(pageCalls.sort(), ["/post-888-1", "/post-999-1"], "shared /post-888-1 deduplicated to 1 HTML fetch for 103 & 104");
  assert.equal(batchBtn.textContent, "时间 0/2");

  // Resolve /post-888-1 once -> updates BOTH 103 and 104 simultaneously!
  pageGates.get("/post-888-1")(new Map([
    [2, { timestampMs: nowRef.value - 3600_000, text: "1小时前" }],
    [5, { timestampMs: nowRef.value - 7200_000, text: "2小时前" }],
  ]));
  pageGates.get("/post-999-1")(new Map([
    [3, { timestampMs: Date.parse(twoHoursAgo), text: "2小时前" }],
  ]));

  await runPromise;
  assert.equal(state.batchQuery.running, false);
  assert.equal(batchBtn.textContent, "查询");
  assert.equal(state.lastSpeakCache["103"].timeStr, "1小时前");
  assert.equal(state.lastSpeakCache["103"].needsPageTime, false);
  assert.equal(state.lastSpeakCache["104"].timeStr, "2小时前");
  assert.equal(state.lastSpeakCache["104"].needsPageTime, false);
  assert.equal(state.lastSpeakCache["105"].timeStr, "2小时前");
  assert.equal(cards.get("103").sub.textContent, "发言: 1小时前");
  assert.equal(cards.get("104").sub.textContent, "发言: 2小时前");
  assert.equal(renderHubCount, 1, "full Hub render happens only once at batch completion");
});

test("v7.29.59: Phase 1 handles HTTP 429/403 rate limits with >= 5.2s cooling + Retry-After and retries instead of dropping users", async () => {
  const recordedSleeps = [];
  let advanceClock = () => {};
  const { ctx, state, root, nowRef } = buildContext({
    state: { batchQueryDelayMs: 500 }, // 1 concurrency for deterministic retry inspection
    globals: {
      setTimeout: (fn, ms) => {
        const waitMs = Math.max(0, Number(ms) || 0);
        recordedSleeps.push(waitMs);
        Promise.resolve().then(() => {
          advanceClock(waitMs);
          fn();
        });
        return recordedSleeps.length;
      },
      clearTimeout() {},
    },
  });
  advanceClock = (ms) => { nowRef.value += ms; };

  const batchBtn = makeMockEl("button");
  batchBtn.setAttribute("data-nsc-batch-btn", "1");
  root.appendChild(batchBtn);

  const attempts = { "201": 0, "202": 0, "203": 0 };
  let sawCoolingLabel = false;
  ctx.readContentPage = async (uid) => {
    const k = String(uid);
    attempts[k] = (attempts[k] || 0) + 1;
    if (batchBtn.textContent.startsWith("冷却")) sawCoolingLabel = true;
    if (k === "201" && attempts[k] === 1) {
      const err = new Error("HTTP 429");
      err.status = 429;
      err.retryAfterMs = 6000;
      throw err;
    }
    if (k === "202" && attempts[k] === 1) {
      const err = new Error("HTTP 403");
      err.status = 403;
      throw err;
    }
    if (k === "203") {
      const err = new Error("HTTP 429");
      err.status = 429;
      throw err;
    }
    return [{ post_id: Number(uid), floor_id: 1, title: `Post ${uid}`, created_at: "2026-04-08T11:00:00Z" }];
  };

  await ctx.runBatchLastSpeakQuery(
    [{ uid: "201", name: "A" }, { uid: "202", name: "B" }, { uid: "203", name: "C" }],
    { auto: false, scopeKey: "hub:fans" }
  );

  assert.equal(attempts["201"], 2, "429 must re-queue and retry 201");
  assert.equal(attempts["202"], 2, "403 must re-queue and retry 202");
  assert.equal(attempts["203"], 3, "persistent 429 stops after 2 retries (3 total attempts)");
  assert.equal(state.lastSpeakCache["201"].timeStr, "1小时前");
  assert.equal(state.lastSpeakCache["202"].timeStr, "1小时前");
  assert.equal(state.lastSpeakCache["203"].timeStr, "查询失败");
  assert.equal(state.lastSpeakCache["203"].ts, 0, "failed entry keeps ts=0 so future click retries it");
  assert.ok(recordedSleeps.some((ms) => ms >= 6000), `must honor Retry-After >= 6000ms, got ${JSON.stringify(recordedSleeps)}`);
  assert.ok(recordedSleeps.some((ms) => ms >= 5200 && ms < 6000), `must apply Tune 5200ms default cooling on 403, got ${JSON.stringify(recordedSleeps)}`);
  assert.equal(sawCoolingLabel || recordedSleeps.some((ms) => ms >= 5200), true);
});

test("v7.29.59: auto-start caps at 60 items, aborts cleanly on Hub close / tab switch, respects Stop pause, and migrates legacy delay presets", async () => {
  const { ctx, state, backdrop } = buildContext();

  // 1) Legacy preset normalization (180 -> 100, 350 -> 250, 650 -> 500, default -> 100)
  assert.equal(ctx.normalizeBatchDelayMs(""), 100);
  assert.equal(ctx.normalizeBatchDelayMs(180), 100);
  assert.equal(ctx.normalizeBatchDelayMs(350), 250);
  assert.equal(ctx.normalizeBatchDelayMs(650), 500);
  assert.equal(ctx.normalizeBatchDelayMs(250), 250);
  assert.match(configSrc, /if \(n === 180\) return 100;\s*if \(n === 350\) return 250;\s*if \(n === 650\) return 500;\s*return 100;/);

  // 2) Auto-start on openUserHubModal("fans") with 75 uncached fans -> caps at 60 and aborts on closeUserHubModal
  state.fansData = {
    items: Array.from({ length: 75 }, (_, i) => ({ uid: String(300 + i), name: `Fan${i}` })),
    loaded: true,
    loading: false,
    error: null,
    sortByActive: false,
  };
  state.followData = {
    items: [{ uid: "901", name: "Follow1" }],
    loaded: true,
    loading: false,
    error: null,
    sortByActive: false,
  };

  const signals = [];
  ctx.readContentPage = (_uid, _kind, _page, _refresh, sig) => {
    signals.push(sig);
    return new Promise((_resolve, reject) => {
      if (sig) sig.addEventListener("abort", () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" })), { once: true });
    });
  };

  ctx.openUserHubModal("fans");
  await Promise.resolve();
  assert.equal(backdrop.classList.contains("is-open"), true);
  assert.equal(state.batchQuery.running, true);
  assert.equal(state.batchQuery.auto, true);
  assert.equal(state.batchQuery.total, 60, "auto-open query caps at 60 items to protect large accounts");
  assert.equal(signals.length, 3, "3 concurrent workers active");

  // Closing Hub immediately aborts auto-started batch without polluting lastSpeakCache with '查询失败'
  ctx.closeUserHubModal();
  await Promise.resolve();
  assert.equal(state.batchQuery.running, false);
  assert.ok(signals.every((s) => s.aborted), "all in-flight API signals aborted on close");
  assert.equal(Object.keys(state.lastSpeakCache).length, 0, "aborted requests must never write failure entries");

  // 3) Re-opening Hub fans starts again; clicking Stop pauses auto-restart for hub:fans; switching to credit aborts auto
  ctx.openUserHubModal("fans");
  await Promise.resolve();
  assert.equal(state.batchQuery.running, true);
  await ctx.runBatchLastSpeakQuery(state.fansData.items, { auto: false, scopeKey: "hub:fans" });
  assert.equal(state.batchQuery.running, false);
  assert.equal(state._hubFansAutoPausedScope, "hub:fans");
  // Auto-query respects pause within the same open session
  ctx.maybeAutoQueryHubFans("fans");
  assert.equal(state.batchQuery.running, false);

  // Switching to follow tab clears pause and auto-starts hub:follow; then switching Hub tab to credit aborts it
  state._hubFansMode = "follow";
  state._hubFansAutoPausedScope = "";
  ctx.maybeAutoQueryHubFans("follow");
  await Promise.resolve();
  assert.equal(state.batchQuery.running, true);
  assert.equal(state.batchQuery.scopeKey, "hub:follow");
  ctx.openUserHubModal("credit");
  await Promise.resolve();
  assert.equal(state.batchQuery.running, false, "switching away from fans tab aborts auto batch");

  // 4) restoreNativeWidgets invokes abortBatchLastSpeakQuery
  assert.match(channelsSrc, /if \(typeof abortBatchLastSpeakQuery === "function"\) abortBatchLastSpeakQuery\(\);/);
});

test("v7.29.59: fetchJsonWithTimeout parses Retry-After header onto HTTP error objects", async () => {
  const { ctx } = buildContext({
    globals: {
      fetch: async () => ({
        ok: false,
        status: 429,
        headers: { get: (h) => (h.toLowerCase() === "retry-after" ? "8" : null) },
        text: async () => JSON.stringify({ message: "Too Many Requests" }),
      }),
    },
  });
  let caught = null;
  try {
    await ctx.fetchJsonWithTimeout("/api/content/list-comments?uid=1&page=1");
  } catch (err) {
    caught = err;
  }
  assert.ok(caught);
  assert.equal(caught.status, 429);
  assert.equal(caught.retryAfterMs, 8000);
});

test("v7.29.59: workbench credits & README add Tune (UID 16533) while strictly preserving all prior contributors", () => {
  const workbenchSrc = fs.readFileSync(path.join(ROOT, "src/plugins/core-workbench-base.js"), "utf8");
  const readmeSrc = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");

  // New Tune credit present in both workbench & README
  assert.match(workbenchSrc, /author:\s*"Tune"/);
  assert.match(workbenchSrc, /uid:\s*"16533"/);
  assert.match(workbenchSrc, /https:\/\/www\.nodeseek\.com\/post-543992-1/);
  assert.match(workbenchSrc, /https:\/\/www\.nodeseek\.com\/space\/16533/);

  assert.match(readmeSrc, /\*\*Tune\*\*/);
  assert.match(readmeSrc, /https:\/\/www\.nodeseek\.com\/post-543992-1/);
  assert.match(readmeSrc, /https:\/\/www\.nodeseek\.com\/space\/16533/);

  // Non-destructive guardrail: every existing contributor remains intact
  for (const author of ["花火", "dajie000", "sss1231", "小号", "slugger", "昶-", "Kingrz", "ceocok", "ICMP不可达喵", "80hou"]) {
    assert.ok(workbenchSrc.includes(author), `workbench CREDITS_GROUPS must preserve contributor ${author}`);
    assert.ok(readmeSrc.includes(`**${author}**`), `README must preserve contributor ${author}`);
  }
});
