import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const read = (file) => readCoreModule(file);
const shell = read("05-shell-composer");
const channels = read("06-channels-messages");
const edit = read("07-post-chat");
const profile = read("08-profile-right");

function setup() {
  const doc = { activeElement: null };
  function node() {
    let html = "";
    const attrs = new Map();
    const el = {
      dataset: {}, children: [], style: {}, classList: { add() {}, toggle() {} },
      setAttribute: (name, val) => attrs.set(name, val),
      getAttribute: (name) => attrs.get(name),
      addEventListener(event, fn) { this[event] = fn; },
      appendChild(child) { this.children.push(child); },
      append(...children) { this.children.push(...children); },
      contains(child) { return el === child || el.children.some((ch) => ch.contains(child)); },
      focus() { doc.activeElement = el; },
      get innerHTML() { return html; },
      set innerHTML(value) {
        if (el.contains(doc.activeElement)) doc.activeElement = null;
        el.children = [];
        html = value;
      },
      querySelectorAll(selector) {
        return el.children.flatMap(ch => [
          ...(selector === "[data-toolbar-action]" && ch.dataset.toolbarAction ? [ch] : []),
          ...ch.querySelectorAll(selector),
        ]);
      },
    };
    return el;
  }
  const list = node(), subbar = node(), body = node(), nativeLink = node();
  const modal = node();
  Object.assign(modal.dataset, { nscShellInit: "1", nscTabSig: "notif,posts,comments,collections,credit,stardust,fans,attendance,progress,setting" });
  modal.querySelector = (sel) => ({ "#nsc-hub-body": body, "#nsc-hub-subbar": subbar, "#nsc-hub-native-link": nativeLink })[sel];
  body.querySelector = () => null;
  doc.createElement = node;
  doc.getElementById = (id) => id === "nsc-list-toolbar" ? list : id === "nsc-hub-backdrop" ? { querySelector: () => modal } : null;
  const store = () => ({ items: [], marking: false });
  const state = {
    activeChannel: "reply-me", hubTab: "notif", hubNotifSub: "reply-me", unreadCounts: {},
    notifData: { "reply-me": store(), "at-me": store() }, pmList: store(), sysNoticeList: store(), sysNoticeFilter: "all",
    registry: {}, userCache: {},
  };
  const ctx = vm.createContext({
    URL, state, document: doc, LS: {}, registerBubbleEnhancer() {}, registerAuthResetHook() {}, detectCurrentUser() {},
    createLatestGuard: () => ({}), createKeyedInFlight: () => ({}), createActionLock: () => ({}),
  });
  const config = read("01-config-icons");
  const utils = read("02-utils-api");
  const icons = config.slice(config.indexOf("  const svgIcon ="), config.indexOf("  const STICKER_GROUPS"));
  const helpers = utils.slice(utils.indexOf("  const _CTRL_RANGE ="), utils.indexOf("  function parseNodeSeekUrl")) +
    utils.match(/  function escHtml\(str\) \{[\s\S]*?\n  \}/)[0];
  vm.runInContext(icons + helpers + shell + channels + profile, ctx);
  ctx.getListSearchSession = () => null;
  ctx.clearSpaceTimeScope = () => {};
  ctx.appendNotificationStatus = () => {};
  ctx.renderUserHubIfOpen = ctx.renderUserHub;
  return { ctx, state, doc, list, subbar, nativeLink, icons: vm.runInContext("ICONS", ctx) };
}

const control = (toolbar, key) => toolbar.querySelectorAll("[data-toolbar-action]").find(el => el.dataset.toolbarAction === key);

function assertIcon(el, icon, title) {
  assert.equal(el.innerHTML, icon);
  assert.equal(el.title, title);
  assert.equal(el.getAttribute("aria-label"), title);
}

