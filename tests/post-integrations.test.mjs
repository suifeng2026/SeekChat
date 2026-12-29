import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

function load(ctx = {}) {
  const sandbox = vm.createContext({ URL, URLSearchParams, registerBubbleEnhancer() {}, ...ctx });
  for (const name of ["05-shell-composer", "07-post-chat"]) {
    const src = readCoreModule(name);
    new vm.Script(src, { filename: name }).runInContext(sandbox);
  }
  return sandbox;
}

const ctx = load();

test("vote parser shares one strict numeric ID contract across existing links and native panels", () => {
  for (const value of ["nsapp://vote?id=17", "NSAPP://VOTE/?source=post&voteId=17", "nsapp://vote/17"]) {
    assert.equal(ctx.parseVoteUrl(value), 17);
  }
  for (const value of ["nsapp://vote?id=17x", "nsapp://vote/17/x", "nsapp://vote?id=17&id=18", "nsapp://vote?id=0", "nsapp://vote?id=9007199254740993", "https://example.com/vote/17"]) {
    assert.equal(ctx.parseVoteUrl(value), null);
  }
  const link = (attrs) => ({ getAttribute: (key) => attrs[key] ?? null });
  assert.equal(ctx.parseNsAppLink(link({ href: "nsapp://vote?id=17", "data-href": "#" })).voteId, 17);
  assert.equal(ctx.parseNsAppLink(link({ href: "#", "data-href": "nsapp://vote?id=17" })).voteId, 17);
  assert.equal(ctx.extractVoteIdFromNativePanel({
    dataset: {}, textContent: "",
    querySelectorAll: (selector) => selector.startsWith("a[") ? [link({ href: "#" }), link({ "data-href": "nsapp://vote?id=17" })] : [],
  }), 17);
});

test("pin badge can distinguish native state from an unavailable menu", () => {
  const floor = (badge, item) => ({ querySelector: () => badge, querySelectorAll: () => item ? [item] : [] });
  const menu = (title, clicked) => ({ title, getAttribute: () => title, querySelector: () => null, classList: { contains: (cls) => clicked && cls === "clicked" } });
  assert.equal(ctx.readNativePinState(floor(null, null)), null);
  assert.equal(ctx.readNativePinState(floor({}, null)), true);
  assert.equal(ctx.readNativePinState(floor(null, menu("置顶", false))), false);
  assert.equal(ctx.readNativePinState(floor(null, menu("置顶", true))), true);
  assert.equal(ctx.readNativePinState(floor(null, menu("取消置顶", false))), true);
});

test("post app details load for both live examples; vote refresh joins the pending request", async () => {
  const requests = [];
  let resolveVote;
  const sandbox = load({
    state: { currentUserId: 99 }, detectCurrentUser() {},
    signedApiFetchJson(path) {
      requests.push(path);
      return new Promise((resolve) => { resolveVote = resolve; });
    },
    async apiGetJson(path) { requests.push(path); return { records: [{ diff: 1, peer_id: 99 }] }; },
  });
  const first = sandbox.fetchVoteDetail(3693);
  const refresh = sandbox.fetchVoteDetail(3693, true);
  await Promise.resolve();
  assert.deepEqual(requests, ["/api/vote/info/3693"]);
  const vote = { id: 3693, items: [{ vote_item_id: 16673 }] };
  resolveVote({ vote });
  assert.equal(await first, vote);
  assert.equal(await refresh, vote);
  assert.equal(await sandbox.fetchVoteDetail(3693), vote);
  const receipt = await sandbox.fetchStardustReceiptStatus("39375", "81137733");
  assert.equal(receipt.paid, true);
  assert.equal(receipt.total, 1);
  assert.match(requests[1], /member_id=39375&ref_id=81137733/);
});

const receiptUrl = "nsapp://stardust-receive?member_id=39375&ref_id=81137733&description=测试&diff=1&onetime=false";

test("receipt data survives a stripped href and native SVG rendering without guessing a missing amount", () => {
  const anchor = (attrs, textContent = "") => ({ getAttribute: (key) => attrs[key] ?? null, textContent });
  assert.equal(ctx.parseNsAppLink(anchor({}, receiptUrl)).receipt.diff, 1);
  assert.equal(ctx.parseNsAppLink(anchor({ "data-href": receiptUrl }, "收款")).receipt.refId, "81137733");
  assert.equal(ctx.parseNsAppLink(anchor({ href: "https://example.com" }, receiptUrl)), null);
  assert.equal(ctx.parseNsAppLink(anchor({ "data-href": "javascript:void(0)" })), null);
  const panel = (texts) => ({ querySelector(selector) {
    if (!selector.startsWith("svg")) return null;
    return { querySelector: () => anchor({ href: "/avatar/39375.png" }), querySelectorAll: () => texts.map((textContent) => ({ textContent })) };
  } });
  const parsed = ctx.extractStardustFromNativePanel(panel(["1🌌", "Ref ID 81137733", "测试"]));
  assert.equal(parsed.diff, 1);
  assert.equal(parsed.description, "测试");
  const unspecified = ctx.extractStardustFromNativePanel(panel(["Ref ID 81137733", "123"]));
  assert.equal(unspecified.diff, null);
  assert.equal(ctx.parseStardustReceiveUrl(unspecified.rawUrl).diff, null);
});

test("standalone receipt card opens the official payment page with the receipt parameters", () => {
  const origin = "https://www.nodeseek.com";
  const opened = [];
  const popup = {};
  const sandbox = load({
    location: { origin },
    window: {
      screenX: 0, screenY: 0, outerWidth: 1200, outerHeight: 900,
      open(url, name) { opened.push({ url: new URL(url), name }); return popup; },
    },
  });
  for (const [description, onetime] of [["测试 (说明) & +", true], ["", false]]) {
    const link = new URL(receiptUrl);
    link.searchParams.set("description", description);
    link.searchParams.set("onetime", String(onetime));
    assert.equal(sandbox.openStardustPayment(sandbox.parseStardustReceiveUrl(link.href)), popup);
    const { url, name } = opened.at(-1);
    assert.equal(url.origin, origin);
    assert.equal(url.pathname, "/stardust/payment");
    assert.equal(name, "nsc_stardust_pay");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      member_id: "39375", ref_id: "81137733", diff: "1", onetime: String(onetime),
      description: description || "Pay with Stardust", "callback-origin": origin,
    });
  }
  assert.equal(opened.length, 2);
});

