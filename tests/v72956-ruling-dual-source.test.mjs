import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const ROOT = path.join(import.meta.dirname, "..");

function createUtilsSandbox({ fetchImpl, gmImpl, rulingCache = {} } = {}) {
  const utilsSrc = readCoreModule("02-utils-api");
  const lsStore = new Map();
  const sbox = {
    console,
    Math,
    Date,
    RegExp,
    JSON,
    URL,
    URLSearchParams,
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
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k),
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    document: { body: { classList: { contains: () => true } }, getElementById: () => null, cookie: "" },
    LS: { RULING_CACHE: "nsc_v7_ruling_cache", READ_MAP: "nsc_v7_read_map", USER_CACHE: "nsc_v7_user_cache" },
    CHANNELS: [
      { id: "inside", name: "内版", path: "/categories/inside" },
      { id: "trade", name: "交易", path: "/categories/trade" },
      { id: "daily", name: "日常", path: "/categories/daily" },
    ],
    state: { rulingCache, readMap: {}, userCache: {}, currentUserId: 1 },
    fetch: fetchImpl || (async () => { throw new Error("unexpected fetch"); }),
    GM_xmlhttpRequest: gmImpl || ((opts) => opts.onerror(new Error("gm_unavailable"))),
  };
  sbox.window = sbox;
  vm.createContext(sbox);
  vm.runInContext(utilsSrc, sbox, { filename: "src/02-utils-api.js" });
  return { sbox, lsStore };
}

test("v7.29.56: normalizeNsHelperRecord parses UTC time, floor_index pagination, reason stripping with Chinese commas, undo actions & category mapping", () => {
  const { sbox } = createUtilsSandbox();

  // 1) Punish record with reason containing Chinese comma `、`
  const r1 = sbox.normalizeNsHelperRecord({
    id: 28602,
    created_at: "2026-07-04T01:51:43.000Z",
    date: "2026/7/4 09:51:43",
    admin_name: "xe",
    post_id: 805065,
    comment_id: 11041977,
    floor_index: 0,
    action_type: "coin|suspend|lock",
    coin_diff: -30,
    suspend_days: 1000,
    category: "inside",
    reason: "灌水、拒绝发内版",
    post_url: "https://www.nodeseek.com/post-805065",
    event: "扣除 30 鸡腿、（理由：灌水、拒绝发内版）、禁言 1000 天、锁定帖子、移动到「内行」版块",
  });
  assert.equal(r1.recordId, "28602");
  assert.equal(r1.kind, "punish");
  assert.equal(r1.kindLabel, "处罚");
  assert.equal(r1.pointsDelta, -30);
  assert.equal(r1.muteDays, 1000);
  assert.equal(r1.moveTo, "内版");
  assert.equal(r1.reasonText, "灌水、拒绝发内版");
  assert.equal(r1.cleanActions, "扣除 30 鸡腿、禁言 1000 天、锁定帖子、移动到「内行」版块 · xe");
  assert.equal(r1.beijingTime, "2026-07-04 09:51:43");
  assert.deepEqual({ ...r1.postTarget }, {
    postId: "805065",
    page: "1",
    floorId: "0",
    href: "/post-805065-1#0",
    label: "帖子 #805065 · #0",
  });

  // 2) Pin comment with high floor_index -> exact page math (floor 2683 -> page 269)
  const r2 = sbox.normalizeNsHelperRecord({
    id: 35688,
    created_at: "2027-01-01T15:53:47.000Z",
    admin_name: "dajie000",
    post_id: 1166966,
    floor_index: 2683,
    action_type: "pinComment",
    coin_diff: null,
    suspend_days: null,
    category: null,
    reason: null,
    post_url: "https://www.nodeseek.com/post-1166966",
    event: "置顶评论",
  });
  assert.equal(r2.kind, "other");
  assert.equal(r2.kindLabel, "管理");
  assert.equal(r2.pointsDelta, null);
  assert.deepEqual({ ...r2.postTarget }, {
    postId: "1166966",
    page: "269",
    floorId: "2683",
    href: "/post-1166966-269#2683",
    label: "帖子 #1166966 · #2683",
  });

  // 3) Reward record & undo-reward / undo-punish classification
  const r3 = sbox.normalizeNsHelperRecord({
    id: 16097,
    created_at: "2025-07-18T03:41:45.000Z",
    admin_name: "酒神",
    post_id: 364796,
    floor_index: 0,
    action_type: "coin|postSummary",
    coin_diff: 50,
    reason: "鼓励优质技术文章",
    event: "奖励 50 鸡腿、（理由：鼓励优质技术文章）、加精/设为精华",
  });
  assert.equal(r3.kind, "reward");
  assert.equal(r3.pointsDelta, 50);

  const rUndo = sbox.normalizeNsHelperRecord({
    id: 4473,
    date: "2024/1/14 20:15:50",
    admin_name: "Just纱世里",
    action_type: "coin|postSummary",
    coin_diff: 0,
    event: "取消设为推荐阅读",
  });
  assert.equal(rUndo.kind, "other", "取消设为推荐阅读 must not be misclassified as reward");
  assert.equal(rUndo.beijingTime, "2024-01-14 20:15:50", "date-only UTC+8 fallback must compute exact Beijing time");

  const rUnmute = sbox.normalizeNsHelperRecord({
    id: 5001,
    created_at: "2026-01-01T00:00:00.000Z",
    action_type: "suspend",
    suspend_days: 0,
    event: "解除禁言",
  });
  assert.equal(rUnmute.kind, "other", "解除禁言 must not be misclassified as punish");
});

