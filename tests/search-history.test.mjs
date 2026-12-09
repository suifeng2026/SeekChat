import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const utils = readCoreModule("02-utils-api");
const channels = readCoreModule("06-channels-messages");

function setup(history = []) {
  const requests = [];
  const stored = new Map();
  const state = {
    searchHistory: history,
    searchSession: {},
    activeChannel: "daily",
    listSearchMode: "post",
    searchKeyword: "",
    searchScope: "board",
    sortMode: "reply",
  };
  const ctx = vm.createContext({
    state, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
    LS: { HOME_SWR: "swr", SEARCH_HISTORY: "history" },
    CHANNELS: [
      { id: "home", path: "/" },
      { id: "daily", name: "日常", path: "/categories/daily" },
      { id: "tech", name: "技术", path: "/categories/tech" },
    ],
    window: {},
    document: { getElementById: () => null },
    DOMParser: class { parseFromString(body) { return body; } },
    localStorage: {
      setItem: (key, value) => stored.set(key, value),
      getItem: (key) => stored.get(key) ?? null,
    },
    fetch: (url, { signal }) => new Promise((resolve) => {
      // Deliberately ignore abort until resolved, to test stale-response rejection.
      requests.push({ url, signal, respond: () => resolve({ ok: true, text: async () => url }) });
    }),
  });
  vm.runInContext(utils + "\n" + channels, ctx);
  const dispatcher = ctx.getSearchDispatcher();
  dispatcher.resetSession();
  return { ctx, state, stored, requests, dispatcher };
}

const queries = (items) => Array.from(items, (entry) => entry.q);

test("legacy search history is normalized and exposes eight recent entries before any write", () => {
  const legacy = [
    { q: "stale pin", pinned: true, ts: 1 },
    { q: "fresh pin", pinned: true, ts: 5 },
    { q: " Gemini ", scope: "daily", ts: 4 },
    { q: "gemini", kind: "post", scope: "tech", ts: 1 },
    "past query", null, { q: " " }, { q: "@Gemini", kind: "user" },
    ...Array.from({ length: 9 }, (_, i) => ({ q: `q${i}`, ts: i < 4 ? 2 : 0 })),
  ];
  const { ctx, state, stored } = setup(legacy);
  const recent = ctx.getSearchHistory();
  assert.deepEqual(queries(recent), ["fresh pin", "Gemini", "q0", "q1", "q2", "q3", "stale pin", "past query"]);
  assert.deepEqual(Array.from(recent.slice(0, 2), (entry) => [entry.kind, entry.scope]), [["post", "all"], ["post", "daily"]]);
  assert.ok(recent.every((entry) => !("pinned" in entry)));
  assert.equal(state.searchHistory, legacy);
  assert.equal(stored.has("history"), false);
});

test("search history caps writes, deduplicates by kind, and supports single deletion", () => {
  const { ctx, state, stored } = setup([{ q: "old", pinned: true, ts: 1 }]);
  for (let i = 0; i < 7; i++) ctx.addSearchHistoryEntry(`q${i}`);
  assert.equal(state.searchHistory.at(-1).q, "old");
  assert.equal("pinned" in state.searchHistory.at(-1), false);
  ctx.addSearchHistoryEntry("Gemini", "post", "daily");
  ctx.addSearchHistoryEntry("GEMINI", "post", "tech");
  ctx.addSearchHistoryEntry(" @gemini ", "user", "daily");
  const recent = ctx.getSearchHistory();
  assert.deepEqual(queries(recent), ["gemini", "GEMINI", "q6", "q5", "q4", "q3", "q2", "q1"]);
  assert.deepEqual(Array.from(recent.slice(0, 2), ({ kind, scope }) => [kind, scope]), [["user", "all"], ["post", "tech"]]);
  ctx.removeSearchHistoryEntry(" @GEMINI ", "user");
  assert.deepEqual(queries(JSON.parse(stored.get("history"))), ["GEMINI", "q6", "q5", "q4", "q3", "q2", "q1"]);
});