const giftOrigin = "https://www.nodeseek.com";
const giftPreparePath = "/api/stardust/payment-prepare";
const giftSendPath = "/api/stardust/send";
const verifiedReceiver = { success: true, allowedOrigin: true, receiver_name: "  官方收款人  " };
const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300, status, async text() { return JSON.stringify(body); },
});
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function profileGift({
  prepare = () => jsonResponse(verifiedReceiver), send = () => jsonResponse({ success: true }), timers = {},
} = {}) {
  const requests = [];
  const state = { currentUserId: 99 };
  const sandbox = load({
    state, location: { origin: giftOrigin }, LS: {}, AbortController, setTimeout, clearTimeout, ...timers,
    document: { cookie: "csrf_token=test-token", querySelector: () => null },
    async fetch(path, { method, credentials, headers, body, signal }) {
      requests.push({ path, method, credentials, headers: { ...headers }, body: JSON.parse(body), signal });
      if (path === giftPreparePath) return prepare(signal);
      if (path === giftSendPath) return send();
      assert.fail(`Unexpected mock fetch: ${path}`);
    },
  });
  for (const name of ["02-utils-api", "08-profile-right"]) {
    const src = readCoreModule(name);
    new vm.Script(src, { filename: name }).runInContext(sandbox);
  }
  function bind(target = 39375) {
    const view = { current: true };
    const control = () => ({
      setAttribute(key, value) { this[key] = value; },
      focus() { view.focused = this; },
    });
    const button = control(), input = control(), confirm = control(), back = control();
    const submit = {}, status = {};
    const form = {
      ...control(),
      querySelector: (selector) => ({
        "#nsc-p-gift-amount": input, "[data-transfer-submit]": submit,
        "[data-transfer-confirm]": confirm, "[data-transfer-cancel]": back,
      })[selector],
      reset() { input.value = ""; },
    };
    const modal = { querySelector: (selector) => ({
      "#nsc-p-transfer": button, ".nsc-profile-transfer-form": form, ".nsc-profile-action-status": status,
    })[selector] };
    const binding = sandbox.bindProfileStardustGift(modal, () => view.current);
    binding.setTarget(target);
    return Object.assign(view, {
      ...binding, button, form, input, submit, confirm, back, status,
      submitAmount(value = input.value) {
        input.value = value;
        let prevented = false;
        form.onsubmit({ preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
      },
    });
  }
  return { requests, state, bind };
}

test("profile gift verifies the official recipient before enabling amount review", async () => {
  const pending = deferred();
  const { bind, requests } = profileGift({ prepare: () => pending.promise });
  const view = bind("39375");
  const opening = view.button.onclick();
  assert.equal(view.form.hidden, false);
  assert.equal(view.form["aria-busy"], "true");
  assert.equal(view.input.disabled, true);
  assert.equal(view.submit.disabled, true);
  assert.equal(view.confirm.hidden, true);
  view.submitAmount("1");
  await view.confirm.onclick();
  assert.equal(requests.length, 1);
  const { signal, ...request } = requests[0];
  assert.equal(signal.aborted, false);
  assert.deepEqual(request, {
    path: giftPreparePath, method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json", "csrf-token": "test-token" },
    body: { receiver_id: 39375, origin: giftOrigin },
  });
  pending.resolve(jsonResponse(verifiedReceiver));
  await opening;
  assert.equal(view.form["aria-busy"], "false");
  assert.equal(view.input.disabled, false);
  assert.equal(view.submit.disabled, false);
  assert.equal(view.focused, view.input);
  assert.equal(view.status.textContent, "收款人：官方收款人（UID 39375）");
  assert.equal(requests.length, 1);
});

test("profile gift fails closed on preparation rejection and ineligible accounts", async () => {
  for (const body of [
    { ...verifiedReceiver, success: false }, { ...verifiedReceiver, success: "true" },
    { ...verifiedReceiver, allowedOrigin: false }, { ...verifiedReceiver, allowedOrigin: 1 },
    { ...verifiedReceiver, receiver_name: "  " }, { ...verifiedReceiver, receiver_name: 39375 },
  ]) {
    const { bind, requests } = profileGift({ prepare: () => jsonResponse(body) });
    const view = bind();
    await view.button.onclick();
    assert.equal(view.form.hidden, true);
    assert.match(view.status.textContent, /未能核实收款人，未转账/);
    view.submitAmount("1");
    await view.confirm.onclick();
    assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath]);
  }
  const { bind, requests, state } = profileGift();
  state.currentUserId = null;
  const loggedOut = bind();
  assert.equal(loggedOut.button.disabled, true);
  await loggedOut.button.onclick();
  state.currentUserId = 39375;
  const self = bind();
  assert.equal(self.button.disabled, true);
  await self.button.onclick();
  assert.deepEqual(requests, []);
});

test("profile gift rejects invalid amounts and only the separate confirm sends once", async () => {
  const pending = deferred();
  const { bind, requests } = profileGift({ send: () => pending.promise });
  const view = bind();
  await view.button.onclick();
  for (const value of ["", "0", "-1", "+1", "01", "1.5", "1e3", "0x10", "9007199254740992"]) {
    view.submitAmount(value);
    assert.match(view.status.textContent, /请输入正整数星辰/, value);
    assert.equal(view.confirm.hidden, true);
    assert.equal(view.submit.disabled, false);
    await view.confirm.onclick();
  }
  view.submitAmount(" 12 ");
  assert.equal(view.status.textContent, "确认赠送 12 星辰给 官方收款人（UID 39375）？");
  assert.equal(view.input.readOnly, true);
  assert.equal(view.confirm.hidden, false);
  assert.equal(view.confirm.disabled, false);
  assert.equal(view.submit.disabled, true);
  view.submitAmount();
  view.submitAmount("34");
  assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath]);

  const sending = view.confirm.onclick();
  assert.equal(view.form["aria-busy"], "true");
  assert.equal(view.confirm.disabled, true);
  await view.confirm.onclick();
  view.submitAmount();
  const otherView = bind(42);
  await otherView.button.onclick();
  assert.equal(otherView.form.hidden, true);
  assert.match(otherView.status.textContent, /上笔转账仍在确认/);
  assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath, giftSendPath]);
  const { signal, ...request } = requests[1];
  assert.deepEqual(request, {
    path: giftSendPath, method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json", "csrf-token": "test-token" },
    body: { member_id: 39375, diff: "12", ref_id: 100 },
  });
  pending.resolve(jsonResponse({ success: true }));
  await sending;
  assert.equal(view.form.hidden, true);
  assert.match(view.status.textContent, /转账成功/);
  assert.equal(view.input.value, "");
  await view.confirm.onclick();
  assert.equal(requests.length, 2);
});

test("profile gift distinguishes explicit send rejection from an unknown result", async () => {
  const rejected = profileGift({ send: () => jsonResponse({ success: false }, 400) });
  const rejectedView = rejected.bind();
  await rejectedView.button.onclick();
  rejectedView.submitAmount("1");
  await rejectedView.confirm.onclick();
  assert.match(rejectedView.status.textContent, /转账未成功/);
  assert.equal(rejectedView.submit.disabled, false);
  await rejectedView.confirm.onclick();
  assert.deepEqual(rejected.requests.map(({ path }) => path), [giftPreparePath, giftSendPath]);

  for (const send of [
    async () => { throw new Error("connection lost after POST"); },
    () => jsonResponse({ success: false }, 503),
    () => jsonResponse({}),
  ]) {
    const { bind, requests } = profileGift({ send });
    const view = bind();
    await view.button.onclick();
    view.submitAmount("1");
    await view.confirm.onclick();
    assert.match(view.status.textContent, /结果未确认.*核对星辰账单.*勿重复转账/);
    assert.equal(view.input.disabled, true);
    view.submitAmount("1");
    await view.confirm.onclick();
    view.back.onclick();
    const reopened = bind();
    await reopened.button.onclick();
    assert.match(reopened.status.textContent, /结果未确认/);
    assert.equal(reopened.confirm.hidden, true);
    reopened.submitAmount("1");
    await reopened.confirm.onclick();
    assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath, giftSendPath]);
  }
});

test("profile gift preparation timeout aborts the request without authorizing a transfer", async () => {
  let expire;
  const { bind, requests } = profileGift({
    timers: { setTimeout(callback) { expire = callback; return 1; }, clearTimeout() {} },
    prepare: (signal) => new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }),
  });
  const view = bind();
  const opening = view.button.onclick();
  expire();
  await opening;
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(view.form.hidden, true);
  assert.match(view.status.textContent, /未能核实收款人，未转账/);
  view.submitAmount("1");
  await view.confirm.onclick();
  assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath]);
});

test("stale profile gift preparation cannot authorize a transfer after cancel, target or account changes", async () => {
  for (const [reason, invalidate, aborted] of [
    ["cancel", (view) => view.back.onclick(), true],
    ["target", (view) => view.setTarget(42), true],
    ["account", (_, state) => { state.currentUserId = 100; }, false],
    ["modal", (view) => { view.current = false; }, false],
  ]) {
    const pending = deferred();
    const { bind, requests, state } = profileGift({ prepare: () => pending.promise });
    const view = bind();
    const opening = view.button.onclick();
    invalidate(view, state);
    if (aborted) assert.equal(requests[0].signal.aborted, true, reason);
    // A mock response can arrive even when preparation was aborted.
    pending.resolve(jsonResponse(verifiedReceiver));
    await opening;
    assert.doesNotMatch(view.status.textContent, /收款人：/, reason);
    assert.equal(view.submit.disabled, true, reason);
    assert.equal(view.confirm.hidden, true, reason);
    view.submitAmount("1");
    await view.confirm.onclick();
    assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath], reason);
  }
});