test("list and Hub bulk-read icons dispatch async official markCategoryNotificationsRead and preserve focus and busy locks", async () => {
  const { ctx, state, doc, list, subbar, icons } = setup();
  const deferred = () => { let resolve, reject; const promise = new Promise((done, fail) => { resolve = done; reject = fail; }); return { promise, resolve, reject }; };
  for (const kind of ["reply-me", "at-me", "sys-notice"]) {
    const sys = kind === "sys-notice";
    const store = sys ? state.sysNoticeList : state.notifData[kind];
    store.items = sys ? [{ id: 23, unread: true }, { id: 24, unread: false }] : [{ id: 11, viewed: false }];
    state.activeChannel = state.hubNotifSub = kind;
    ctx.groupAndFilterSysNotices = () => [];
    const called = [];
    let nextOp = null;
    ctx.markCategoryNotificationsRead = (targetKind, scope) => {
      called.push([targetKind, scope]);
      return nextOp.promise;
    };
    ctx.renderListToolbar();
    ctx.renderUserHub();
    for (const [host, key, peerHost, peerKey, render] of [
      [list, "mark-all", subbar, `mark-all-${kind}`, ctx.renderListToolbar],
      [subbar, `mark-all-${kind}`, list, "mark-all", ctx.renderUserHub],
    ]) {
      const get = () => control(host, key);
      const getPeer = () => control(peerHost, peerKey);
      assert.equal(get().innerHTML, icons.check);
      assert.ok(get().title && !get().title.includes("本机"), `expected official bulk-read title, got: ${get().title}`);
      assert.equal(get().getAttribute("aria-label"), get().title);

      get().focus();
      if (sys) store.marking = true;
      else store.items[0].viewed = true;
      render();
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-disabled"), "true");
      const countBefore = called.length;
      get().click();
      assert.equal(called.length, countBefore);

      if (sys) store.marking = false;
      else store.items[0].viewed = false;
      render();
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-busy"), "false");

      nextOp = deferred();
      const pending = get().click();
      assert.deepEqual(called.slice(countBefore), [[kind, "all"]]);
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-busy"), "true");
      assert.equal(getPeer().getAttribute("aria-disabled"), "true");
      getPeer().click();
      assert.equal(called.length, countBefore + 1);

      nextOp.reject(new Error("offline"));
      await assert.rejects(pending, /offline/);
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-busy"), "false");
      assert.equal(getPeer().getAttribute("aria-disabled"), "false");
    }
  }
});

test("PM uses the native door and a rejected bulk action unlocks both toolbars", async () => {
  const { ctx, state, doc, list, subbar, nativeLink, icons } = setup();
  state.activeChannel = state.hubNotifSub = "pm";
  state.pmList.unreadMsgIds = [1];
  let calls = 0, reject;
  ctx.markAllPmRead = () => { calls++; return new Promise((_, fail) => { reject = fail; }); };
  ctx.renderListToolbar();
  ctx.renderUserHub();
  const door = control(list, "native-pm");
  assertIcon(door, icons.doorOut, "返回原版私信");
  assert.equal(door.href, "/notification#/message?mode=list");
  assert.equal(nativeLink.href, door.href);
  assert.equal(nativeLink.getAttribute("aria-label"), nativeLink.title);
  const getListBtn = () => control(list, "mark-all");
  const getHubBtn = () => control(subbar, "mark-all-pm");
  getListBtn().focus();
  const pending = getListBtn().click();
  assert.equal(doc.activeElement, getListBtn());
  assert.equal(getListBtn().getAttribute("aria-busy"), "true");
  assert.equal(getHubBtn().getAttribute("aria-disabled"), "true");
  getHubBtn().click();
  assert.equal(calls, 1);
  reject(new Error("offline"));
  await assert.rejects(pending, /offline/);
  assert.equal(doc.activeElement, getListBtn());
  assert.equal(getListBtn().getAttribute("aria-busy"), "false");
  assert.equal(getHubBtn().getAttribute("aria-disabled"), "false");
});

