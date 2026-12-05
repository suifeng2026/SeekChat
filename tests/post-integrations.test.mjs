import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function load(ctx = {}) {
  const sandbox = vm.createContext({ URL, URLSearchParams, registerBubbleEnhancer() {}, ...ctx });
  for (const name of ["05-shell-composer", "07-post-chat"]) {
    const src = readFileSync(new URL(`../src/${name}.js`, import.meta.url), "utf8");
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
  const api = readFileSync(new URL("../src/02-utils-api.js", import.meta.url), "utf8");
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
  const sources = ["05-shell-composer", "07-post-chat", "08-profile-right"].map(name => readFileSync(new URL(`../src/${name}.js`, import.meta.url), "utf8"));
  assert.doesNotMatch(sources.join("\n"), /createNativeActionDialog|nsc-native-action-dialog/);
});

test("explicit original-post view still opens the requested page and floor", () => {
  const location = { pathname: "/post-17-1", href: "" };
  const sandbox = load({ location, state: {}, isPostPath: () => true, getPostIdFromPath: () => "17" });
  sandbox.triggerNativePostView("17", { page: 3, floorId: 42 });
  assert.equal(location.href, "/post-17-3#42");
});