test("profile gift confirmation cannot use preparation for a previous account or target", async () => {
  for (const changeAccount of [true, false]) {
    const { bind, requests, state } = profileGift();
    const view = bind();
    await view.button.onclick();
    view.submitAmount("1");
    assert.equal(view.confirm.hidden, false);
    if (changeAccount) state.currentUserId = 100;
    else view.setTarget(42);
    await view.confirm.onclick();
    assert.deepEqual(requests.map(({ path }) => path), [giftPreparePath]);
  }
});

test("native pin toggle requires the exact path, unique floor and known menu state", async () => {
  let label = "置顶", clicks = 0, floors = [], dialogs = [];
  const item = {
    get title() { return label; }, getAttribute: () => label,
    querySelector: () => ({}), classList: { contains: () => false },
    click() { clicks++; },
  };
  const floor = { querySelector: () => null, querySelectorAll: () => [item] };
  const doc = {
    location: { pathname: "/post-17-1" },
    querySelectorAll(selector) {
      if (selector.startsWith("#nsk-frame")) {
        assert.equal(selector, '#nsk-frame ul.comments > li.content-item[id="42"]');
        return floors;
      }
      return dialogs;
    },
  };
  const target = { path: "/post-17-3", floorId: "42" };
  assert.equal(ctx.locateNativePin(doc, target), null);
  doc.location.pathname = target.path;
  assert.equal(ctx.locateNativePin(doc, target), null);
  floors = [floor, floor];
  assert.equal(ctx.locateNativePin(doc, target), null);
  floors = [floor];
  label = "未知";
  assert.equal(ctx.locateNativePin(doc, target), null);
  label = "置顶";
  assert.equal(ctx.locateNativePin(doc, target).active, false);
  const api = readCoreModule("02-utils-api");
  const adapter = api.slice(api.indexOf("  async function runNativeToggle("), api.indexOf("  function createKeyedInFlight("));
  const sandbox = load({ withHiddenIframe: async (_, { onPoll }) => {
    let result;
    const finish = (value) => { result = value; };
    onPoll(doc, 1, finish);
    if (result === undefined) { onPoll(doc, 2, finish); label = "取消置顶"; onPoll(doc, 3, finish); }
    return result;
  } });
  new vm.Script(adapter).runInContext(sandbox);
  const options = { current: () => true, locate: (d) => sandbox.locateNativePin(d, target), desired: true };
  assert.equal((await sandbox.runNativeToggle(target.path, options)).active, true);
  assert.equal(clicks, 1);
  assert.equal((await sandbox.runNativeToggle(target.path, options)).active, true);
  assert.equal(clicks, 1);
  assert.equal(await sandbox.runNativeToggle(target.path, { ...options, desired: false, current: () => false }), null);
  assert.equal(clicks, 1);
});

test("pin confirmation only accepts the verified paid prompt and unique visible OK", () => {
  const prompt = "是否置顶评论，这将消耗你5个鸡腿";
  const visible = { getClientRects: () => [{}] };
  const ok = { ...visible };
  let text = prompt, buttons = [ok];
  const modal = { ...visible, classList: { contains: (c) => c === "msc-confirm" },
    cloneNode: () => ({ textContent: text, querySelectorAll: () => [] }),
    querySelectorAll: () => buttons };
  let dialogs = [modal];
  const doc = { querySelectorAll: () => dialogs, defaultView: { getComputedStyle: () => ({ display: "block" }) } };
  assert.equal(ctx.confirmNativePin(doc, true), ok);
  assert.equal(ctx.confirmNativePin(doc, false), null);
  text = prompt + "？";
  assert.equal(ctx.confirmNativePin(doc, true), null);
  text = prompt;
  dialogs = [modal, modal];
  assert.equal(ctx.confirmNativePin(doc, true), null);
  dialogs = [modal];
  buttons = [ok, ok];
  assert.equal(ctx.confirmNativePin(doc, true), null);
  buttons = [{ getClientRects: () => [] }];
  assert.equal(ctx.confirmNativePin(doc, true), null);
});

test("background toggles do not expose the retired native action dialog", () => {
  const sources = ["05-shell-composer", "07-post-chat", "08-profile-right"].map(name => readCoreModule(name));
  assert.doesNotMatch(sources.join("\n"), /createNativeActionDialog|nsc-native-action-dialog/);
});

test("explicit original-post view still opens the requested page and floor", () => {
  const location = { pathname: "/post-17-1", href: "" };
  const sandbox = load({ location, state: {}, isPostPath: () => true, getPostIdFromPath: () => "17" });
  sandbox.triggerNativePostView("17", { page: 3, floorId: 42 });
  assert.equal(location.href, "/post-17-3#42");
});

test("extractCommentObject extracts native .nsk-badge and .role-tag badges while filtering OP, levels, .nsx-*, and .nsc-*", () => {
  const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const sandbox = load({
    state: { userCache: {}, signatureCache: {}, currentRoom: null },
    escHtml,
    getTimeFromEl: () => ({ text: "", title: "" }),
    formatChineseTime: () => "",
    parseFlexibleDate: () => 0,
    safeUrl: (u) => u,
  });
  const badgeNodes = [
    { textContent: "楼主", className: "nsk-badge", closest: () => null },
    { textContent: "Lv.6", className: "role-tag user-level user-lv6", closest: () => null },
    { textContent: "Lv 12", className: "nsk-badge", closest: () => null },
    { textContent: "Lv.9", className: "nsk-badge role-tag nsx-lv-badge", closest: (s) => (s.includes("nsx-") ? {} : null) },
    { textContent: "管理", className: "nsk-badge nsx-friend-badge", closest: (s) => (s.includes("nsx-") ? {} : null) },
    { textContent: "官方", className: "nsk-badge nsc-role-pill", closest: (s) => (s.includes("nsc-") ? {} : null) },
    { textContent: "管理员", className: "role-tag", closest: () => null },
    { textContent: "版主", className: "nsk-badge", closest: () => null },
    { textContent: "中介", className: "role-tag", closest: () => null },
    { textContent: "认证商家", className: "nsk-badge", closest: () => null },
    { textContent: "官方", className: "nsk-badge", closest: () => null },
    { textContent: "<script>alert(1)</script>", className: "role-tag", closest: () => null },
  ];
  const meta = {
    querySelector: (sel) => {
      if (sel === ".author-name") return { textContent: "ModUser", getAttribute: () => "/space/42" };
      if (sel === ".avatar-wrapper img") return { getAttribute: () => "/avatar/42.png" };
      return null;
    },
    querySelectorAll: () => badgeNodes,
  };
  const floorEl = {
    id: "5",
    getAttribute: (k) => (k === "data-comment-id" ? "500" : null),
    querySelector: (sel) => (sel === ".nsk-content-meta-info" ? meta : null),
    querySelectorAll: () => [],
  };
  const obj = sandbox.extractCommentObject(floorEl, false, 1, null);
  assert.equal(obj.isOp, true);
  assert.deepEqual(Array.from(obj.badges, (b) => ({ ...b })), [
    { text: "管理员", tone: "staff" },
    { text: "版主", tone: "staff" },
    { text: "中介", tone: "mediator" },
    { text: "认证商家", tone: "verified" },
    { text: "官方", tone: "verified" },
    { text: "<script>alert(1)</script>", tone: "role" },
  ]);
});