test("v7.29.56: fetchFromNsHelper handles 200, 404 empty JSON vs Nginx HTML, 400 (no cooldown), 403/503 circuit-breaker cooldown", async () => {
  const calls = [];
  let nextResp = { status: 404, text: JSON.stringify({ username: "Nobody", exact: true, count: 0, records: [] }) };
  const { sbox } = createUtilsSandbox({
    gmImpl: (opts) => {
      calls.push(opts);
      opts.onload({ status: nextResp.status, responseHeaders: "", responseText: nextResp.text });
    },
  });

  // 404 JSON empty record -> ok: true, rows: []
  const emptyRes = await sbox.fetchFromNsHelper("测试 用户");
  assert.equal(emptyRes.ok, true);
  assert.deepEqual(Array.from(emptyRes.rows), []);
  assert.equal(calls[0].url, "https://ns-helper.z1rconium.com/api/search?username=%E6%B5%8B%E8%AF%95%20%E7%94%A8%E6%88%B7&format=json");
  assert.equal(calls[0].anonymous, true);

  // 404 JSON with error:"未找到记录" -> ok: true, rows: []
  nextResp = { status: 404, text: JSON.stringify({ error: "未找到记录" }) };
  const notFoundJson = await sbox.fetchFromNsHelper("Nobody2");
  assert.equal(notFoundJson.ok, true);
  assert.deepEqual(Array.from(notFoundJson.rows), []);

  // 404 Nginx HTML -> throws error (not falsely treated as 0 records)
  nextResp = { status: 404, text: "<html><body>404 Not Found</body></html>" };
  await assert.rejects(() => sbox.fetchFromNsHelper("BadPath"), /HTTP 404/);

  // 400 param error -> returns ok:false WITHOUT setting global cooldown
  nextResp = { status: 400, text: JSON.stringify({ error: "缺少用户名" }) };
  const badParam = await sbox.fetchFromNsHelper("Bad");
  assert.equal(badParam.ok, false);
  assert.equal(badParam.error, "缺少用户名");

  // Next call still executes (400 did not trigger cooldown) -> 503 circuit breaker sets 600s cooldown
  nextResp = { status: 503, text: JSON.stringify({ error: "服务暂时不可用", reason: "整机负载超限，API 熔断中", retry_after: 600 }) };
  const cbRes = await sbox.fetchFromNsHelper("UserA");
  assert.equal(cbRes.ok, false);
  assert.equal(cbRes.error, "整机负载超限，API 熔断中");
  assert.equal(cbRes.retryAfter, 600);
  const countBeforeShortCircuit = calls.length;

  const shortCircuited = await sbox.fetchFromNsHelper("UserB");
  assert.equal(shortCircuited.ok, false);
  assert.equal(calls.length, countBeforeShortCircuit, "503 circuit breaker must short-circuit subsequent requests");
});

