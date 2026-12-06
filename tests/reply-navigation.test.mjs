import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function load(overrides = {}) {
  const room = { pid: "42", pages: [{ num: 1 }, { num: 7 }], flatComments: [{ floorId: "4", pageNum: 1 }] };
  const state = { currentRoom: room, currentPostId: "42", currentUserId: 9, chatViewSeq: 3, loadedPages: new Set([1]) };
  const calls = [];
  const replies = [];
  const ctx = vm.createContext({
    state, location: { pathname: "/" }, registerBubbleEnhancer() {}, setTimeout, clearTimeout,
    document: { body: { classList: { contains: () => true } }, getElementById: () => null },
    ...overrides,
  });
  for (const file of ["05-shell-composer.js", "07-post-chat.js"]) {
    vm.runInContext(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), ctx);
  }
  ctx.fetchPostPageDoc = async (url) => {
    calls.push(["fetch", url]);
    return { querySelector: () => ({}), querySelectorAll: () => replies };
  };
  ctx.parsePagesFromDoc = () => room.pages;
  ctx.extractPostMetaFromTempScript = () => new Map(replies.map((row) => [row.id, { rawMarkdown: row.md }]));
  ctx.parseFlexibleDate = () => Date.now();
  ctx.extractCommentObject = (el) => ({ floorId: el.id, uid: el.uid, replyToFloor: "4", pageNum: 7 });
  ctx.appendRoomCommentsIncrementally = (_, __, page) => calls.push(["refresh", page]);
  const realJumpToFloor = ctx.jumpToFloor;
  ctx.jumpToFloor = async (floor, { expandThread }) => {
    calls.push(["jump", floor, expandThread]);
    return true;
  };
  ctx.renderChatRoom = () => calls.push(["render"]);
  ctx.navigateToRoomPage = async (_, page) => { calls.push(["navigate", page]); };
  ctx.syncComposerCompactState = () => {};
  return { ctx, room, state, calls, replies, realJumpToFloor };
}

const content = "@Someone #4\n重新检查过了";
const row = (id, md = content, uid = "9") => ({ id, md, uid, querySelector: () => ({ getAttribute: () => "date" }) });

test("reply with confirmed author, text and floor opens the thread without loading the distant page into the window", async () => {
  const { ctx, room, state, calls, replies } = load();
  replies.push(row("63"), row("64", content, "18"));
  await ctx.preparePostedCommentRefresh(room, content, 9, () => true)();
  assert.deepEqual(calls, [["fetch", "/post-42-7"], ["refresh", 7], ["render"], ["jump", "63", true]]);
  assert.deepEqual([...state.loadedPages], [1]);
  assert.deepEqual(room.flatComments.map(item => item.floorId), ["4"]);
  const roots = ctx.buildThreadedComments(ctx.getRoomThreadComments(room));
  assert.equal(roots.length, 1);
  assert.equal(roots[0].children[0].floorId, "63");
  room.flatComments = [];
  assert.equal(ctx.getRoomThreadComments(room).length, 0, "cached replies never appear as orphan roots");
});

test("ambiguous reply returns to its parent; unthreaded comment still goes to the tail", async () => {
  const { ctx, room, calls, replies } = load();
  replies.push(row("63"), row("64"));
  await ctx.preparePostedCommentRefresh(room, content, 9, () => true)();
  assert.deepEqual(calls.at(-1), ["jump", "4", true]);
  assert.equal(room.threadReplyCache, undefined);
  await ctx.preparePostedCommentRefresh(room, "顶层评论", 9, () => true)();
  assert.deepEqual(calls.at(-1), ["navigate", 7]);
});

test("late refresh does not mutate a different reading view", async () => {
  const { ctx, room, calls } = load();
  let resolve;
  let current = true;
  ctx.fetchPostPageDoc = () => new Promise(done => { resolve = done; });
  const pending = ctx.preparePostedCommentRefresh(room, content, 9, () => current)();
  current = false;
  resolve({});
  await pending;
  assert.deepEqual(calls, []);
});

test("a user floor jump supersedes pending publication positioning", async () => {
  const { ctx, room, calls } = load();
  const refresh = ctx.preparePostedCommentRefresh(room, content, 9, () => true);
  vm.runInContext('_activeJumpTarget = { pid: "42", floorId: "6" }', ctx);
  await refresh();
  assert.deepEqual(calls, []);
});