test("createMessageNode renders escaped .nsc-role-pill in main bubbles and threads, and 03-styles.js defines Light/Dusk/Dark role pill tokens", () => {
  const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const created = [];
  function makeEl(tag = "div") {
    const qCache = new Map();
    const classes = new Set();
    const el = {
      tagName: String(tag).toUpperCase(),
      className: "",
      dataset: {},
      style: {},
      children: [],
      innerHTML: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        contains: (c) => classes.has(c),
        toggle: () => {},
      },
      appendChild(child) { this.children.push(child); return child; },
      addEventListener() {},
      querySelector(sel) {
        if (!qCache.has(sel)) qCache.set(sel, makeEl("span"));
        return qCache.get(sel);
      },
      querySelectorAll: () => [],
    };
    created.push(el);
    return el;
  }
  const sandbox = load({
    state: { currentUser: "", currentRoom: null, opAuthor: "", threadsCollapsed: false },
    ICONS: { like: "l", leg: "g", dislike: "d", quote: "q", reply: "r", pin: "p", edit: "e" },
    escHtml,
    safeUrl: (u) => u,
    runBubbleEnhancers() {},
    document: { createElement: makeEl },
  });

  const parentObj = {
    floorId: "1",
    author: "Admin",
    uid: "42",
    avatar: "/avatar/42.png",
    level: "Lv6",
    isOp: true,
    badges: [{ text: "管理员", tone: "staff" }, { text: "<img onerror=alert(1)>", tone: "role" }],
    bodyHtml: "<p>hello</p>",
    likes: 0,
    legs: 0,
    dislikes: 0,
    children: [
      {
        floorId: "2",
        author: "Mid",
        uid: "55",
        avatar: "/avatar/55.png",
        level: "Lv3",
        isOp: false,
        badges: [{ text: "中介", tone: "mediator" }],
        bodyHtml: "<p>reply</p>",
        likes: 0,
        legs: 0,
        dislikes: 0,
      },
    ],
  };
  sandbox.createMessageNode(parentObj, false, false);
  const msgMeta = created.find((el) => el.className === "nsc-msg-meta");
  const threadItem = created.find((el) => String(el.className).startsWith("nsc-thread-item"));
  assert.ok(msgMeta, "expected .nsc-msg-meta element");
  assert.ok(threadItem, "expected .nsc-thread-item element");
  assert.match(msgMeta.innerHTML, /<span class="nsc-role-pill" data-role-tone="staff">管理员<\/span>/);
  assert.match(msgMeta.innerHTML, /<span class="nsc-role-pill" data-role-tone="role">&lt;img onerror=alert\(1\)&gt;<\/span>/);
  assert.doesNotMatch(msgMeta.innerHTML, /<img onerror/);
  assert.match(threadItem.innerHTML, /<span class="nsc-role-pill" data-role-tone="mediator">中介<\/span>/);

  const styles = readCoreModule("03-styles");
  assert.ok(/\.nsc-role-pill\b/.test(styles), "expected .nsc-role-pill base CSS");
  assert.ok(/\.nsc-role-pill\[data-role-tone="staff"\]/.test(styles), "expected staff tone CSS");
  assert.ok(/\.nsc-role-pill\[data-role-tone="mediator"\]/.test(styles), "expected mediator tone CSS");
  assert.ok(/\.nsc-role-pill\[data-role-tone="verified"\]/.test(styles), "expected verified tone CSS");
  assert.ok(/nsc-theme-dusk[\s\S]*\.nsc-role-pill/.test(styles), "expected Dusk .nsc-role-pill CSS");
  assert.ok(/dark-layout[\s\S]*\.nsc-role-pill/.test(styles), "expected Dark .nsc-role-pill CSS");
});

test("extractCommentObject classifies extended semantic badge tones (scammer, muted, staff, mediator, dev, verified, role)", () => {
  const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const sandbox = load({
    state: { userCache: {}, signatureCache: {}, currentRoom: null },
    escHtml,
    getTimeFromEl: () => ({ text: "", title: "" }),
    formatChineseTime: () => "",
    parseFlexibleDate: () => 0,
    safeUrl: (u) => u,
  });
  const texts = [
    ["骗子", "scammer"],
    ["欺诈预警", "scammer"],
    ["老赖", "scammer"],
    ["永封", "scammer"],
    ["Scammer", "scammer"],
    ["BANNED", "scammer"],
    ["禁言", "muted"],
    ["临时禁言", "muted"],
    ["小黑屋", "muted"],
    ["受限用户", "muted"],
    ["muted", "muted"],
    ["suspended", "muted"],
    ["站长", "staff"],
    ["超版", "staff"],
    ["巡查", "staff"],
    ["Admin", "staff"],
    ["Moderator", "staff"],
    ["staff", "staff"],
    ["担保", "mediator"],
    ["Escrow", "mediator"],
    ["Dev", "dev"],
    ["开发者", "dev"],
    ["Verified", "verified"],
    ["Official", "verified"],
    ["VIP", "role"],
  ];
  const badgeNodes = texts.map(([textContent]) => ({ textContent, className: "role-tag", closest: () => null }));
  const meta = {
    querySelector: (sel) => {
      if (sel === ".author-name") return { textContent: "UserX", getAttribute: () => "/space/99" };
      if (sel === ".avatar-wrapper img") return { getAttribute: () => "/avatar/99.png" };
      return null;
    },
    querySelectorAll: () => badgeNodes,
  };
  const floorEl = {
    id: "10",
    getAttribute: () => null,
    querySelector: (sel) => (sel === ".nsk-content-meta-info" ? meta : null),
    querySelectorAll: () => [],
  };
  const obj = sandbox.extractCommentObject(floorEl, false, 1, null);
  assert.deepEqual(
    Array.from(obj.badges, (b) => [b.text, b.tone]),
    texts
  );
});

test("_sanitizeHtmlWithWhitelist strips nsc-* class tokens from user-authored HTML while keeping safe classes", () => {
  function makeEl(tag, attrsObj = {}) {
    const store = new Map(Object.entries(attrsObj).map(([k, v]) => [k.toLowerCase(), String(v)]));
    return {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      textContent: "x",
      childNodes: [],
      firstChild: null,
      get attributes() { return Array.from(store, ([name, value]) => ({ name, value })); },
      getAttribute: (n) => (store.has(n.toLowerCase()) ? store.get(n.toLowerCase()) : null),
      setAttribute: (n, v) => store.set(n.toLowerCase(), String(v)),
      removeAttribute: (n) => store.delete(n.toLowerCase()),
      hasAttribute: (n) => store.has(n.toLowerCase()),
      querySelectorAll: () => [],
      remove() {},
    };
  }
  const tplNodes = [];
  const sandbox = load({
    URL,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-1-1" },
    resolveSafeVideoIframeUrl: (u) => (u.startsWith("https://player.bilibili.com/") ? u : ""),
    document: {
      createElement: (tag) => {
        if (tag === "template") {
          return {
            content: { childNodes: tplNodes },
            set innerHTML(v) { void v; },
            get innerHTML() {
              return tplNodes.map((n) => {
                const cls = n.getAttribute("class");
                return `<${n.tagName.toLowerCase()}${cls ? ` class="${cls}"` : ""}>`;
              }).join("");
            },
          };
        }
        return makeEl(tag);
      },
    },
  });
  tplNodes.push(
    makeEl("div", { class: "nsc-sd-card nsc-role-pill NSC-admin safe-box" }),
    makeEl("span", { class: "nsc-badge" }),
    makeEl("code", { class: "language-js nsc-hack" }),
    makeEl("iframe", { src: "https://player.bilibili.com/player.html?bvid=BV1", class: "nsc-frame video-embed" }),
    makeEl("video", { src: "https://cdn.example.com/v.mp4", class: "nsc-video-hijack player-v" }),
    makeEl("source", { src: "https://cdn.example.com/v.mp4", type: "video/mp4", class: "nsc-src-hijack track-1" }),
  );
  const api = readCoreModule("02-utils-api");
  const whitelistBlock = api.slice(api.indexOf("  const _SAFE_HTML_BASE_TAGS ="), api.indexOf("  let _nscMdParser ="));
  new vm.Script(whitelistBlock, { filename: "02-utils-api/02-security-sanitize" }).runInContext(sandbox);
  const out = sandbox._sanitizeHtmlWithWhitelist("ignored", { allowVideoTags: true });
  assert.equal(tplNodes[0].getAttribute("class"), "safe-box");
  assert.equal(tplNodes[1].getAttribute("class"), null);
  assert.equal(tplNodes[2].getAttribute("class"), "language-js");
  assert.equal(tplNodes[3].getAttribute("class"), "video-embed");
  assert.equal(tplNodes[4].getAttribute("class"), "player-v");
  assert.equal(tplNodes[5].getAttribute("class"), "track-1");
  assert.doesNotMatch(out, /nsc-/i);
});