test("v7.29.56: mergeCalibratedRulingRows preserves distinct recordIds on same post/hour, prefers ns-helper UTC & floor, and enriches readLevel from xxboxx", () => {
  const { sbox } = createUtilsSandbox();

  const nsRows = [
    sbox.normalizeNsHelperRecord({
      id: 35690,
      created_at: "2027-01-01T15:55:32.000Z",
      admin_name: "xe",
      post_id: 1166966,
      floor_index: 0,
      action_type: "lock",
      event: "锁定帖子",
    }),
    sbox.normalizeNsHelperRecord({
      id: 35689,
      created_at: "2027-01-01T15:54:25.000Z",
      admin_name: "xe",
      post_id: 1166966,
      floor_index: 0,
      action_type: "postSummary",
      event: "解锁帖子",
    }),
    sbox.normalizeNsHelperRecord({
      id: 28188,
      created_at: "2026-06-24T16:48:54.000Z",
      admin_name: "xe",
      post_id: 789535,
      floor_index: 12,
      action_type: "coin|suspend|postSummary",
      coin_diff: -10,
      suspend_days: 3,
      category: "inside",
      reason: "交易拼车勿发日常",
      event: "扣除 10 鸡腿、（理由：交易拼车勿发日常）、禁言 3 天、移动到「内行」版块",
    }),
  ];
  const xxRows = [
    sbox.normalizeRulingRow({
      record_id: 28188,
      reason_text: "交易拼车勿发日常",
      actions_text: "-10鸡腿 移动到 内版 版块 阅读权限被改为1 用户被禁言3天 xe 6/25/2026, 12:48:54 AM",
      action_points_delta: -10,
      action_mute_days: 3,
      action_move_to: "内版",
      action_read_level: 1,
      post_url: "https://www.nodeseek.com/post-789535-1#10837094",
      action_category: "punish",
    }),
    sbox.normalizeRulingRow({
      record_id: 9849,
      reason_text: "灌水警告",
      actions_text: "-5鸡腿 移动到 无意义 版块 FOXCOO 11/16/2024, 8:24:35 AM",
      action_points_delta: -5,
      action_move_to: "无意义",
      post_url: "https://www.nodeseek.com/post-196119-1#0",
      action_category: "punish",
    }),
  ];

  const merged = sbox.mergeCalibratedRulingRows(nsRows, xxRows);
  assert.equal(merged.length, 4, "must keep both distinct same-post IDs (35690, 35689), merge overlapping 28188, and retain xxboxx-only 9849");
  assert.deepEqual(Array.from(merged, (r) => r.recordId), ["35690", "35689", "28188", "9849"]);

  const r28188 = merged.find((r) => r.recordId === "28188");
  assert.equal(r28188.beijingTime, "2026-06-25 00:48:54", "ns-helper exact UTC created_at must take precedence over xxboxx shifted clock");
  assert.equal(r28188.readLevel, 1, "xxboxx readLevel enriches overlapping record");
  assert.match(r28188.cleanActions, /阅读权限 Lv\.1/);
  assert.equal(r28188.postTarget.href, "/post-789535-2#12", "ns-helper real floor_index must beat xxboxx comment-id hash");
  assert.equal(r28188.source, "dual");

  const summary = sbox.summarizeRulingRows(merged);
  assert.equal(summary.pureOtherCount, 2);
  assert.ok(summary.tags.some((t) => t.filter === "other" && t.label === "管理 2"), "non-move management records must be accessible via 管理 tag");
});