test("the edit modal keeps its named door, distinct from the reading toolbar external icon", () => {
  const { ctx, icons } = setup();
  assert.equal(ctx.chromeIconLabel('"<&'), 'aria-label="&quot;&lt;&amp;" title="&quot;&lt;&amp;"');
  const template = edit.match(/<a id="nsc-edit-orig-link"[^\n]+/)?.[0];
  assert.ok(template);
  assert.match(template, /\$\{chromeIconLabel\("原帖查看"\)\}[^>]*>\$\{ICONS\.doorOut\}<\//);
  assert.doesNotMatch(shell, /chromeIconLabel\("原帖查看"\)/);
  assert.match(edit, /nsc-edit-orig-link"\)\.href = isTopic \? `\/post-\$\{pid\}-1` : `\/post-\$\{pid\}-\$\{obj\.pageNum \|\| 1\}#\$\{obj\.floorId\}`/);
  assert.match(icons.external, /stroke-width="1\.75".*M13\.5 3\.5h7v7m0-7L10 14/);
  assert.notEqual(icons.external, icons.doorOut);
  const styles = read("03-styles");
  assert.match(styles, /\.nsc-subbar-search > \.nsc-search-wrap \{ flex: 1 1 0; \}/);
  assert.match(styles, /\.nsc-chrome-icon:focus-visible \{ outline: 2px solid/);
});

test("space and Hub use compact index and sync controls without changing their mode routing", () => {
  for (const scope of ["space", "hub"]) {
    for (const [mode, label, icon] of [["full", "全量索引", "layers"], ["sync", "增量同步", "update"]]) {
      const template = profile.split(`id="nsc-${scope}-${mode}-btn" `)[1].split("</button>")[0];
      assert.equal(template, `\${chromeIconLabel("${label}")}>\${ICONS.${icon}}`);
    }
  }
  assert.match(profile, /setToolbarActionBusy\(fullBtn, st\.fullLoading && st\._indexMode !== "sync"/);
  assert.match(profile, /setToolbarActionBusy\(syncBtn, st\.fullLoading && st\._indexMode === "sync"/);
});

test("channel toolbars separate transient refresh and read toggles from segmented switches", () => {
  const { ctx, state, list, icons } = setup();
  state.activeChannel = "reply-me";
  state.notifFilterReadOnly = false;
  ctx.renderListToolbar();
  const latestBtn = control(list, "latest");
  const readFilterBtn = control(list, "read-filter");
  assert.ok(latestBtn && readFilterBtn);
  assert.equal(control(list, "sort-mode"), undefined, "reply-me/at-me toolbar must NOT render redundant sort-mode button");
  assert.equal(latestBtn.className, "nsc-mini-btn");
  assert.ok(latestBtn.innerHTML.includes(icons.refresh) && latestBtn.innerHTML.includes("最新"));
  assert.equal(readFilterBtn.className, "nsc-mini-btn");
  assert.equal(readFilterBtn.getAttribute("aria-pressed"), "false");
  readFilterBtn.click();
  assert.equal(state.notifFilterReadOnly, true);
  assert.equal(control(list, "read-filter").getAttribute("aria-pressed"), "true");
  assert.match(control(list, "read-filter").className, /\bis-active\b/);
  assert.equal(list.children.some((ch) => ch.className === "nsc-ns-switch"), false);
  assert.doesNotMatch(profile, /notif-sort-\$\{kind\}/, "Hub notification subbar must NOT render redundant sort toggle");

  state.activeChannel = "home";
  state.sortMode = "reply";
  state.readFilterMode = "all";
  state.channelData = { home: { loading: false } };
  ctx.renderListToolbar();
  assert.equal(list.children[0].className, "nsc-ns-switch");
  assert.equal(list.children[1].className, "nsc-list-action-btns");
  const [btnUnread, btnReadHistory] = list.children[1].children;
  assert.equal(btnUnread.className, "nsc-mini-btn");
  assert.ok(btnUnread.innerHTML.includes(icons.refresh) && btnUnread.innerHTML.includes("未读"));
  assert.equal(btnReadHistory.className, "nsc-mini-btn");
  assert.equal(btnReadHistory.getAttribute("aria-pressed"), "false");
  btnReadHistory.click();
  assert.equal(state.readFilterMode, "read");
  assert.equal(list.children[1].children[1].getAttribute("aria-pressed"), "true");
  assert.match(list.children[1].children[1].className, /\bis-active\b/);
});
