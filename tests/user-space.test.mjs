import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const files = ["02-utils-api", "08-profile-right"];
const source = files.map((file) => readCoreModule(file));
const scripts = source.map((text, index) => new vm.Script(text, { filename: files[index] }));
const now = Date.parse("2026-04-08T12:00:00Z");
const hourAgo = "2026-04-08T11:00:00Z";
const profileModal = source[1].slice(source[1].indexOf("  async function openUserProfileModal"), source[1].indexOf("  const BATCH_DELAY_PRESETS"));
const styles = readCoreModule("03-styles");

test("profile mounts one flat action group only on open, with recent speech outside the signature", () => {
  assert.equal((profileModal.match(/class="nsc-profile-actions"/g) || []).length, 1);
  assert.match(profileModal, /previousInfo \? "" : `<div class="nsc-profile-actions" role="group"/);
  assert.deepEqual(Array.from(profileModal.matchAll(/\$\{actionButton\("(\w+)"/g), ([, id]) => id),
    ["follow", "friend", "black", "only", "pm", "space", "transfer"]);
  assert.match(profileModal, /else \{\s*modal\.replaceChildren\(next\.content\);\s*syncRecentSpeech = _openProfileSpeech = bindProfileRecentSpeech/);
  assert.match(profileModal, /id="nsc-p-ruling-strip"[\s\S]*class="nsc-profile-stats"[\s\S]*鸡腿[\s\S]*星辰[\s\S]*主题[\s\S]*评论/);
  assert.match(profileModal, /class="nsc-profile-recent-heading">\s*<h3[^>]*>最近发言<\/h3>\s*<span role="status"><\/span>/);
  assert.match(styles, /\.nsc-profile-recent-speech button:not\(\[hidden\]\) \{[^}]*white-space: nowrap; text-overflow: ellipsis;/);
  assert.match(styles, /\.nsc-profile-stats button \{ border: 0; background: transparent; \}/);
  assert.match(styles, /\.nsc-profile-stats button:focus-visible \{[^}]*outline:/);
  assert.match(source[1], /\{ id: "posts", label: "主题帖" \},\s*\{ id: "comments", label: "历史评论" \}/);
  assert.doesNotMatch(source[1], /条历史回复（点击|篇主题帖（点击/);
  assert.match(profileModal, /<section class="nsc-profile-recent-speech"[^>]+>[\s\S]*?<button type="button" hidden><\/button>\s*<\/section>[\s\S]*?<div class="nsc-profile-sig">/);
  assert.doesNotMatch(profileModal + styles, /nsc-last-speak-inline/);
  assert.match(profileModal, /class="nsc-profile-stats"[\s\S]*鸡腿[\s\S]*星辰[\s\S]*class="nsc-profile-recent-speech"/);
  assert.doesNotMatch(profileModal, /nsc-p-last|查询最近发言/);
  assert.match(styles, /\.nsc-profile-actions \{[^}]*display: flex;[^}]*flex-wrap: wrap;/);
  assert.match(styles, /\.nsc-profile-actions button svg \{[^}]*width: 14\.5px; height: 14\.5px; stroke-width: 1\.75;/);
});

test("recent speech automatically reads once when UID arrives and opens the exact floor after hydration", async () => {
  const reads = [], opened = [];
  const status = {}, resultButton = {};
  const section = { querySelector: s => s === "button" ? resultButton : status };
  let current = true;
  const ctx = load({ openPostInChat: post => opened.push(post) });
  ctx.closeUserProfileModal = () => { current = false; };
  ctx.fetchUserLastSpeak = uid => new Promise(resolve => reads.push({ uid, resolve }));
  const sync = ctx.bindProfileRecentSpeech(section, () => current);
  for (const uid of ["", true, "17&x=1", "2e1", "0", "9007199254740993", [17]]) sync({ uid });
  assert.deepEqual(reads, []);
  assert.match(status.textContent, /待识别/);
  const pending = sync({ uid: 17, name: "initial" });
  assert.equal(sync({ uid: "17", name: "resolved", avatar: "/avatar/17.png" }), pending);
  assert.deepEqual(reads.map(r => r.uid), ["17"]);
  assert.equal(status.textContent, "查询中…");
  reads[0].resolve({ ts: now, timeStr: "2小时前", timestampMs: now - 3600_000, title: "主题", postId: "12",
    postUrl: "/post-12-2", floorId: 11, replyVerified: true, replyText: "<img onerror=alert(1)> 真实回复" });
  await pending;
  assert.equal(status.textContent, "1小时前");
  assert.equal(resultButton.hidden, false);
  assert.equal(resultButton.textContent, "<img onerror=alert(1)> 真实回复");
  assert.equal(resultButton.innerHTML, undefined);
  resultButton.onclick();
  assert.equal(opened[0].targetFloor, "11");
  assert.equal(opened[0].url, "/post-12-2");
  assert.equal(opened[0].title, "主题");
  assert.equal(opened[0].author, "resolved");
  assert.equal(current, false);
});

test("recent speech discards replaced users and shows read failure without manual controls", async () => {
  const reads = [], status = {}, resultButton = {};
  const section = { querySelector: s => s === "button" ? resultButton : status };
  const ctx = load();
  ctx.fetchUserLastSpeak = uid => new Promise(resolve => reads.push({ uid, resolve }));
  const sync = ctx.bindProfileRecentSpeech(section, () => true);
  const stale = sync({ uid: 17 });
  const latest = sync({ uid: 18 });
  reads[0].resolve({ timeStr: "旧结果", postUrl: "/post-1-1" });
  await stale;
  assert.equal(status.textContent, "查询中…");
  assert.equal(resultButton.hidden, true);
  reads[1].resolve({ ts: 0, timeStr: "查询失败" });
  await latest;
  assert.match(status.textContent, /读取失败/);
  assert.equal(sync({ uid: 18 }), latest);
  assert.deepEqual(reads.map(r => r.uid), ["17", "18"]);
  assert.equal(resultButton.hidden, true);
});

test("profile relations have distinct pressed labels and keep follow feedback out of layout", () => {
  const followClick = profileModal.slice(profileModal.indexOf("followBtn.onclick"), profileModal.indexOf("const transferButton"));
  assert.doesNotMatch(followClick, /setActionStatus/);
  assert.match(followClick, /toggleNativeFollow\(info, !active/);
  assert.match(profileModal, /active \? "取消关注" : "关注"/);
  assert.match(profileModal, /friendActive \? "已加好友" : "好友"/);
  assert.match(profileModal, /blackActive \? "已屏蔽" : "屏蔽"/);
  assert.match(profileModal, /toggleFriend\(info, \{ localOnly: true \}\)/);
  assert.match(styles, /\.nsc-profile-sr-status \{[^}]*position: absolute;/);
});

test("profile ruling details open only from a click in a fixed native modal", () => {
  assert.match(profileModal, /btn\.onclick = \(\) => openRecords\(btn\)/);
  assert.match(profileModal, /dialog\.showModal\(\)/);
  assert.match(profileModal, /close\.onclick = \(\) => dialog\.close\(\)/);
  assert.match(profileModal, /outsideDown && e\.target === dialog/);
  assert.match(profileModal, /invoker\.focus\(/);
  assert.doesNotMatch(profileModal, /mouseenter|mouseleave|hover-tip/);
  assert.match(styles, /\.nsc-profile-ruling-dialog \{[^}]*position: fixed;/);
  assert.match(styles, /\.nsc-profile-ruling-detail \{[^}]*overflow-y: auto/);
});

test("rules shield and label share one inline-flex container", () => {
  const channels = readCoreModule("06-channels-messages");
  assert.match(channels, /<span class="nsc-rule-icon-label">\$\{ICONS\.ruling\}<span>精选版规/);
  assert.match(styles, /\.nsc-rule-icon-label, #nsc-rules-toggle-btn, #nsc-rule-add-btn \{ display: inline-flex; align-items: center;/);
  assert.doesNotMatch(styles, /\.nsc-rules-toggle-btn(?:\s|\.)/);
});

function load(overrides = {}) {
  const ctx = vm.createContext({
    URL,
    setTimeout,
    clearTimeout,
    Date: class extends Date { static now() { return now; } },
    window: {}, LS: {}, state: { lastSpeakCache: {} }, ...overrides,
  });
  for (const script of scripts) script.runInContext(ctx);
  return ctx;
}

test("content timestamps prefer valid API dates, then old cache fields", () => {
  const { getContentRowTime } = load();
  for (const item of [
    { created_at: hourAgo, createdAt: now, timeText: "2h ago" },
    { created_at: "bad date", createdAt: hourAgo },
    { timestampMs: now - 3600_000 },
    { timeTitle: hourAgo, timeText: "2h ago" },
    { time: (now - 3600_000) / 1000 },
  ]) {
    const result = getContentRowTime(item);
    assert.equal(result.text, "1小时前");
    assert.equal(result.timestampMs, now - 3600_000);
  }
  assert.equal(getContentRowTime({ timeText: "2h ago" }).text, "2小时前");
  assert.equal(getContentRowTime({ timeStr: "3天前" }).text, "3天前");
  assert.equal(getContentRowTime({ createdAt: "bad date" }).text, "");
});

test("last speak accepts createdAt without requesting a post page", async () => {
  const calls = [];
  const ctx = load();
  ctx.apiGetJson = async url => {
    calls.push(url);
    return { success: true, comments: [{ post_id: 12, floor_id: 11, createdAt: hourAgo }] };
  };
  ctx.scheduleSaveJson = () => {};
  const result = await ctx.fetchUserLastSpeak(5);
  assert.equal(result.timeStr, "1小时前");
  assert.equal(result.timestampMs, now - 3600_000);
  assert.deepEqual(calls, ["/api/content/list-comments?uid=5&page=1"]);
});

function speechHarness(ctx) {
  const status = {}, button = {};
  let visible = true;
  const sync = ctx.bindProfileRecentSpeech({ querySelector: s => s === "button" ? button : status }, () => visible);
  return { status, button, sync, hide() { visible = false; sync.pause(); }, show() { visible = true; sync.resume(); } };
}

function replyPageNode(id, uid, text) {
  return { id: String(id), querySelector(selector) {
    if (selector.endsWith(".author-name")) return { getAttribute: () => `/space/${uid}` };
    if (selector === ":scope > article.post-content") return { cloneNode() {
      const leftovers = new Set(["引用", "脚本"]);
      return { querySelectorAll: () => Array.from(leftovers, value => ({ remove: () => leftovers.delete(value) })),
        get textContent() { return [...leftovers, text].join(" "); } };
    } };
    return null;
  } };
}

function setupSpeechReads(rows, pageNodes, overrides = {}) {
  const calls = [];
  const ctx = load({ AbortController, setTimeout, clearTimeout, URL,
    DOMParser: class { parseFromString() { return { querySelector: () => null, querySelectorAll: () => pageNodes }; } }, ...overrides });
  ctx.apiGetJson = async url => { calls.push(url); return { success: true, comments: rows }; };
  ctx.fetchWithTimeout = async url => { calls.push(url); return { ok: true, text: async () => "" }; };
  ctx.scheduleSaveJson = () => {};
  return { ctx, calls };
}

test("recent speech shares space's comment page, skips main posts, and reads only the matched reply body", async () => {
  const rows = [{ post_id: 99, floor_id: 0, title: "不是评论", text: "主楼正文" },
    { post_id: 12, floor_id: 11, title: "主题标题", created_at: hourAgo },
    { post_id: 12, floor_id: 10, title: "较早评论", text: "较早回复" }];
  const { ctx, calls } = setupSpeechReads(rows, [replyPageNode(12, 17, "另一楼"), replyPageNode(11, 17, "目标\n 正文")]);
  const first = speechHarness(ctx);
  const [list, legacy] = await Promise.all([ctx.readContentPage("17", "comments", 1), ctx.fetchUserLastSpeak(17), first.sync({ uid: 17 })]);
  assert.equal(list, rows);
  assert.equal(legacy.title, "不是评论", "existing consumers still receive the first list row");
  assert.equal(legacy.link, "/post-99-1#0");
  assert.equal(legacy.timeStr, "近期发言");
  assert.equal(first.status.textContent, "1小时前");
  assert.equal(first.button.textContent, "目标 正文");
  const reopened = speechHarness(ctx);
  await reopened.sync({ uid: 17 });
  assert.equal(reopened.button.textContent, first.button.textContent);
  assert.deepEqual(calls, ["/api/content/list-comments?uid=17&page=1", "/post-12-2"]);
});

test("latest comment with an unverified floor never falls back to an older reply", async () => {
  const { ctx, calls } = setupSpeechReads([
    { post_id: 12, title: "主题", created_at: hourAgo },
    { post_id: 13, floor_id: 11, text: "较早回复" },
  ], []);
  const { button, status, sync } = speechHarness(ctx);
  await sync({ uid: 17 });
  assert.equal(button.hidden, true);
  assert.equal(status.textContent, "1小时前 · 正文不可用");
  assert.deepEqual(calls, ["/api/content/list-comments?uid=17&page=1"]);
});

test("recent speech never reads another author's or a duplicate floor, and missing detail is not retried on reopen", async () => {
  for (const pageNodes of [[replyPageNode(11, 99, "他人正文"), replyPageNode(12, 17, "同人错楼")],
    [replyPageNode(11, 17, "疑似正文"), replyPageNode(11, 17, "重复楼层")], []]) {
    const { ctx, calls } = setupSpeechReads([{ post_id: 12, floor_id: 11, title: "不可用标题", created_at: hourAgo }], pageNodes);
    for (let n = 0; n < 2; n++) {
      const { button, sync } = speechHarness(ctx);
      await sync({ uid: 17 });
      assert.equal(button.textContent, "正文不可用");
      assert.equal(button.hidden, false);
    }
    assert.deepEqual(calls, ["/api/content/list-comments?uid=17&page=1", "/post-12-2"]);
  }
});

test("recent speech uses the loaded exact floor and jumps without reopening that post", async () => {
  const jumps = [];
  const { ctx, calls } = setupSpeechReads([{ post_id: 12, floor_id: 11, title: "主题", created_at: hourAgo }], [], {
    document: { createElement() { return { content: replyPageNode(11, 17, "已加载正文").querySelector(":scope > article.post-content") }; } },
    state: { lastSpeakCache: {}, currentPostId: "12", currentRoom: { pid: "12", flatComments: [{ floorId: "11", uid: "17", bodyHtml: "<p>已加载正文</p>" }] } },
    jumpToFloor: floor => jumps.push(floor), openPostInChat: () => assert.fail("openPostInChat would reload the room"),
  });
  ctx.closeUserProfileModal = () => {};
  const { button, sync } = speechHarness(ctx);
  await sync({ uid: 17 });
  assert.equal(button.textContent, "已加载正文");
  button.onclick();
  assert.deepEqual(jumps, ["11"]);
  assert.deepEqual(calls, ["/api/content/list-comments?uid=17&page=1"]);
});

test("hiding the profile aborts its detail and cannot refill it with a stale reply", async () => {
  const { ctx, calls } = setupSpeechReads([{ post_id: 12, floor_id: 11, created_at: hourAgo }], []);
  let signal, finish, started;
  const start = new Promise(resolve => { started = resolve; });
  ctx.fetchWithTimeout = (_url, opts) => new Promise(resolve => { signal = opts.signal; finish = resolve; started(); });
  const view = speechHarness(ctx);
  const pending = view.sync({ uid: 17 });
  await start;
  view.hide();
  assert.equal(signal.aborted, true);
  finish({ ok: false });
  await pending;
  assert.equal(view.button.hidden, true);
  assert.deepEqual(calls, ["/api/content/list-comments?uid=17&page=1"]);
});

test("space rows show only time on the right and keep known reply floors on the left", () => {
  const opened = [];
  let closed = 0;
  const ctx = load({
    document: { createElement() { return { addEventListener(_, click) { this.click = click; } }; } },
    openPostInChat(post) { opened.push(post); },
  });
  const info = { name: "Seeker", avatar: "/avatar/5.png" };
  const close = () => { closed++; };
  const post = ctx.renderSpaceContentRow({ post_id: 12, category: "daily", createdAt: hourAgo }, "posts", info, [], close);
  const comment = ctx.renderSpaceContentRow({ post_id: 12, floor_id: 11, text: "reply", timeText: "2h ago" }, "comments", info, [], close);
  assert.equal(post.className, "nsc-hub-row nsc-space-content-row");
  assert.doesNotMatch(post.innerHTML + comment.innerHTML + styles, /nsc-space-content-(?:id|meta)/);
  assert.match(post.innerHTML, /<\/div>\s*<span class="nsc-space-content-time" title="[^"]+">1小时前<\/span>\s*$/);
  assert.match(comment.innerHTML, /class="nsc-hub-row-sub"><span>#11<\/span>.*reply.*<\/div>\s*<\/div>\s*<span class="nsc-space-content-time" title="">2小时前<\/span>\s*$/);
  assert.doesNotMatch(comment.innerHTML, /直达/);
  assert.match(ctx.renderSpaceContentRow({ id: 12 }, "posts", info, [], close).innerHTML, /class="nsc-space-content-time" title="">—<\/span>/);
  const missingFloor = ctx.renderSpaceContentRow({ post_id: 12, title: "话题" }, "comments", info, [], close);
  assert.doesNotMatch(missingFloor.innerHTML, /#\d/);
  post.click();
  comment.click();
  missingFloor.click();
  assert.equal(closed, 3);
  assert.equal(opened[2].url, "/post-12-1");
  assert.equal(opened[2].targetFloor, undefined);
  assert.equal(opened[0].url, "/post-12-1");
  assert.equal(opened[0].author, "Seeker");
  assert.equal(opened[1].url, "/post-12-2");
  assert.equal(opened[1].targetFloor, "11");
});

test("post reward uses the same ordered list and four cells (1 cell = 1 post = 5 legs) for supported count and reward inputs", () => {
  const { buildOfficialProgressBars, buildSegmentedCellsHtml } = load();
  const tag = "今日发帖可得鸡腿";
  const cases = [
    [{ discussion: { discussionUsed: 1, maxDiscussion: 4 } }, [], []],
    [{ discussion: { success: false }, post: { used: "5", max: "20" } }, [], []],
    [null, [], [{ label: "今日发帖额度", used: 1, max: 4 }]],
    [{ post: { used: 0, max: 4 } }, [{ label: tag, used: 5, max: 20 }], []],
    [{ discussion: { used: 1, max: 7 }, post: { postUsed: 1, maxPost: 4 } }, [], []],
  ];
  for (const [scope, scraped, extras] of cases) {
    const bars = buildOfficialProgressBars({ legs: 75, level: "Lv1" }, { maxFreeLike: 5 }, { ...scope, comment: { used: 2, max: 10 } }, scraped, extras);
    const post = bars[1];
    assert.equal(post.label, tag);
    assert.equal(bars.filter((bar) => bar.label === tag).length, 1);
    assert.equal(post.used, 5);
    assert.equal(post.max, 20);
    assert.equal(post.displayCells, 4);
    assert.equal(post.rightLabel, "4 帖 × 5 鸡腿");
    const html = buildSegmentedCellsHtml(post.used, post.max, post.displayCells);
    assert.equal((html.match(/class="nsc-lv-cell\b/g) || []).length, 4);
    assert.equal((html.match(/is-filled/g) || []).length, 1);
    assert.doesNotMatch(html, /is-partial/);
    // 2 posts = 10 legs fills exactly 2 full cells with zero partial cell
    const twoPostsHtml = buildSegmentedCellsHtml(10, 20, post.displayCells);
    assert.equal((twoPostsHtml.match(/class="nsc-lv-cell\b/g) || []).length, 4);
    assert.equal((twoPostsHtml.match(/is-filled/g) || []).length, 2);
    assert.doesNotMatch(twoPostsHtml, /is-partial/);
    const other = bars.filter((bar) => bar !== post);
    assert.deepEqual(Array.from(other, (bar) => bar.displayCells), [undefined, undefined, undefined, undefined]);
    assert.deepEqual(Array.from(other, (bar) => buildSegmentedCellsHtml(bar.used, bar.max).match(/class="nsc-lv-cell\b/g).length), [20, 10, 5, 5]);
  }
});

test("unverified post readings stay unknown and unrelated progress keeps its own scale", () => {
  const { buildOfficialProgressBars, parseExtraProgressItems } = load();
  const tag = "今日发帖可得鸡腿";
  for (const discussion of [null, { success: false, used: 1, max: 4 }, { used: 1 }, { max: 4 },
    { used: "", max: 4 }, { used: false, max: 4 }, { used: 5, max: 4 }, { used: 1, max: 10 },
    { label: "每日发帖上限", used: 1, max: 4 }]) {
    const scope = { discussion };
    const scraped = [{ label: "每周发帖上限", used: 2, max: 8 }, { label: tag, used: 1, max: 5 }];
    const extras = [...parseExtraProgressItems({ post: { used: 1, max: 4 } }, scope, ""), { label: "每周发帖上限", used: 1, max: 8 }];
    const bars = buildOfficialProgressBars({}, {}, scope, scraped, extras);
    assert.equal(bars[0].label, tag);
    assert.equal(bars[0].max, 20);
    assert.equal(bars[0].used, null);
    const weekly = bars.filter(bar => bar.label === "每周发帖上限");
    assert.deepEqual(Array.from(weekly, bar => [bar.used, bar.max, bar.displayCells]), [[2, 8, undefined]]);
    assert.equal(bars.some(bar => ["今日 discussion", "post"].includes(bar.label)), false);
  }
});

test("Hub refresh renders one reward card in the common list and ignores a stale official read", async () => {
  const scrapes = [];
  const progress = { data: null, loading: false };
  const node = () => ({ dataset: {}, style: {}, addEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
  const nodes = Object.fromEntries(["body", "subbar", "close", "tabs", "native-link"].map(id => [`#nsc-hub-${id}`, node()]));
  const body = nodes["#nsc-hub-body"];
  const modal = { dataset: {}, querySelector: (sel) => nodes[sel], querySelectorAll: () => [] };
  const ctx = load({ ICONS: {}, state: { currentUserId: 5, hubTab: "progress", hubData: { progress }, unreadCounts: {}, registry: {}, userCache: {} },
    document: { getElementById: () => ({ querySelector: () => modal, classList: { contains: () => true } }) },
    fetch: async () => ({ ok: false }),
  });
  ctx.detectCurrentUser = () => {};
  ctx.fetchUserProfile = async () => ({ legs: 75, level: "Lv1" });
  ctx.syncTodayCheckinGainIfNeeded = async () => {};
  ctx.withHiddenIframe = () => new Promise(resolve => scrapes.push(resolve));
  const tag = "今日发帖可得鸡腿";
  const card = () => {
    const list = body.innerHTML.split('class="nsc-lv-progress-list"')[1];
    const cards = list.split('class="nsc-lv-progress-item"').slice(1);
    assert.match(cards[0], /等级进度/);
    assert.match(cards[1], new RegExp(tag));
    assert.equal(cards.filter(html => html.includes(tag)).length, 1);
    assert.equal((cards[1].match(/class="nsc-lv-cell\b/g) || []).length, 4);
    return cards[1];
  };
  await ctx.loadHubProgress();
  assert.match(card(), /— \/ 20/);
  await ctx.loadHubProgress(true);
  scrapes[0]([{ label: tag, used: 20, max: 20 }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(card(), /— \/ 20/);
  scrapes[1]([{ label: tag, used: 0, max: 20 }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(card(), />0 \/ 20</);
  assert.equal(nodes["#nsc-hub-native-link"].href, "/progress");
});

test("strict social list distinguishes official empty lists from unverifiable replies", () => {
  const { parseOfficialSocialList } = load();
  assert.equal(parseOfficialSocialList({ success: true, memberList: [] }).length, 0);
  for (const data of [null, {}, { success: true }, { success: false, memberList: [] },
    { memberList: [{ member_name: "no uid" }] }, { memberList: [{ member_id: true }] },
    { memberList: [{ member_id: 17 }, null] }, { memberList: {} }, { memberList: [{ uid: 0 }] }]) {
    assert.equal(parseOfficialSocialList(data), null);
  }
  assert.deepEqual(Array.from(parseOfficialSocialList({ memberList: [
    { member_id: 17, member_name: " same " }, { uid: "17" }, { uid: "99", name: "same" },
  ] }), ({ uid, name }) => [uid, name]), [["17", "same"], ["99", "same"]]);
});

function loadFollow(overrides = {}) {
  const ctx = load({ AbortController, setTimeout(fn) { queueMicrotask(fn); }, clearTimeout() {},
    state: { currentUserId: 1, followData: { items: [{ uid: "99", name: "same" }], loaded: true } }, ...overrides });
  ctx.renderRightBody = ctx.renderUserHubIfOpen = () => {};
  return ctx;
}

const followTarget = { uid: 17, name: "same" };

test("official block waits for the list and never reports unknown or unchanged state as success", async () => {
  const ctx = load({ state: { blacklist: [], blockListState: {}, friends: [{ name: "target" }] } });
  ctx.saveJson = ctx.safeSetLs = ctx.renderRightBody = ctx.renderTopicList = ctx.applyMessageFilters = () => {};
  const target = { uid: 17, name: "target" };
  const posts = [];
  const blocked = { data: [{ block_member_id: 17, block_member_name: "target" }] };
  let list = { success: false, data: [] };
  let after = blocked;
  ctx.apiPostJson = async url => { posts.push(url); list = after; };
  ctx.fetchJsonWithTimeout = async (url, opts) => {
    assert.equal(url, "/api/block-list/list");
    assert.equal(opts.cache, "no-store");
    return list;
  };
  const add = ctx.setOfficialBlock(target, true);
  assert.match((await ctx.setOfficialBlock(target, true)).message, /进行中/);
  assert.equal((await add).ok, false);
  assert.equal(posts.length, 0);
  list = { data: [] };
  assert.equal((await ctx.setOfficialBlock(target, true)).action, "added");
  assert.equal((await ctx.setOfficialBlock(target, true)).ok, true);
  assert.equal(ctx.isOfficiallyBlocked({ uid: 17, name: "new name" }), true);
  assert.equal(ctx.state.friends.length, 1);
  assert.equal((await ctx.setOfficialBlock(target, false)).ok, false);
  assert.equal(ctx.isOfficiallyBlocked(target), true);
  after = { data: [{}] };
  assert.equal((await ctx.setOfficialBlock(target, false)).ok, false);
  assert.equal(ctx.isOfficiallyBlocked(target), true);
  list = blocked;
  after = { data: [] };
  assert.equal((await ctx.setOfficialBlock(target, false)).action, "removed");
  assert.deepEqual(posts.map(path => path.split("/").at(-1)), ["add", "del", "del", "del"]);
});

test("follow list deduplicates loading, retries a failed read, and discards stale accounts", async () => {
  const ctx = loadFollow();
  const requests = [];
  ctx.state.followData.loaded = false;
  ctx.apiGetJson = (url, opts) => new Promise(resolve => requests.push({ url, opts, resolve }));
  const read = ctx.fetchFansOrFollow("follow");
  assert.equal(ctx.fetchFansOrFollow("follow"), read);
  assert.equal(ctx.officialFollowActive(17), null);
  await Promise.resolve();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "/api/fans/follow");
  assert.equal(requests[0].opts.method, "GET");
  assert.equal(requests[0].opts.cache, "no-store");
  requests[0].resolve({ success: true });
  assert.equal(await read, null);
  assert.equal(ctx.officialFollowActive(17), null);
  assert.equal(ctx.state.followData.loading, false);
  const retry = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  requests[1].resolve({ memberList: [] });
  assert.equal((await retry).length, 0);
  assert.equal(ctx.officialFollowActive(17), false);
  const stale = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  ctx.state.currentUserId = 2;
  ctx.state.followData = { items: [], loaded: false };
  const latest = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  requests[3].resolve({ memberList: [{ uid: 7 }] });
  await latest;
  requests[2].resolve({ memberList: [{ uid: 17 }] });
  assert.equal(await stale, null);
  assert.equal(ctx.officialFollowActive(17), false);
  assert.equal(ctx.officialFollowActive(7), true);
});

test("direct follow/unfollow posts to /api/fans/(add|del) and verifies via GET /api/fans/follow", async () => {
  const ctx = loadFollow();
  const posts = [], reads = [], statuses = [];
  ctx.withHiddenIframe = () => { assert.fail("direct follow must not open hidden iframe"); };
  ctx.apiPostJson = async (url, body, opts) => {
    posts.push({ url, body, hasSignal: Boolean(opts?.signal) });
    return { success: true };
  };
  ctx.apiGetJson = async (url, opts) => {
    reads.push(url);
    assert.equal(opts.method, "GET");
    assert.equal(opts.cache, "no-store");
    const other = { uid: 99, name: "same" };
    return { memberList: reads.length === 1 ? [other] : [other, { uid: 17, name: "same" }] };
  };
  await ctx.toggleNativeFollow(followTarget, true, () => true, (busy, text) => statuses.push([busy, text]));
  assert.deepEqual(JSON.parse(JSON.stringify(posts)), [{ url: "/api/fans/add", body: { followed_member_id: 17 }, hasSignal: true }]);
  assert.deepEqual(reads, ["/api/fans/follow", "/api/fans/follow"]);
  assert.equal(ctx.officialFollowActive(17), true);
  assert.equal(ctx.officialFollowActive(99), true);
  assert.deepEqual(statuses.at(-1), [false, "已关注"]);

  // Unfollow confirms in a single GET when server already reflects removal, including empty list.
  posts.length = 0;
  reads.length = 0;
  ctx.apiGetJson = async (url, opts) => {
    reads.push(url);
    assert.equal(opts.method, "GET");
    assert.equal(opts.cache, "no-store");
    return { memberList: [] };
  };
  await ctx.toggleNativeFollow(followTarget, false, () => true, (busy, text) => statuses.push([busy, text]));
  assert.deepEqual(JSON.parse(JSON.stringify(posts)), [{ url: "/api/fans/del", body: { followed_member_id: 17 }, hasSignal: true }]);
  assert.deepEqual(reads, ["/api/fans/follow"]);
  assert.equal(ctx.officialFollowActive(17), false);
  assert.deepEqual(statuses.at(-1), [false, "已取消关注"]);
});

test("submission supersedes a pre-click refresh and new readers join the independent readback", async () => {
  const ctx = loadFollow();
  const requests = [];
  ctx.apiGetJson = (_, opts) => new Promise(resolve => requests.push({ opts, resolve }));
  let resolvePost;
  ctx.apiPostJson = () => new Promise(resolve => { resolvePost = resolve; });
  const toggle = ctx.toggleNativeFollow(followTarget, true, () => true, () => {});
  const oldRead = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  resolvePost({ success: true });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].opts.signal.aborted, true);
  const joined = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  assert.equal(requests.length, 2);
  requests[1].resolve({ memberList: [{ uid: 17 }] });
  await toggle;
  requests[0].resolve({ memberList: [] });
  assert.equal(await oldRead, null);
  assert.equal(await joined, ctx.state.followData.items);
  assert.equal(ctx.officialFollowActive(17), true);
});

test("POST rejection, unconfirmed readback and failed readback have distinct outcomes", async () => {
  const ctx = loadFollow();
  const statuses = [];
  const toggle = () => ctx.toggleNativeFollow(followTarget, true, () => true, (busy, text) => statuses.push([busy, text]));
  ctx.apiPostJson = async () => { throw new Error("服务器拒绝"); };
  ctx.apiGetJson = async () => { assert.fail("failed POST must not issue a verification read"); };
  await toggle();
  assert.match(statuses.at(-1)[1], /服务器拒绝/);
  assert.equal(ctx.officialFollowActive(17), false, "failed POST keeps prior known follow state");

  let postCount = 0;
  ctx.apiPostJson = async () => { postCount++; return { success: true }; };
  ctx.apiGetJson = async () => ({ memberList: [{ uid: 99, name: "same" }] });
  await toggle();
  assert.equal(postCount, 1);
  assert.match(statuses.at(-1)[1], /已提交.*未确认/);
  assert.equal(ctx.officialFollowActive(17), false);

  ctx.apiGetJson = async () => ({ success: false, memberList: [] });
  await toggle();
  assert.equal(postCount, 2);
  assert.match(statuses.at(-1)[1], /已提交.*读取.*失败/);
  assert.equal(ctx.officialFollowActive(17), null);
  await toggle();
  assert.equal(postCount, 2, "unknown relationship must block another write");
});

test("stale modal close aborts readback and cannot update the store", async () => {
  const ctx = loadFollow();
  const statuses = [];
  let current = true;
  ctx.apiPostJson = async () => ({ success: true });
  ctx.apiGetJson = async () => {
    current = false;
    return { memberList: [{ uid: 17 }] };
  };
  await ctx.toggleNativeFollow(followTarget, true, () => current, (busy, text) => statuses.push([busy, text]));
  assert.equal(ctx.officialFollowActive(17), null);
  assert.equal(ctx.state.followData.loading, false);
  assert.equal(statuses.at(-1)[0], true, "no final UI callback for a stale modal");
});

test("space and Hub share an accessible door link that follows the current destination", () => {
  const ctx = load({ ICONS: { doorOut: "<svg data-door></svg>", external: "<svg data-external></svg>" } });
  for (const id of ["nsc-hub-native-link", "nsc-space-native-link"]) {
    assert.ok(source[1].includes(`renderNativeViewLink("${id}"`));
    const html = ctx.renderNativeViewLink(id, "/space/17", "用户空间");
    assert.match(html, /aria-label="在 NodeSeek 查看用户空间（新标签页）" title="在 NodeSeek 查看用户空间（新标签页）"/);
    assert.match(html, /target="_blank" rel="noopener noreferrer"/);
    assert.match(html, /data-door/);
    assert.doesNotMatch(html, /data-external|⌘/);
  }
  const attrs = new Map();
  const link = { setAttribute(name, value) { attrs.set(name, value); } };
  ctx.setNativeViewDestination(link, "/space/17#/comments", "历史评论");
  assert.equal(link.href, "/space/17#/comments");
  assert.equal(link.title, "在 NodeSeek 查看历史评论（新标签页）");
  assert.equal(attrs.get("aria-label"), link.title);
});


test("missing API dates share a page fetch across direct floors and last speak", async () => {
  const calls = [];
  const time = { textContent: "", getAttribute: name => name === "datetime" ? hourAgo : "" };
  const node = id => ({ id, querySelector(selector) {
    return selector === ":scope > .nsk-content-meta-info .date-created time" ? time : null;
  } });
  const ctx = load({ AbortController, setTimeout, clearTimeout,
    DOMParser: class { parseFromString() { return {
      querySelector: () => node("0"), querySelectorAll: () => [node("1"), node("2")],
    }; } },
    async fetch(url) {
      calls.push(url);
      return { ok: true, text: async () => url.startsWith("/api/") ? JSON.stringify({ success: true, comments: [{ post_id: 12, floor_id: 2 }] }) : "" };
    },
  });
  ctx.scheduleSaveJson = () => {};
  assert.equal(ctx.getContentRowTime({ rank: 1, title: "topic", post_id: 12 }).timestampMs, 0);
  assert.equal(ctx.spaceTimeTarget({ post_id: 12 }, "comments"), null);
  const post = ctx.spaceTimeTarget({ post_id: 12 }, "posts");
  const reply = ctx.spaceTimeTarget({ post_id: 12, floor_id: 1 }, "comments");
  assert.equal(post.url, reply.url);
  const [a, b] = await Promise.all([ctx.fetchSpacePageTimes(post.url), ctx.fetchSpacePageTimes(reply.url)]);
  assert.equal(a, b);
  assert.equal(a.get(0).timestampMs, now - 3600_000);
  assert.equal(b.get(1).text, "1小时前");
  assert.equal(b.has(3), false);
  assert.equal((await ctx.fetchUserLastSpeak(5)).timestampMs, now - 3600_000);
  assert.deepEqual(calls, ["/post-12-1", "/api/content/list-comments?uid=5&page=1"]);
});


test("loaded rooms and page cache populate rows synchronously, never channel activity", async () => {
  const ctx = load({ AbortController, setTimeout, clearTimeout,
    document: { createElement: () => ({ addEventListener() {} }) },
    state: { currentRoom: { pid: "12", opObj: { timeTitle: hourAgo },
      flatComments: [{ floorId: "2", timeText: "2小时前" }] },
      channelData: { home: { items: [{ postId: "13", timeText: "刚刚" }] } } },
  });
  vm.runInContext(`_spaceTimePages.set("/post-14-1", {until: Date.now()+1000, times: new Map([[0,{timestampMs: Date.now()-3600000}]])})`, ctx);
  const row = (id, kind = "posts", floor_id) => ctx.renderSpaceContentRow({ post_id: id, floor_id }, kind, {}, [], () => {});
  assert.match(row(12).innerHTML, />1小时前<\/span>/);
  assert.match(row(12, "comments", 2).innerHTML, />2小时前<\/span>/);
  assert.match(row(14).innerHTML, />1小时前<\/span>/);
  assert.match(row(13).innerHTML, />—<\/span>/);
  assert.equal(row(14)._spaceTimeTarget, false);
});

test("page scheduler spaces starts, caps concurrency, cools down on 429 and cancels unwanted jobs", async () => {
  let clock = now, timerId = 0;
  const timers = new Map(), calls = [], pending = [];
  const ctx = load({ Date: class extends Date { static now() { return clock; } }, AbortController,
    setTimeout(fn, ms) { timers.set(++timerId, { fn, at: clock + ms }); return timerId; },
    clearTimeout(id) { timers.delete(id); },
  });
  ctx.fetchWithTimeout = (url, opts) => new Promise(resolve => { calls.push({ url, at: clock, signal: opts.signal }); pending.push(resolve); });
  const tick = async ms => { clock += ms; for (const [id, t] of [...timers]) if (t.at <= clock && timers.delete(id)) t.fn(); await Promise.resolve(); };
  let wanted = true;
  const a = ctx.fetchSpacePageTimes("/post-1-1");
  const b = ctx.fetchSpacePageTimes("/post-2-1", () => wanted);
  const c = ctx.fetchSpacePageTimes("/post-3-1");
  assert.equal(calls.length, 1);
  await tick(350); assert.equal(calls.length, 2);
  await tick(350); assert.equal(calls.length, 2);
  pending[0]({ status: 429, headers: { get: () => "20" } }); await a;
  wanted = false; ctx.pruneSpaceTimeJobs(); ctx.pumpSpaceTimes(); await b;
  assert.equal(calls[1].signal.aborted, true);
  pending[1]({ ok: false }); await tick(19999); assert.equal(calls.length, 2);
  await tick(1); assert.equal(calls.length, 3);
  pending[2]({ ok: false }); await c;
});

test("runNativeToggle forwards pollMs option to withHiddenIframe", async () => {
  const seen = [];
  const ctx = load();
  ctx.withHiddenIframe = async (_url, opts) => {
    seen.push(opts.pollMs);
    return { active: true };
  };
  await ctx.runNativeToggle("/member?q=same", { current: () => true, locate: () => null, desired: true, pollMs: 120 });
  await ctx.runNativeToggle("/member?q=same", { current: () => true, locate: () => null, desired: true });
  assert.deepEqual(seen, [120, undefined]);
});

test("profile follow button awaits in-flight prefetch and chains single-click direct follow with clean abort and non-layout sync feedback", async () => {
  function openProfileHarness(userObj) {
    const renderedTemplates = [];
    const followRequests = [];
    const followPosts = [];
    const profileRequests = [];
    const statusNode = { textContent: "" };
    const followResult = { textContent: "" };
    const blackResult = { textContent: "" };
    const labelSpan = { textContent: "" };
    const icoSpan = { dataset: {}, innerHTML: "" };
    const makeBtn = (id) => {
      const attrs = new Map();
      return {
        id,
        dataset: {},
        style: {},
        title: "",
        disabled: false,
        children: [],
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute: (k) => attrs.get(k) ?? null,
        removeAttribute: (k) => attrs.delete(k),
        querySelector: (s) => (s === ".nsc-profile-action-label" ? labelSpan : s === ".nsc-profile-action-ico" ? icoSpan : { textContent: "" }),
      };
    };
    const followBtn = makeBtn("nsc-p-follow");
    const friendBtn = makeBtn("nsc-p-friend");
    const blackBtn = makeBtn("nsc-p-black");
    const onlyBtn = makeBtn("nsc-p-only");
    const pmBtn = makeBtn("nsc-p-pm");
    const spaceBtn = makeBtn("nsc-p-space");
    const transferBtn = makeBtn("nsc-p-transfer");
    const closeBtn = makeBtn("nsc-p-close");
    const statPosts = makeBtn("nsc-p-stat-posts");
    const statComments = makeBtn("nsc-p-stat-comments");
    const btnsEl = { children: [], insertBefore() {} };
    const recentSection = { querySelector: () => ({ textContent: "", hidden: true }) };
    const rulingStrip = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
    const transferForm = { hidden: true, setAttribute() {}, querySelector: () => makeBtn("sub"), reset() {} };

    const extractSection = (html, cls) => {
      const m = html.match(new RegExp(`<div class="${cls}"[^>]*>[\\s\\S]*?<\\/div>`));
      return m ? m[0] : "";
    };
    const makeSlot = (cls, initialHtml = "") => ({
      html: initialHtml,
      isEqualNode(other) { return this.html === other.html; },
      replaceWith(other) { this.html = other.html; },
      remove() { this.html = ""; },
      before() {},
    });
    const slots = {
      ".nsc-profile-head img": makeSlot("img"),
      ".nsc-profile-name": makeSlot("nsc-profile-name"),
      ".nsc-profile-identity": makeSlot("nsc-profile-identity"),
      ".nsc-profile-stats": makeSlot("nsc-profile-stats"),
      ".nsc-profile-bio": makeSlot("nsc-profile-bio"),
      ".nsc-profile-sig": makeSlot("nsc-profile-sig"),
    };
    const bodyEl = {
      querySelector: (sel) => slots[sel] || null,
    };
    const modalMap = {
      "#nsc-p-follow": followBtn,
      "#nsc-p-friend": friendBtn,
      "#nsc-p-black": blackBtn,
      "#nsc-p-only": onlyBtn,
      "#nsc-p-pm": pmBtn,
      "#nsc-p-space": spaceBtn,
      "#nsc-p-transfer": transferBtn,
      "#nsc-p-close": closeBtn,
      "#nsc-p-stat-posts": statPosts,
      "#nsc-p-stat-comments": statComments,
      "#nsc-p-recent-speech": recentSection,
      "#nsc-p-ruling-strip": rulingStrip,
      "#nsc-profile-follow-result": followResult,
      "#nsc-profile-black-result": blackResult,
      ".nsc-profile-action-status": statusNode,
      ".nsc-profile-transfer-form": transferForm,
      ".nsc-profile-btns": btnsEl,
      ".nsc-profile-body": bodyEl,
      "#nsc-profile-ruling-dialog[open]": null,
    };
    const modal = {
      querySelector: (sel) => modalMap[sel] ?? null,
      replaceChildren() {},
    };
    const bdClasses = new Set();
    const backdrop = {
      classList: {
        add: (c) => bdClasses.add(c),
        remove: (c) => bdClasses.delete(c),
        contains: (c) => bdClasses.has(c),
      },
    };
    const doc = {
      getElementById: (id) => (id === "nsc-profile-backdrop" ? backdrop : id === "nsc-profile-modal" ? modal : null),
      createElement: (tag) => {
        if (tag === "template") {
          let raw = "";
          return {
            set innerHTML(v) {
              raw = v;
              renderedTemplates.push(v);
              if (renderedTemplates.length === 1) {
                slots[".nsc-profile-name"].html = extractSection(v, "nsc-profile-name");
                slots[".nsc-profile-identity"].html = extractSection(v, "nsc-profile-identity");
              }
            },
            get innerHTML() { return raw; },
            content: {
              querySelector: (sel) => {
                if (sel === ".nsc-profile-name") return makeSlot("nsc-profile-name", extractSection(raw, "nsc-profile-name"));
                if (sel === ".nsc-profile-identity") return makeSlot("nsc-profile-identity", extractSection(raw, "nsc-profile-identity"));
                return null;
              },
            },
          };
        }
        return makeBtn(tag);
      },
    };
    const ctx = load({
      AbortController,
      setTimeout(fn) { queueMicrotask(fn); },
      clearTimeout() {},
      document: doc,
      ICONS: { close: "x", userFollow: "uf", userFollowing: "ufing", carpool: "c", shieldOff: "s", eye: "e", pm: "p", home: "h", stardust: "sd" },
      state: {
        currentUserId: 1,
        lastSpeakCache: {},
        followData: { items: [], loaded: false, loading: false },
        blacklist: [],
        blockListState: { items: [], loaded: true },
        friends: [],
        signatureCache: {},
        userCache: {},
        registry: { userActions: [] },
      },
    });
    ctx.escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    ctx.renderRightBody = ctx.renderUserHubIfOpen = ctx.syncUserBadgeToChatDom = () => {};
    ctx.fetchUserProfile = (uid, name) => new Promise((resolve) => profileRequests.push({ uid, name, resolve }));
    ctx.apiGetJson = (url, opts) => {
      if (url === "/api/fans/follow") return new Promise((resolve) => followRequests.push({ url, opts, resolve }));
      return Promise.resolve({ success: true, comments: [] });
    };
    ctx.apiPostJson = (url, body, opts) => new Promise((resolve) => followPosts.push({ url, body, opts, resolve }));
    const openPromise = ctx.openUserProfileModal(userObj);
    return {
      ctx, renderedTemplates, followRequests, followPosts, profileRequests,
      followBtn, followResult, statusNode, backdrop, slots, openPromise,
    };
  }

  // 1. Single click while modal-open prefetch is still in flight chains directly into POST /api/fans/add
  {
    const h = openProfileHarness({ uid: "17", name: "same" });
    assert.equal(h.followRequests.length, 1);
    assert.equal(h.ctx.state.followData.loading, true);
    const clickP = h.followBtn.onclick();
    h.followRequests[0].resolve({ memberList: [] });
    await new Promise((r) => setImmediate(r));
    assert.equal(h.followPosts.length, 1, "single click during loading must chain into direct follow POST");
    assert.equal(h.followPosts[0].url, "/api/fans/add");
    assert.equal(h.followPosts[0].body.followed_member_id, 17);
    assert.equal(h.followResult.textContent, "正在同步官方关注状态...");
    assert.match(h.followBtn.title, /正在同步官方关注状态/);
    assert.match(h.followBtn.getAttribute("aria-label"), /正在同步官方关注状态/);
    assert.equal(h.statusNode.textContent, "", "follow sync feedback must stay out of layout");

    h.followPosts[0].resolve({ success: true });
    await new Promise((r) => setImmediate(r));
    assert.equal(h.followRequests.length, 2, "successful POST must issue verification GET /api/fans/follow");
    h.followRequests[1].resolve({ memberList: [{ uid: "17", name: "same" }] });
    await clickP;
    assert.equal(h.ctx.officialFollowActive("17"), true);
    assert.equal(h.followResult.textContent, "已关注");
    assert.equal(h.statusNode.textContent, "");
  }

  // 1b. Placeholder name "Seeker" (before profile hydration) keeps follow button disabled and blocks follow POST
  {
    const h = openProfileHarness({ uid: "21", name: "Seeker" });
    assert.equal(h.followBtn.disabled, true);
    await h.followBtn.onclick();
    assert.equal(h.followPosts.length, 0, "must never issue follow POST before real username loads");
  }

  // 2. Closing modal while initial fetchFansOrFollow is in flight aborts chaining cleanly
  {
    const h = openProfileHarness({ uid: "17", name: "same" });
    const clickP = h.followBtn.onclick();
    h.backdrop.classList.remove("is-open");
    h.followRequests[0].resolve({ memberList: [] });
    await clickP;
    assert.equal(h.followPosts.length, 0);
  }

  // 3. Profile modal renders .nsc-role-pill[data-role-tone] and preserves badges across previousInfo hydration
  {
    const h = openProfileHarness({
      uid: "17",
      name: "StaffUser",
      badges: [{ text: "管理员", tone: "staff" }, { text: "官方", tone: "verified" }],
    });
    assert.match(h.renderedTemplates[0], /<span class="nsc-role-pill" data-role-tone="staff">管理员<\/span>/);
    assert.match(h.renderedTemplates[0], /<span class="nsc-role-pill" data-role-tone="verified">官方<\/span>/);
    h.profileRequests[0].resolve({
      uid: "17", name: "StaffUser", level: "Lv6", days: "100天",
      legs: 50, stars: 10, posts: 5, comments: 20, bio: "", signature: "", readme: "",
    });
    await h.openPromise;
    assert.equal(h.renderedTemplates.length, 2);
    assert.match(h.renderedTemplates[1], /<span class="nsc-role-pill" data-role-tone="staff">管理员<\/span>/);
    assert.match(h.renderedTemplates[1], /<span class="nsc-role-pill" data-role-tone="verified">官方<\/span>/);
    const hydratedHead = h.slots[".nsc-profile-name"].html + h.slots[".nsc-profile-identity"].html;
    assert.match(hydratedHead, /data-role-tone="staff"/);
    assert.match(hydratedHead, /data-role-tone="verified"/);
  }
});

test("STATE-2: loadHubStardust cancels stale mode responses, gates loading on isCurrent, and ignores stale accounts", async () => {
  const requests = [];
  let hubRenders = 0;
  const ctx = load({
    AbortController,
    fetch: (url, opts) => new Promise((resolve) => requests.push({ url, opts, resolve })),
    state: {
      currentUserId: 1,
      lastSpeakCache: {},
      hubData: { stardust: { mode: "recv", items: [], cursor: null, loading: false, noMore: false, error: null } },
    },
  });
  ctx.detectCurrentUser = () => {};
  ctx.renderUserHubIfOpen = () => { hubRenders++; };

  const sentP = ctx.loadHubStardust(true, "sent");
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /peer_id=1/);

  const recvP = ctx.loadHubStardust(true, "recv");
  assert.equal(requests.length, 2, "rapid mode switch must not be dropped while loading");
  assert.match(requests[1].url, /member_id=1/);

  requests[1].resolve({ ok: true, json: async () => ({ records: [{ id: "recv-1" }], exist_more: false }) });
  await recvP;

  // Stale "sent" arrives late and must NOT overwrite "recv" items or reset loading
  requests[0].resolve({ ok: true, json: async () => ({ records: [{ id: "sent-1" }], exist_more: true }) });
  await sentP;

  assert.equal(ctx.state.hubData.stardust.mode, "recv");
  assert.deepEqual(Array.from(ctx.state.hubData.stardust.items, (r) => r.id), ["recv-1"]);
  assert.equal(ctx.state.hubData.stardust.loading, false);

  // Account switch during in-flight loadHubStardust must not mutate new account state
  ctx.state.hubData.stardust = { mode: "recv", items: [], cursor: null, loading: false, noMore: false, error: null };
  const acct1P = ctx.loadHubStardust(true, "recv");
  ctx.state.currentUserId = 2;
  ctx.state.hubData.stardust = { mode: "recv", items: [], cursor: null, loading: true, noMore: false, error: null };
  const rendersBefore = hubRenders;
  requests[2].resolve({ ok: true, json: async () => ({ records: [{ id: "acct1-row" }], exist_more: false }) });
  await acct1P;
  assert.equal(ctx.state.hubData.stardust.items.length, 0);
  assert.equal(ctx.state.hubData.stardust.loading, true);
  assert.equal(hubRenders, rendersBefore);
});

test("STATE-3: loadHubProgress(true) supersedes in-flight load with AbortSignal and gates loading on isCurrent", async () => {
  const iframeCalls = [];
  const fetchCalls = [];
  let hubRenders = 0;
  const ctx = load({
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: (url, opts) => new Promise((resolve) => fetchCalls.push({ url, opts, resolve })),
    state: {
      currentUserId: 5,
      currentUser: "Me",
      lastSpeakCache: {},
      hubData: { progress: { data: null, loading: false, error: null }, credit: { items: [] } },
    },
  });
  ctx.detectCurrentUser = () => {};
  ctx.renderUserHubIfOpen = () => { hubRenders++; };
  ctx.fetchUserProfile = async () => ({ legs: 10, level: "Lv1" });
  ctx.syncTodayCheckinGainIfNeeded = async () => null;
  ctx.withHiddenIframe = (_url, opts) => new Promise((resolve) => iframeCalls.push({ opts, resolve }));

  const firstP = ctx.loadHubProgress(false);
  await new Promise((r) => setImmediate(r));
  assert.equal(iframeCalls.length, 1);
  const firstSignal = iframeCalls[0].opts.signal;
  assert.ok(firstSignal, "withHiddenIframe must receive AbortSignal");
  assert.equal(firstSignal.aborted, false);

  const forcedP = ctx.loadHubProgress(true);
  await new Promise((r) => setImmediate(r));
  assert.equal(firstSignal.aborted, true, "loadHubProgress(true) must abort stale non-forced load");
  assert.equal(iframeCalls.length, 2, "loadHubProgress(true) must not be dropped while loading");

  // Resolve stale first fetches — st.loading must remain true for the second active load
  for (const fc of fetchCalls.slice(0, 7)) fc.resolve({ ok: true, json: async () => ({}), text: async () => "" });
  iframeCalls[0].resolve([]);
  await firstP;
  assert.equal(ctx.state.hubData.progress.loading, true);

  for (const fc of fetchCalls.slice(7)) fc.resolve({ ok: true, json: async () => ({}), text: async () => "" });
  iframeCalls[1].resolve([]);
  await forcedP;
  assert.equal(ctx.state.hubData.progress.loading, false);
});

test("STATE-5: eye button removes .is-loading in finally even when fetchUserLastSpeak rejects", async () => {
  function makeEl(tag = "div") {
    const qCache = new Map();
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      className: "",
      style: {},
      dataset: {},
      children: [],
      innerHTML: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
      setAttribute() {},
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      async clickAsync(ev) { return listeners.get("click")?.(ev); },
      querySelector(sel) {
        if (!qCache.has(sel)) qCache.set(sel, makeEl("span"));
        return qCache.get(sel);
      },
      querySelectorAll: () => [],
    };
    return el;
  }
  const created = [];
  const ctx = load({
    ICONS: { eye: "e", pm: "p", trash: "t", refresh: "r", gauge: "g" },
    document: {
      createElement: (tag) => {
        const el = makeEl(tag);
        created.push(el);
        return el;
      },
    },
    state: { lastSpeakCache: {}, batchQuery: { running: false, done: 0, total: 0, delayMs: 2500 } },
  });
  ctx.renderRightBody = () => {};
  ctx.fetchUserLastSpeak = async () => { throw new Error("network down"); };

  const container = makeEl("div");
  ctx.renderUserListPane(container, [{ uid: "42", name: "Bob" }], { sortByActive: false, loading: false, loaded: true }, "好友");
  const row = created.find((el) => el.className === "nsc-qq-item");
  const eyeBtn = row.querySelector(".nsc-eye-btn");
  await eyeBtn.clickAsync({ stopPropagation() {} }).catch(() => {});
  assert.equal(eyeBtn.classList.contains("is-loading"), false, ".is-loading must be removed in finally on rejection");
});

test("LEAK-1: enhanceNativeEditor cleans up pointerdown and MutationObservers when editor becomes disconnected", () => {
  const composerSrc = readCoreModule("05-shell-composer");
  const docListeners = new Map();
  const observers = [];
  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const ctx = vm.createContext({
    state: { activePmPeer: null },
    ICONS: {},
    NodeImage: { syncDots() {} },
    MutationObserver: FakeMutationObserver,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    registerBubbleEnhancer() {},
    document: {
      body: { classList: { contains: () => true } },
      addEventListener(ev, fn) { docListeners.set(ev, fn); },
      removeEventListener(ev, fn) { if (docListeners.get(ev) === fn) docListeners.delete(ev); },
      createElement: () => ({
        className: "", title: "", innerHTML: "", style: {}, dataset: {},
        addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
      }),
    },
  });
  new vm.Script(composerSrc, { filename: "05-shell-composer.js" }).runInContext(ctx);
  assert.equal(typeof ctx.cleanupNativeEditor, "function", "cleanupNativeEditor must live in 05-shell-composer.js");

  const makeEditor = () => {
    const expContainer = { className: "", classList: { contains: () => false }, addEventListener() {}, removeEventListener() {} };
    const editor = {
      isConnected: true,
      dataset: {},
      style: {},
      classList: { remove() {} },
      addEventListener() {},
      removeEventListener() {},
      closest: () => null,
      querySelectorAll: () => [],
      querySelector: (sel) => (sel === ".exp-container" ? expContainer : null),
    };
    return editor;
  };

  // Triggering pointerdown after disconnect cleans up everything
  const ed1 = makeEditor();
  ctx.enhanceNativeEditor(ed1);
  assert.ok(ed1._nscTbObs);
  assert.ok(ed1._nscAppObs);
  assert.ok(ed1._nscDocPointerDown);
  const obs1 = observers.slice(-2);
  ed1.isConnected = false;
  ed1._nscDocPointerDown({ target: { closest: () => null } });
  assert.equal(obs1[0].disconnected, true);
  assert.equal(obs1[1].disconnected, true);
  assert.equal(docListeners.has("pointerdown"), false);
  assert.equal(ed1._nscTbObs, null);
  assert.equal(ed1._nscAppObs, null);
  assert.equal(ed1._nscDocPointerDown, null);

  // Triggering MutationObserver after disconnect also cleans up everything
  const ed2 = makeEditor();
  ctx.enhanceNativeEditor(ed2);
  const obs2 = observers.slice(-2);
  ed2.isConnected = false;
  obs2[0].cb([]);
  assert.equal(obs2[0].disconnected, true);
  assert.equal(obs2[1].disconnected, true);
  assert.equal(docListeners.has("pointerdown"), false);
});

test("SEC-2: setNativeViewDestination rejects unsafe URLs and falls back to /notification", () => {
  const ctx = load({ URL });
  const link = { setAttribute() {} };
  ctx.setNativeViewDestination(link, "javascript:alert(1)", "测试");
  assert.equal(link.href, "/notification");
});

test("LEAK-2: mountHubThemedIframe and closeUserHubModal clear timers and reset iframe.src to about:blank", () => {
  const timers = new Map();
  let nextTimerId = 1;
  const iframes = [];
  const bodyEl = {
    style: {},
    innerHTML: "",
    children: [],
    appendChild(el) { this.children.push(el); },
    querySelectorAll: (sel) => (sel === "iframe.nsc-hub-iframe" ? iframes.filter((f) => !f._removed) : []),
  };
  const modal = { querySelector: (sel) => (sel === "#nsc-hub-body" ? bodyEl : null) };
  const bd = {
    classList: { remove() {}, contains: () => false },
    querySelector: () => modal,
    querySelectorAll: (sel) => bodyEl.querySelectorAll(sel),
  };
  const ctx = load({
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame: (fn) => fn(),
    document: {
      body: { classList: { contains: () => false } },
      getElementById: (id) => (id === "nsc-hub-backdrop" ? bd : null),
      createElement: (tag) => {
        if (tag === "iframe") {
          const fr = {
            className: "",
            style: {},
            src: "",
            _removed: false,
            addEventListener() {},
            remove() { this._removed = true; },
          };
          iframes.push(fr);
          return fr;
        }
        return { className: "", style: {}, textContent: "", remove() {} };
      },
    },
  });

  ctx.mountHubThemedIframe(bodyEl, "/setting");
  assert.equal(iframes.length, 1);
  assert.equal(iframes[0].src, "/setting");
  assert.ok(timers.size >= 1, "expected reveal timer scheduled");

  // Re-mounting another iframe cleans up the previous iframe and its timer
  ctx.mountHubThemedIframe(bodyEl, "/lucky");
  assert.equal(iframes[0].src, "about:blank");
  assert.equal(iframes[0]._removed, true);
  assert.equal(iframes[1].src, "/lucky");
  assert.equal(timers.size, 1);

  // Closing the Hub modal cleans up the active iframe and clears pending timers
  ctx.closeUserHubModal();
  assert.equal(iframes[1].src, "about:blank");
  assert.equal(timers.size, 0);
});

test("profile modal scrolls banner and body together so actions/stats never float transparently over banner", () => {
  assert.match(profileModal, /<button type="button" class="nsc-profile-close"[^>]*>[\s\S]*<\/button>\s*<div class="nsc-profile-scroll">\s*<div class="nsc-profile-banner"><\/div>\s*<div class="nsc-profile-body">/);
  const bodyCss = styles.match(/\.nsc-profile-body\s*\{[^}]*\}/)?.[0] || "";
  assert.doesNotMatch(bodyCss, /overflow-y\s*:\s*auto/);
  const scrollCss = styles.match(/\.nsc-profile-scroll\s*\{[^}]*\}/)?.[0] || "";
  assert.match(scrollCss, /overflow-y\s*:\s*auto/);
  const modalCss = styles.match(/\.nsc-profile-modal\s*\{[^}]*\}/)?.[0] || "";
  assert.match(modalCss, /position\s*:\s*relative/);
});