test("buildQuoteSnippetForFloor preserves Markdown, images, stickers, links, code, lists, tables, and safe fallbacks", () => {
  function makeNode(tagName, attrs = {}, children = []) {
    const classes = new Set(String(attrs.class || "").split(/\s+/).filter(Boolean));
    return {
      nodeType: 1,
      tagName: tagName.toUpperCase(),
      childNodes: children,
      classList: { contains: (c) => classes.has(c) },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
    };
  }
  const txt = (v) => ({ nodeType: 3, nodeValue: v });

  let currentNodes = [];
  const sandbox = vm.createContext({
    URL,
    URLSearchParams,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-1-1" },
    LS: {},
    state: { registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] } },
    registerBubbleEnhancer() {},
    setTimeout,
    clearTimeout,
    document: {
      createElement: () => ({
        content: {
          get childNodes() { return currentNodes; },
          querySelectorAll: () => [],
        },
        set innerHTML(v) { void v; },
      }),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
  });
  for (const name of ["02-utils-api", "05-shell-composer", "07-post-chat"]) {
    new vm.Script(readCoreModule(name), { filename: name }).runInContext(sandbox);
  }

  // Reply mode stays @author #floorId
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "3", bodyHtml: "<p>hi</p>" }, "回复"),
    "@Alice #3 "
  );

  // Valid images produce real Markdown ![alt](url)
  currentNodes = [makeNode("p", {}, [makeNode("img", { src: "https://cdn.nodeimage.com/i/a.png", alt: "image" })])];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "3", bodyHtml: "<p><img src=...></p>" }, "引用"),
    "> @Alice #3\n> ![image](https://cdn.nodeimage.com/i/a.png)\n\n"
  );

  currentNodes = [makeNode("p", {}, [makeNode("img", { src: "https://cdn.nodeimage.com/i/b.png", alt: "测速截图" })])];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "4", bodyHtml: "<p><img ...></p>" }, "引用"),
    "> @Alice #4\n> ![测速截图](https://cdn.nodeimage.com/i/b.png)\n\n"
  );

  // Stickers produce :packId:
  currentNodes = [makeNode("p", {}, [makeNode("img", { src: "/static/image/sticker/tieba/1.png", alt: ":tieba1:" })])];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "5", bodyHtml: "<p><img ...></p>" }, "引用"),
    "> @Alice #5\n> :tieba1:\n\n"
  );

  // Missing or unsafe image src falls back cleanly to [图片] / [图片: alt]
  currentNodes = [makeNode("p", {}, [makeNode("img", { src: "javascript:alert(1)", alt: "image" })])];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "6", bodyHtml: "<p><img ...></p>" }, "引用"),
    "> @Alice #6\n> [图片]\n\n"
  );
  currentNodes = [makeNode("p", {}, [makeNode("img", { src: "", alt: "故障图" })])];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor({ author: "Alice", floorId: "7", bodyHtml: "<p><img ...></p>" }, "引用"),
    "> @Alice #7\n> [图片: 故障图]\n\n"
  );

  // Links (/jump?to= unwrapping + unsafe href stripping), inline code, bold/strike, fenced code, lists, tables, video
  currentNodes = [
    makeNode("p", {}, [
      makeNode("strong", {}, [txt("加粗")]),
      txt(" 和 "),
      makeNode("del", {}, [txt("删除")]),
      txt(" "),
      makeNode("code", {}, [txt("npm test")]),
      txt(" "),
      makeNode("a", { href: "https://www.nodeseek.com/jump?to=https%3A%2F%2Fexample.com%2Fdocs" }, [txt("文档")]),
      txt(" "),
      makeNode("a", { href: "javascript:alert(1)" }, [txt("危险链接")]),
    ]),
    makeNode("pre", {}, [
      makeNode("code", { class: "language-js" }, [txt("const a = 1;\nconsole.log(a);")]),
    ]),
    makeNode("ul", {}, [
      makeNode("li", {}, [txt("第一项")]),
      makeNode("li", {}, [txt("第二项")]),
    ]),
    makeNode("table", {}, [
      makeNode("thead", {}, [
        makeNode("tr", {}, [makeNode("th", {}, [txt("节点")]), makeNode("th", { align: "right" }, [txt("延迟")])]),
      ]),
      makeNode("tbody", {}, [
        makeNode("tr", {}, [makeNode("td", {}, [txt("HK")]), makeNode("td", {}, [txt("28ms")])]),
      ]),
    ]),
    makeNode("video", { src: "https://cdn.example.com/demo.mp4" }),
  ];
  const richQuote = sandbox.buildQuoteSnippetForFloor({ author: "Bob", floorId: "8", bodyHtml: "<p>rich</p>" }, "引用");
  assert.equal(
    richQuote,
    [
      "> @Bob #8",
      "> **加粗** 和 ~~删除~~ `npm test` [文档](https://example.com/docs) 危险链接",
      ">",
      "> ```js",
      "> const a = 1;",
      "> console.log(a);",
      "> ```",
      ">",
      "> - 第一项",
      "> - 第二项",
      ">",
      "> | 节点 | 延迟 |",
      "> | --- | ---: |",
      "> | HK | 28ms |",
      ">",
      "> [视频](https://cdn.example.com/demo.mp4)",
      "",
      "",
    ].join("\n")
  );

  // Truncation mid-fence closes the code fence cleanly
  currentNodes = [
    makeNode("pre", {}, [makeNode("code", { class: "language-txt" }, [txt("x".repeat(2100))])]),
  ];
  const truncatedQuote = sandbox.buildQuoteSnippetForFloor({ author: "Bob", floorId: "9", bodyHtml: "<pre>...</pre>" }, "引用");
  assert.match(truncatedQuote, /^> @Bob #9\n> ```txt\n> x+/);
  assert.match(truncatedQuote, /\n> ```\n> \.\.\.\n\n$/);

  // Empty DOM falls back to rawMarkdown with top-level quote lines stripped
  currentNodes = [];
  assert.equal(
    sandbox.buildQuoteSnippetForFloor(
      { author: "Bob", floorId: "10", bodyHtml: "", rawMarkdown: "> @Someone #1\n> old\n\n新回复内容" },
      "引用"
    ),
    "> @Bob #10\n> 新回复内容\n\n"
  );
});

test("extractPostMetaFromTempScript extracts editedAt for OP and comments while ignoring non-edited timestamps", () => {
  const sandbox = vm.createContext({
    URL,
    URLSearchParams,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-1-1" },
    LS: {},
    state: { registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] } },
    registerBubbleEnhancer() {},
    setTimeout,
    clearTimeout,
    atob,
    TextDecoder,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
  });
  new vm.Script(readCoreModule("02-utils-api"), { filename: "02-utils-api" }).runInContext(sandbox);

  const payload = {
    postData: {
      createdAt: "2026-01-01T00:00:00Z",
      editTime: "2026-01-02T00:00:00Z",
      comments: [
        // Within 5s of creation -> not treated as edited
        { floorIndex: 1, commentId: 101, createdAt: "2026-01-01T01:00:00Z", updatedAt: "2026-01-01T01:00:03Z" },
        // Edited > 5s after creation
        { floorIndex: 2, commentId: 102, createdAt: "2026-01-01T01:00:00Z", editedAt: "2026-01-03T12:00:00Z" },
        // Missing createdAt -> keep raw edited value for DOM comparison
        { floorIndex: 3, commentId: 103, modifyTime: "2026-01-04T08:00:00Z" },
      ],
    },
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const fakeDoc = { getElementById: (id) => (id === "temp-script" ? { textContent: b64 } : null) };
  const metaMap = sandbox.extractPostMetaFromTempScript(fakeDoc);

  // OP (#0) gets editedAt from pd even though comments omitted floor "0"
  assert.equal(metaMap.get("0")?.editedAt, "2026-01-02T00:00:00Z");
  assert.equal(metaMap.get("1")?.editedAt, "");
  assert.equal(metaMap.get("2")?.editedAt, "2026-01-03T12:00:00Z");
  assert.equal(metaMap.get("3")?.editedAt, "2026-01-04T08:00:00Z");
});

test("extractCommentObject and createMessageNode extract and render edited timestamps in main bubbles and threads", () => {
  const created = [];
  function makeEl(tag = "div") {
    const qCache = new Map();
    const classes = new Set();
    const el = {
      tagName: String(tag).toUpperCase(),
      className: "",
      dataset: {},
      style: {},
      children: [],
      innerHTML: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        contains: (c) => classes.has(c),
        toggle: () => {},
      },
      appendChild(child) { this.children.push(child); return child; },
      addEventListener() {},
      querySelector(sel) {
        if (!qCache.has(sel)) qCache.set(sel, makeEl("span"));
        return qCache.get(sel);
      },
      querySelectorAll: () => [],
    };
    created.push(el);
    return el;
  }

  const sandbox = vm.createContext({
    URL,
    URLSearchParams,
    location: { origin: "https://www.nodeseek.com", pathname: "/post-1-1" },
    LS: {},
    state: { currentUser: "", userCache: {}, signatureCache: {}, currentRoom: null, opAuthor: "", threadsCollapsed: false, registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] } },
    ICONS: { like: "l", leg: "g", dislike: "d", quote: "q", reply: "r", pin: "p", edit: "e" },
    registerBubbleEnhancer() {},
    runBubbleEnhancers() {},
    setTimeout,
    clearTimeout,
    document: {
      createElement: makeEl,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
  });
  for (const name of ["02-utils-api", "05-shell-composer", "07-post-chat"]) {
    new vm.Script(readCoreModule(name), { filename: name }).runInContext(sandbox);
  }

  const now = Date.now();
  const createdIso = new Date(now - 7 * 86400 * 1000).toISOString();
  const editedIso1 = new Date(now - 3 * 86400 * 1000).toISOString();
  const editedIso2 = new Date(now - 2 * 3600 * 1000).toISOString();

  const makeFloor = ({ id, createdTimeAttrs, editedTimeEl = null, extraTimes = [], spans = [], hasQuerySelectorAll = true }) => {
    const createdTimeEl = {
      tagName: "TIME",
      textContent: "7 days ago",
      getAttribute: (k) => createdTimeAttrs[k] ?? null,
      closest: (s) => (s.includes(".date-created") ? {} : null),
    };
    const meta = {
      querySelector: (sel) => {
        if (sel === ".author-name") return { textContent: `User${id}`, getAttribute: () => `/space/${id}` };
        if (sel === ".avatar-wrapper img") return { getAttribute: () => `/avatar/${id}.png` };
        if (sel === ".date-created time") return createdTimeEl;
        if (sel.includes(".date-edited time") && editedTimeEl) return editedTimeEl;
        return null;
      },
    };
    if (hasQuerySelectorAll) {
      meta.querySelectorAll = (sel) => {
        if (sel === "time") return [createdTimeEl, ...extraTimes];
        if (sel === "span") return spans;
        return [];
      };
    }
    return {
      id: String(id),
      getAttribute: () => null,
      querySelector: (sel) => (sel === ".nsk-content-meta-info" ? meta : null),
      querySelectorAll: () => [],
    };
  };

  // 1) Explicit .date-edited time
  const obj1 = sandbox.extractCommentObject(
    makeFloor({
      id: "1",
      createdTimeAttrs: { datetime: createdIso, title: "2026-01-01 00:00:00" },
      editedTimeEl: {
        tagName: "TIME",
        textContent: "3 days ago",
        getAttribute: (k) => (k === "datetime" ? editedIso1 : k === "title" ? "2026-01-05 00:00:00" : null),
      },
    }),
    false,
    1,
    null
  );
  assert.equal(obj1.timeText, "7天前");
  assert.equal(obj1.editedTimeText, "3天前");
  assert.equal(obj1.editedTimeTitle, "2026-01-05 00:00:00");

  // 2) Fallback to #temp-script editedAt when DOM lacks edited node & querySelectorAll is absent
  const tempMap = new Map([["2", { editedAt: editedIso2 }]]);
  const obj2 = sandbox.extractCommentObject(
    makeFloor({
      id: "2",
      createdTimeAttrs: { datetime: createdIso },
      hasQuerySelectorAll: false,
    }),
    false,
    1,
    tempMap
  );
  assert.equal(obj2.editedTimeText, "2小时前");
  assert.ok(obj2.editedTimeTitle.length > 0);

  // 3) Span matching "编辑于 5 hours ago"
  const obj3 = sandbox.extractCommentObject(
    makeFloor({
      id: "3",
      createdTimeAttrs: { datetime: createdIso },
      spans: [{ tagName: "SPAN", className: "edit-note", textContent: "编辑于 5 hours ago", closest: () => null }],
    }),
    false,
    1,
    null
  );
  assert.equal(obj3.editedTimeText, "5小时前");

  // Render main bubble + threaded child and verify .nsc-edited-time appears in both
  obj1.bodyHtml = "<p>hello</p>";
  obj1.children = [{ ...obj2, bodyHtml: "<p>reply</p>", likes: 0, legs: 0, dislikes: 0, badges: [] }];
  obj1.likes = 0;
  obj1.legs = 0;
  obj1.dislikes = 0;
  obj1.badges = [];

  sandbox.createMessageNode(obj1, false, false);
  const msgMeta = created.find((el) => el.className === "nsc-msg-meta");
  const threadItem = created.find((el) => String(el.className).startsWith("nsc-thread-item"));
  assert.ok(msgMeta);
  assert.ok(threadItem);
  assert.match(msgMeta.innerHTML, /<span class="nsc-edited-time" title="编辑于 2026-01-05 00:00:00">编辑于 3天前<\/span>/);
  assert.match(threadItem.innerHTML, /<span class="nsc-edited-time" title="编辑于 [^"]+">编辑于 2小时前<\/span>/);
});

test("profile gift unlocks once currentUserId hydrates from 0 and exposes disabled reasons", async () => {
  const requests = [];
  const state = { currentUserId: 0 };
  const button = { disabled: false, title: "", attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} };
  const input = { value: "", disabled: false, readOnly: false, focus() {} };
  const submit = { disabled: false };
  const confirm = { hidden: true, disabled: true, textContent: "", focus() {} };
  const back = { disabled: false, focus() {} };
  const status = { textContent: "" };
  const form = {
    hidden: true, dataset: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    reset() { input.value = ""; },
    querySelector(sel) {
      if (sel === "#nsc-p-gift-amount") return input;
      if (sel === "[data-transfer-submit]") return submit;
      if (sel === "[data-transfer-confirm]") return confirm;
      if (sel === "[data-transfer-cancel]") return back;
      return null;
    },
  };
  const modal = {
    querySelector(sel) {
      if (sel === "#nsc-p-transfer") return button;
      if (sel === ".nsc-profile-transfer-form") return form;
      if (sel === ".nsc-profile-action-status") return status;
      return null;
    },
  };
  const sandbox = load({
    state,
    location: { origin: giftOrigin },
    LS: {},
    AbortController,
    setTimeout,
    clearTimeout,
    document: { cookie: "csrf_token=test-token", querySelector: () => null },
    detectCurrentUser() {},
    async fetch(path, opts) {
      requests.push(path);
      if (path === giftPreparePath) return jsonResponse(verifiedReceiver);
      if (path === giftSendPath) return jsonResponse({ success: true });
      assert.fail(`Unexpected fetch: ${path} ${JSON.stringify(opts)}`);
    },
  });
  for (const name of ["02-utils-api", "08-profile-right"]) {
    new vm.Script(readCoreModule(name), { filename: name }).runInContext(sandbox);
  }
  const gift = sandbox.bindProfileStardustGift(modal, () => true);
  gift.setTarget("39375");
  assert.equal(button.disabled, true);
  assert.equal(button.title, "请先登录后再转账");

  // Self-profile disabled hint
  state.currentUserId = 39375;
  gift.setTarget("39375");
  assert.equal(button.disabled, true);
  assert.equal(button.title, "不能向自己转账");

  // Hydrate to another target -> unlocks smoothly
  gift.setTarget("88888");
  assert.equal(button.disabled, false);
  assert.equal(button.title, "赠送星辰");
  await button.onclick();
  assert.deepEqual(requests, [giftPreparePath]);
  assert.equal(form.hidden, false);

  // Also test starting from 0 -> resolving to 99 while target stays 88888
  const state2 = { currentUserId: 0 };
  const btn2 = { disabled: false, title: "", attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} };
  const inp2 = { value: "", disabled: false, readOnly: false, focus() {} };
  const form2 = {
    hidden: true, dataset: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    reset() { inp2.value = ""; },
    querySelector(sel) {
      if (sel === "#nsc-p-gift-amount") return inp2;
      if (sel === "[data-transfer-submit]") return { disabled: false };
      if (sel === "[data-transfer-confirm]") return { hidden: true, disabled: true, textContent: "", focus() {} };
      if (sel === "[data-transfer-cancel]") return { disabled: false, focus() {} };
      return null;
    },
  };
  const modal2 = {
    querySelector(sel) {
      if (sel === "#nsc-p-transfer") return btn2;
      if (sel === ".nsc-profile-transfer-form") return form2;
      if (sel === ".nsc-profile-action-status") return { textContent: "" };
      return null;
    },
  };
  const sandbox2 = load({
    state: state2,
    location: { origin: giftOrigin },
    LS: {},
    AbortController,
    setTimeout,
    clearTimeout,
    document: { cookie: "csrf_token=test-token", querySelector: () => null },
    detectCurrentUser() {},
    async fetch(path) {
      requests.push(path);
      if (path === giftPreparePath) return jsonResponse(verifiedReceiver);
      return jsonResponse({ success: true });
    },
  });
  for (const name of ["02-utils-api", "08-profile-right"]) {
    new vm.Script(readCoreModule(name), { filename: name }).runInContext(sandbox2);
  }
  const gift2 = sandbox2.bindProfileStardustGift(modal2, () => true);
  gift2.setTarget("88888");
  assert.equal(btn2.disabled, true);
  state2.currentUserId = 99;
  gift2.setTarget("88888");
  assert.equal(btn2.disabled, false);
  assert.equal(btn2.title, "赠送星辰");
});

test("detectCurrentUser and ensureCurrentUserId hydrate UID from card href, temp-script, and getInfo", async () => {
  const state = { currentUser: "", currentUserId: 0, seekViewerCache: null };
  let queries = {};
  let apiCalls = 0;
  const sandbox = vm.createContext({
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    state,
    LS: { SEEK_VIEWER_CACHE: "k_viewer" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      querySelector: (sel) => queries[sel] || null,
      getElementById: (id) => queries[`#${id}`] || null,
    },
    async fetch(path) {
      apiCalls += 1;
      if (path === "/api/account/getInfo") {
        return jsonResponse({ success: true, detail: { member_id: 54321, member_name: "Alice" } });
      }
      return jsonResponse({ success: false }, 404);
    },
  });
  new vm.Script(readCoreModule("02-utils-api"), { filename: "02-utils-api" }).runInContext(sandbox);

  // 1) Primary .Username lacks /space/ href, fallback .user-card a[href*="/space/"] supplies UID
  const chromeMenuSpaceSel =
    '#nsk-right-panel-container .user-card .menu a.Username[href*="/space/"], ' +
    '#nsc-right-user .user-card .menu a.Username[href*="/space/"], ' +
    '#left-slide-panel .user-card .menu a.Username[href*="/space/"], ' +
    'header .menu a.Username[href*="/space/"]';
  queries = {
    [`#nsk-right-panel-container .user-card .Username, .nsc-right-user .Username, ${chromeMenuSpaceSel}`]: {
      textContent: " Alice ",
      getAttribute: () => "/member",
    },
    [`#nsk-right-panel-container .user-card a[href*="/space/"], .nsc-right-user a[href*="/space/"], ${chromeMenuSpaceSel}`]: {
      getAttribute: () => "/space/1024",
    },
  };
  assert.equal(sandbox.detectCurrentUser(), "1024");
  assert.equal(state.currentUser, "Alice");
  assert.equal(state.currentUserId, 1024);

  // 2) #temp-script JSON fallback
  state.currentUser = "";
  state.currentUserId = 0;
  queries = {
    "#temp-script": { textContent: JSON.stringify({ member: { member_id: 2048, member_name: "Bob" } }) },
  };
  assert.equal(sandbox.detectCurrentUser(), "2048");
  assert.equal(state.currentUser, "Bob");

  // 3) Async /api/account/getInfo fallback when DOM has neither user nor signIn
  state.currentUser = "";
  state.currentUserId = 0;
  queries = {};
  assert.equal(await sandbox.ensureCurrentUserId(), "54321");
  assert.equal(apiCalls, 1);
  assert.equal(state.currentUserId, 54321);
  assert.equal(state.currentUser, "Alice");
});