test("v7.29.57: primary single-send skips xxboxx when ns-helper is healthy, upgrades legacy v1 cache, and failover preserves newer cached ns-helper records", async () => {
  let nsMode = "ok";
  let xxFetchCount = 0;
  const legacyV1Cache = {
    tongtong: {
      ts: Date.now() - 1000, // fresh under old v1, but missing v:2 so must upgrade!
      username: "TongTong",
      source: "xxboxx",
      rows: [{ recordId: "14447", kind: "punish", kindLabel: "处罚", reasonText: "旧缓存", cleanActions: "-30鸡腿", utcMs: 1747387504000, muteDays: 90, moveTo: "内版", pointsDelta: -30, readLevel: 1, postTarget: null, beijingTime: "2025-05-16 17:25:04", relTime: "" }],
    },
  };

  const { sbox } = createUtilsSandbox({
    rulingCache: legacyV1Cache,
    gmImpl: (opts) => {
      if (nsMode === "ok") {
        opts.onload({
          status: 200,
          responseHeaders: "",
          responseText: JSON.stringify({
            username: "TongTong",
            exact: true,
            count: 2,
            records: [
              { id: 35700, created_at: "2027-01-02T01:00:00.000Z", admin_name: "xe", post_id: 900001, floor_index: 0, action_type: "coin", coin_diff: -20, reason: "今日新罚单", event: "扣除 20 鸡腿、（理由：今日新罚单）" },
              { id: 14447, created_at: "2025-05-16T01:25:04.000Z", admin_name: "酒神", post_id: 340551, floor_index: 0, action_type: "coin|suspend", coin_diff: -30, suspend_days: 90, category: "inside", reason: "旧罚单", event: "扣除 30 鸡腿、禁言 90 天" },
            ],
          }),
        });
      } else {
        opts.onload({
          status: 503,
          responseHeaders: "",
          responseText: JSON.stringify({ error: "服务暂时不可用", reason: "整机负载超限，API 熔断中", retry_after: 600 }),
        });
      }
    },
    fetchImpl: async () => {
      xxFetchCount += 1;
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          ok: true,
          rows: [
            { record_id: 14447, reason_text: "旧罚单", actions_text: "-30鸡腿 5/16/2025, 9:25:04 AM", action_points_delta: -30, action_mute_days: 90, action_read_level: 1, action_category: "punish", post_url: "/post-340551-1#0" },
          ],
        }),
      };
    },
  });

  // 1) Legacy v1 cache upgrades via single ns-helper request; zero calls to api.xxboxx.de
  const primaryRes = await sbox.fetchUserRulingRecords("TongTong", false);
  assert.equal(primaryRes.ok, true);
  assert.equal(primaryRes.source, "ns-helper");
  assert.equal(primaryRes.fallbackUsed, false);
  assert.equal(primaryRes.degraded, false);
  assert.equal(primaryRes.rows.length, 2);
  assert.equal(primaryRes.addedCount, 1, "incremental delta must count the 1 newly discovered record (35700)");
  assert.equal(xxFetchCount, 0, "primary single-send must NOT call api.xxboxx.de when ns-helper succeeds");
  assert.equal(sbox.state.rulingCache.tongtong.v, 2);

  // 2) Later force refresh when ns-helper hits 503 circuit breaker -> failover to api.xxboxx.de
  //    MUST preserve newer cached record 35700 incrementally (non-regressive merge)!
  nsMode = "503";
  const failoverRes = await sbox.fetchUserRulingRecords("TongTong", true);
  assert.equal(failoverRes.ok, true);
  assert.equal(failoverRes.source, "xxboxx");
  assert.equal(failoverRes.fallbackUsed, true);
  assert.equal(failoverRes.degraded, true);
  assert.equal(xxFetchCount, 1, "failover must invoke api.xxboxx.de once when ns-helper is unavailable");
  assert.equal(failoverRes.sourceErrors["ns-helper"], "整机负载超限，API 熔断中");
  assert.equal(failoverRes.rows.length, 2, "failover lagging backup must NOT wipe newer cached ns-helper record 35700");
  assert.equal(failoverRes.rows[0].recordId, "35700");
});

