import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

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
  for (const file of ["02-utils-api", "05-shell-composer", "07-post-chat"]) {
    vm.runInContext(readCoreModule(file), ctx);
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
      cookie: "csrf_token=tok",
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
      cookie: "csrf_token=tok",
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
  const composerSource = readCoreModule("05-shell-composer");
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

test("isNativePage dislike prompts confirmation and wraps native vote clicks in _voteActionLock", async () => {
  const confirms = [];
  let confirmResult = false;
  const clicks = [];
  const makeMenu = (title) => ({
    title,
    classList: { contains: () => false },
    getAttribute: (k) => (k === "title" ? title : null),
    querySelector: () => ({ textContent: "1" }),
    click() { clicks.push(title); },
  });
  const menus = [makeMenu("点赞"), makeMenu("反对")];
  const nativeLi = {
    querySelectorAll: () => menus,
    querySelector: (sel) => menus.find((m) => sel.includes(`"${m.title}"`)) || null,
  };
  const { ctx } = load({
    CSS: { escape: String },
    window: { confirm: (msg) => { confirms.push(msg); return confirmResult; } },
    document: {
      cookie: "csrf_token=tok",
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      querySelector: (sel) => (sel.includes("#nsk-frame") ? nativeLi : null),
    },
  });
  ctx.renderReactionPills = () => {};

  const obj = { floorId: "5", commentId: "50", uid: "20", likes: 1, dislikes: 1 };
  // 1. Cancelled dislike must NOT click native button
  await ctx.triggerReplyOrVote(obj, "反对", true, null);
  assert.equal(confirms.length, 1);
  assert.match(confirms[0], /2 个鸡腿/);
  assert.deepEqual(clicks, []);

  // 2. Confirmed dislike clicks once; concurrent click during 350ms settle is locked out
  confirmResult = true;
  const p1 = ctx.triggerReplyOrVote(obj, "反对", true, null);
  const p2 = ctx.triggerReplyOrVote(obj, "反对", true, null);
  await Promise.all([p1, p2]);
  assert.deepEqual(clicks, ["反对"]);

  // 3. Upvote on native page also respects _voteActionLock against rapid double-click
  clicks.length = 0;
  const u1 = ctx.triggerReplyOrVote(obj, "点赞", true, null);
  const u2 = ctx.triggerReplyOrVote(obj, "点赞", true, null);
  await Promise.all([u1, u2]);
  assert.deepEqual(clicks, ["点赞"]);
});

test("openEditModal guards against double-submit, binds paste on editHost, and isolates stale async save responses", async () => {
  function makeDomEl(tag = "div", id = "") {
    const listeners = new Map();
    const classes = new Set();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id,
      value: "",
      textContent: "",
      disabled: false,
      style: {},
      dataset: {},
      children,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, f) => (f ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      focus() {},
      appendChild(c) { children.push(c); return c; },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      fire(ev, event = {}) {
        for (const fn of listeners.get(ev) || []) fn(event);
      },
      querySelector(sel) {
        if (sel.startsWith("#")) {
          const tid = sel.slice(1);
          if (this.id === tid) return this;
          for (const ch of children) {
            const hit = ch.querySelector?.(sel);
            if (hit) return hit;
          }
          return null;
        }
        return null;
      },
      querySelectorAll: () => [],
    };
    return el;
  }

  const byId = new Map();
  let bd = null;
  const pasteBindings = [];
  const guardCalls = [];
  const fetchDeferreds = [];
  const { ctx, room } = load({
    ICONS: { screenDefault: "", screenMedium: "", screenWide: "", doorOut: "", close: "" },
    chromeIconLabel: () => "",
    getNodeSeekPostHeaders: () => ({ "Content-Type": "application/json" }),
    htmlToMarkdown: (h) => h,
    NodeImage: {
      bindPasteAndDrop(el, mode, statusSel) { pasteBindings.push({ el, mode, statusSel }); },
      attachEditCmGuard(el) { guardCalls.push(["attach", el && el.id]); },
      detachEditCmGuard() { guardCalls.push(["detach"]); },
      syncDots() {},
    },
    fetch: () => new Promise((resolve) => { fetchDeferreds.push(resolve); }),
    document: {
      cookie: "csrf_token=tok",
      body: {
        classList: { contains: () => true },
        appendChild(node) {
          bd = node;
          byId.set(node.id, node);
          // Populate minimal inner controls expected by openEditModal
          const ids = [
            ["nsc-edit-screen-seg", "div"],
            ["nsc-edit-head-title", "span"],
            ["nsc-edit-orig-link", "a"],
            ["nsc-edit-close", "button"],
            ["nsc-edit-title-row", "div"],
            ["nsc-edit-rank", "select"],
            ["nsc-edit-title", "input"],
            ["nsc-edit-editor-host", "div"],
            ["nsc-edit-status", "span"],
            ["nsc-edit-cancel", "button"],
            ["nsc-edit-submit", "button"],
          ];
          for (const [cid, tag] of ids) {
            const c = makeDomEl(tag, cid);
            byId.set(cid, c);
            node.appendChild(c);
          }
          node.querySelector = (sel) => {
            if (sel === "#nsc-edit-content") return byId.get("nsc-edit-content") || null;
            if (sel === "#nsc-edit-unified-ta") return null;
            if (sel.startsWith("#")) return byId.get(sel.slice(1)) || null;
            return null;
          };
          Object.defineProperty(byId.get("nsc-edit-editor-host"), "innerHTML", {
            set() {
              const ta = makeDomEl("textarea", "nsc-edit-content");
              byId.set("nsc-edit-content", ta);
              byId.get("nsc-edit-editor-host").appendChild(ta);
            },
          });
        },
      },
      getElementById: (id) => byId.get(id) || null,
      querySelector: () => null,
      createElement: (tag) => makeDomEl(tag),
    },
  });
  room.flatComments = [{ floorId: "4", commentId: "400", pageNum: 1, rawMarkdown: "old text" }];
  ctx.buildUnifiedComposer = null;

  ctx.openEditModal(room.flatComments[0], false);
  assert.equal(pasteBindings.length, 1);
  assert.equal(pasteBindings[0].el.id, "nsc-edit-editor-host");
  assert.equal(pasteBindings[0].mode, "edit");
  assert.deepEqual(guardCalls, [["attach", "nsc-edit-backdrop"]]);

  const submitBtn = byId.get("nsc-edit-submit");
  const ta = byId.get("nsc-edit-content");
  const statusEl = byId.get("nsc-edit-status");
  ta.value = "edited text";

  // Rapid double-submit (click + Ctrl+Enter) must fire only one fetch
  submitBtn.fire("click");
  ta.fire("keydown", { ctrlKey: true, key: "Enter", preventDefault() {} });
  assert.equal(fetchDeferreds.length, 1);
  assert.equal(submitBtn.disabled, true);

  // Close and reopen modal on another floor while first request is still pending
  byId.get("nsc-edit-cancel").fire("click");
  assert.deepEqual(guardCalls, [["attach", "nsc-edit-backdrop"], ["detach"]]);
  assert.equal(bd.classList.contains("is-open"), false);
  ctx.openEditModal({ floorId: "5", commentId: "500", pageNum: 1, rawMarkdown: "second text" }, false);
  assert.equal(bd.classList.contains("is-open"), true);
  assert.equal(submitBtn.disabled, false);

  // Resolve the stale first request; it must NOT close or clobber the new session
  fetchDeferreds[0]({ ok: true, status: 200, json: async () => ({ success: true }) });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(bd.classList.contains("is-open"), true);
  assert.equal(submitBtn.disabled, false);
  assert.notEqual(statusEl.textContent, "修改成功，正在刷新内容...");
});

