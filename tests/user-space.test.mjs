import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const files = ["02-utils-api.js", "08-profile-right.js"];
const source = files.map((file) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"));
const scripts = source.map((text, index) => new vm.Script(text, { filename: files[index] }));
const now = Date.parse("2026-04-08T12:00:00Z");
const hourAgo = "2026-04-08T11:00:00Z";
const profileModal = source[1].slice(source[1].indexOf("  async function openUserProfileModal"), source[1].indexOf("  const BATCH_DELAY_PRESETS"));
const styles = readFileSync(new URL("../src/03-styles.js", import.meta.url), "utf8");

test("profile mounts one flat action group only on open, with recent speech outside the signature", () => {
  assert.equal((profileModal.match(/class="nsc-profile-actions"/g) || []).length, 1);
  assert.match(profileModal, /previousInfo \? "" : `<div class="nsc-profile-actions" role="group"/);
  assert.deepEqual(Array.from(profileModal.matchAll(/\$\{actionButton\("(\w+)"/g), ([, id]) => id),
    ["follow", "friend", "black", "only", "pm", "space", "transfer"]);
  assert.match(profileModal, /else \{\s*modal\.replaceChildren\(next\.content\);\s*syncRecentSpeech = _openProfileSpeech = bindProfileRecentSpeech/);
  assert.match(profileModal, /id="nsc-p-ruling-strip"[\s\S]*class="nsc-profile-stats"[\s\S]*🍗[\s\S]*📚[\s\S]*💬/);
  assert.match(profileModal, /class="nsc-profile-recent-heading">\s*<h3[^>]*>最近发言<\/h3>\s*<span role="status"><\/span>/);
  assert.match(styles, /\.nsc-profile-recent-speech button:not\(\[hidden\]\) \{[^}]*white-space: nowrap; text-overflow: ellipsis;/);
  assert.match(styles, /\.nsc-profile-stats button \{ border: 0; background: transparent; \}/);
  assert.match(styles, /\.nsc-profile-stats button:focus-visible \{[^}]*outline:/);
  assert.match(source[1], /\{ id: "posts", label: "主题帖" \},\s*\{ id: "comments", label: "历史评论" \}/);
  assert.doesNotMatch(source[1], /条历史回复（点击|篇主题帖（点击/);
  assert.match(profileModal, /<section class="nsc-profile-recent-speech"[^>]+>[\s\S]*?<button type="button" hidden><\/button>\s*<\/section>[\s\S]*?<div class="nsc-profile-sig">/);
  assert.doesNotMatch(profileModal + styles, /nsc-last-speak-inline/);
  assert.match(profileModal, /class="nsc-profile-stats"[\s\S]*🍗[\s\S]*⭐[\s\S]*class="nsc-profile-recent-speech"/);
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
  const channels = readFileSync(new URL("../src/06-channels-messages.js", import.meta.url), "utf8");
  assert.match(channels, /<span class="nsc-rule-icon-label">\$\{ICONS\.ruling\}<span>精选版规/);
  assert.match(styles, /\.nsc-rule-icon-label, #nsc-rules-toggle-btn, #nsc-rule-add-btn \{ display: inline-flex; align-items: center;/);
  assert.doesNotMatch(styles, /\.nsc-rules-toggle-btn(?:\s|\.)/);
});

function load(overrides = {}) {
  const ctx = vm.createContext({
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

test("post reward uses the same ordered list and five cells for supported count and reward inputs", () => {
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
    assert.equal(post.rightLabel, "4 帖 × 5 鸡腿");
    const html = buildSegmentedCellsHtml(post.used, post.max, post.displayCells);
    assert.equal((html.match(/class="nsc-lv-cell\b/g) || []).length, 5);
    assert.equal((html.match(/is-filled/g) || []).length, 1);
    assert.match(html, /--nsc-cell-pct:25%/);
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
    assert.equal((cards[1].match(/class="nsc-lv-cell\b/g) || []).length, 5);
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

const nativeAction = (textContent, disabled = false) => ({ textContent,
  getAttribute: () => disabled ? "true" : null, hasAttribute: () => false });

test("official follow control is selected only from the matching member search card", () => {
  const { findNativeFollowControl } = load();
  const follow = nativeAction(" 关注 ");
  const unfollow = nativeAction("取消关注");
  const transfer = nativeAction("转账");
  const card = (uid, actions) => ({
    querySelector: () => ({ getAttribute: () => `/space/${uid}` }),
    querySelectorAll: () => actions,
  });
  const doc = { querySelectorAll(selector) {
    assert.equal(selector, ".member-list.nsk-container .user-card-wrapper .user-card");
    return [card(99, [follow]), card(17, [transfer, nativeAction("已关注", true), unfollow]), card(33, [nativeAction("确定")])];
  } };
  assert.equal(findNativeFollowControl(doc, "17"), unfollow);
  assert.equal(findNativeFollowControl(doc, "99"), follow);
  assert.equal(findNativeFollowControl(doc, "5"), null);
  assert.equal(findNativeFollowControl(doc, "33"), null);
});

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
const targetDoc = (label) => ({ location: { pathname: "/member" }, querySelectorAll: () => [{
  querySelector: () => ({ getAttribute: () => "/space/17" }), querySelectorAll: () => [nativeAction(label)],
}] });

function followAdapter(ctx, { label = "关注", after } = {}) {
  let clicks = 0;
  ctx.runNativeToggle = async (url, opts) => {
    assert.equal(url, "/member?q=same");
    assert.equal(opts.confirm, undefined);
    assert.ok(opts.timeoutMs < 15000);
    const target = opts.locate(targetDoc(label));
    const submitted = target.active !== opts.desired;
    if (submitted) { clicks++; opts.onSubmitted(); }
    const active = await opts.verify({ submitted, active: target.active, signal: opts.signal });
    after?.();
    return active === null ? null : { active };
  };
  return () => clicks;
}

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

test("one submitted click requires independent GET confirmation of the exact UID", async () => {
  const ctx = loadFollow();
  const reads = [], statuses = [];
  const clicks = followAdapter(ctx);
  ctx.apiGetJson = async (url, opts) => {
    reads.push(url);
    assert.equal(opts.method, "GET");
    assert.equal(opts.cache, "no-store");
    assert.ok(opts.timeoutMs <= 1500);
    assert.equal(clicks(), 1);
    assert.equal(ctx.officialFollowActive(17), null);
    const other = { uid: 99, name: "same" };
    return { memberList: reads.length === 1 ? [other] : [other, { uid: 17, name: "same" }] };
  };
  await ctx.toggleNativeFollow(followTarget, true, () => true, (busy, text) => statuses.push([busy, text]));
  assert.deepEqual(reads, ["/api/fans/follow", "/api/fans/follow"]);
  assert.equal(clicks(), 1);
  assert.equal(ctx.officialFollowActive(17), true);
  assert.equal(ctx.officialFollowActive(99), true);
  assert.deepEqual(statuses.at(-1), [false, "已关注"]);
  // The same confirmed list drives cancellation, including a valid empty reply.
  const cancels = followAdapter(ctx, { label: "取消关注" });
  ctx.apiGetJson = async (url, opts) => {
    assert.equal(url, "/api/fans/follow");
    assert.equal(opts.method, "GET");
    assert.equal(opts.cache, "no-store");
    assert.equal(cancels(), 1);
    return { memberList: [] };
  };
  await ctx.toggleNativeFollow(followTarget, false, () => true, (busy, text) => statuses.push([busy, text]));
  assert.equal(cancels(), 1);
  assert.equal(ctx.officialFollowActive(17), false);
  assert.deepEqual(statuses.at(-1), [false, "已取消关注"]);
});

test("submission supersedes a pre-click refresh and new readers join the independent readback", async () => {
  const ctx = loadFollow();
  const requests = [];
  ctx.apiGetJson = (_, opts) => new Promise(resolve => requests.push({ opts, resolve }));
  let run;
  ctx.runNativeToggle = (_, opts) => new Promise(resolve => {
    run = async () => {
      opts.locate(targetDoc("关注"));
      opts.onSubmitted();
      resolve({ active: await opts.verify({ submitted: true, active: false, signal: opts.signal }) });
    };
  });
  const toggle = ctx.toggleNativeFollow(followTarget, true, () => true, () => {});
  const oldRead = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  const verify = run();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].opts.signal.aborted, true);
  const joined = ctx.fetchFansOrFollow("follow");
  await Promise.resolve();
  assert.equal(requests.length, 2);
  requests[1].resolve({ memberList: [{ uid: 17 }] });
  await verify;
  await toggle;
  requests[0].resolve({ memberList: [] });
  assert.equal(await oldRead, null);
  assert.equal(await joined, ctx.state.followData.items);
  assert.equal(ctx.officialFollowActive(17), true);
});

test("missing control, unconfirmed submission and failed read have distinct outcomes", async () => {
  const ctx = loadFollow();
  const statuses = [];
  const toggle = () => ctx.toggleNativeFollow(followTarget, true, () => true, (busy, text) => statuses.push([busy, text]));
  ctx.runNativeToggle = async () => null;
  ctx.apiGetJson = async () => { assert.fail("no control must not issue a verification read"); };
  await toggle();
  assert.match(statuses.at(-1)[1], /未找到.*未提交/);
  assert.equal(ctx.officialFollowActive(17), false);
  const clicks = followAdapter(ctx);
  ctx.apiGetJson = async () => ({ memberList: [{ uid: 99, name: "same" }] });
  await toggle();
  assert.equal(clicks(), 1);
  assert.match(statuses.at(-1)[1], /已点击.*未确认/);
  assert.equal(ctx.officialFollowActive(17), false);
  ctx.apiGetJson = async () => ({ success: false, memberList: [] });
  await toggle();
  assert.equal(clicks(), 2);
  assert.match(statuses.at(-1)[1], /已点击.*读取.*失败/);
  assert.equal(ctx.officialFollowActive(17), null);
  await toggle();
  assert.equal(clicks(), 2, "unknown relationship must block another write");
});

test("DOM already matching still needs a GET; stale verification cannot update the store", async () => {
  const ctx = loadFollow();
  const statuses = [];
  let current = true;
  const toggle = () => ctx.toggleNativeFollow(followTarget, true, () => current, (busy, text) => statuses.push([busy, text]));
  const clicks = followAdapter(ctx, { label: "已关注" });
  ctx.apiGetJson = async () => ({ memberList: [{ uid: 17 }] });
  await toggle();
  assert.equal(clicks(), 0);
  assert.equal(ctx.officialFollowActive(17), true);
  ctx.state.followData.items = [];
  const staleClicks = followAdapter(ctx, { after() { current = false; } });
  await toggle();
  assert.equal(staleClicks(), 1);
  assert.equal(ctx.state.followData.items.length, 0);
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
