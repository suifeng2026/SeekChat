import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function load(overrides = {}) {
  const room = { pid: "42", pages: [{ num: 1 }, { num: 7 }], flatComments: [{ floorId: "4", pageNum: 1 }] };
  const state = {
    currentRoom: room, currentPostId: "42", currentUserId: 9, chatViewSeq: 3,
    loadedPages: new Set([1]), registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] },
  };
  const calls = [];
  const replies = [];
  const ctx = vm.createContext({
    state, LS: {}, URL, location: { origin: "https://www.nodeseek.com", pathname: "/" },
    registerBubbleEnhancer() {}, setTimeout, clearTimeout,
    document: { body: { classList: { contains: () => true } }, getElementById: () => null },
    ...overrides,
  });
  for (const file of ["02-utils-api.js", "05-shell-composer.js", "07-post-chat.js"]) {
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

test("sanitizePostHtml preserves internal NodeSeek links in-app while forcing target=_blank on external and /jump links", () => {
  function makeAttrList(initial = {}) {
    const map = new Map(Object.entries(initial));
    return {
      list: () => Array.from(map, ([name, value]) => ({ name, value })),
      get: (name) => (map.has(name.toLowerCase()) ? map.get(name.toLowerCase()) : null),
      set: (name, value) => map.set(name.toLowerCase(), String(value)),
      remove: (name) => map.delete(name.toLowerCase()),
      has: (name) => map.has(name.toLowerCase()),
    };
  }
  function makeAnchor(attrsObj, text) {
    const store = makeAttrList(attrsObj);
    const node = {
      nodeType: 1,
      tagName: "A",
      textContent: text,
      childNodes: [],
      firstChild: null,
      get attributes() { return store.list(); },
      getAttribute: (n) => store.get(n),
      setAttribute: (n, v) => store.set(n, v),
      removeAttribute: (n) => store.remove(n),
      hasAttribute: (n) => store.has(n),
      querySelectorAll: () => [],
      remove() {},
    };
    return node;
  }
  function makeTemplate() {
    const content = { childNodes: [] };
    return {
      content,
      set innerHTML(html) {
        content.childNodes = [];
        const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
        let m;
        while ((m = re.exec(html)) !== null) {
          const attrs = {};
          const attrRe = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
          let am;
          while ((am = attrRe.exec(m[1])) !== null) attrs[am[1]] = am[2];
          content.childNodes.push(makeAnchor(attrs, m[2]));
        }
      },
      get innerHTML() {
        return content.childNodes.map((n) => {
          const attrs = n.attributes.map((a) => `${a.name}="${a.value}"`).join(" ");
          return `<a${attrs ? " " + attrs : ""}>${n.textContent}</a>`;
        }).join("");
      },
    };
  }
  let lastTpl = null;
  const { ctx } = load({
    URL,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-42-1" },
    document: {
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      createElement: (tag) => {
        if (tag === "template") {
          lastTpl = makeTemplate();
          return lastTpl;
        }
        return {};
      },
    },
  });
  const input = [
    '<a href="/post-999-1">post</a>',
    '<a href="/categories/trade">trade</a>',
    '<a href="https://www.nodeseek.com/space/123">space</a>',
    '<a href="https://example.com/path">ext</a>',
    '<a href="/jump?to=https%3A%2F%2Fexample.com">jump</a>',
  ].join("");
  ctx.sanitizePostHtml(input);
  const byText = Object.fromEntries(lastTpl.content.childNodes.map((n) => [n.textContent, n]));
  assert.equal(byText.post.getAttribute("target"), null);
  assert.equal(byText.post.getAttribute("rel"), null);
  assert.equal(byText.trade.getAttribute("target"), null);
  assert.equal(byText.space.getAttribute("target"), null);
  assert.equal(byText.ext.getAttribute("target"), "_blank");
  assert.equal(byText.ext.getAttribute("rel"), "noopener noreferrer");
  assert.equal(byText.jump.getAttribute("target"), "_blank");
  assert.equal(byText.jump.getAttribute("rel"), "noopener noreferrer");
});

test("linkifyFloorReferences binds floor jumps only for current-post or fragment anchors", () => {
  function makeAnchor(href, text) {
    const attrs = new Map([["href", href]]);
    const listeners = new Map();
    const classes = new Set();
    return {
      textContent: text,
      dataset: {},
      classList: {
        add: (c) => classes.add(c),
        contains: (c) => classes.has(c),
      },
      getAttribute: (n) => (attrs.has(n) ? attrs.get(n) : null),
      setAttribute: (n, v) => attrs.set(n, String(v)),
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: (ev, cb) => listeners.set(ev, cb),
      fireClick() {
        const event = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
        listeners.get("click")?.(event);
        return event;
      },
    };
  }
  const jumps = [];
  const { ctx } = load({
    URL,
    CSS: { escape: String },
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    location: { origin: "https://www.nodeseek.com", pathname: "/post-42-1" },
    document: {
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      querySelector: () => null,
      createTreeWalker: () => ({ nextNode: () => null }),
    },
  });
  ctx.jumpToFloor = (num) => { jumps.push(String(num)); return true; };

  const anchors = {
    frag: makeAnchor("#5", "#5"),
    samePost: makeAnchor("/post-42-1#5", "#5"),
    crossPost: makeAnchor("/post-999-2#8", "other post #8"),
    jumpLink: makeAnchor("/jump?to=https%3A%2F%2Fexample.com#3", "jump"),
    external: makeAnchor("https://example.com/issue#12", "ext"),
  };
  const container = {
    querySelectorAll: (sel) => sel.includes("#") ? Object.values(anchors) : [],
  };
  ctx.linkifyFloorReferences(container);

  assert.equal(anchors.frag.dataset.nscFloorBound, "1");
  assert.equal(anchors.frag.dataset.floorTarget, "5");
  assert.equal(anchors.frag.fireClick().defaultPrevented, true);

  assert.equal(anchors.samePost.dataset.nscFloorBound, "1");
  assert.equal(anchors.samePost.dataset.floorTarget, "5");
  assert.equal(anchors.samePost.fireClick().defaultPrevented, true);

  assert.equal(anchors.crossPost.dataset.nscFloorBound, undefined);
  assert.equal(anchors.crossPost.dataset.floorTarget, undefined);
  assert.equal(anchors.crossPost.fireClick().defaultPrevented, false);

  assert.equal(anchors.jumpLink.dataset.nscFloorBound, undefined);
  assert.equal(anchors.jumpLink.fireClick().defaultPrevented, false);

  assert.equal(anchors.external.dataset.nscFloorBound, undefined);
  assert.equal(anchors.external.fireClick().defaultPrevented, false);

  assert.deepEqual(jumps, ["5", "5"]);
});

test("handleChatMessageLinkClick routes internal NodeSeek links inside the SPA and leaves modifiers/special links alone", async () => {
  const { ctx, state } = load({
    URL,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-42-1" },
  });
  assert.equal(typeof ctx.handleChatMessageLinkClick, "function");
  const composerSource = readFileSync(new URL("../src/05-shell-composer.js", import.meta.url), "utf8");
  assert.ok(/msgsEl\.addEventListener\("click",[\s\S]{0,60}handleChatMessageLinkClick/.test(composerSource), "msgsEl must delegate click to handleChatMessageLinkClick");

  const calls = [];
  let jumpResult = true;
  ctx.jumpToFloor = (floor) => { calls.push(["jumpToFloor", String(floor)]); return jumpResult; };
  ctx.openPostInChat = (meta) => calls.push(["openPostInChat", { ...meta }]);
  ctx.resolveChannelIdFromPath = (path) => (path === "/categories/trade" ? "trade" : null);
  ctx.switchChannel = (chId) => calls.push(["switchChannel", chId]);
  ctx.openUserProfileModal = (info) => calls.push(["openUserProfileModal", { ...info }]);
  ctx.findCachedUidByName = (name) => (name === "Alice" ? "77" : "");

  function clickLink({ href, dataHref = null, cardClass = null, ...eventProps } = {}) {
    const anchor = {
      getAttribute: (name) => (name === "href" ? href : name === "data-href" ? dataHref : null),
      closest: (sel) => {
        const parts = sel.split(",").map((s) => s.trim());
        if (parts.includes("a[href]")) return anchor;
        if (cardClass && parts.includes(cardClass)) return {};
        return null;
      },
    };
    const e = {
      target: anchor,
      button: 0,
      defaultPrevented: false,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      ...eventProps,
      preventDefault() { this.defaultPrevented = true; },
    };
    ctx.handleChatMessageLinkClick(e);
    return e;
  }

  state.currentPostId = "42";
  state.loadedPages = new Set([1]);

  // 1. Same-post fragment and loaded-page anchor -> jumpToFloor
  assert.equal(clickLink({ href: "#5" }).defaultPrevented, true);
  assert.equal(clickLink({ href: "/post-42-1#5" }).defaultPrevented, true);

  // 2. Same-post unloaded page when jumpToFloor cannot find floor -> openPostInChat
  jumpResult = false;
  assert.equal(clickLink({ href: "/post-42-3#25" }).defaultPrevented, true);

  // 3. Cross-post link -> openPostInChat (does NOT call jumpToFloor)
  jumpResult = true;
  assert.equal(clickLink({ href: "/post-999-2#8" }).defaultPrevented, true);

  // 4. Category/board link -> switchChannel
  assert.equal(clickLink({ href: "/categories/trade" }).defaultPrevented, true);

  // 5. User space & member links -> openUserProfileModal
  assert.equal(clickLink({ href: "/space/123" }).defaultPrevented, true);
  assert.equal(clickLink({ href: "https://www.nodeseek.com/space/123" }).defaultPrevented, true);
  assert.equal(clickLink({ href: "/member?t=Alice" }).defaultPrevented, true);

  assert.deepEqual(calls, [
    ["jumpToFloor", "5"],
    ["jumpToFloor", "5"],
    ["openPostInChat", { postId: "42", url: "/post-42-3", targetFloor: "25" }],
    ["openPostInChat", { postId: "999", url: "/post-999-2", targetFloor: "8" }],
    ["switchChannel", "trade"],
    ["openUserProfileModal", { uid: "123", name: "" }],
    ["openUserProfileModal", { uid: "123", name: "" }],
    ["openUserProfileModal", { uid: "77", name: "Alice" }],
  ]);

  // 6. Modifiers, non-left clicks, /jump, nsapp://, and cards must pass through untouched
  calls.length = 0;
  for (const opts of [
    { href: "/post-999-1", metaKey: true },
    { href: "/post-999-1", ctrlKey: true },
    { href: "/post-999-1", shiftKey: true },
    { href: "/post-999-1", altKey: true },
    { href: "/post-999-1", button: 1 },
    { href: "/jump?to=https%3A%2F%2Fexample.com" },
    { href: "nsapp://vote?id=17" },
    { href: "#", dataHref: "nsapp://stardust-receive?id=1" },
    { href: "/post-999-1", cardClass: ".nsc-sd-card" },
    { href: "/post-999-1", cardClass: ".nsc-vote-card" },
  ]) {
    const ev = clickLink(opts);
    assert.equal(ev.defaultPrevented, false);
  }
  assert.deepEqual(calls, []);
});