test("navigateToRoomPage refreshes an already-loaded last page on click and advances if a new page appeared", async () => {
  const fetched = [];
  const scrolled = [];
  const appended = [];
  const renderedDocs = [];
  const room = {
    pid: "42",
    url: "/post-42-2",
    currentPageNum: 2,
    pages: [{ num: 1, href: "/post-42-1" }, { num: 2, href: "/post-42-2" }],
    flatComments: [{ floorId: "12", pageNum: 2 }],
  };
  const state = {
    currentRoom: room,
    currentPostId: "42",
    currentUserId: 9,
    chatViewSeq: 1,
    loadedPages: new Set([1, 2]),
    registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] },
  };
  const msgsEl = {
    scrollTop: 10,
    scrollHeight: 900,
    classList: { add() {}, remove() {} },
    querySelector: () => null,
    scrollTo: ({ top }) => scrolled.push(top),
  };
  const ctx = vm.createContext({
    state,
    LS: {},
    URL,
    CSS: { escape: String },
    location: { origin: "https://www.nodeseek.com", pathname: "/post-42-2" },
    registerBubbleEnhancer() {},
    setTimeout,
    clearTimeout,
    syncBrowserUrl() {},
    isBrowsePath: () => true,
    document: {
      body: { classList: { contains: () => true } },
      getElementById: (id) => (id === "nsc-chat-messages" ? msgsEl : null),
    },
  });
  for (const file of ["02-utils-api", "05-shell-composer", "07-post-chat"]) {
    vm.runInContext(readCoreModule(file), ctx);
  }

  let serverTotal = 2;
  ctx.fetchPostPageDoc = async (url, opts) => {
    fetched.push({ url, opts });
    return {
      url,
      querySelectorAll: () => [],
    };
  };
  ctx.parsePagesFromDoc = (_, pid) =>
    Array.from({ length: serverTotal }, (_, i) => ({ num: i + 1, href: `/post-${pid}-${i + 1}` }));
  ctx.appendRoomCommentsIncrementally = (r, doc, page) => {
    appended.push({ page, url: doc.url });
    return 1;
  };
  ctx.renderPostDocument = (doc, url) => {
    renderedDocs.push(url);
    state.loadedPages = new Set([3]);
    room.currentPageNum = 3;
    room.pages = Array.from({ length: serverTotal }, (_, i) => ({ num: i + 1, href: `/post-42-${i + 1}` }));
  };

  // 1) Click loaded last page with refreshLoaded -> fetches no-store, merges, and scrolls to bottom
  await ctx.navigateToRoomPage(room, 2, { refreshLoaded: true, toBottom: true });
  assert.equal(fetched.length, 1);
  assert.equal(fetched[0].url, "/post-42-2");
  assert.equal(fetched[0].opts.cache, "no-store");
  assert.deepEqual(appended, [{ page: 2, url: "/post-42-2" }]);
  assert.deepEqual(scrolled, [900]);

  // 2) New replies overflow onto page 3 -> automatically loads page 3 incrementally & scrolls toBottom
  serverTotal = 3;
  await ctx.navigateToRoomPage(room, 2, { refreshLoaded: true, toBottom: true });
  assert.equal(fetched.length, 3);
  assert.equal(fetched[2].url, "/post-42-3");
  assert.deepEqual(appended.at(-1), { page: 3, url: "/post-42-3" });
  assert.equal(scrolled.at(-1), 900);
  assert.equal(renderedDocs.length, 0);
});