test("account reset clears history in memory and storage", () => {
  const { ctx, state, stored } = setup([{ q: "old", pinned: true }]);
  ctx.addSearchHistoryEntry("current");
  ctx.runAuthResetHooks("1", "2");
  assert.equal(state.searchHistory.length, 0);
  assert.equal(stored.get("history"), "[]");
});

test("typing a different term invalidates an active request; late response and stale pagination do not revive it", async () => {
  const { ctx, state, dispatcher, requests } = setup();
  let updates = 0;
  const first = dispatcher.searchPostsRemote({ query: "Old", scope: "daily", onUpdate: () => updates++ });
  assert.equal(requests.length, 1);
  ctx.invalidateListSearchSession(" old ");
  assert.equal(requests[0].signal.aborted, false);
  ctx.invalidateListSearchSession("new");
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(state.searchSession.active, false);
  requests[0].respond();
  await first;
  await dispatcher.searchPostsRemote({ query: "old", scope: "daily", page: 2 });
  assert.equal(requests.length, 1);
  assert.equal(updates, 1);
  assert.equal(state.searchSession.active, false);
});

test("only the next page of the active search can load; pages do not duplicate history", async () => {
  const { state, dispatcher, requests } = setup();
  const parseDocFn = () => Array.from({ length: 15 }, (_, i) => ({ postId: i }));
  const first = dispatcher.searchPostsRemote({ query: "old", scope: "daily", parseDocFn });
  await dispatcher.searchPostsRemote({ query: "OLD", scope: "daily", parseDocFn });
  assert.equal(requests.length, 1);
  requests[0].respond();
  await first;
  await dispatcher.searchPostsRemote({ query: "old", scope: "tech", page: 2 });
  await dispatcher.searchPostsRemote({ query: "old", scope: "daily", page: 3 });
  assert.equal(requests.length, 1);
  const next = dispatcher.searchPostsRemote({ query: "OLD", scope: "daily", page: 2, parseDocFn });
  assert.match(requests[1].url, /page=2.*category=daily/);
  requests[1].respond();
  await next;
  assert.equal(state.searchSession.page, 2);
  assert.deepEqual(queries(state.searchHistory), ["old"]);
});

test("pagination loading only updates the footer; a new query resets scroll once", async () => {
  const { ctx, state } = setup();
  const renders = [];
  const footers = [];
  ctx.renderTopicList = (options) => renders.push(options.resetScroll);
  ctx.updatePostSearchFooter = (sess) => { footers.push(sess.page); return true; };
  const pending = [];
  ctx.getSearchDispatcher = () => ({
    resolveScope: () => "daily",
    searchPostsRemote: ({ query, scope, sortBy, page, onUpdate }) => {
      const sess = { active: true, kind: "post", query, scope, sortBy, page: page - 1, loading: true };
      state.searchSession = sess;
      onUpdate(sess);
      pending.push(() => { sess.loading = false; sess.page = page; onUpdate(sess); });
    },
  });
  await ctx.triggerListRemoteSearch("term", "post");
  pending.shift()();
  assert.deepEqual(renders, [true, false]);
  await ctx.triggerListRemoteSearch("term", "post", 2);
  assert.deepEqual(renders, [true, false]);
  assert.deepEqual(footers, [1]);
  pending.shift()();
  assert.deepEqual(renders, [true, false, false]);
});