test("profile modal sanitizes unsafe avatar URLs, shows active mute pill, and 03-styles defines all badge tones", async () => {
  assert.match(styles, /\.nsc-role-pill\[data-role-tone="scammer"\]/);
  assert.match(styles, /\.nsc-role-pill\[data-role-tone="muted"\]/);
  assert.match(styles, /\.nsc-role-pill\[data-role-tone="dev"\]/);
  assert.match(styles, /\[data-nsc-theme="dark"\][\s\S]*\.nsc-role-pill\[data-role-tone="scammer"\][^{]*\{[^}]*#ef4444/);
  assert.match(styles, /\.nsc-role-pill\[data-role-tone="muted"\][^{]*\{[^}]*#c2410c/);

  const templates = [];
  const rulingStrip = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
  const makeSimpleNode = () => ({
    setAttribute() {},
    removeAttribute() {},
    remove() {},
    replaceWith() {},
    before() {},
    isEqualNode: () => true,
    textContent: "",
    dataset: {},
    querySelector: () => makeSimpleNode(),
  });
  const modal = {
    querySelector: (sel) => {
      if (sel === "#nsc-profile-ruling-dialog[open]") return null;
      if (sel === "#nsc-p-ruling-strip") return rulingStrip;
      if (sel === "#nsc-p-follow") return { dataset: {}, setAttribute() {}, removeAttribute() {}, querySelector: () => ({ textContent: "", dataset: {} }) };
      if (sel === "#nsc-p-recent-speech") return { querySelector: () => ({ textContent: "", hidden: true }) };
      if (sel === "#nsc-p-transfer") return { setAttribute() {}, hidden: false, querySelector: () => ({ textContent: "" }) };
      if (sel === ".nsc-profile-transfer-form") return { setAttribute() {}, hidden: true, reset() {}, querySelector: () => ({ setAttribute() {}, addEventListener() {} }) };
      if (sel === ".nsc-profile-btns") return { children: [], insertBefore() {} };
      if (sel === "#nsc-profile-ruling-dialog") return { open: false, showModal() {}, close() {}, querySelector: () => ({ innerHTML: "", textContent: "", scrollTop: 0, querySelectorAll: () => [] }) };
      return makeSimpleNode();
    },
    replaceChildren() {},
  };
  const backdrop = { classList: { add() {}, remove() {}, contains: () => true } };
  const ctx = load({
    AbortController,
    document: {
      getElementById: (id) => (id === "nsc-profile-backdrop" ? backdrop : id === "nsc-profile-modal" ? modal : null),
      createElement: (tag) => {
        if (tag === "template") {
          let html = "";
          return {
            set innerHTML(v) { html = v; templates.push(v); },
            get innerHTML() { return html; },
            content: { querySelector: () => null },
          };
        }
        return {};
      },
    },
    ICONS: { close: "x", refresh: "r", external: "e" },
    state: {
      currentUserId: 1,
      rulingAutoQuery: true,
      lastSpeakCache: {},
      followData: { items: [], loaded: true, loading: false },
      blacklist: [],
      blockListState: { items: [], loaded: true },
      friends: [],
      signatureCache: {},
      userCache: {},
      registry: { userActions: [] },
    },
  });
  ctx.escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  ctx.renderRightBody = ctx.renderUserHubIfOpen = ctx.syncUserBadgeToChatDom = () => {};
  ctx.fetchUserProfile = async () => ({ uid: "17", name: "MutedUser", avatar: "javascript:alert(1)", level: "Lv2", days: "10天" });
  ctx.fetchUserRulingRecords = async () => ({
    ok: true,
    source: "xxboxx",
    rows: [{
      recordId: "1",
      kind: "punish",
      kindLabel: "处罚",
      reasonText: "违规",
      cleanActions: "禁言3天",
      muteDays: 3,
      utcMs: now - 3600_000,
      beijingTime: "2026-04-08 19:00",
    }],
  });

  await ctx.openUserProfileModal({ uid: "17", name: "MutedUser", avatar: "javascript:alert(1)" });
  assert.doesNotMatch(templates[0], /javascript:alert/);
  assert.match(templates[0], /\/static\/image\/favicon\/android-chrome-192x192\.png/);
  assert.match(rulingStrip.innerHTML, /<span class="nsc-role-pill" data-role-tone="muted"[^>]*>禁言中<\/span>/);
});

test("abortControlledIndex aborts in-flight readContentPage, handles Space tab switch, and fillSpaceTime persists times to IDB", async () => {
  const signals = [];
  const savedIdb = [];
  const timers = new Map();
  let timerId = 0;
  let tab = "posts";
  let backdropOpen = true;
  const ctx = load({
    AbortController,
    setTimeout(fn, ms) {
      const id = ++timerId;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    document: {
      getElementById: (id) => (id === "nsc-space-backdrop" ? { classList: { contains: () => backdropOpen }, querySelector: () => null } : null),
      createElement: () => ({ addEventListener() {}, querySelector: () => ({ textContent: "", title: "" }) }),
    },
    state: { currentUserId: 5, lastSpeakCache: {}, collectedSet: new Set() },
  });
  ctx.nscIdbSet = async (key, data) => { savedIdb.push({ key, data }); };
  ctx.renderUserSpaceIfOpen = () => {};
  ctx.apiGetJson = (_url, opts) => new Promise((resolve, reject) => {
    signals.push(opts?.signal);
    if (opts?.signal) {
      opts.signal.addEventListener("abort", () => {
        reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
      });
    }
  });

  // 1. Explicit stop aborts signal and leaves st.error empty and fullIndexed false
  const st = { items: [], page: 0, loading: false, noMore: false, error: null, fullIndexed: false, fullLoading: false, fullProgress: "" };
  const idxP = ctx.runControlledContentIndex({ st, uid: "17", kind: "posts", mode: "full", isStale: () => false, onUpdate() {} });
  await Promise.resolve();
  assert.equal(st.fullLoading, true);
  assert.equal(signals.length, 2);
  ctx.abortControlledIndex(st);
  assert.equal(signals[0].aborted, true);
  assert.equal(signals[1].aborted, true);
  await idxP;
  assert.equal(st.fullLoading, false);
  assert.equal(st.error, null);
  assert.equal(st.fullIndexed, false);

  // 2. Space tab switch marks runSpaceFullIndex stale
  assert.match(source[1], /_spaceModalState\.tab !== kind/);
  assert.match(source[1], /id="nsc-space-stop-btn"/);
  assert.match(source[1], /id="nsc-hub-stop-btn"/);

  // 3. fillSpaceTime writes resolved timestamp back onto item and schedules IDB save
  const item = { post_id: 99, title: "no-time" };
  const timeEl = { textContent: "", title: "" };
  const row = {
    _spaceItem: item,
    querySelector: (sel) => (sel === ".nsc-space-content-time" ? timeEl : null),
  };
  const spaceSt = { items: [item], page: 1, noMore: false, fullIndexed: false };
  ctx.fillSpaceTime(row, { timestampMs: now - 3600_000, text: "1小时前" }, { uid: "17", kind: "posts", st: spaceSt });
  assert.equal(item.timestampMs, now - 3600_000);
  assert.equal(item.timeText, "1小时前");
  assert.equal(spaceSt._timesDirty, true);
  assert.equal(timers.size, 1);
  for (const t of timers.values()) await t.fn();
  assert.equal(savedIdb.length, 1);
  assert.equal(savedIdb[0].key, "idx_17_posts");
  assert.equal(savedIdb[0].data.items[0].timestampMs, now - 3600_000);
});

test("fetchUserProfile ignores partial v2 cache and revalidates live legs/stars when forceRefresh is true", async () => {
  let reqCount = 0;
  let serverCoin = 520;
  const ctx = load({
    LS: { USER_CACHE: "k_user_cache" },
    scheduleSaveJson() {},
    pruneTimedCache() {},
    async fetch(url, opts) {
      reqCount += 1;
      assert.equal(opts.cache, "no-store");
      return {
        ok: true,
        async json() {
          return {
            success: true,
            detail: {
              member_name: "Alice",
              rank: 4,
              coin: serverCoin,
              stardust: 88,
              nPost: 10,
              nComment: 25,
              fans: 7,
            },
          };
        },
      };
    },
  });

  // Partial v2 entry (missing posts/comments/fans, e.g. written by resolveUidByUsername) must NOT skip network fetch
  ctx.state.userCache ??= {};
  ctx.state.userCache["77"] = { v: 2, uid: "77", name: "Alice", legs: "100", stars: "10", ts: now };
  const first = await ctx.fetchUserProfile("77", "Alice");
  assert.equal(reqCount, 1);
  assert.equal(first.legs, "520");
  assert.equal(first.posts, "10");

  // Default call uses fresh complete cache
  const cached = await ctx.fetchUserProfile("77", "Alice");
  assert.equal(reqCount, 1);
  assert.equal(cached.legs, "520");

  // Opening profile modal passes forceRefresh: true and picks up updated server coin count immediately
  serverCoin = 525;
  const live = await ctx.fetchUserProfile("77", "Alice", { forceRefresh: true });
  assert.equal(reqCount, 2);
  assert.equal(live.legs, "525");
  assert.equal(ctx.state.userCache["77"].legs, "525");
});

test("v7.29.30 & v7.29.32: mobile fallback renders synthetic user-card with valid mail/checkin SVG icons and collections count", () => {
  const ctx = load({
    document: {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        className: "",
        dataset: {},
        innerHTML: "",
        querySelector: () => null,
      }),
    },
    ICONS: {
      pm: "<svg data-icon='pm'></svg>",
      checkin: "<svg data-icon='checkin'></svg>",
      stardust: "<svg data-icon='stardust'></svg>",
      tools: "<svg data-icon='tools'></svg>",
      doorOut: "<svg data-icon='doorOut'></svg>",
      award: "<svg></svg>", leg: "<svg></svg>", bell: "<svg></svg>",
      home: "<svg></svg>", reply: "<svg></svg>", opOnly: "<svg></svg>", bookmark: "<svg></svg>",
    },
    state: {
      currentUserId: 99001,
      currentUser: "DemoUser",
      collectionsLoaded: false,
      collectedSet: new Set(["1", "2", "3"]),
      unreadCounts: { atMe: 1, reply: 2, message: 0, sysNotice: 0 },
      userCache: {
        "99001": { uid: "99001", name: "DemoUser", level: "Lv 6", legs: "1234", stars: "567", posts: "42", comments: "88", fans: "12" },
      },
    },
  });
  let appendedCard = null;
  let boundCard = null;
  ctx.bindUserCardStatLinks = (c) => { boundCard = c; };
  ctx.syncNotificationUserBadge = () => {};
  const host = {
    innerHTML: "",
    children: [],
    querySelector: (sel) => (sel.includes("nsc-synth-user-card") ? appendedCard : null),
    appendChild(node) { appendedCard = node; this.children.push(node); return node; },
  };
  const card = ctx.renderFallbackRightUserCard(host, {
    uid: "99001",
    name: "DemoUser",
    level: "Lv 6",
    legs: "1234",
    stars: "567",
    posts: "42",
    comments: "88",
    fans: "12",
  });
  assert.ok(card, "synthetic user card must be created when uid is valid");
  assert.equal(card.className, "user-card nsc-synth-user-card");
  assert.equal(card.dataset.uid, "99001");
  assert.equal(boundCard, card, "synthetic card must bind Hub stat links");
  assert.ok(card.innerHTML.includes("data-icon='pm'"), "mail button must render real ICONS.pm SVG");
  assert.ok(card.innerHTML.includes("data-icon='checkin'"), "checkin button must render real ICONS.checkin SVG");
  assert.equal(card.innerHTML.includes("undefined"), false, "synthetic user card must never render literal undefined");
  assert.ok(card.innerHTML.includes("收藏 3"), "collections stat must show cached collectedSet count even before full load");
  assert.ok(card.innerHTML.includes("鸡腿 1234"));
  assert.ok(card.innerHTML.includes("星辰 567"));
  assert.ok(card.innerHTML.includes("/space/99001"));
});

test("v7.29.32: space full index always scans from page 1, incremental sync handles shifted pages with no-store, and ensureSpaceContentLoaded auto-syncs latest page 1", async () => {
  const apiCalls = [];
  const savedIdb = new Map();
  const page1Server = [
    { post_id: 200, title: "最新输入法测评", category: "日常" },
    ...Array.from({ length: 14 }, (_, i) => ({ post_id: 199 - i, title: `普通帖 ${199 - i}`, category: "日常" })),
  ];
  const page2Server = [
    { post_id: 185, title: "最早的输入法分享", category: "日常" },
    { post_id: 184, title: "更早的帖子", category: "日常" },
  ];
  const ctx = load({
    renderUserSpaceModal: () => {},
    document: { getElementById: () => null },
  });
  ctx.nscIdbGet = async (k) => savedIdb.get(k) || null;
  ctx.nscIdbSet = async (k, v) => savedIdb.set(k, v);
  ctx.apiGetJson = async (url, opts) => {
    apiCalls.push({ url, cache: opts?.cache });
    if (url.includes("page=1")) return { discussions: page1Server };
    if (url.includes("page=2")) return { discussions: page2Server };
    return { discussions: [] };
  };

  // 1) Full index when st.page === 1 & !fullIndexed MUST scan from page 1 (never wipe page 1!) and preserve cached timestamps
  const stFull = {
    items: [
      { post_id: 199, title: "普通帖 199", created_at: "2026-12-01T00:00:00Z" },
      { post_id: 185, title: "最早的输入法分享", created_at: "2026-11-01T00:00:00Z" },
    ],
    page: 1,
    loading: false,
    noMore: false,
    error: null,
    fullIndexed: false,
    fullLoading: false,
    fullProgress: "",
  };
  await ctx.runControlledContentIndex({ st: stFull, uid: "77", kind: "posts", mode: "full", isStale: () => false, onUpdate() {} });
  const inputMethodHits = stFull.items.filter((it) => String(it.title || "").includes("输入法"));
  assert.equal(inputMethodHits.length, 2, "full index must include both newest page-1 post and older page-2 post");
  assert.equal(stFull.items[0].post_id, 200);
  assert.equal(stFull.items.find((x) => x.post_id === 185).created_at, "2026-11-01T00:00:00Z", "cached timestamp must be preserved");
  assert.equal(apiCalls.some((c) => c.url.includes("page=1") && c.cache === "no-store"), true);

  // 2) Incremental sync when server pushes a brand-new post onto page 1 prepends it cleanly without losing old posts
  page1Server.unshift({ post_id: 201, title: "全新输入法技巧", category: "日常" });
  page1Server.pop();
  apiCalls.length = 0;
  await ctx.runControlledContentIndex({ st: stFull, uid: "77", kind: "posts", mode: "sync", isStale: () => false, onUpdate() {} });
  assert.equal(stFull.items[0].post_id, 201);
  assert.equal(stFull.items.filter((it) => String(it.title || "").includes("输入法")).length, 3);
  assert.equal(apiCalls[0].cache, "no-store");

  // 3) Opening Space with IDB-hydrated stale items auto-syncs page 1 in background without resetting fullIndexed
  savedIdb.set("idx_88_posts", {
    items: page1Server.slice(1).concat(page2Server),
    page: 2,
    noMore: true,
    fullIndexed: true,
    ts: Date.now() - 60000,
  });
  const store = ctx.getOrCreateUserSpaceStore({ uid: "88", name: "Author88" });
  await ctx.ensureSpaceContentLoaded(store, "posts");
  // Wait microtasks for background head sync to finish
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(store.posts.items[0].post_id, 201, "opening Space must auto-sync latest page-1 post even when IDB had cached items");
  assert.equal(store.posts.fullIndexed, true, "auto head sync must preserve fullIndexed flag");
});

test("clicking @mention resolves UID via currentRoom/social caches and /member?t= or /member?q= fallback to hydrate avatar and stats", async () => {
  const fetchedUrls = [];
  const iframeUrls = [];
  const ctx = load({
    LS: { USER_CACHE: "k_user_cache" },
    scheduleSaveJson() {},
    pruneTimedCache() {},
    DOMParser: class {
      parseFromString() {
        return {
          querySelector: () => null,
          querySelectorAll: () => [],
        };
      }
    },
    document: {
      body: {},
      getElementById: () => null,
    },
    async fetch(url) {
      fetchedUrls.push(url);
      if (url === "/api/account/getInfo/54321?readme=1") {
        return {
          ok: true,
          async json() {
            return {
              success: true,
              detail: {
                member_id: 54321,
                member_name: "RedirectUser",
                rank: 4,
                coin: 320,
                stardust: 45,
                nPost: 12,
                nComment: 34,
                fans: 5,
                bio: "Redirect bio",
                signature: "Sig text",
              },
            };
          },
        };
      }
      if (url === "/api/account/getInfo/67890?readme=1") {
        return {
          ok: true,
          async json() {
            return {
              success: true,
              detail: {
                member_id: 67890,
                member_name: "SearchCardUser",
                rank: 5,
                coin: 888,
                stardust: 123,
                nPost: 19,
                nComment: 77,
                fans: 9,
              },
            };
          },
        };
      }
      return { ok: false, async text() { return ""; }, async json() { return { success: false }; } };
    },
  });

  ctx.withHiddenIframe = async (url, { onPoll }) => {
    iframeUrls.push(url);
    let result = null;
    const done = (v) => { result = v; };
    if (url.startsWith("/member?t=RedirectUser")) {
      onPoll({ location: { pathname: "/space/54321" }, querySelector: () => null, querySelectorAll: () => [] }, 1, done);
    } else if (url.startsWith("/member?q=SearchCardUser")) {
      onPoll({
        location: { pathname: "/member" },
        querySelector: () => null,
        querySelectorAll: (sel) => {
          if (!sel.includes(".user-card")) return [];
          return [{
            querySelector: (q) => {
              if (q.includes("/space/")) return { getAttribute: () => "/space/67890", textContent: "SearchCardUser" };
              if (q.includes("img")) return { getAttribute: () => "/avatar/67890.png" };
              if (q.includes(".Username")) return { textContent: "SearchCardUser" };
              if (q.includes(".user-stat")) return { textContent: "等级 Lv 5 鸡腿 888 星辰 123 主题帖 19 评论数 77 粉丝 9" };
              return null;
            },
          }];
        },
      }, 1, done);
    } else {
      onPoll({ location: { pathname: "/member" }, querySelector: () => ({}), querySelectorAll: () => [] }, 6, done);
    }
    return result;
  };

  // 1) Synchronous resolution from loaded room / social lists without touching network
  ctx.state.currentRoom = {
    op: { author: "RoomOP", uid: "111" },
    flatComments: [{ author: "FloorAuthor", uid: "222" }],
  };
  ctx.state.followData = { items: [{ name: "FollowFriend", uid: "333" }] };
  assert.equal(ctx.findCachedUidByName("RoomOP"), "111");
  assert.equal(ctx.findCachedUidByName("floorauthor"), "222");
  assert.equal(ctx.findCachedUidByName("FollowFriend"), "333");
  assert.equal(ctx.findCachedUidByName("Seeker"), "");

  // 2) Failed allowHtmlFallback:false call must NOT block later fetchUserProfile(..., { allowHtmlFallback: true })
  assert.equal(await ctx.resolveUidByUsername("RedirectUser", { allowHtmlFallback: false }), "");
  const infoA = await ctx.fetchUserProfile("", "RedirectUser", { forceRefresh: true });
  assert.equal(infoA.uid, "54321");
  assert.equal(infoA.avatar, "/avatar/54321.png");
  assert.equal(infoA.posts, "12");
  assert.equal(infoA.comments, "34");
  assert.equal(infoA.legs, "320");
  assert.equal(infoA.stars, "45");
  assert.ok(fetchedUrls.includes("/api/account/getInfo/54321?readme=1"));

  // 3) When /member?t= does not redirect directly, falls back to /member?q= exact user-card match
  const infoB = await ctx.fetchUserProfile("", "SearchCardUser", { forceRefresh: true });
  assert.equal(infoB.uid, "67890");
  assert.equal(infoB.avatar, "/avatar/67890.png");
  assert.equal(infoB.posts, "19");
  assert.equal(infoB.comments, "77");
  assert.ok(iframeUrls.includes("/member?t=SearchCardUser"));
  assert.ok(iframeUrls.includes("/member?q=SearchCardUser"));
});