test("positioning on a child expands its collapsed thread before scrolling", async () => {
  const { ctx, realJumpToFloor } = load();
  const classes = new Set(["is-collapsed"]);
  const label = {};
  const parent = { dataset: { floor: "4" }, querySelector: () => ({ dataset: { count: "1" }, querySelector: () => label }) };
  const thread = { classList: classes, closest: () => parent };
  classes.remove = key => classes.delete(key);
  classes.contains = key => classes.has(key);
  const target = {
    closest: (selector) => selector === ".nsc-thread-wrap.is-collapsed" && classes.has("is-collapsed") ? thread : null,
    classList: classes, getBoundingClientRect: () => ({ top: 130, height: 35 }), isConnected: true,
  };
  const scroll = [];
  const messages = { querySelector: () => target, scrollTop: 20, clientHeight: 80,
    getBoundingClientRect: () => ({ top: 20 }), scrollTo: ({ top }) => scroll.push(top) };
  ctx.CSS = { escape: String };
  ctx.document.getElementById = id => id === "nsc-chat-messages" ? messages : null;
  ctx.requestAnimationFrame = callback => callback();
  assert.equal(await realJumpToFloor("63", { instant: true, expandThread: true }), true);
  assert.equal(classes.has("is-collapsed"), false);
  assert.equal(label.textContent, "1 条回复 ▾");
  assert.deepEqual(scroll, [106, 106]);
});

test("composer reports an accepted write separately from refresh failure and preserves a draft on write failure", async () => {
  const { ctx } = load();
  const status = [];
  let cleared = 0;
  const callbacks = { clearFn: () => ++cleared, setStatusFn: msg => status.push(msg) };
  ctx.apiPostJson = async () => ({ success: true });
  ctx.fetchPostPageDoc = async () => { throw new Error("HTTP 503"); };
  await ctx.submitUnifiedComposerContent(content, callbacks);
  assert.equal(cleared, 1);
  assert.equal(status.at(-1), "已发布，楼层同步失败");
  ctx.apiPostJson = async () => { throw new Error("网络异常"); };
  await ctx.submitUnifiedComposerContent(content, callbacks);
  assert.equal(cleared, 1);
  assert.match(status.at(-1), /网络异常/);
});

test("after switching rooms during publish, the old response cannot scroll or clear the new composer", async () => {
  const { ctx, state, calls } = load();
  let resolve;
  let cleared = false;
  ctx.apiPostJson = () => new Promise(done => { resolve = done; });
  const pending = ctx.submitUnifiedComposerContent(content, { clearFn: () => { cleared = true; } });
  state.currentPostId = "43";
  state.currentRoom = { pid: "43" };
  state.chatViewSeq++;
  resolve({ success: true });
  await pending;
  assert.equal(cleared, false);
  assert.deepEqual(calls, []);
});

test("self-reactions show a short reason before any write, including the native adapter path", async () => {
  const { ctx } = load();
  const tips = [];
  ctx.showVoteTip = (_, __, tip) => tips.push(tip);
  ctx.apiPostJson = () => assert.fail("cannot write a reaction to self");
  await ctx.triggerReplyOrVote({ uid: "9" }, "加鸡腿", true);
  await ctx.triggerReplyOrVote({ uid: "9" }, "点赞", false);
  assert.deepEqual(tips, ["不能给自己加鸡腿", "不能给自己点赞"]);
});

test("reply to #0 on multi-page post navigates to tail and tolerates slight server clock skew", async () => {
  const { ctx, room, calls, replies } = load();
  const opReply = "@Author #0 顶一下";
  ctx.parseFlexibleDate = () => Date.now() - 2500;
  replies.push({ id: "65", md: opReply, uid: "9", querySelector: () => ({ getAttribute: () => "date" }) });
  ctx.extractCommentObject = (el) => ({ floorId: el.id, uid: el.uid, replyToFloor: "0", pageNum: 7 });
  await ctx.preparePostedCommentRefresh(room, opReply, 9, () => true)();
  assert.deepEqual(calls.at(-1), ["navigate", 7]);
});
