import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const scripts = ["02-utils-api.js", "08-profile-right.js"].map((file) =>
  new vm.Script(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), { filename: file }));

class Element extends EventTarget {
  value = "";
  style = {};
  children = [];
  nodes = new Map();
  set innerHTML(html) {
    this.children = [];
    this.nodes = new Map();
    for (const [, attr, value] of html.matchAll(/\b(id|class)="([^"]+)"/g)) {
      for (const key of value.split(/\s+/)) {
        this.nodes.set((attr === "id" ? "#" : ".") + key, new Element());
      }
    }
  }
  appendChild(child) { this.children.push(child); }
  querySelector(selector) { return this.nodes.get(selector); }
  querySelectorAll() { return []; }
  emit(type, props = {}) { return this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props)); }
}

function panel(cardShops = []) {
  const scroll = new Element();
  const state = { cardShops };
  const writes = [];
  const ctx = vm.createContext({
    URL, location: { origin: "https://www.nodeseek.com" }, document: { createElement: () => new Element() },
    window: {}, state, ICONS: {}, LS: { CARD_SHOPS: "bookmarks" },
  });
  for (const script of scripts) script.runInContext(ctx);
  ctx.saveJson = (key, list) => writes.push([key, list]);
  ctx.renderRightBody = () => ctx.renderRightPanelModeContent("cards", null, scroll);
  ctx.renderRightBody();
  const form = (el, selectors) => {
    const [name, url, error, button] = selectors.map((key) => el.querySelector(key));
    return { name, url, error, button, input(value) { url.value = value; url.emit("input"); } };
  };
  return {
    state, writes,
    add: () => form(scroll.children[0], ["#nsc-card-name", "#nsc-card-url", "#nsc-card-err", "#nsc-card-add"]),
    edit: () => {
      scroll.children[1].querySelector(".nsc-bm-edit-btn").emit("click");
      return form(scroll.children[1], [".nsc-bm-edit-name", ".nsc-bm-edit-url", ".nsc-bm-edit-err", ".nsc-bm-edit-save"]);
    },
  };
}

const original = { name: "Existing", url: "https://original.example/", group: "common", pinned: true };
const shareTitle = "SeekChat (示例) <b>原文</b>";
const floorUrl = "https://www.nodeseek.com/post-123-2#17";
const link = (title, url) => `[${title}](${url})`;

for (const mode of ["add", "edit"]) {
  const editing = mode === "edit";
  const open = (otherBookmarks = []) => panel(editing ? [original, ...otherBookmarks] : otherBookmarks);

  test(`${mode}: a single SeekChat link previews without saving and submits through the form`, () => {
    const p = open();
    const form = p[mode]();
    form.name.value = "";
    form.input(link(shareTitle, "https://www.nodeseek.com/post-123-1"));
    assert.equal(form.name.value, shareTitle);
    assert.equal(form.url.value, "https://www.nodeseek.com/post-123-1");
    form.input(link(shareTitle, floorUrl));
    assert.equal(form.url.value, floorUrl);
    assert.equal(p.writes.length, 0);
    assert.equal(p.state.cardShops.length, editing ? 1 : 0);
    if (editing) assert.equal(p.state.cardShops[0].url, original.url);
    form.url.emit("keydown", { key: "Enter" });
    assert.equal(p.writes.length, 1);
    assert.equal(p.state.cardShops[0].name, shareTitle);
    assert.equal(p.state.cardShops[0].url, floorUrl);
    assert.equal(p.state.cardShops[0].pinned, editing);
  });

  test(`${mode}: explicit title wins; empty labels, ordinary URLs and title-only entries remain usable`, () => {
    for (const [title, raw, expectedName, expectedUrl] of [
      [editing ? original.name : "Manual", link("Other", floorUrl), editing ? original.name : "Manual", floorUrl],
      ["", link("", floorUrl), "www.nodeseek.com", floorUrl],
      ["", "example.com:8080/docs?q=(test)", "example.com", "https://example.com:8080/docs?q=(test)"],
      ["", "/post-123-1#7", "www.nodeseek.com", "/post-123-1#7"],
      ["Note only", "", "Note only", ""],
    ]) {
      const p = open();
      const form = p[mode]();
      form.name.value = title;
      if (!editing) form.name.emit("input");
      // Click also parses drafts that haven't dispatched an input event.
      form.url.value = raw;
      form.button.emit("click");
      assert.equal(p.writes.length, 1, raw);
      assert.equal(p.state.cardShops[0].name, expectedName);
      assert.equal(p.state.cardShops[0].url, expectedUrl);
    }
  });

  test(`${mode}: malformed input and duplicates cannot persist`, () => {
    const p = open([{ name: "Saved link", url: floorUrl }, { name: "Saved note", url: "" }]);
    const form = p[mode]();
    form.name.value = "";
    form.input("");
    form.button.emit("click");
    assert.match(form.error.textContent, /至少/);
    for (const raw of [
      "[Broken](https://example.com", "[Broken] (https://example.com)", "[Broken](example.com)",
      "[Broken](https://example.com))", "[Broken](https:///example.com)", "[Broken](https://bad)",
      "![Image](https://example.com)", "[Extra](https://example.com) trailing text",
      "[One](https://example.com)[Two](https://example.org)", "[One](https://example.com)\n[Two](https://example.org)",
      "[Bad](javascript:alert(1))", "ftp://example.com", "custom:example.com@other.example", "//example.com",
    ]) {
      form.input(raw);
      assert.equal(form.url.value, raw);
      form.button.emit("click");
      assert.match(form.error.textContent, /格式无效/, raw);
    }
    const multi = `${link("One", floorUrl)}\n${link("Two", "https://example.org")}`;
    assert.equal(form.url.emit("paste", { clipboardData: { getData: () => multi } }), false);
    form.input(link("Duplicate", floorUrl));
    assert.equal(form.url.value, floorUrl);
    form.button.emit("click");
    assert.match(form.error.textContent, /相同网址/);
    form.input("");
    form.name.value = "saved NOTE";
    form.button.emit("click");
    assert.match(form.error.textContent, /同名书签/);
    assert.equal(p.writes.length, 0);
  });
}

test("bookmark deduplication preserves case-sensitive paths, queries and anchors", () => {
  const p = panel([{ name: "Saved", url: "https://EXAMPLE.com/Docs?code=X#Top" }]);
  const form = p.add();
  form.name.value = "Second";
  form.input("https://example.com/Docs?code=X#Top");
  form.button.emit("click");
  assert.match(form.error.textContent, /相同网址/);
  form.input("https://example.com/docs?code=x#top");
  form.button.emit("click");
  assert.equal(p.writes.length, 1);
});

test("editing doesn't count the current bookmark as a duplicate and Escape discards its draft", () => {
  const p = panel([original]);
  let form = p.edit();
  form.input(link("Don't save", floorUrl));
  form.url.emit("keydown", { key: "Escape" });
  assert.equal(p.writes.length, 0);
  assert.equal(p.state.cardShops[0], original);
  form = p.edit();
  form.button.emit("click");
  assert.equal(p.writes.length, 1);
  assert.equal(p.state.cardShops[0].url, original.url);
});