test("history shows only terms and delete buttons, replays scope and kind, and hides when empty", () => {
  const { ctx, state } = setup([{ q: "<term>", scope: "tech" }, { q: "@Alice", kind: "user" }]);
  function node(tagName, id) {
    const handlers = new Map();
    const classes = new Set();
    const attrs = new Map();
    return {
      id, tagName, dataset: {}, children: [],
      classList: {
        toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
        contains: (name) => classes.has(name),
      },
      addEventListener: (type, handler) => handlers.set(type, handler),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      fire: (type, event) => handlers.get(type)?.(event),
      contains(n) { return n === this || this.children.some((child) => child.contains(n)); },
      append(...children) { this.children.push(...children); },
      appendChild(child) { this.append(child); },
      replaceChildren() { this.children = []; },
      querySelector(cls) { return this.children.find((child) => `.${child.className}` === cls); },
      querySelectorAll(tag) {
        return this.children.flatMap((child) => child.tagName === tag ? [child] : child.querySelectorAll(tag));
      },
    };
  }
  const input = node("input", "nsc-feed-search");
  const wrap = node("div");
  const bar = node("div", "nsc-search-history-bar");
  input.parentElement = wrap;
  wrap.append(input);
  input.focus = () => input.fire("focus");
  ctx.document.createElement = node;
  ctx.document.getElementById = (id) => [input, bar].find((n) => n.id === id);
  ctx.switchChannel = (scope) => { state.activeChannel = scope; };
  ctx.syncListSearchHeaderUi = () => {};
  const searches = [];
  ctx.triggerListRemoteSearch = (q, kind) => searches.push([q, kind, state.activeChannel, state.searchScope]);
  ctx.bindListSearchHistory(input);
  input.focus();
  assert.equal(bar.classList.contains("is-open"), true);
  assert.equal(bar.children.length, 2);
  assert.equal(bar.children[0].className, "nsc-search-hist-chips");
  assert.equal(bar.children[1].className, "nsc-search-hist-foot");
  const [chip] = bar.querySelectorAll("button");
  const btnLabels = () => bar.querySelectorAll("button").map((btn) =>
    btn.className === "nsc-search-hist-act" ? btn.getAttribute("aria-label") : btn.textContent
  );
  assert.deepEqual(btnLabels(), ["<term>", "删除历史：<term>", "Alice", "删除历史：Alice", "清空"]);
  wrap.fire("focusout", { relatedTarget: chip });
  assert.equal(bar.classList.contains("is-open"), true);
  let prevented = false;
  bar.fire("keydown", { key: "Escape", preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(bar.classList.contains("is-open"), false);
  input.fire("click");
  bar.fire("focusout", { relatedTarget: null });
  assert.equal(bar.classList.contains("is-open"), false);
  state.activeChannel = "pm";
  input.focus();
  assert.equal(bar.classList.contains("is-open"), false);
  state.activeChannel = "daily";
  state.searchScope = "all";
  input.focus();
  chip.fire("click");
  assert.equal(input.value, "<term>");
  assert.equal(bar.classList.contains("is-open"), false);
  input.focus();
  bar.querySelectorAll("button")[2].fire("click");
  assert.equal(state.listSearchMode, "user");
  assert.deepEqual(searches, [["<term>", "post", "tech", "board"], ["Alice", "user", "tech", "board"]]);
  input.focus();
  bar.children[0].scrollLeft = 32;
  bar.querySelectorAll("button")[1].fire("click");
  assert.equal(bar.children[0].scrollLeft, 32);
  assert.deepEqual(btnLabels(), ["Alice", "删除历史：Alice", "清空"]);
  bar.querySelectorAll("button")[1].fire("click");
  assert.equal(bar.children.length, 0);
  assert.equal(bar.classList.contains("is-open"), false);
  input.focus();
  assert.equal(bar.classList.contains("is-open"), false);
});

test("search submit closes history bar, clear-all empties history without reopening, and exit suppresses focus bounce", async () => {
  const { ctx, state, stored } = setup([{ q: "alpha", scope: "daily" }, { q: "beta", scope: "daily" }]);
  function node(tagName, id) {
    const handlers = new Map();
    const classes = new Set();
    return {
      id, tagName, dataset: {}, children: [], value: "", style: {},
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
        contains: (name) => classes.has(name),
      },
      addEventListener: (type, handler) => handlers.set(type, handler),
      setAttribute() {},
      removeAttribute() {},
      fire: (type, event = {}) => handlers.get(type)?.(event),
      contains(n) { return n === this || this.children.some((child) => child.contains(n)); },
      append(...children) { this.children.push(...children); },
      appendChild(child) { this.append(child); },
      replaceChildren() { this.children = []; },
      closest: () => null,
      querySelector(sel) {
        if (sel.startsWith(".")) return this.children.find((child) => `.${child.className}` === sel);
        if (sel.startsWith("[data-search-action=")) {
          const act = sel.match(/="([^"]+)"/)?.[1];
          return this.children.find((c) => c.dataset?.searchAction === act) || null;
        }
        return null;
      },
      querySelectorAll(tag) {
        return this.children.flatMap((child) => child.tagName === tag ? [child] : child.querySelectorAll(tag));
      },
    };
  }
  const input = node("input", "nsc-feed-search");
  const wrap = node("div");
  const bar = node("div", "nsc-search-history-bar");
  const toolbar = node("div", "nsc-list-toolbar");
  const clearIcon = node("button", "nsc-feed-search-clear");
  input.parentElement = wrap;
  wrap.append(input);
  input.focus = () => input.fire("focus");
  ctx.document.createElement = node;
  ctx.document.getElementById = (id) => [input, bar, toolbar, clearIcon].find((n) => n.id === id) || null;
  ctx.document.activeElement = null;
  ctx.renderTopicList = () => {};
  ctx.syncListSearchHeaderUi = () => {};
  ctx.setChromeIcon = () => {};
  ctx.ICONS = { doorOut: "<svg/>", arrowLeft: "<svg data-arrow/>" };
  ctx.getSearchDispatcher = () => ({
    resolveScope: () => "daily",
    resetSession: () => { state.searchSession = { active: false }; },
    buildPostSearchUrl: () => "/search?q=alpha",
    searchPostsRemote: async ({ query, scope, sortBy, onUpdate }) => {
      state.searchSession = { active: true, kind: "post", query, scope, sortBy, page: 1, loading: false, items: [] };
      onUpdate(state.searchSession);
    },
  });

  ctx.bindListSearchHistory(input);
  input.focus();
  assert.equal(bar.classList.contains("is-open"), true);
  assert.equal(bar.dataset.engaged, "1");

  // 1. Submitting search on page=1 closes the history bar immediately.
  await ctx.triggerListRemoteSearch("alpha", "post", 1);
  assert.equal(bar.dataset.engaged, undefined);
  assert.equal(bar.classList.contains("is-open"), false);

  // 2. Clicking "返回列表" focuses input without reopening history bar.
  ctx.renderListToolbar();
  const exitBtn = toolbar.querySelector('[data-search-action="exit"]');
  assert.ok(exitBtn);
  assert.match(exitBtn.innerHTML, /data-arrow[\s\S]*返回列表/);
  exitBtn.fire("click");
  assert.equal(input.value, "");
  assert.equal(bar.dataset.suppressFocusOpen, undefined);
  assert.equal(bar.classList.contains("is-open"), false);

  // Explicit click still opens the bar afterwards.
  input.fire("click");
  assert.equal(bar.classList.contains("is-open"), true);

  // 3. Clear-all button empties history, updates signature, and keeps bar closed.
  const clearAllBtn = bar.querySelectorAll("button").find((b) => b.id === "nsc-search-hist-clear-all");
  assert.ok(clearAllBtn);
  clearAllBtn.fire("click");
  assert.equal(state.searchHistory.length, 0);
  assert.equal(stored.get("history"), "[]");
  assert.equal(bar._nscHistorySignature, "[]");
  assert.equal(bar.children.length, 0);
  assert.equal(bar.dataset.engaged, undefined);
  assert.equal(bar.classList.contains("is-open"), false);
});
