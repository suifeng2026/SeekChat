import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../src/${file}.js`, import.meta.url), "utf8");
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
    state, document: doc, LS: {}, registerBubbleEnhancer() {}, registerAuthResetHook() {}, detectCurrentUser() {},
    createLatestGuard: () => ({}), createKeyedInFlight: () => ({}), createActionLock: () => ({}),
  });
  const config = read("01-config-icons");
  const icons = config.slice(config.indexOf("  const ICONS ="), config.indexOf("  const STICKER_GROUPS"));
  const escape = read("02-utils-api").match(/  function escHtml\(str\) \{[\s\S]*?\n  \}/)[0];
  vm.runInContext(icons + escape + shell + channels + profile, ctx);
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

test("list and Hub bulk-read icons retain focus through busy redraws and dispatch only when enabled", () => {
  const { ctx, state, doc, list, subbar, icons } = setup();
  const called = [];
  ctx.rememberNotificationReads = (kind) => called.push(kind);
  ctx.markSysNoticesRead = (ids) => called.push(...ids);
  for (const kind of ["reply-me", "at-me", "sys-notice"]) {
    const sys = kind === "sys-notice";
    const store = sys ? state.sysNoticeList : state.notifData[kind];
    store.items = sys ? [{ id: 23, unread: true }, { id: 24, unread: false }] : [{ viewed: false }];
    state.activeChannel = state.hubNotifSub = kind;
    ctx.groupAndFilterSysNotices = () => [];
    ctx.renderListToolbar();
    ctx.renderUserHub();
    for (const [host, key, render] of [[list, "mark-all", ctx.renderListToolbar], [subbar, `mark-all-${kind}`, ctx.renderUserHub]]) {
      const get = () => control(host, key);
      assertIcon(get(), icons.check, sys ? "已加载通知标为已读" : "本机标为已读（仅已加载通知）");
      get().focus();
      if (sys) store.marking = true;
      else store.items[0].viewed = true;
      render();
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-disabled"), "true");
      const count = called.length;
      get().click();
      assert.equal(called.length, count);
      if (sys) store.marking = false;
      else store.items[0].viewed = false;
      render();
      assert.equal(doc.activeElement, get());
      assert.equal(get().getAttribute("aria-busy"), "false");
      get().click();
      assert.deepEqual(called.slice(count), [sys ? 23 : kind]);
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
  assert.match(icons.external, /stroke-width="1\.6".*M13\.5 3\.5h7v7m0-7L10 14/);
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