test("enhanceNativeEditor opens vote and stardust modals inside newpost dialog without self-blocking on [role=dialog]", async () => {
  const timers = [];
  const docListeners = [];
  const bodyChildren = [];
  const npModal = { className: "nsc-newpost-modal" };
  let externalDialogs = [];

  const createEl = (tag) => {
    const cls = new Set();
    const listeners = {};
    const el = {
      tagName: String(tag || "div").toUpperCase(),
      id: "",
      dataset: {},
      style: {},
      value: "",
      innerHTML: "",
      textContent: "",
      children: [],
      isConnected: true,
      classList: {
        add: (...a) => a.forEach((x) => cls.add(x)),
        remove: (...a) => a.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f === undefined ? (cls.has(x) ? (cls.delete(x), false) : (cls.add(x), true)) : (f ? cls.add(x) : cls.delete(x), Boolean(f))),
        contains: (x) => cls.has(x),
      },
      get className() { return Array.from(cls).join(" "); },
      set className(v) { cls.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      appendChild(c) { this.children.push(c); return c; },
      after() {},
      remove() {},
      focus() {},
      contains(node) { return node === this || this.children.includes(node); },
      closest(sel) {
        if (sel.includes(".nsc-newpost-modal") && this._inNewpost) return npModal;
        if (sel.includes('[id^="nsc-"]') && this._inNewpost) return { id: "nsc-newpost-backdrop" };
        if (sel.includes(".exp-item") || sel.includes("button")) return this;
        return null;
      },
      querySelector: () => null,
      querySelectorAll(sel) {
        if (sel.includes("input")) return this.children.filter((c) => c.tagName === "INPUT");
        return [];
      },
      getAttribute(k) { return k === "title" ? this.title || "" : null; },
      setAttribute() {},
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      removeEventListener() {},
      dispatch(type, ev = {}) {
        for (const fn of listeners[type] || []) fn({ target: this, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...ev });
      },
    };
    return el;
  };

  const voteBtn = createEl("button");
  voteBtn.title = "发起投票";
  const sdBtn = createEl("button");
  sdBtn.title = "星辰收款";
  const expContainer = createEl("div");
  expContainer.className = "exp-container cur-sticker-group-app";
  expContainer.appendChild(voteBtn);
  expContainer.appendChild(sdBtn);
  expContainer.contains = (n) => n === expContainer || n === voteBtn || n === sdBtn;

  const editor = createEl("div");
  editor.closest = (sel) => (sel.includes("#nsc-newpost-backdrop") ? { id: "nsc-newpost-backdrop" } : null);
  editor.querySelector = (sel) => {
    if (sel === ".exp-container") return expContainer;
    return null;
  };

  const documentMock = {
    body: {
      classList: { contains: (c) => c === "nsc-app-active" },
      appendChild(el) { bodyChildren.push(el); return el; },
    },
    createElement: createEl,
    getElementById: (id) => bodyChildren.find((el) => el.id === id) || null,
    querySelector: () => null,
    querySelectorAll(sel) {
      if (sel.includes('[role="dialog"]')) {
        return [{ id: "", _inNewpost: true, closest: (s) => (s.includes('[id^="nsc-"]') || s.includes(".nsc-newpost-modal") ? npModal : null), getBoundingClientRect: () => ({ width: 700, height: 500 }) }, ...externalDialogs];
      }
      return [];
    },
    addEventListener(t, fn) { docListeners.push({ t, fn }); },
    removeEventListener() {},
  };
  // Wire nested modal selectors cleanly on created backdrops
  const origCreateEl = documentMock.createElement;
  documentMock.createElement = (tag) => {
    const el = origCreateEl(tag);
    el.querySelector = (sel) => {
      if (!el._sub) el._sub = {};
      if (!el._sub[sel]) el._sub[sel] = origCreateEl("div");
      return el._sub[sel];
    };
    return el;
  };

  const sandbox = vm.createContext({
    URL,
    URLSearchParams,
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    getComputedStyle: () => ({ display: "flex", visibility: "visible", opacity: "1" }),
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout() {},
    document: documentMock,
    ICONS: { close: "x", refresh: "r", fullscreen: "f", imgHost: "i", imgLink: "l", bold: "b", italic: "i", strike: "s", heading: "h", listUl: "u", listOl: "o", quote: "q", links: "k", photo: "p", codeInline: "c", codeBlock: "cb", table: "t", hr: "-" },
    LS: {},
    state: { currentUserId: 99, composerPrefs: { pinned: false, size: "md" }, registry: {} },
    escHtml: (s) => String(s || ""),
    registerBubbleEnhancer() {},
    detectCurrentUser() { return "99"; },
  });
  for (const name of ["05-shell-composer"]) {
    new vm.Script(readCoreModule(name), { filename: name }).runInContext(sandbox);
  }

  sandbox.enhanceNativeEditor(editor);
  const flushTimers = () => {
    let guard = 10;
    while (timers.length && guard-- > 0) timers.shift()();
  };

  // 1) Click Vote inside New Post modal (nsc-newpost-modal[role=dialog] visible)
  expContainer.dispatch("click", { target: voteBtn });
  assert.equal(timers.length > 0, true);
  flushTimers();
  const voteBd = bodyChildren.find((el) => el.id === "nsc-app-vote-backdrop");
  assert.ok(voteBd && voteBd.classList.contains("is-open"));
  voteBd.classList.remove("is-open");

  // 2) Click Stardust inside New Post modal
  expContainer.dispatch("click", { target: sdBtn });
  flushTimers();
  const sdBd = bodyChildren.find((el) => el.id === "nsc-app-sd-backdrop");
  assert.ok(sdBd && sdBd.classList.contains("is-open"));
  sdBd.classList.remove("is-open");

  // 3) External non-SeekChat visible dialog still suppresses fallback modal
  externalDialogs = [{
    id: "",
    closest: () => null,
    getBoundingClientRect: () => ({ width: 320, height: 220 }),
  }];
  expContainer.dispatch("click", { target: voteBtn });
  flushTimers();
  assert.equal(voteBd.classList.contains("is-open"), false);
});