test("v7.29.30: reply positioning matches unthreaded & sticker replies, tolerates 0->uid hydration, and single-page pager + short tail detect last page", async () => {
  // 1) Reply with sticker img (no rawMarkdown) + extra space + 0->uid hydration locates newly posted floor
  const { ctx, room, state, calls, replies } = load();
  state.currentUserId = 0;
  ctx.detectCurrentUser = () => {};
  ctx.ensureCurrentUserId = async () => { state.currentUserId = 9; return 9; };
  const stickerReply = "@Author #4  好棒 :ac01:";
  const pNode = {
    textContent: "@Author #4 好棒",
    querySelector: (sel) => (sel === "img" ? { tagName: "IMG" } : null),
  };
  replies.push({
    id: "70",
    uid: "9",
    querySelector: (sel) => (sel === "article.post-content > p:only-child" ? pNode : { getAttribute: () => new Date().toISOString() }),
  });
  ctx.extractCommentObject = (el) => ({ floorId: el.id, uid: el.uid, author: "Me", replyToFloor: "4", pageNum: 7, bodyHtml: "<p>@Author #4</p>" });
  ctx.apiPostJson = async () => ({ success: true });
  await ctx.submitUnifiedComposerContent(stickerReply, { clearFn() {}, setStatusFn() {}, setBusyFn() {} });
  assert.deepEqual(calls.at(-1), ["jump", "70", true]);

  // 2) Single-page post renders clickable page 1 refresh button & short last page sets currentPageNum = maxLoaded
  const createdBtns = [];
  const makeStubEl = (tag) => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      className: "",
      textContent: "",
      title: "",
      dataset: {},
      style: {},
      children: [],
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
        toggle: (c, f) => (f ? classes.add(c) : classes.delete(c)),
      },
      setAttribute() {},
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      click() { listeners.get("click")?.(); },
    };
    if (tag === "button") createdBtns.push(el);
    return el;
  };
  const pagerHost = makeStubEl("div");
  const msgsStub = {
    scrollTop: 500,
    scrollHeight: 910,
    clientHeight: 400,
    getBoundingClientRect: () => ({ top: 0 }),
    querySelectorAll: () => [
      { dataset: { page: "1" }, getBoundingClientRect: () => ({ top: -100 }) },
      { dataset: { page: "2" }, getBoundingClientRect: () => ({ top: 150 }) },
    ],
  };
  const navHits = [];
  const { ctx: ctx2, room: room2, state: state2 } = load({
    document: {
      cookie: "csrf_token=tok",
      body: { classList: { contains: () => true } },
      createElement: makeStubEl,
      getElementById: (id) => (id === "nsc-chat-messages" ? msgsStub : id === "nsc-header-pager-host" ? pagerHost : null),
    },
  });
  room2.pages = [{ num: 1, href: "/post-42-1" }];
  ctx2.navigateToRoomPage = (r, p, opts) => navHits.push({ pid: r.pid, p, opts });
  ctx2.renderChatPagerInto(pagerHost, room2);
  assert.equal(createdBtns.length, 1);
  createdBtns[0].click();
  assert.deepEqual(JSON.parse(JSON.stringify(navHits)), [{ pid: "42", p: 1, opts: { refreshLoaded: true, toBottom: true } }]);

  // Short last page scrolled to bottom marks page 2 as currentPageNum
  room2.pages = [{ num: 1, href: "/post-42-1" }, { num: 2, href: "/post-42-2" }];
  room2.currentPageNum = 1;
  state2.loadedPages = new Set([1, 2]);
  ctx2.syncActivePageFromScroll();
  assert.equal(room2.currentPageNum, 2);
});