test("v7.29.57: workbench credits & README preserve all three ruling contributors (slugger, 昶-, Kingrz) without deletion", () => {
  const workbenchSrc = fs.readFileSync(path.join(ROOT, "src/plugins/core-workbench-base.js"), "utf8");
  const readmeSrc = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const profileSrc = readCoreModule("08-profile-right");

  // Workbench credits keep slugger, 昶- (UID 24766), and Kingrz (UID 26917)
  assert.match(workbenchSrc, /author:\s*"slugger"/);
  assert.match(workbenchSrc, /author:\s*"昶-"/);
  assert.match(workbenchSrc, /uid:\s*"24766"/);
  assert.match(workbenchSrc, /author:\s*"Kingrz"/);
  assert.match(workbenchSrc, /uid:\s*"26917"/);
  assert.match(workbenchSrc, /https:\/\/www\.nodeseek\.com\/post-1128386-1/);
  assert.match(workbenchSrc, /https:\/\/www\.nodeseek\.com\/space\/26917/);
  assert.match(workbenchSrc, /ns-helper\.z1rconium\.com/);

  // README preserves all three contributors
  assert.match(readmeSrc, /\*\*slugger\*\*/);
  assert.match(readmeSrc, /\*\*昶-\*\*/);
  assert.match(readmeSrc, /\*\*Kingrz\*\*/);
  assert.match(readmeSrc, /https:\/\/www\.nodeseek\.com\/post-1128386-1/);
  assert.match(readmeSrc, /https:\/\/ns-helper\.z1rconium\.com\//);

  // Profile modal renders clean primary strip and failover badge only on fallback
  assert.match(profileSrc, /兜底源/);
  assert.match(profileSrc, /filterKey === "other"/);
});

test("v7.29.57: openUserProfileModal keeps primary strip clean and shows 兜底源 badge with primary reason on failover", async () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const profileSrc = readCoreModule("08-profile-right");
  const rulingStrip = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector: () => ({ innerHTML: "", textContent: "", scrollTop: 0, querySelectorAll: () => [] }),
  };
  const makeNode = () => ({
    setAttribute() {},
    removeAttribute() {},
    remove() {},
    replaceWith() {},
    before() {},
    isEqualNode: () => true,
    textContent: "",
    dataset: {},
    querySelector: () => makeNode(),
  });
  const modal = {
    querySelector: (sel) => {
      if (sel === "#nsc-profile-ruling-dialog[open]") return dialog.open ? dialog : null;
      if (sel === "#nsc-profile-ruling-dialog") return dialog;
      if (sel === "#nsc-p-ruling-strip") return rulingStrip;
      if (sel === "#nsc-p-follow") return { dataset: {}, setAttribute() {}, removeAttribute() {}, querySelector: () => ({ textContent: "", dataset: {} }) };
      if (sel === "#nsc-p-recent-speech") return { querySelector: () => ({ textContent: "", hidden: true }) };
      if (sel === "#nsc-p-transfer") return { setAttribute() {}, hidden: false, querySelector: () => ({ textContent: "" }) };
      if (sel === ".nsc-profile-transfer-form") return { setAttribute() {}, hidden: true, reset() {}, querySelector: () => ({ setAttribute() {}, addEventListener() {} }) };
      if (sel === ".nsc-profile-btns") return { children: [], insertBefore() {} };
      return makeNode();
    },
    replaceChildren() {},
  };
  const backdrop = { classList: { add() {}, remove() {}, contains: () => true } };

  const ctx = {
    console, Math, Date, RegExp, JSON, URL, URLSearchParams, Set, Map, Array, Object, String, Number, Boolean, Promise, Error,
    AbortController, TextDecoder, TextEncoder, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://www.nodeseek.com", pathname: "/", href: "https://www.nodeseek.com/" },
    document: {
      body: { classList: { contains: () => true } },
      cookie: "",
      getElementById: (id) => (id === "nsc-profile-backdrop" ? backdrop : id === "nsc-profile-modal" ? modal : null),
      createElement: (tag) => (tag === "template" ? { innerHTML: "", content: { querySelector: () => null } } : {}),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    ICONS: { close: "x", refresh: "r", external: "e", leg: "", award: "", edit: "", replyMe: "", userFollow: "", userFollowing: "", bell: "", carpool: "", shieldOff: "", inside: "", eye: "", pm: "", home: "", stardust: "", trade: "" },
    LS: { RULING_CACHE: "nsc_v7_ruling_cache", READ_MAP: "nsc_v7_read_map", USER_CACHE: "nsc_v7_user_cache", LAST_SPEAK_CACHE: "nsc_v7_last_speak_cache" },
    CHANNELS: [],
    state: {
      currentUserId: 1,
      rulingAutoQuery: true,
      rulingCache: {},
      lastSpeakCache: {},
      followData: { items: [], loaded: true, loading: false },
      blacklist: [],
      blockListState: { items: [], loaded: true },
      friends: [],
      signatureCache: {},
      userCache: {},
      registry: { userActions: [] },
    },
    fetch: async () => { throw new Error("unused"); },
    GM_xmlhttpRequest: (opts) => opts.onerror(new Error("unused")),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(`${utilsSrc}\n${profileSrc}`, ctx, { filename: "ruling-profile-modal.js" });

  ctx.renderRightBody = ctx.renderUserHubIfOpen = ctx.syncUserBadgeToChatDom = () => {};
  ctx.fetchUserProfile = async () => ({ uid: "26917", name: "Kingrz", avatar: "/avatar/26917.png", level: "Lv4", days: "300天" });

  // 1) Primary success: clean strip with no failover badge
  ctx.fetchUserRulingRecords = async () => ({
    ok: true,
    source: "ns-helper",
    fallbackUsed: false,
    degraded: false,
    sourceErrors: {},
    rows: [{ recordId: "35701", kind: "other", kindLabel: "管理", reasonText: "-", cleanActions: "锁定帖子 · xe", muteDays: 0, moveTo: "", pointsDelta: null, utcMs: Date.now() }],
  });
  await ctx.openUserProfileModal({ uid: "26917", name: "Kingrz", avatar: "/avatar/26917.png" });
  assert.match(rulingStrip.innerHTML, /记录 1/);
  assert.doesNotMatch(rulingStrip.innerHTML, /兜底源/);

  // 2) Failover to xxboxx: displays 兜底源 badge and primary outage reason tooltip
  ctx.fetchUserRulingRecords = async () => ({
    ok: true,
    source: "xxboxx",
    fallbackUsed: true,
    degraded: true,
    sourceErrors: { "ns-helper": "整机负载超限，API 熔断中" },
    rows: [{ recordId: "14447", kind: "punish", kindLabel: "处罚", reasonText: "违规", cleanActions: "-10鸡腿", muteDays: 0, moveTo: "", pointsDelta: -10, utcMs: Date.now() }],
  });
  await ctx.openUserProfileModal({ uid: "26917", name: "Kingrz", avatar: "/avatar/26917.png" });
  assert.match(rulingStrip.innerHTML, />兜底源</);
  assert.match(rulingStrip.innerHTML, /整机负载超限，API 熔断中/);
});