test("pinned comments float first, top 5 Hot comments (likes+legs > 0) follow before #1, and own-post Pin button works immediately", () => {
  const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const loginHooks = [];
  const createdNodes = [];
  function makeEl(tag = "div") {
    const classes = new Set();
    const attrs = new Map();
    let html = "";
    const el = {
      tagName: String(tag).toUpperCase(),
      id: "",
      dataset: {},
      style: {},
      title: "",
      children: [],
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (x, f) => (f === undefined ? (classes.has(x) ? (classes.delete(x), false) : (classes.add(x), true)) : (f ? classes.add(x) : classes.delete(x), Boolean(f))),
        contains: (x) => classes.has(x),
      },
      get className() { return Array.from(classes).join(" "); },
      set className(v) { classes.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); },
      get innerHTML() { return html; },
      set innerHTML(v) { html = String(v || ""); },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      getAttribute: (k) => attrs.get(k) ?? null,
      appendChild(c) { this.children.push(c); return c; },
      querySelector(sel) {
        if (sel === ".nsc-msg-author") return makeEl("button");
        if (sel === ".nsc-floor-tag") return makeEl("span");
        return null;
      },
      querySelectorAll: () => [],
      addEventListener() {},
      closest: () => null,
    };
    createdNodes.push(el);
    return el;
  }

  const sandbox = vm.createContext({
    URL,
    CSS: { escape: String },
    state: {
      currentUser: "HostUser",
      currentUserId: 100,
      opAuthor: "HostUser",
      currentPostId: "42",
      currentRoom: { pid: "42", opAuthor: "HostUser", opUid: "100", floorColorMap: new Map() },
      registry: { bubbleEnhancers: [], userActions: [], hubTabs: [], navItems: [], themes: [] },
    },
    ICONS: { like: "L", leg: "G", dislike: "D", pin: "P", quote: "Q", reply: "R", edit: "E", flame: "F" },
    escHtml,
    safeUrl: (u) => u,
    getLevelTierNumber: () => 1,
    renderRoleBadgesHtml: () => "",
    registerBubbleEnhancer() {},
    registerAuthLoginHook: (name, fn) => loginHooks.push({ name, fn }),
    runBubbleEnhancers() {},
    detectCurrentUser() {},
    document: {
      createElement: makeEl,
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null,
    },
  });
  vm.runInContext(readCoreModule("07-post-chat"), sandbox);

  // 1) Auth login hook is registered on 07-post-chat so async hydration re-renders open room
  assert.equal(loginHooks.some((h) => h.name === "post-chat"), true);

  // 2) buildHoverBar renders Pin button on both others' and own replies in own post (including UID match without opAuthor)
  const barOther = sandbox.buildHoverBar({ floorId: "5", author: "Bob", uid: "200", pageNum: 1, pinned: false }, false, makeEl());
  assert.equal(barOther.children.some((b) => b.className.includes("is-pin")), true);
  sandbox.state.currentUser = "";
  sandbox.state.opAuthor = "";
  const barViaUid = sandbox.buildHoverBar({ floorId: "6", author: "Alice", uid: "100", pageNum: 1, pinned: true }, false, makeEl());
  assert.equal(barViaUid.children.some((b) => b.className.includes("is-pin")), true);

  // 3) Pinned reply (even nested under #3) floats to root & sorts before Hot; Hot takes max 5 with likes+legs > 0; 0-score stays normal
  const flat = [
    { floorId: "1", author: "A", pageNum: 1, likes: 0, legs: 0, pinned: false, bodyHtml: "<p>1</p>" },
    { floorId: "2", author: "B", pageNum: 1, likes: 2, legs: 1, pinned: false, bodyHtml: "<p>2</p>" },
    { floorId: "3", author: "C", pageNum: 1, likes: 1, legs: 0, pinned: false, bodyHtml: "<p>3</p>" },
    { floorId: "4", author: "D", pageNum: 1, likes: 5, legs: 0, pinned: false, bodyHtml: "<p>4</p>" },
    { floorId: "5", author: "E", pageNum: 1, likes: 0, legs: 4, pinned: false, bodyHtml: "<p>5</p>" },
    { floorId: "6", author: "F", pageNum: 1, likes: 6, legs: 2, pinned: false, bodyHtml: "<p>6</p>" },
    { floorId: "7", author: "G", pageNum: 1, likes: 3, legs: 0, pinned: false, bodyHtml: "<p>7</p>" },
    { floorId: "8", author: "H", pageNum: 1, likes: 0, legs: 0, pinned: false, bodyHtml: "<p>8</p>" },
    { floorId: "9", author: "HostUser", pageNum: 1, likes: 10, legs: 0, pinned: true, replyToFloor: "3", bodyHtml: "<p>9</p>" },
  ];
  const roots = sandbox.buildThreadedComments(flat);
  assert.equal(roots.some((r) => r.floorId === "9"), true);
  const { pinnedRoots, hotRoots, normalRoots } = sandbox.partitionPromotedRootComments(roots);
  assert.deepEqual(Array.from(pinnedRoots, (r) => r.floorId), ["9"]);
  assert.deepEqual(Array.from(hotRoots, (r) => r.floorId), ["6", "4", "5", "2", "7"]);
  assert.equal(hotRoots.every((r) => r._isHot === true), true);
  assert.deepEqual(Array.from(normalRoots, (r) => r.floorId), ["1", "3", "8"]);
  assert.equal(normalRoots.every((r) => r._isHot === false), true);

  // 4) createMessageNode shows .nsc-hot-pill on Hot comments and NOT on 0-score or pinned comments
  const hotNode = sandbox.createMessageNode(hotRoots[0], false, false);
  const hotMeta = createdNodes.find((n) => n.className === "nsc-msg-meta" && n.innerHTML.includes("#6"));
  assert.ok(hotNode && hotMeta && hotMeta.innerHTML.includes("nsc-hot-pill") && hotMeta.innerHTML.includes(">Hot<"));
  const zeroNode = sandbox.createMessageNode(normalRoots[0], false, false);
  const zeroMeta = createdNodes.find((n) => n.className === "nsc-msg-meta" && n.innerHTML.includes("#1"));
  assert.ok(zeroNode && zeroMeta && !zeroMeta.innerHTML.includes("nsc-hot-pill"));
});
