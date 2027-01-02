import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

const sources = ["02-utils-api", "07-post-chat"].map((file) => new vm.Script(
  readCoreModule(file), { filename: file },
));

function preview(md, window = {}) {
  const ctx = vm.createContext({ window, URL, LS: {}, state: { registry: { bubbleEnhancers: [] } },
    location: { origin: "https://www.nodeseek.com" }, md });
  for (const src of sources) src.runInContext(ctx);
  // Observe the final sanitizer boundary; Node has no native HTML DOM.
  const sanitized = [];
  ctx.sanitizeSignatureHtml = (html) => { sanitized.push(html); return html; };
  // VM timeout also interrupts a synchronous parser that stops advancing.
  const html = vm.runInContext("renderSimpleMarkdown(md)", ctx, { timeout: 1000 });
  assert.deepEqual(sanitized, [html]);
  return html;
}

test("fallback advances over inline fence-like and rule-like text", () => {
  const html = preview("开头\n```inline```\n---后面\n***正文\n___尾巴\n\n---\n\n# 结束");
  assert.equal(html, "<p>开头<br><code>inline</code><br>---后面<br>***正文<br>___尾巴</p>\n<hr>\n<h1>结束</h1>");
});

test("fallback renders adjacent aligned tables with inline Markdown", () => {
  const html = preview("前言\r\n| 左 | 中 | 右 |\r\n| :--- | :---: | ---: |\r\n| **粗体** | `a\\|b` | ~~旧~~ |\r\n> 引用 | 不属于表格");
  assert.match(html, /^<p>前言<\/p>\n<table><thead><tr><th align="left">左<\/th><th align="center">中<\/th><th align="right">右<\/th>/);
  assert.match(html, /<td align="left"><strong>粗体<\/strong><\/td><td align="center"><code>a\|b<\/code><\/td><td align="right"><del>旧<\/del><\/td>/);
  assert.match(html, /<\/table>\n<blockquote><p>引用 \| 不属于表格<\/p><\/blockquote>$/);
});

test("details renders summary, body Markdown, nested details and one-line folds", () => {
  const html = preview([
    '<details id="unsafe" onclick="drop">', '<summary id="unsafe">**外层**</summary>',
    '## 标题', '| 列 |', '| --- |', '| 值 |',
    '<details open><summary>内层</summary>', '*内容*', '</details>', '</details>',
    '<details><summary>单行</summary>**内容**</details>',
    '<details>', '未闭合也不会吞掉正文',
  ].join("\n"));
  assert.match(html, /^<details><summary><strong>外层<\/strong><\/summary><h2>标题<\/h2>\n<table>/);
  assert.match(html, /<details open><summary>内层<\/summary><p><em>内容<\/em><\/p><\/details><\/details>/);
  assert.match(html, /<details><summary>单行<\/summary><p><strong>内容<\/strong><\/p><\/details>/);
  assert.match(html, /&lt;details&gt;<br>未闭合也不会吞掉正文/);
  assert.doesNotMatch(html, /onclick|id="unsafe"/);
});

test("alerts retain rich body blocks, ordered lists and disabled task items", () => {
  const html = preview("> [!TIP]\n> **提示**\n>\n> - [X] 已完成\n> - [ ] 未完成\n> 1. 有序\n\n> 普通引用");
  assert.match(html, /^<div class="markdown-alert markdown-alert-tip"><p class="markdown-alert-title">TIP<\/p><p><strong>提示<\/strong><\/p>/);
  assert.match(html, /<ul><li><input type="checkbox" disabled checked>已完成<\/li><li><input type="checkbox" disabled>未完成<\/li><\/ul>/);
  assert.match(html, /<ol><li>有序<\/li><\/ol><\/div>\n<blockquote><p>普通引用<\/p><\/blockquote>$/);
});

test("both tabs syntaxes keep direct title/body siblings and ignore fenced markers", () => {
  const html = preview([
    ':::: tabs', '::: tab-item 一 <二>', '~~~~ansi extra', '::: tab-item 假', '::::',
    '</details>', '~~~', 'still code', '~~~~~', ':::', '::: tab-item 三',
    '<details><summary>折叠</summary>', '**正文**', '</details>', ':::', '::::',
    ':::tabs', '=== 简写', '*可用*', ':::',
  ].join("\n"));
  assert.equal((html.match(/class="nsk-magic-tab-title"/g) || []).length, 3);
  assert.match(html, /^<div class="nsk-magic-tabs"><div class="nsk-magic-tab-title">一 &lt;二&gt;<\/div><div class="nsk-magic-tab-body"><pre><code class="language-ansi">::: tab-item 假\n::::\n&lt;\/details&gt;\n~~~\nstill code<\/code><\/pre><\/div>/);
  assert.match(html, /<div class="nsk-magic-tab-title">三<\/div><div class="nsk-magic-tab-body"><details><summary>折叠<\/summary><p><strong>正文<\/strong><\/p><\/details><\/div><\/div>/);
  assert.match(html, /<div class="nsk-magic-tabs"><div class="nsk-magic-tab-title">简写<\/div><div class="nsk-magic-tab-body"><p><em>可用<\/em><\/p><\/div><\/div>$/);
});

test("fenced details and unclosed delimiters stay literal", () => {
  const html = preview("<details>\n<summary>说明</summary>\n```html\n</details>\n:::tabs\n```\n**正文**\n</details>\n:::tabs\n=== 未闭合");
  assert.match(html, /<details><summary>说明<\/summary><pre><code class="language-html">&lt;\/details&gt;\n:::tabs<\/code><\/pre>\n<p><strong>正文<\/strong><\/p><\/details>/);
  assert.match(html, /<p>:::tabs<br>=== 未闭合<\/p>$/);
});

test("fallback treats raw HTML and non-allowlisted URLs as text without rewriting code or attributes", () => {
  const html = preview([
    '<iframe src="https://example.com"></iframe>', '[链接](javascript:danger)',
    '![危险](data:text/plain,example)', '`**代码** [链接](https://example.com)`',
    '![a*&"](https://example.com/?x=1&y=2)', '[安全](https://example.com/?x=1&y=2)',
  ].join("\n"));
  assert.match(html, /&lt;iframe[^<]+&lt;\/iframe&gt;<br>链接<br>!\[危险\]\(data:text\/plain,example\)/);
  assert.match(html, /<code>\*\*代码\*\* \[链接\]\(https:\/\/example\.com\)<\/code>/);
  assert.match(html, /<img src="https:\/\/example\.com\/\?x=1&amp;y=2" alt="a\*&amp;&quot;" loading="lazy">/);
  assert.match(html, /<a href="https:\/\/example\.com\/\?x=1&amp;y=2">安全<\/a>/);
});

test("optional markdown-it is configured without raw HTML and failure falls back", () => {
  let called = false;
  const html = preview("<details>\n<summary>说明</summary>\n**正文**\n</details>", {
    markdownit(options) {
      assert.equal(options.html, false);
      called = true;
      return { render() { throw new Error("parser unavailable"); } };
    },
  });
  assert.equal(called, true);
  assert.equal(html, "<details><summary>说明</summary><p><strong>正文</strong></p></details>");
});

const fullPreviewSources = ["02-utils-api", "05-shell-composer", "07-post-chat"].map((file) => new vm.Script(
  readCoreModule(file), { filename: file },
));

function loadFullPreviewEnv(overrides = {}) {
  const textNodes = [];
  const doc = {
    body: { classList: { contains: () => true } },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => ({
      tagName: String(tag || "").toUpperCase(),
      className: "",
      src: "",
      alt: "",
      dataset: {},
      style: {},
    }),
    createDocumentFragment: () => {
      const parts = [];
      return {
        parts,
        append(...items) { parts.push(...items); },
      };
    },
    createTreeWalker: () => {
      let idx = -1;
      return {
        get currentNode() { return textNodes[idx]; },
        nextNode() {
          idx += 1;
          return idx < textNodes.length;
        },
      };
    },
  };
  const ctx = vm.createContext({
    window: {},
    URL,
    LS: {},
    ICONS: {},
    CHANNELS: [],
    RIGHT_TABS: [],
    STICKER_GROUPS: [{ id: "ac", label: "AC娘", files: ["01.png"] }],
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    document: doc,
    state: {
      registry: { bubbleEnhancers: [], userActions: [], navItems: [], hubTabs: [], themes: [] },
      customStickers: [],
    },
    ...overrides,
  });
  for (const src of fullPreviewSources) src.runInContext(ctx);
  return { ctx, textNodes };
}

test(":::details syntax supports custom title, default title, nesting, and fenced code protection", () => {
  const custom = preview(":::details 展开配置\n**内容**\n:::");
  assert.equal(custom, "<details><summary>展开配置</summary><p><strong>内容</strong></p></details>");

  const def = preview(":::details\n内容\n:::");
  assert.equal(def, "<details><summary>点击展开</summary><p>内容</p></details>");

  const nested = preview(":::details 外层\n:::details 内层\n*里面*\n:::\n:::");
  assert.equal(nested, "<details><summary>外层</summary><details><summary>内层</summary><p><em>里面</em></p></details></details>");

  const fenced = preview("```md\n:::details 假折叠\n内容\n:::\n```\n正文");
  assert.doesNotMatch(fenced, /<details>/);
  assert.match(fenced, /<pre><code class="language-md">:::details 假折叠\n内容\n:::<\/code><\/pre>\n<p>正文<\/p>/);
});

test("renderSimpleMarkdown routes allowVideo: true through sanitizePostHtml while keeping default signature sanitization", () => {
  const { ctx } = loadFullPreviewEnv();
  const calls = [];
  ctx.sanitizePostHtml = (html) => { calls.push(["post", html]); return html; };
  ctx.sanitizeSignatureHtml = (html) => { calls.push(["sig", html]); return html; };

  ctx.renderSimpleMarkdown("**hello**");
  ctx.renderSimpleMarkdown("**video**", { allowVideo: true });

  assert.deepEqual(calls, [
    ["sig", "<p><strong>hello</strong></p>"],
    ["post", "<p><strong>video</strong></p>"],
  ]);
});

test("renderUnifiedPreview passes allowVideo: true, safely uses getEffectiveStickerGroups, and runs preview-enabled enhancers", () => {
  const { ctx, textNodes } = loadFullPreviewEnv();
  ctx.state.customStickers = [
    { id: "my", label: "我的", items: [{ name: "hi", url: "https://example.com/hi.png" }] },
  ];
  const origRenderSimple = ctx.renderSimpleMarkdown;
  const origGetGroups = ctx.getEffectiveStickerGroups;
  const renderCalls = [];
  let getGroupsCalls = 0;
  const enhancerCtxCalls = [];

  ctx.renderSimpleMarkdown = (md, opts) => {
    renderCalls.push(opts ? { ...opts } : opts);
    return origRenderSimple(md, opts);
  };
  ctx.sanitizePostHtml = (html) => html;
  ctx.sanitizeSignatureHtml = (html) => html;
  ctx.getEffectiveStickerGroups = () => {
    getGroupsCalls += 1;
    return origGetGroups();
  };
  ctx.runBubbleEnhancers = (hostEl, enhCtx) => {
    enhancerCtxCalls.push(enhCtx ? { ...enhCtx } : enhCtx);
  };

  let replaced = null;
  textNodes.push({
    nodeValue: "hi :ac01: :my01:",
    parentElement: { closest: () => null },
    replaceWith(frag) { replaced = frag; },
  });
  const host = { innerHTML: "" };
  ctx.renderUnifiedPreview(host, "hi :ac01: :my01:");

  assert.deepEqual(renderCalls, [{ allowVideo: true }]);
  assert.ok(getGroupsCalls >= 1, "expected renderUnifiedPreview to call getEffectiveStickerGroups()");
  assert.ok(replaced && replaced.parts.some((p) => p && p.tagName === "IMG" && p.src === "/static/image/sticker/ac/01.png"));
  assert.deepEqual(enhancerCtxCalls, [{ preview: true }]);

  const byId = Object.fromEntries(ctx.state.registry.bubbleEnhancers.map((e) => [e.id, e]));
  for (const [id, priority] of [
    ["cf-email", 5],
    ["markdown-alerts", 15],
    ["floor-ref", 20],
    ["magic-tabs", 30],
    ["ansi-blocks", 35],
    ["tables", 38],
    ["code-blocks", 40],
    ["videos", 45],
    ["images", 50],
  ]) {
    assert.ok(byId[id], `missing enhancer ${id}`);
    assert.equal(byId[id].priority, priority);
    assert.equal(byId[id].preview, true, `expected ${id} to have preview: true`);
  }
  assert.ok(byId.nsapp);
  assert.notEqual(byId.nsapp.preview, true, "nsapp must NOT enable preview: true");

  // Case-insensitive custom sticker group ID match (e.g. group.id = "MY" with :my01:)
  let upperReplaced = null;
  ctx.getEffectiveStickerGroups = () => [{ id: "MY", files: ["01.png"] }];
  textNodes.length = 0;
  textNodes.push({
    nodeValue: "hi :MY01:",
    parentElement: { closest: () => null },
    replaceWith(frag) { upperReplaced = frag; },
  });
  ctx.renderUnifiedPreview(host, "hi :MY01:");
  assert.ok(upperReplaced && upperReplaced.parts.some((p) => p && p.tagName === "IMG" && p.src === "/static/image/sticker/MY/01.png"));
});

test("03-styles.js aligns .nsc-u-preview rules with bubbles and isolates ANSI dark blocks", () => {
  const styles = readCoreModule("03-styles");
  assert.ok(/\.nsc-u-preview pre:not\(\.nsc-ansi-pre\)/.test(styles), "expected .nsc-u-preview pre:not(.nsc-ansi-pre)");
  assert.ok(/\.nsc-u-preview pre\.nsc-ansi-pre\b/.test(styles), "expected .nsc-u-preview pre.nsc-ansi-pre");
  assert.ok(/\.nsc-u-preview pre\.nsc-ansi-pre code\b/.test(styles), "expected .nsc-u-preview pre.nsc-ansi-pre code");
  assert.ok(/\.nsc-u-preview pre\.has-copy-btn\b/.test(styles), "expected .nsc-u-preview pre.has-copy-btn");
  assert.ok(/\.nsc-u-preview pre:hover \.nsc-copy-code-btn\b/.test(styles), "expected .nsc-u-preview pre:hover .nsc-copy-code-btn");
  assert.ok(/\.nsc-u-preview \.nsk-magic-tab-body\b/.test(styles), "expected .nsc-u-preview .nsk-magic-tab-body");
  assert.ok(/\.nsc-u-preview \.nsc-table-wrap\b/.test(styles), "expected .nsc-u-preview .nsc-table-wrap");
  assert.ok(/\.nsc-u-preview h1,\s*\.nsc-u-preview h2,\s*\.nsc-u-preview h3\s*\{\s*color:/.test(styles), "expected .nsc-u-preview h1/h2/h3 color rule");
  assert.ok(/\.nsc-u-preview ul ul\s*\{\s*list-style-type:\s*circle\s*!important;\s*\}/.test(styles), "expected nested ul rule for .nsc-u-preview");
  assert.ok(/nsc-theme-dusk[\s\S]{0,200}\.nsc-u-preview code:not\(pre code\)/.test(styles), "expected dusk inline code rule for .nsc-u-preview");
  assert.ok(!/\.nsc-u-preview pre \{\s*padding:\s*7px 9px;/.test(styles), "unscoped .nsc-u-preview pre rule must be scoped to :not(.nsc-ansi-pre)");
  assert.ok(!/body\.dark-layout \.nsc-u-preview pre \{\s*background:\s*rgba\(0,0,0,0\.34\);/.test(styles), "dark-layout .nsc-u-preview pre rule must be scoped to :not(.nsc-ansi-pre)");
  assert.ok(/\.markHtml-wrapper\s*>\s*\.nsc-u-preview\.nsc-native-preview\s*\{[^}]*display:\s*block;[^}]*height:\s*auto;/.test(styles), "native editor preview must override .nsc-u-preview display:none and fixed 132px height");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\) \.markHtml-wrapper:not\(\[style\*="display: none"\]\)/.test(styles), "dock native preview wrapper needs default-mode sizing");
  assert.ok(/\.nsc-composer-dock :is\(\.nsc-composer-box,\s*\.md-editor\):not\(\.fullscreen\):not\(\.is-fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\):not\(\[hidden\]\):not\(\.is-nsc-hidden\):not\(\[style\*="display: none"\]\)\s*\{[^}]*height:\s*auto\s*!important;[^}]*display:\s*block\s*!important;/.test(styles), "dock editor must reset height/display when switching back to default without overriding hidden editors");
  assert.ok(/\.nsc-newpost-modal:not\(\[data-nsc-screen\]\)\s*\.nsc-newpost-body/.test(styles), "newpost modal must restore default body/editor flex sizing when switching back to default");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\) #editor-body[^}]*\{[^}]*height:\s*auto\s*!important;[^}]*flex:\s*0 0 auto\s*!important;[^}]*display:\s*block\s*!important;/.test(styles), "dock default mode must override native #editor-body.fullscreen-editor 100vh height");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\) \.content-area[^}]*\{[^}]*flex:\s*0 0 auto\s*!important;[^}]*height:\s*auto\s*!important;/.test(styles), "dock default mode must reset .content-area flex: 1 1 0% sizing");
  assert.ok(/\.nsc-composer-dock \.md-editor\.fullscreen \.split-view-container[^}]*\{[^}]*flex-direction:\s*row\s*!important;/.test(styles), "medium/wide split-view-container must keep flex-direction: row over .content-area column rule");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\) \.split-view-container\s*\{[^}]*display:\s*flex\s*!important;[^}]*flex-direction:\s*row\s*!important;/.test(styles), "default split-view-container must enforce flex-direction: row");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\) #cm-editor-wrapper:not\(\[style\*="display: none"\]\)\s*\{[^}]*overflow:\s*hidden\s*!important;/.test(styles), "default split cm-editor-wrapper must clip long lines to 50% column width");
  assert.doesNotMatch(styles, /#nsc-composer-dock\[data-nsc-csize="(?:xs|sm|lg|xl)"\][^}]*\.nsc-u-preview(?!:not\(\.nsc-native-preview\))/, "csize rules must not clamp .nsc-native-preview height directly");
});

test("setNativeEditorValue clears CodeMirror history on resetHistory and syncComposerMode resets unified undo stack", () => {
  const { ctx } = loadFullPreviewEnv();
  let clearCalls = 0;
  const cm = {
    val: "old draft",
    setValue(v) { this.val = v; },
    getValue() { return this.val; },
    clearHistory() { clearCalls++; },
    refresh() {},
  };
  const editor = {
    closest: () => null,
    querySelector: (sel) => (sel === ".CodeMirror" ? { CodeMirror: cm } : null),
  };
  ctx.setNativeEditorValue(editor, "non-empty draft A");
  assert.equal(clearCalls, 0);
  ctx.setNativeEditorValue(editor, "non-empty draft B", { resetHistory: true });
  assert.equal(cm.val, "non-empty draft B");
  assert.equal(clearCalls, 1);

  // Unified composer _setValue(_, true) resets undo/redo and toolbar mutation calls pushSnap before mutating
  const shellSrc = readCoreModule("05-shell-composer");
  assert.match(shellSrc, /if \(npSubmit\.disabled\) return;/);
  assert.match(shellSrc, /unified\._setValue\(nextDraft,\s*true\)/);
  assert.match(shellSrc, /npUni\._setValue\(npDraft,\s*true\)/);
  assert.match(shellSrc, /bindMarkdownToolbar\(toolbarEl,\s*ta,\s*\{\s*onBeforeMutate:\s*\(\)\s*=>\s*pushSnap\(ta\.value\)\s*\}\)/);
});

test("buildShellIfNeeded stacked Escape closes only one topmost layer per press and search bar Escape/clear behave cleanly", async () => {
  const created = [];
  const docListeners = new Map();
  const byId = new Map();
  function makeNode(tag = "div", id = "") {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      value: "",
      textContent: "",
      disabled: false,
      style: {},
      dataset: {},
      children: [],
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      setAttribute() {},
      removeAttribute() {},
      focus() { el.focused = true; },
      appendChild(c) { el.children.push(c); return c; },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      fire(ev, event = {}) {
        for (const fn of listeners.get(ev) || []) fn(event);
      },
      closest: () => null,
      getBoundingClientRect: () => ({ width: 0, height: 0, left: 0, top: 0, bottom: 0 }),
      querySelector(sel) {
        if (sel === "#nsc-np-unified-ta") return npHost.children[0] || null;
        if (sel.startsWith("#")) return byId.get(sel.slice(1)) || null;
        if (sel === "span" || sel === ".nsc-newpost-modal" || sel === ".nsc-chat-title") return makeNode("span");
        return null;
      },
      querySelectorAll: () => [],
    };
    if (id) byId.set(id, el);
    created.push(el);
    return el;
  }

  const searchInput = makeNode("input", "nsc-feed-search");
  const searchClear = makeNode("button", "nsc-feed-search-clear");
  const searchHistBar = makeNode("div", "nsc-search-history-bar");
  const npSubmit = makeNode("button", "nsc-np-submit");
  const npTitle = makeNode("input", "nsc-np-title");
  const npCat = makeNode("select", "nsc-np-cat");
  npCat.value = "daily";
  const npHost = makeNode("div", "nsc-np-editor-host");
  npHost.appendChild(Object.assign(makeNode("textarea", "nsc-np-unified-ta"), { value: "hello" }));
  const npStatus = makeNode("span", "nsc-np-status");

  const doc = {
    cookie: "",
    body: Object.assign(makeNode("body"), { insertBefore() {}, appendChild(n) { if (n.id) byId.set(n.id, n); } }),
    documentElement: { dataset: {} },
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => makeNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
  };
  doc.body.classList.add("nsc-app-active");

  const fetchCalls = [];
  const appliedQueries = [];
  const { ctx } = loadFullPreviewEnv({
    PANE_SKIN_SPECS: [],
    document: doc,
    window: { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {} },
    fetch: (url, opts) => {
      fetchCalls.push({ url, opts });
      return new Promise(() => {});
    },
    getNodeSeekPostHeaders: () => ({}),
    initNodeImageUi() {},
    bindMobileShell() {},
    renderRightTabs() {},
    renderLeftNav() {},
    applyComposerPrefsToDom() {},
    applyPaneSkinsToDom() {},
    applyChatPrefsToDom() {},
    renderUpdateButton() {},
    syncPluginAvailabilityToUi() {},
    applyListSearchInput: (q) => appliedQueries.push(q),
    getActiveComposerContextKey: () => "",
    saveJson() {},
    setTimeout,
    clearTimeout,
    NodeImage: { syncDots() {} },
  });
  ctx.applyPaneSkinsToDom = () => {};
  ctx.applyChatPrefsToDom = () => {};
  ctx.syncUiPresetsToDom = () => {};
  ctx.renderUpdateButton = () => {};
  ctx.syncPluginAvailabilityToUi = () => {};
  ctx.renderRightTabs = () => {};
  ctx.renderLeftNav = () => {};
  ctx.bindMobileShell = () => {};
  ctx.initNodeImageUi = () => {};
  ctx.applyListSearchInput = (q) => appliedQueries.push(q);
  ctx.getActiveComposerContextKey = () => "";
  ctx.saveJson = () => {};

  // Override shell querySelector for wired controls before calling buildShellIfNeeded
  const origCreateElement = doc.createElement;
  doc.createElement = (tag) => {
    const n = origCreateElement(tag);
    n.querySelector = (sel) => {
      if (sel === "#nsc-feed-search") return searchInput;
      if (sel === "#nsc-feed-search-clear") return searchClear;
      if (sel === "#nsc-np-submit") return npSubmit;
      if (sel === "#nsc-np-title") return npTitle;
      if (sel === "#nsc-np-cat") return npCat;
      if (sel === "#nsc-np-editor-host") return npHost;
      if (sel === "#nsc-np-status") return npStatus;
      if (sel.startsWith("#")) return byId.get(sel.slice(1)) || makeNode("div", sel.slice(1));
      return makeNode("div");
    };
    return n;
  };

  ctx.buildShellIfNeeded();

  // 1. submitNewPost double-submit guard
  npTitle.value = "Valid Title";
  npHost.querySelector("#nsc-np-unified-ta").value = "Valid Content";
  npSubmit.fire("click");
  npSubmit.fire("click");
  assert.equal(fetchCalls.length, 1, "fast double submitNewPost must fire only one POST");
  assert.equal(npSubmit.disabled, true);

  // 2. Stacked Escape closes only one topmost layer per press
  const lb = byId.get("nsc-lightbox");
  const jump = byId.get("nsc-jump-backdrop");
  const npBd = byId.get("nsc-newpost-backdrop");
  const profBd = byId.get("nsc-profile-backdrop");
  lb.classList.add("is-open");
  jump.classList.add("is-open");
  npBd.classList.add("is-open");
  profBd.classList.add("is-open");

  const fireEsc = () => {
    const ev = { key: "Escape", defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const fn of docListeners.get("keydown") || []) fn(ev);
  };
  fireEsc();
  assert.equal(lb.classList.contains("is-open"), false);
  assert.equal(jump.classList.contains("is-open"), true);
  assert.equal(npBd.classList.contains("is-open"), true);
  assert.equal(profBd.classList.contains("is-open"), true);

  fireEsc();
  assert.equal(jump.classList.contains("is-open"), false);
  assert.equal(npBd.classList.contains("is-open"), true);

  fireEsc();
  assert.equal(npBd.classList.contains("is-open"), false);
  assert.equal(profBd.classList.contains("is-open"), true);

  fireEsc();
  assert.equal(profBd.classList.contains("is-open"), false);

  // 3. Search bar Escape clears and exits when history is closed, and clear sets suppressFocusOpen
  searchInput.value = "vps";
  searchClear.classList.add("is-visible");
  searchInput.fire("keydown", { key: "Escape", isComposing: false, preventDefault() {}, stopPropagation() {} });
  assert.equal(searchInput.value, "");
  assert.equal(searchClear.classList.contains("is-visible"), false);
  assert.deepEqual(appliedQueries, [""]);

  searchInput.value = "test";
  searchClear.fire("click");
  assert.equal(searchHistBar.dataset.suppressFocusOpen, "1");
  assert.equal(searchInput.focused, true);
});

test("enhanceNativeEditor tracks independent bind flags for deferred Vue mount and preserves screen mode on failed submit", async () => {
  const observers = [];
  const docListeners = new Map();
  class FakeMutationObserver {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe() {}
    disconnect() {}
  }
  const { ctx } = loadFullPreviewEnv({
    MutationObserver: FakeMutationObserver,
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame() {},
    NodeImage: { bindPasteAndDrop() {}, syncDots() {} },
    document: {
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      addEventListener: (ev, fn) => docListeners.set(ev, fn),
      removeEventListener: () => {},
      createElement: () => ({
        className: "", title: "", innerHTML: "", style: {}, dataset: {},
        addEventListener() {}, appendChild() {}, querySelectorAll: () => [], remove() {},
      }),
    },
  });
  ctx.renderUnifiedPreview = () => {};

  // Deferred mount: first call has no .CodeMirror or .markHtml-wrapper -> nscEnhanced must NOT be set
  let hasCm = false;
  let hasPreview = false;
  const cm = {
    getValue: () => "hi",
    on() {},
    off() {},
  };
  const editor = {
    isConnected: true,
    dataset: {},
    style: {},
    classList: { remove() {} },
    closest: () => null,
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll: () => [],
    querySelector: (sel) => {
      if (sel === ".CodeMirror") return hasCm ? { CodeMirror: cm } : null;
      if (sel === ".markHtml-wrapper") return hasPreview ? { style: {}, appendChild() {} } : null;
      if (sel === ".exp-container") return { className: "", classList: { contains: () => false }, addEventListener() {}, removeEventListener() {} };
      if (sel === "button.submit.btn") return { addEventListener() {}, removeEventListener() {} };
      return null;
    },
  };

  ctx.enhanceNativeEditor(editor);
  assert.equal(editor.dataset.nscExpBound, "1");
  assert.equal(editor.dataset.nscCmBound, undefined);
  assert.equal(editor.dataset.nscPreviewBound, undefined);
  assert.equal(editor.dataset.nscEnhanced, undefined);

  // Late Vue mount of CodeMirror & preview attaches cleanly on re-entry
  hasCm = true;
  hasPreview = true;
  ctx.enhanceNativeEditor(editor);
  assert.equal(editor.dataset.nscCmBound, "1");
  assert.equal(editor.dataset.nscPreviewBound, "1");
  assert.equal(editor.dataset.nscEnhanced, "1");

  // Unified composer keeps screen mode and preview/split mode if submission fails or is empty
  const shellSrc = readCoreModule("05-shell-composer");
  const doSubmitMatch = shellSrc.match(/const doSubmit = \(\) => \{[\s\S]*?\n    \};/)?.[0] || "";
  assert.ok(doSubmitMatch, "expected doSubmit in buildUnifiedComposer");
  assert.ok(
    doSubmitMatch.indexOf("clearFn:") < doSubmitMatch.indexOf('applyUnifiedScreenMode("default")'),
    "applyUnifiedScreenMode('default') must run inside clearFn after validation and POST success"
  );
  assert.match(shellSrc, /if \(state\.activePmPeer\) \{[\s\S]*const authSeq = _composerAuthSeq;[\s\S]*sameAccount\(\)/);
});

test("CodeMirror gutter-drift detection, settle healing, IME composition guard, ResizeObserver and cleanup", () => {
  const timers = [];
  let timerSeq = 1;
  const cancelledTimers = new Set();
  const observedMutations = [];
  const resizeObservers = [];
  const rafQueue = [];
  let rafSeq = 1;
  const cancelledRafs = new Set();

  class FakeMutationObserver {
    constructor(cb) { this.cb = cb; this.disconnected = false; }
    observe(target, opts) { observedMutations.push({ target, opts }); }
    disconnect() { this.disconnected = true; }
  }
  class FakeResizeObserver {
    constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; resizeObservers.push(this); }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  }

  const { ctx } = loadFullPreviewEnv({
    MutationObserver: FakeMutationObserver,
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: (fn) => { const id = rafSeq++; rafQueue.push({ id, fn }); return id; },
    cancelAnimationFrame: (id) => { cancelledRafs.add(id); },
    setTimeout: (fn, delay) => { const id = timerSeq++; timers.push({ id, fn, delay }); return id; },
    clearTimeout: (id) => { cancelledTimers.add(id); },
    NodeImage: { bindPasteAndDrop() {}, syncDots() {} },
    document: {
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      addEventListener() {},
      removeEventListener() {},
      createElement: () => ({
        className: "", title: "", innerHTML: "", style: {}, dataset: {},
        addEventListener() {}, appendChild() {}, querySelectorAll: () => [], remove() {},
      }),
    },
  });
  ctx.renderUnifiedPreview = () => {};

  const flushRafs = () => {
    while (rafQueue.length > 0) {
      const item = rafQueue.shift();
      if (!cancelledRafs.has(item.id)) item.fn();
    }
  };
  const flushTimers = () => {
    const batch = timers.splice(0, timers.length);
    for (const t of batch) {
      if (!cancelledTimers.has(t.id)) t.fn();
    }
  };

  let refreshCalls = 0;
  let getValueCalls = 0;
  const cmHandlers = new Map();
  const cm = {
    refresh() {
      refreshCalls += 1;
      gutters.style.left = "0px";
      gutterWrapper.style.left = "-30px";
      gutters.getBoundingClientRect = () => ({ left: 616, width: 30 });
    },
    getValue() { getValueCalls += 1; return "hello"; },
    on(ev, fn) { cmHandlers.set(ev, fn); },
    off(ev) { cmHandlers.delete(ev); },
  };

  const gutters = { offsetWidth: 30, style: { left: "30px" }, getBoundingClientRect: () => ({ left: 646, width: 30 }) };
  const gutterWrapper = { style: { left: "0px" } };
  const scroller = { scrollLeft: 0 };
  const cmEl = {
    CodeMirror: cm,
    offsetWidth: 848,
    getBoundingClientRect: () => ({ left: 616, width: 848 }),
    querySelector: (sel) => {
      if (sel === ".CodeMirror-gutters") return gutters;
      if (sel === ".CodeMirror-gutter-wrapper") return gutterWrapper;
      if (sel === ".CodeMirror-scroll") return scroller;
      if (sel === ".CodeMirror-composing") return null;
      return null;
    },
  };
  const cmWrap = { id: "cm-editor-wrapper", offsetWidth: 848, offsetHeight: 56, style: {} };
  const cmHost = { id: "code-mirror-editor", style: {} };
  const nativePreview = { style: { display: "none" }, appendChild() {} };
  const editorListeners = new Map();
  const dock = {
    classList: { contains: (c) => c === "is-compact" && dockCompact, toggle() {}, remove() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    dataset: {},
  };
  let dockCompact = false;
  const editor = {
    isConnected: true,
    dataset: {},
    style: {},
    classList: { remove() {} },
    closest: (sel) => (sel === "#nsc-composer-dock" ? dock : null),
    addEventListener: (ev, fn) => editorListeners.set(ev, fn),
    removeEventListener: (ev) => editorListeners.delete(ev),
    querySelectorAll: () => [],
    querySelector: (sel) => {
      if (sel === ".CodeMirror") return cmEl;
      if (sel === "#cm-editor-wrapper") return cmWrap;
      if (sel === "#code-mirror-editor") return cmHost;
      if (sel === ".markHtml-wrapper") return nativePreview;
      if (sel === ".exp-container") return { className: "", classList: { contains: () => false }, addEventListener() {}, removeEventListener() {} };
      if (sel === "button.submit.btn") return { addEventListener() {}, removeEventListener() {} };
      return null;
    },
  };

  // 1) Gutter drift detection accurately flags +30px shift and ignores aligned or scrolled states
  assert.equal(ctx.hasNativeCodeMirrorGutterDrift(editor), true);
  scroller.scrollLeft = 24;
  assert.equal(ctx.hasNativeCodeMirrorGutterDrift(editor), false);
  scroller.scrollLeft = 0;
  gutters.style.left = "0px";
  gutterWrapper.style.left = "-30px";
  gutters.getBoundingClientRect = () => ({ left: 616, width: 30 });
  assert.equal(ctx.hasNativeCodeMirrorGutterDrift(editor), false);
  // Wrapper-only drift is also detected
  gutterWrapper.style.left = "0px";
  assert.equal(ctx.hasNativeCodeMirrorGutterDrift(editor), true);
  gutterWrapper.style.left = "-30px";

  // 2) enhanceNativeEditor observes #cm-editor-wrapper & #code-mirror-editor with childList only (no subtree),
  //    binds IME composition listeners and ResizeObserver, and triggers initial settle refresh
  ctx.enhanceNativeEditor(editor);
  assert.ok(observedMutations.some((o) => o.target === cmWrap && o.opts.childList === true && !o.opts.subtree));
  assert.ok(observedMutations.some((o) => o.target === cmHost && o.opts.childList === true && !o.opts.subtree));
  assert.equal(resizeObservers.length, 1);
  assert.equal(resizeObservers[0].targets[0], cmWrap);
  flushRafs();
  assert.equal(refreshCalls, 1);

  // Settle timers do NOT call redundant cm.refresh when gutters are aligned
  flushTimers();
  assert.equal(refreshCalls, 1);

  // If gutter drift reappears during settle, settle heals it
  ctx.refreshNativeCodeMirrorLayout(editor, { settle: true, onlyIfDrift: true });
  flushRafs();
  assert.equal(refreshCalls, 1);
  gutters.style.left = "30px";
  flushTimers();
  assert.equal(refreshCalls, 2);
  gutters.style.left = "0px";

  // 3) Active IME composition defers cm.refresh() until compositionend
  editorListeners.get("compositionstart")?.();
  assert.equal(editor._nscComposing, true);
  ctx.refreshNativeCodeMirrorLayout(editor, { skipHeightReset: true });
  flushRafs();
  assert.equal(refreshCalls, 2, "must not call cm.refresh() mid-composition");
  assert.equal(editor._nscCmRefreshPending, true);
  editorListeners.get("compositionend")?.();
  flushRafs();
  assert.equal(editor._nscComposing, false);
  assert.equal(refreshCalls, 3, "deferred refresh must flush on compositionend");

  // 4) Hot-path typing in write-only expanded mode skips hidden preview rAF and getValue()
  const prevRafCount = rafQueue.length;
  cmHandlers.get("focus")?.();
  getValueCalls = 0;
  cmHandlers.get("change")?.();
  assert.equal(rafQueue.length, prevRafCount, "hidden preview must not queue rAF per keystroke");
  assert.equal(getValueCalls, 0, "expanded engaged composer must not call cm.getValue() per keystroke");

  // 5) cleanupNativeEditor disconnects ResizeObserver, cancels timers, and resets IME flags
  ctx.refreshNativeCodeMirrorLayout(editor, { settle: true });
  ctx.cleanupNativeEditor(editor);
  assert.equal(resizeObservers[0].disconnected, true);
  assert.equal(editor._nscResizeObs, null);
  assert.equal(editor.dataset.nscImeBound, undefined);
  assert.equal(editor._nscComposing, false);
  assert.equal(editor._nscCmRefreshPending, false);
  const beforeFlush = refreshCalls;
  flushRafs();
  flushTimers();
  assert.equal(refreshCalls, beforeFlush, "cancelled timers/rAF must not fire after cleanup");
});

test("CSS avoids 0.01ms reduced-motion transitions on CodeMirror and keeps integer line-height without chat backdrop-filter", () => {
  const stylesSrc = readCoreModule("03-styles");
  assert.doesNotMatch(
    stylesSrc,
    /transition-duration:\s*0\.01ms|animation-duration:\s*0\.01ms/,
    "0.01ms duration activates transition-property:all on CodeMirror internals and breaks gutter & IME geometry"
  );
  assert.match(
    stylesSrc,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*animation:\s*none\s*!important;[\s\S]*transition:\s*none\s*!important;/
  );
  assert.match(
    stylesSrc,
    /\.nsc-composer-dock\s+\.md-editor:not\(\.fullscreen\)\s+\.CodeMirror\s*\{[\s\S]*line-height:\s*20px\s*!important;/
  );
  assert.match(
    stylesSrc,
    /\.nsc-composer-dock\s+\.CodeMirror\s+textarea[\s\S]*overflow:\s*hidden\s*!important;/
  );
  const paneChatRule = stylesSrc.match(/\.nsc-pane-chat\s*\{[^}]*\}/)?.[0] || "";
  assert.ok(paneChatRule, "expected .nsc-pane-chat CSS block");
  assert.doesNotMatch(paneChatRule, /backdrop-filter:/);
});

test("STICKER_GROUPS places 大黄鸡 right after 小黄鸡 with 172 valid stickers, injects into native editor, and keeps bubble/gallery sizing inline", () => {
  const cfgSrc = readCoreModule("01-config-icons");
  const groupsMatch = cfgSrc.match(/const STICKER_GROUPS = \[\s*[\s\S]*?\n  \];/);
  assert.ok(groupsMatch, "expected STICKER_GROUPS in 01-config-icons.js");
  const realGroups = vm.runInNewContext(`(() => { ${groupsMatch[0]} return STICKER_GROUPS; })()`);

  const { ctx } = loadFullPreviewEnv({
    STICKER_GROUPS: realGroups,
    document: {
      body: { classList: { contains: () => true } },
      getElementById: () => null,
      addEventListener() {},
      removeEventListener() {},
      createElement: (tag) => ({
        tagName: String(tag || "div").toUpperCase(),
        className: "",
        title: "",
        innerHTML: "",
        textContent: "",
        style: {},
        dataset: {},
        attributes: {},
        children: [],
        listeners: new Map(),
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return this.attributes[k] ?? null; },
        addEventListener(ev, fn) {
          if (!this.listeners.has(ev)) this.listeners.set(ev, []);
          this.listeners.get(ev).push(fn);
        },
        removeEventListener(ev, fn) {
          const list = this.listeners.get(ev);
          if (list) this.listeners.set(ev, list.filter((f) => f !== fn));
        },
        appendChild(node) {
          node.parentNode = this;
          this.children.push(node);
          return node;
        },
        insertBefore(node, ref) {
          node.parentNode = this;
          const curIdx = this.children.indexOf(node);
          if (curIdx >= 0) this.children.splice(curIdx, 1);
          const idx = ref ? this.children.indexOf(ref) : -1;
          if (idx >= 0) this.children.splice(idx, 0, node);
          else this.children.push(node);
          return node;
        },
        remove() {
          if (this.parentNode && Array.isArray(this.parentNode.children)) {
            this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
          }
          this.parentNode = null;
        },
        querySelectorAll() { return []; },
        querySelector() { return null; },
        classList: {
          add(...cls) {
            const set = new Set(this._cls || []);
            cls.forEach((c) => set.add(c));
            this._cls = [...set];
          },
          remove(...cls) {
            const rm = new Set(cls);
            this._cls = (this._cls || []).filter((c) => !rm.has(c));
          },
          contains(c) { return (this._cls || []).includes(c); },
        },
      }),
    },
  });

  // 1) STICKER_GROUPS order & 99 valid unique BigYellowChicken stickers right after xhj
  const groups = ctx.getEffectiveStickerGroups();
  const labels = groups.map((g) => g.label);
  const xhjIdx = labels.indexOf("小黄鸡");
  const dhjIdx = labels.indexOf("大黄鸡");
  const emojiIdx = labels.indexOf("Fluent");
  assert.ok(xhjIdx >= 0 && dhjIdx === xhjIdx + 1 && emojiIdx === dhjIdx + 1);
  const dhj = groups[dhjIdx];
  assert.equal(dhj.id, "dhj");
  assert.equal(dhj.items.length, 172);
  assert.equal(new Set(dhj.items.map((x) => x.url)).size, 172);
  for (const it of dhj.items) {
    assert.match(it.url, /^https:\/\/img\.170705\.xyz\/images\/小黄鸡\/[0-9a-f]+\.png$/);
  }
  const resolved = ctx.resolveStickerPickerItems(dhj);
  assert.equal(resolved.length, 172);
  assert.equal(resolved[0].ins, `![大黄鸡01](${encodeURI(dhj.items[0].url)})`);
  assert.equal(ctx.resolveStickerPickerItems({ id: "bad", items: [{ name: "x", url: "javascript:alert(1)" }] }).length, 0);

  // 2) syncNativeExpressionTabs inserts 大黄鸡 immediately after .sticker-group-xhj in native .expression
  const makeNode = (cls, text = "") => {
    const clsList = cls.split(/\s+/).filter(Boolean);
    return {
      className: cls,
      textContent: text,
      dataset: {},
      style: {},
      attributes: {},
      children: [],
      listeners: new Map(),
      get nextSibling() {
        const sibs = this.parentNode?.children || [];
        return sibs[sibs.indexOf(this) + 1] || null;
      },
      get nextElementSibling() { return this.nextSibling; },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(ev, fn) {
        if (!this.listeners.has(ev)) this.listeners.set(ev, []);
        this.listeners.get(ev).push(fn);
      },
      removeEventListener() {},
      closest(sel) {
        let cur = this;
        while (cur) {
          if (sel.includes(".exp-item") && String(cur.className).includes("exp-item")) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      classList: {
        add(c) { if (!clsList.includes(c)) clsList.push(c); },
        remove(c) { const i = clsList.indexOf(c); if (i >= 0) clsList.splice(i, 1); },
        contains(c) { return clsList.includes(c); },
      },
      remove() {
        if (this.parentNode && Array.isArray(this.parentNode.children)) {
          this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
        }
      },
    };
  };
  const xhjTab = makeNode("exp-item sticker-group-xhj", "小黄鸡");
  const fluentTab = makeNode("exp-item sticker-group-emoji", "Fluent");
  const appTab = makeNode("exp-item sticker-group-app", "App");
  const expr = {
    dataset: {},
    children: [],
    listeners: new Map(),
    contains(n) { return this.children.includes(n); },
    appendChild(n) { n.parentNode = this; this.children.push(n); return n; },
    insertBefore(n, ref) {
      n.parentNode = this;
      const cur = this.children.indexOf(n);
      if (cur >= 0) this.children.splice(cur, 1);
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, n);
      else this.children.push(n);
      return n;
    },
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    },
    removeEventListener() {},
    querySelector(sel) {
      if (sel === ".sticker-group-xhj") return xhjTab;
      if (sel === ".sticker-group-emoji") return fluentTab;
      if (sel === ".sticker-group-app") return appTab;
      if (sel.includes('data-nsc-sticker-group="dhj"')) {
        return this.children.find((c) => c.dataset?.nscStickerGroup === "dhj") || null;
      }
      return null;
    },
    querySelectorAll() {
      return this.children.filter((c) => String(c.className).includes("nsc-exp-item"));
    },
  };
  for (const t of [xhjTab, fluentTab, appTab]) expr.appendChild(t);

  const editor = {
    _nscCleanups: [],
    dataset: {},
    querySelector(sel) {
      if (sel.includes(".expression")) return expr;
      if (sel === ".nsc-custom-exp-container") return null;
      return null;
    },
  };
  ctx.syncNativeExpressionTabs(editor);
  assert.deepEqual(expr.children.map((c) => c.textContent), ["小黄鸡", "大黄鸡", "Fluent", "App"]);

  // 3) processBubbleImages skips 大黄鸡 inline stickers and 03-chat-editor styles handle them inline
  const makeMockImg = (attrs) => {
    const classes = new Set();
    return {
      width: 0,
      height: 0,
      getAttribute: (k) => attrs[k] || "",
      closest: () => null,
      classList: {
        add: (c) => classes.add(c),
        contains: (c) => classes.has(c),
      },
    };
  };
  const stickerImg = makeMockImg({ src: dhj.items[0].url, alt: "大黄鸡01" });
  const encodedStickerImg = makeMockImg({
    src: "https://img.170705.xyz/images/%E5%B0%8F%E9%BB%84%E9%B8%A1/277cced07e1d05765b748c6a5f5306d1f45aef78.png",
    alt: "",
  });
  const photoImg = makeMockImg({ src: "https://cdn.example.com/photo.png", alt: "photo" });
  ctx.processBubbleImages({
    childNodes: [],
    classList: { toggle() {} },
    querySelectorAll: (sel) => (sel === "img" ? [stickerImg, encodedStickerImg, photoImg] : []),
  });
  assert.equal(stickerImg.classList.contains("nsc-zoomable-img"), false);
  assert.equal(encodedStickerImg.classList.contains("nsc-zoomable-img"), false);
  assert.equal(photoImg.classList.contains("nsc-zoomable-img"), true);

  const stylesSrc = readCoreModule("03-styles");
  assert.match(stylesSrc, /\.nsc-bubble img\[alt\^="大黄鸡"\]/);
});

test("callouts/alerts render custom titles, extended types (info/danger/tip/success), foldable +/- and reading-area SSR blockquotes", () => {
  // 1) Preview markdown renders Obsidian/GitHub callouts with custom inline titles and extended types
  const md = [
    "> [!info] 核心比喻：网络世界的“交通法则”",
    "> - **频段 (2.4G / 5G)**：不同的公路",
    "",
    "> [!danger] 必须绝对避让的雷达信道 (DFS)",
    "",
    "> [!tip] 核心铁律（多 AP 时）",
    "> 保持信道错开",
    "",
    "> [!success] 安装最佳实践",
    "",
    "> [!warning]- 默认折叠提醒",
    "> 折叠内容",
    "",
    "> [!note]+ 默认展开说明",
    "> 展开内容",
  ].join("\n");
  const html = preview(md);
  assert.doesNotMatch(html, /\[!(?:info|danger|tip|success|warning|note)\]/i, "raw callout markers must not leak into rendered HTML");
  assert.match(html, /<div class="markdown-alert markdown-alert-info"><p class="markdown-alert-title">核心比喻：网络世界的“交通法则”<\/p><ul><li><strong>频段 \(2\.4G \/ 5G\)<\/strong>：不同的公路<\/li><\/ul><\/div>/);
  assert.match(html, /<div class="markdown-alert markdown-alert-danger"><p class="markdown-alert-title">必须绝对避让的雷达信道 \(DFS\)<\/p><\/div>/);
  assert.match(html, /<div class="markdown-alert markdown-alert-tip"><p class="markdown-alert-title">核心铁律（多 AP 时）<\/p><p>保持信道错开<\/p><\/div>/);
  assert.match(html, /<div class="markdown-alert markdown-alert-success"><p class="markdown-alert-title">安装最佳实践<\/p><\/div>/);
  assert.match(html, /<details class="markdown-alert markdown-alert-warning"><summary class="markdown-alert-title">默认折叠提醒<\/summary><p>折叠内容<\/p><\/details>/);
  assert.match(html, /<details class="markdown-alert markdown-alert-note" open><summary class="markdown-alert-title">默认展开说明<\/summary><p>展开内容<\/p><\/details>/);

  // 2) Reading-area bubble enhancer converts raw NodeSeek SSR blockquotes & task lists
  const makeMiniDom = () => {
    const createNode = (nodeType, tagOrText) => {
      const attrs = new Map();
      const classes = new Set();
      const node = {
        nodeType,
        tagName: nodeType === 1 ? String(tagOrText).toUpperCase() : undefined,
        nodeName: nodeType === 1 ? String(tagOrText).toUpperCase() : "#text",
        nodeValue: nodeType === 3 ? String(tagOrText) : null,
        childNodes: [],
        parentNode: null,
        dataset: {},
        style: {},
        get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; },
        get firstChild() { return this.childNodes[0] || null; },
        get nextSibling() {
          if (!this.parentNode) return null;
          const i = this.parentNode.childNodes.indexOf(this);
          return i >= 0 ? (this.parentNode.childNodes[i + 1] || null) : null;
        },
        get children() { return this.childNodes.filter((c) => c.nodeType === 1); },
        get className() { return Array.from(classes).join(" "); },
        set className(v) { classes.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); },
        classList: {
          add: (...cs) => cs.forEach((c) => classes.add(c)),
          remove: (...cs) => cs.forEach((c) => classes.delete(c)),
          contains: (c) => classes.has(c),
        },
        get textContent() {
          if (this.nodeType === 3) return this.nodeValue || "";
          return this.childNodes.map((c) => c.textContent).join("");
        },
        set textContent(v) {
          if (this.nodeType === 3) { this.nodeValue = String(v ?? ""); return; }
          this.childNodes.forEach((c) => { c.parentNode = null; });
          this.childNodes = v === "" ? [] : [createNode(3, String(v))];
          if (this.childNodes[0]) this.childNodes[0].parentNode = this;
        },
        setAttribute(k, v) {
          attrs.set(k, String(v));
          if (k === "class") this.className = String(v);
        },
        getAttribute(k) { return k === "class" ? this.className : (attrs.has(k) ? attrs.get(k) : null); },
        hasAttribute(k) { return attrs.has(k); },
        appendChild(c) {
          if (c.parentNode) c.parentNode.removeChild(c);
          c.parentNode = this;
          this.childNodes.push(c);
          return c;
        },
        insertBefore(c, ref) {
          if (c.parentNode) c.parentNode.removeChild(c);
          c.parentNode = this;
          const i = ref ? this.childNodes.indexOf(ref) : -1;
          if (i >= 0) this.childNodes.splice(i, 0, c);
          else this.childNodes.push(c);
          return c;
        },
        removeChild(c) {
          const i = this.childNodes.indexOf(c);
          if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; }
          return c;
        },
        remove() { if (this.parentNode) this.parentNode.removeChild(this); },
        replaceWith(next) {
          if (!this.parentNode) return;
          const p = this.parentNode;
          const i = p.childNodes.indexOf(this);
          if (next.parentNode) next.parentNode.removeChild(next);
          if (i >= 0) { p.childNodes[i] = next; next.parentNode = p; this.parentNode = null; }
        },
        matches(sel) {
          return String(sel || "").split(",").some((part) => {
            const s = part.trim();
            if (!s) return false;
            if (s.startsWith(".")) return classes.has(s.slice(1));
            if (s === 'input[type="checkbox"]') return this.tagName === "INPUT" && (this.type === "checkbox" || attrs.get("type") === "checkbox");
            if (s.includes(".")) {
              const [t, ...cs] = s.split(".");
              return (!t || this.tagName === t.toUpperCase()) && cs.every((c) => classes.has(c));
            }
            return this.tagName === s.toUpperCase();
          });
        },
        closest(sel) {
          let cur = this;
          while (cur) {
            if (cur.nodeType === 1 && cur.matches(sel)) return cur;
            cur = cur.parentNode;
          }
          return null;
        },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
          const out = [];
          const walk = (n) => {
            for (const c of n.childNodes) {
              if (c.nodeType === 1) {
                if (c.matches(sel)) out.push(c);
                walk(c);
              }
            }
          };
          walk(this);
          return out;
        },
      };
      return node;
    };
    return {
      createElement: (tag) => createNode(1, tag),
      createTextNode: (txt) => createNode(3, txt),
      el(tag, ...children) {
        const n = createNode(1, tag);
        for (const ch of children) {
          n.appendChild(typeof ch === "string" ? createNode(3, ch) : ch);
        }
        return n;
      },
    };
  };

  const dom = makeMiniDom();
  const { ctx } = loadFullPreviewEnv({
    ICONS: { note: "<svg/>", tip: "<svg/>", expose: "<svg/>", check: "<svg/>", quote: "<svg/>", info: "<svg/>" },
    document: {
      body: { classList: { contains: () => true } },
      createElement: dom.createElement,
      createTextNode: dom.createTextNode,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
  });

  const enhancer = ctx.state.registry.bubbleEnhancers.find((e) => e.id === "markdown-alerts");
  assert.ok(enhancer, "expected markdown-alerts enhancer registered in bubbleEnhancers");
  assert.equal(enhancer.priority, 15);
  assert.equal(enhancer.preview, true);

  // Build reading-area bubble containing raw SSR blockquotes matching the 4 user screenshots + normal quote + code quote
  const bubble = dom.el("div",
    dom.el("blockquote",
      dom.el("p", "[!info] 核心比喻：网络世界的“交通法则”"),
      dom.el("ul", dom.el("li", "[ ] 频段"), dom.el("li", "[x] 信道")),
    ),
    dom.el("blockquote",
      dom.el("p", "[!danger] 必须绝对避让的雷达信道 (DFS)", dom.el("br"), "详情说明"),
    ),
    dom.el("blockquote",
      dom.el("p", dom.el("strong", "[!tip]"), " 核心铁律（多 AP 时）"),
    ),
    dom.el("blockquote",
      dom.el("p", "[!success] 安装最佳实践"),
    ),
    dom.el("blockquote",
      dom.el("p", "[!note]\n换行正文测试"),
    ),
    dom.el("blockquote",
      dom.el("p", "普通引用内容"),
    ),
    dom.el("blockquote",
      dom.el("p", dom.el("code", "[!info]")),
    ),
  );

  enhancer.run(bubble);
  const alerts = bubble.querySelectorAll(".markdown-alert");
  assert.equal(alerts.length, 5, "all 5 callout blockquotes in reading area must be transformed");
  assert.equal(alerts[0].classList.contains("markdown-alert-info"), true);
  assert.equal(alerts[0].querySelector(".markdown-alert-title").textContent.trim(), "核心比喻：网络世界的“交通法则”");
  assert.ok(alerts[0].querySelector(".nsc-alert-icon"), "alert title should include icon");
  assert.equal(alerts[0].querySelectorAll('input[type="checkbox"]').length, 2, "task list items must render checkboxes");
  assert.equal(alerts[1].classList.contains("markdown-alert-danger"), true);
  assert.equal(alerts[1].querySelector(".markdown-alert-title").textContent.trim(), "必须绝对避让的雷达信道 (DFS)");
  assert.equal(alerts[1].querySelectorAll("p")[1].textContent.trim(), "详情说明");
  assert.equal(alerts[2].classList.contains("markdown-alert-tip"), true);
  assert.equal(alerts[2].querySelector(".markdown-alert-title").textContent.trim(), "核心铁律（多 AP 时）");
  assert.equal(alerts[3].classList.contains("markdown-alert-success"), true);
  assert.equal(alerts[3].querySelector(".markdown-alert-title").textContent.trim(), "安装最佳实践");
  assert.equal(alerts[4].classList.contains("markdown-alert-note"), true);
  assert.equal(alerts[4].querySelector(".markdown-alert-title").textContent.trim(), "NOTE");
  assert.equal(alerts[4].querySelectorAll("p")[1].textContent.trim(), "换行正文测试");

  // Normal quote and inline code quote stay untouched as <blockquote>
  const remainingBqs = bubble.querySelectorAll("blockquote");
  assert.equal(remainingBqs.length, 2);
  assert.equal(remainingBqs[0].textContent.trim(), "普通引用内容");
  assert.equal(remainingBqs[1].textContent.trim(), "[!info]");

  // Reading-area createMessageNode / createThreadItemNode must run bubble enhancers BEFORE bindCollapsibleBlockquotes
  const postChatSrc = readCoreModule("07-post-chat");
  assert.match(postChatSrc, /runBubbleEnhancers\(bubble,[\s\S]{0,120}\);\s*bindCollapsibleBlockquotes\(bubble\);/);
  assert.match(postChatSrc, /runBubbleEnhancers\(tc,[\s\S]{0,120}\);\s*bindCollapsibleBlockquotes\(tc\);/);

  // Round-trip htmlToMarkdown preserves custom callout types & titles without leaking icon markup
  const roundTripped = ctx.htmlToMarkdown({ content: bubble });
  assert.match(roundTripped, /> \[!INFO\] 核心比喻：网络世界的“交通法则”/);
  assert.match(roundTripped, /> \[!DANGER\] 必须绝对避让的雷达信道 \(DFS\)\n> 详情说明/);
  assert.match(roundTripped, /> \[!SUCCESS\] 安装最佳实践/);

  // Styles define semantic variants for info/danger/success and alert title styling
  const stylesSrc = readCoreModule("03-styles");
  assert.match(stylesSrc, /\.markdown-alert-info\b/);
  assert.match(stylesSrc, /\.markdown-alert-danger\b/);
  assert.match(stylesSrc, /\.markdown-alert-success\b/);
  assert.match(stylesSrc, /\.markdown-alert-title\b/);
});

test("remote stickers/dhj.txt parses 360 unique items, syncs via SHA fingerprint with permanent cache & incremental DOM append, and scopes larger reading size to img.170705.xyz", async () => {
  const dhjPanels = [];

  const makeSimpleEl = (tag = "div") => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      children: [],
      dataset: {},
      style: {},
      disabled: false,
      scrollTop: 0,
      _text: "",
      _inner: "",
      get className() { return Array.from(classes).join(" "); },
      set className(v) { classes.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); },
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, f) => {
          const next = f === undefined ? !classes.has(c) : Boolean(f);
          if (next) classes.add(c); else classes.delete(c);
          return next;
        },
      },
      get textContent() { return this._text; },
      set textContent(v) { this._text = String(v ?? ""); },
      get innerHTML() { return this._inner; },
      set innerHTML(v) {
        this._inner = String(v ?? "");
        if (this._inner === "") this.children = [];
        if (this._inner.includes("nsc-dhj-sync-status")) {
          const stSpan = makeSimpleEl("span");
          stSpan.className = "nsc-dhj-sync-status";
          const btn = makeSimpleEl("button");
          btn.className = "nsc-dhj-sync-btn";
          const btnLbl = makeSimpleEl("span");
          btnLbl.textContent = "检查更新";
          btn.appendChild(btnLbl);
          this.children = [stSpan, btn];
        }
      },
      appendChild(c) {
        if (c && c._isFrag) {
          for (const ch of c.children) this.children.push(ch);
          c.children = [];
          return c;
        }
        this.children.push(c);
        return c;
      },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      querySelector(sel) {
        const queue = [...this.children];
        while (queue.length > 0) {
          const cur = queue.shift();
          if (sel.startsWith(".") && cur.classList.contains(sel.slice(1))) return cur;
          if (sel === "span" && cur.tagName === "SPAN") return cur;
          if (Array.isArray(cur.children)) queue.push(...cur.children);
        }
        return null;
      },
    };
    return el;
  };

  const cfgSrc = readCoreModule("01-config-icons");
  const groupsMatch = cfgSrc.match(/const STICKER_GROUPS = \[\s*[\s\S]*?\n  \];/);
  assert.ok(groupsMatch, "expected STICKER_GROUPS in 01-config-icons.js");
  const realGroups = vm.runInNewContext(`(() => { ${groupsMatch[0]} return STICKER_GROUPS; })()`);

  const lsMap = new Map();
  const { ctx } = loadFullPreviewEnv({
    STICKER_GROUPS: realGroups,
    LS: { REMOTE_DHJ_STICKERS: "nsc_v7_remote_dhj_stickers" },
    ICONS: { refresh: "<svg/>" },
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: (k) => lsMap.delete(k),
    },
    document: {
      body: { classList: { contains: () => true } },
      createElement: (tag) => makeSimpleEl(tag),
      createDocumentFragment: () => ({ _isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === ".exp-container.cur-sticker-group-dhj" ? dhjPanels : []),
    },
  });

  // 1) Repo stickers/dhj.txt exists and parses cleanly to deduplicated valid HTTPS items (allowing user live edits on GitHub)
  const dhjTxtPath = path.join(ROOT, "stickers", "dhj.txt");
  assert.ok(fs.existsSync(dhjTxtPath), "stickers/dhj.txt must exist in repository");
  const dhjTxt = fs.readFileSync(dhjTxtPath, "utf8");
  const parsedRepo = ctx.parseRemoteStickerList(dhjTxt);
  assert.ok(parsedRepo.items.length >= 172, `stickers/dhj.txt should contain valid stickers (got ${parsedRepo.items.length})`);
  assert.equal(new Set(parsedRepo.items.map((x) => x.url)).size, parsedRepo.items.length, "stickers/dhj.txt must parse without duplicate URLs");

  // Use deterministic fixture (172 seed + 5 appended URLs) so sync/diff tests stay resilient to user edits of stickers/dhj.txt
  const seedDhj = ctx.getEffectiveStickerGroups().find((g) => g.id === "dhj");
  assert.equal(seedDhj.items.length, 172);
  const appendedFixtureUrls = Array.from({ length: 5 }, (_, idx) => `https://img.170705.xyz/images/小黄鸡/fixture_new_${idx + 1}.png`);
  const fixtureTxt = [...seedDhj.items.map((x) => x.url), ...appendedFixtureUrls].join("\n");
  const parsedFixture = ctx.parseRemoteStickerList(fixtureTxt);
  const firstDiff = ctx.diffRemoteStickerItems(seedDhj.items, parsedFixture.items);
  assert.equal(firstDiff.unchanged, false);
  assert.equal(firstDiff.isAppendOnly, true, "migrating from 172 unencoded seed to percent-encoded remote list with tail additions must be pure append-only");
  assert.equal(firstDiff.addedCount, 5);
  assert.equal(firstDiff.removedCount, 0);
  assert.equal(firstDiff.appendedSlice.length, 5);

  // 2) Parser supports full URLs, Markdown with custom alt vs hash alt, bare filenames, comments, dedup, and blocks unsafe schemes
  const mixedText = [
    "# comment line",
    "// another comment",
    "",
    "https://img.170705.xyz/images/小黄鸡/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png",
    "https://img.170705.xyz/images/%E5%B0%8F%E9%BB%84%E9%B8%A1/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png", // duplicate encoded
    "![8d88cc44426eb3e901da5a3d2e3c093638d1fc64.png](https://img.170705.xyz/images/小黄鸡/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png)",
    "![开心](https://cdn.example.com/happy.png)",
    "cccccccccccccccccccccccccccccccccccccccc.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
  ].join("\n");
  const parsedMixed = ctx.parseRemoteStickerList(mixedText);
  assert.equal(parsedMixed.items.length, 4);
  assert.equal(parsedMixed.items[0].name, "大黄鸡01");
  assert.equal(parsedMixed.items[1].name, "大黄鸡02", "hash filename alt should normalize to sequential 大黄鸡XX");
  assert.equal(parsedMixed.items[2].name, "大黄鸡_开心", "custom alt should get 大黄鸡_ prefix");
  assert.equal(parsedMixed.items[3].name, "大黄鸡04");
  assert.match(parsedMixed.items[3].url, /img\.170705\.xyz\/images\/%E5%B0%8F%E9%BB%84%E9%B8%A1\/c+\.png$/i);

  // 3) Live panel incremental append, 1h cooldown 0-request check, SHA fingerprint short-circuit, and error/empty-file cache protection
  const fetchCalls = [];
  let mockedSha = "1111111111111111111111111111111111111111";
  let mockedRawText = fixtureTxt;
  ctx.resolveLatestGithubSha = async () => {
    fetchCalls.push("sha");
    return mockedSha;
  };
  ctx.fetchRemoteMetaText = async (url) => {
    fetchCalls.push(url);
    if (mockedRawText instanceof Error) throw mockedRawText;
    return mockedRawText;
  };

  // Mount an open 大黄鸡 panel starting with the 172 seed items
  const pop = makeSimpleEl("div");
  pop.className = "exp-container cur-sticker-group-dhj";
  dhjPanels.push(pop);
  // Render without firing auto-sync yet by setting initial sync fn to noop once, then restore
  const realSync = ctx.syncRemoteDhjStickers;
  ctx.syncRemoteDhjStickers = () => {};
  ctx.renderStickerGroupButtons(pop, seedDhj, () => {});
  ctx.syncRemoteDhjStickers = realSync;

  const grid = pop.querySelector(".nsc-dhj-grid");
  assert.ok(grid, "expected .nsc-dhj-grid inside dhj panel");
  assert.equal(grid.children.length, 172);
  const firstBtnBefore = grid.children[0];

  // First sync: fetches SHA + raw@SHA -> appends ONLY 5 new buttons, preserving existing button #0!
  const res1 = await ctx.syncRemoteDhjStickers({ force: false, silent: true });
  assert.equal(res1.status, "appended");
  assert.equal(res1.addedCount, 5);
  assert.equal(res1.total, 177);
  assert.equal(grid.children.length, 177);
  assert.ok(grid.children[0] === firstBtnBefore, "incremental append must preserve existing DOM buttons without rebuild");
  assert.equal(ctx.getEffectiveStickerGroups().find((g) => g.id === "dhj").items.length, 177);
  const persistedCache = JSON.parse(lsMap.get(ctx.LS.REMOTE_DHJ_STICKERS));
  assert.equal(persistedCache.items.length, 177);
  assert.equal(persistedCache.sha, mockedSha);
  assert.equal(fetchCalls.length, 2, "expected 1 sha lookup + 1 raw@sha fetch");

  // Second silent open within 1h cooldown: 0 network requests!
  fetchCalls.length = 0;
  const res2 = await ctx.syncRemoteDhjStickers({ force: false, silent: true });
  assert.equal(res2.status, "cooldown");
  assert.equal(fetchCalls.length, 0, "cooldown check must make ZERO network requests");

  // Manual force sync with unchanged SHA: only checks SHA, NEVER downloads dhj.txt!
  fetchCalls.length = 0;
  const res3 = await ctx.syncRemoteDhjStickers({ force: true, silent: false });
  assert.equal(res3.status, "up-to-date");
  assert.equal(res3.shaMatched, true);
  assert.deepEqual(fetchCalls, ["sha"], "matching SHA must short-circuit without downloading stickers/dhj.txt");

  // Manual force sync when remote SHA changes and file is accidentally empty: preserves 177 cached items!
  mockedSha = "2222222222222222222222222222222222222222";
  mockedRawText = "# accidentally cleared file\n";
  const res4 = await ctx.syncRemoteDhjStickers({ force: true, silent: false });
  assert.equal(res4.status, "error");
  assert.equal(ctx.state.dhjSyncStatus.syncing, false, "syncing lock must reset in finally");
  assert.equal(ctx.getEffectiveStickerGroups().find((g) => g.id === "dhj").items.length, 177, "empty remote file must NEVER wipe cached stickers");

  // Manual force sync when remote SHA changes and removes 2 stickers: updates cache & preserves scrollTop
  mockedSha = "3333333333333333333333333333333333333333";
  mockedRawText = parsedFixture.items.slice(2).map((x) => x.url).join("\n");
  grid.scrollTop = 240;
  const res5 = await ctx.syncRemoteDhjStickers({ force: true, silent: false });
  assert.equal(res5.status, "updated");
  assert.equal(res5.removedCount, 2);
  assert.equal(res5.total, 175);
  assert.equal(grid.children.length, 175);
  assert.equal(grid.scrollTop, 240, "grid rebuild on removal should preserve scrollTop");

  // 4) Larger reading-area sizing is strictly scoped to img.170705.xyz/images/小黄鸡/ (not generic stickers or other hosts)
  const stylesSrc = readCoreModule("03-styles");
  assert.match(stylesSrc, /\.nsc-bubble img\[src\*="img\.170705\.xyz\/images\/小黄鸡\/"\][\s\S]{0,220}height:\s*60px\s*!important/);
  assert.match(stylesSrc, /\.nsc-thread-content img\[src\*="img\.170705\.xyz\/images\/小黄鸡\/"\][\s\S]{0,220}height:\s*52px\s*!important/);
  assert.match(stylesSrc, /\.nsc-u-preview img\[src\*="img\.170705\.xyz\/images\/小黄鸡\/"\][\s\S]{0,220}height:\s*48px\s*!important/);
  assert.match(stylesSrc, /\.nsc-bubble img\[alt\^="大黄鸡"\][\s\S]{0,220}height:\s*34px\s*!important/);
  assert.match(stylesSrc, /\.nsc-dhj-sync-bar\b/);

  // 5) Custom-named 大黄鸡 alt (e.g. 大黄鸡_开心) also skips lightbox/gallery zoom
  const customAltImg = {
    width: 0,
    height: 0,
    getAttribute: (k) => (k === "src" ? "https://cdn.example.com/happy.png" : (k === "alt" ? "大黄鸡_开心" : "")),
    closest: () => null,
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      contains(c) { return this._s.has(c); },
    },
  };
  ctx.processBubbleImages({
    childNodes: [],
    classList: { toggle() {} },
    querySelectorAll: (sel) => (sel === "img" ? [customAltImg] : []),
  });
  assert.equal(customAltImg.classList.contains("nsc-zoomable-img"), false);
});

test("syncComposerMode keeps unified and native editors strictly mutually exclusive on late Vue mount and preserves in-progress draft", () => {
  const makeEl = (tag = "div", id = "") => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      id,
      hidden: false,
      disabled: false,
      value: "",
      dataset: {},
      style: {},
      children: [],
      parentNode: null,
      isConnected: true,
      get className() { return Array.from(classes).join(" "); },
      set className(v) { classes.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); },
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, force) => {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c); else classes.delete(c);
          return next;
        },
      },
      appendChild(c) {
        if (c.parentNode) {
          c.parentNode.children = c.parentNode.children.filter((x) => x !== c);
        }
        c.parentNode = this;
        this.children.push(c);
        return c;
      },
      contains(n) {
        let cur = n;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeEventListener() {},
      dispatchEvent() {},
      setAttribute() {},
      getAttribute: () => null,
      matches: () => false,
      closest(sel) {
        let cur = this;
        while (cur) {
          if (sel === "#nsc-composer-dock" && cur.id === "nsc-composer-dock") return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      querySelector(sel) {
        const q = [...this.children];
        while (q.length > 0) {
          const cur = q.shift();
          if (sel === "#nsc-unified-ta" && cur.id === "nsc-unified-ta") return cur;
          if (sel === "#nsc-unified-send" && cur.id === "nsc-unified-send") return cur;
          if (sel === "#nsc-unified-status" && cur.id === "nsc-unified-status") return cur;
          if (sel === ".md-editor:not(.nsc-unified-editor)" && cur.classList.contains("md-editor") && !cur.classList.contains("nsc-unified-editor")) return cur;
          if (sel === "#nsc-unified-composer" && cur.id === "nsc-unified-composer") return cur;
          if (sel === ".CodeMirror" && cur.classList.contains("CodeMirror")) return cur;
          if (Array.isArray(cur.children)) q.push(...cur.children);
        }
        return null;
      },
      querySelectorAll: () => [],
    };
    return el;
  };

  const dock = makeEl("div", "nsc-composer-dock");
  const composerBody = makeEl("div", "nsc-composer-body");
  dock.appendChild(composerBody);

  const unified = makeEl("div", "nsc-unified-composer");
  unified.className = "nsc-composer-box md-editor nsc-unified-editor";
  const uTa = makeEl("textarea", "nsc-unified-ta");
  const uSend = makeEl("button", "nsc-unified-send");
  const uStatus = makeEl("span", "nsc-unified-status");
  unified.appendChild(uTa);
  unified.appendChild(uSend);
  unified.appendChild(uStatus);
  unified._setValue = (v) => { uTa.value = String(v || ""); };

  let nativeInFrame = null;
  const cmState = { val: "", clearCalls: 0 };
  const nativeEditor = makeEl("div");
  nativeEditor.className = "md-editor";
  const cmEl = makeEl("div");
  cmEl.className = "CodeMirror";
  cmEl.CodeMirror = {
    getValue: () => cmState.val,
    setValue: (v) => { cmState.val = String(v || ""); },
    clearHistory: () => { cmState.clearCalls++; },
    hasFocus: () => false,
    refresh: () => {},
  };
  nativeEditor.appendChild(cmEl);

  const doc = {
    body: { classList: { contains: () => true } },
    getElementById: (id) => {
      if (id === "nsc-composer-dock") return dock;
      if (id === "nsc-composer-body") return composerBody;
      if (id === "nsc-unified-composer") return composerBody.contains(unified) ? unified : null;
      return null;
    },
    querySelector: (sel) => {
      if (sel === "#nsk-frame .md-editor") return nativeInFrame;
      return null;
    },
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag),
  };

  const { ctx } = loadFullPreviewEnv({
    document: doc,
    state: {
      enabled: true,
      currentPostId: "12345",
      activePmPeer: null,
      composerPrefs: { pinned: false, size: "md" },
      registry: { bubbleEnhancers: [] },
      customStickers: [],
    },
  });
  ctx.buildUnifiedComposer = () => unified;
  ctx.enhanceNativeEditor = () => {};
  ctx.ensureNativeToolbarEnhanced = () => {};
  ctx.syncNativeEditorContextUi = () => {};
  ctx.refreshNativeCodeMirrorLayout = () => {};

  // Step 1: Post opens before Vue mounts native .md-editor -> fallback unified editor mounts
  ctx.syncComposerMode("post");
  assert.equal(composerBody.contains(unified), true);
  assert.equal(unified.hidden, false);
  assert.equal(unified.classList.contains("is-nsc-hidden"), false);

  // User starts typing in unified fallback editor
  uTa.value = "移动端正在输入一半的评论草稿";

  // Step 2: Vue finishes mounting native .md-editor 450ms later -> mountNativeWidgetsIntoApp calls syncComposerMode("post")
  nativeInFrame = nativeEditor;
  ctx.syncComposerMode("post");

  assert.equal(composerBody.contains(nativeEditor), true, "native editor should mount into #nsc-composer-body");
  assert.equal(nativeEditor.hidden, false);
  assert.equal(nativeEditor.classList.contains("is-nsc-hidden"), false);
  assert.equal(nativeEditor.style.display, "block");
  assert.equal(unified.hidden, true, "unified fallback must set hidden=true when native editor takes over");
  assert.equal(unified.classList.contains("is-nsc-hidden"), true, "unified fallback must get .is-nsc-hidden so CSS never forces display:block");
  assert.equal(unified.style.display, "none");
  assert.equal(cmState.val, "移动端正在输入一半的评论草稿", "in-progress draft typed in unified fallback must transfer to late-mounted native editor");

  // Step 3: CSS must NOT override hidden/.is-nsc-hidden/display:none with display:block !important
  const stylesSrc = readCoreModule("03-styles");
  assert.doesNotMatch(
    stylesSrc,
    /\.nsc-composer-dock :is\(\.nsc-composer-box,\s*\.md-editor\):not\(\.fullscreen\):not\(\.is-fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\)\s*\{/,
    "default composer display:block !important rule must exclude [hidden]/.is-nsc-hidden/[style*='display: none']"
  );
  assert.match(stylesSrc, /\.nsc-composer-dock :is\(\.nsc-composer-box,\s*\.md-editor\)\[hidden\][\s\S]{0,320}display:\s*none\s*!important/);
});

test("clicking editor content inside newpost modal collapses dhj sticker popover after picking a sticker", () => {
  const docListeners = new Map();
  const rafQueue = [];
  const flushRafs = () => {
    while (rafQueue.length) {
      const fn = rafQueue.shift();
      fn();
    }
  };

  function makeNode(tag = "div", cls = "", text = "") {
    const classes = new Set(String(cls || "").split(/\s+/).filter(Boolean));
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      id: "",
      title: "",
      textContent: text,
      dataset: {},
      style: {},
      attributes: {},
      children: [],
      parentNode: null,
      isConnected: true,
      _innerHtml: "",
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c),
      },
      get className() { return Array.from(classes).join(" "); },
      set className(v) {
        classes.clear();
        String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      },
      get innerHTML() { return el._innerHtml; },
      set innerHTML(v) {
        el._innerHtml = String(v || "");
        if (!el._innerHtml) el.children = [];
      },
      get nextSibling() {
        const sibs = el.parentNode?.children || [];
        return sibs[sibs.indexOf(el) + 1] || null;
      },
      get nextElementSibling() { return el.nextSibling; },
      setAttribute(k, v) { el.attributes[k] = String(v); },
      getAttribute(k) { return el.attributes[k] ?? null; },
      appendChild(c) {
        if (c && c.tagName === "FRAGMENT") {
          for (const fc of c.children.splice(0)) {
            fc.parentNode = el;
            el.children.push(fc);
          }
          return c;
        }
        c.parentNode = el;
        el.children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        c.parentNode = el;
        const cur = el.children.indexOf(c);
        if (cur >= 0) el.children.splice(cur, 1);
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.push(c);
        return c;
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      closest(sel) {
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        let cur = el;
        while (cur) {
          for (const p of parts) {
            if (p.startsWith(".") && cur.classList?.contains(p.slice(1))) return cur;
            if (p.startsWith("#") && cur.id === p.slice(1)) return cur;
            if (p === "[role='dialog']" || p === '[role="dialog"]') {
              if (cur.getAttribute?.("role") === "dialog") return cur;
            }
          }
          cur = cur.parentNode;
        }
        return null;
      },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeEventListener(ev, fn) {
        if (!listeners.has(ev)) return;
        listeners.set(ev, listeners.get(ev).filter((f) => f !== fn));
      },
      dispatch(ev, evt = {}) {
        const eventObj = {
          target: el,
          preventDefault() {},
          stopPropagation() {},
          stopImmediatePropagation() {},
          ...evt,
        };
        let cur = eventObj.target || el;
        while (cur) {
          for (const fn of listeners.get(ev) || []) {
            if (cur === el || el.contains(cur)) {
              fn(eventObj);
              break;
            }
          }
          break;
        }
      },
      click() {
        el.dispatch("click", { target: el });
      },
      querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          for (const ch of node.children || []) {
            if (matchesSimple(ch, sel)) out.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return out;
      },
    };
    return el;
  }

  function matchesSimple(node, sel) {
    const s = String(sel || "").trim();
    if (!s) return false;
    if (s.includes(",")) return s.split(",").some((part) => matchesSimple(node, part));
    if (s === ".expression" || s === ".tab-select.window_header .expression" || s === "#editor-body > .expression") {
      return node.classList.contains("expression");
    }
    if (s === ".nsc-exp-item") return node.classList.contains("nsc-exp-item");
    if (s === ".nsc-exp-item.active" || s === ".expression .nsc-exp-item.active") {
      return node.classList.contains("nsc-exp-item") && node.classList.contains("active");
    }
    if (s.includes('data-nsc-sticker-group="dhj"')) {
      return node.classList.contains("nsc-exp-item") && node.dataset.nscStickerGroup === "dhj";
    }
    if (s === ".sticker-group-xhj") return node.classList.contains("sticker-group-xhj");
    if (s === ".sticker-group-emoji") return node.classList.contains("sticker-group-emoji");
    if (s === ".sticker-group-app") return node.classList.contains("sticker-group-app");
    if (s === ".nsc-custom-exp-container") return node.classList.contains("nsc-custom-exp-container");
    if (s === ".exp-container" || s === ".exp-container:not(.nsc-custom-exp-container)") {
      return node.classList.contains("exp-container") && !node.classList.contains("nsc-custom-exp-container");
    }
    if (s === ".CodeMirror") return node.classList.contains("CodeMirror");
    if (s === "#cm-editor-wrapper") return node.id === "cm-editor-wrapper";
    if (s === "button.submit.btn") return node.tagName === "BUTTON" && node.classList.contains("submit");
    return false;
  }

  const npBackdrop = makeNode("div");
  npBackdrop.id = "nsc-newpost-backdrop";
  const npModal = makeNode("div", "nsc-newpost-modal");
  npModal.setAttribute("role", "dialog");
  const npHost = makeNode("div", "nsc-np-editor-host");
  npHost.id = "nsc-np-editor-host";
  const editor = makeNode("div", "md-editor");
  const expr = makeNode("div", "expression");
  const xhjTab = makeNode("div", "exp-item sticker-group-xhj", "小黄鸡");
  const emojiTab = makeNode("div", "exp-item sticker-group-emoji", "Fluent");
  const appTab = makeNode("div", "exp-item sticker-group-app", "App");
  expr.appendChild(xhjTab);
  expr.appendChild(emojiTab);
  expr.appendChild(appTab);

  const nativePop = makeNode("div", "exp-container cur-sticker-group-null");
  const cmWrap = makeNode("div");
  cmWrap.id = "cm-editor-wrapper";
  const cmEl = makeNode("div", "CodeMirror");
  const cmContent = makeNode("div", "CodeMirror-code");
  cmEl.appendChild(cmContent);
  cmWrap.appendChild(cmEl);
  const submitBtn = makeNode("button", "submit btn");

  let cmText = "";
  let cmFocused = false;
  const cmHandlers = new Map();
  cmEl.CodeMirror = {
    getValue: () => cmText,
    setValue: (v) => { cmText = String(v || ""); },
    getCursor: () => ({ line: 0, ch: cmText.length }),
    getLine: () => cmText,
    hasFocus: () => cmFocused,
    focus: () => {
      cmFocused = true;
      editor.dispatch("focusin", { target: cmEl });
    },
    replaceSelection: (ins) => { cmText += ins; },
    on: (ev, fn) => {
      if (!cmHandlers.has(ev)) cmHandlers.set(ev, []);
      cmHandlers.get(ev).push(fn);
    },
    off: (ev, fn) => {
      if (!cmHandlers.has(ev)) return;
      cmHandlers.set(ev, cmHandlers.get(ev).filter((f) => f !== fn));
    },
    fireCm(ev) {
      for (const fn of cmHandlers.get(ev) || []) fn();
    },
  };

  editor.appendChild(expr);
  editor.appendChild(nativePop);
  editor.appendChild(cmWrap);
  editor.appendChild(submitBtn);
  npHost.appendChild(editor);
  npModal.appendChild(npHost);
  npBackdrop.appendChild(npModal);

  const extVoteBackdrop = makeNode("div", "nsc-app-modal-backdrop");
  extVoteBackdrop.id = "nsc-app-vote-backdrop";
  const extModalBtn = makeNode("button", "");
  extVoteBackdrop.appendChild(extModalBtn);

  class FakeMutationObserver {
    observe() {}
    disconnect() {}
  }
  const { ctx } = loadFullPreviewEnv({
    MutationObserver: FakeMutationObserver,
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame() {},
    NodeImage: { bindPasteAndDrop() {}, syncDots() {} },
    STICKER_GROUPS: [
      { id: "xhj", label: "小黄鸡", files: ["01.png"] },
      { id: "dhj", label: "大黄鸡", items: [{ name: "大黄鸡01", url: "https://img.170705.xyz/images/小黄鸡/01.png" }] },
    ],
    document: {
      body: { classList: { contains: (c) => c === "nsc-app-active" } },
      getElementById: () => null,
      createElement: (tag) => makeNode(tag),
      createDocumentFragment: () => makeNode("fragment"),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (ev, fn) => {
        if (!docListeners.has(ev)) docListeners.set(ev, []);
        docListeners.get(ev).push(fn);
      },
      removeEventListener: (ev, fn) => {
        if (!docListeners.has(ev)) return;
        docListeners.set(ev, docListeners.get(ev).filter((f) => f !== fn));
      },
    },
  });

  ctx.enhanceNativeEditor(editor);

  const dhjTab = expr.querySelector('.nsc-exp-item[data-nsc-sticker-group="dhj"]');
  assert.ok(dhjTab, "dhj tab must be mounted in newpost native editor");

  // 1) Open 大黄鸡 popover inside newpost dialog
  expr.dispatch("click", { target: dhjTab });
  const customPop = editor.querySelector(".nsc-custom-exp-container");
  assert.ok(customPop, "custom sticker container must be created");
  assert.equal(customPop.classList.contains("cur-sticker-group-dhj"), true);
  assert.equal(dhjTab.classList.contains("active"), true);

  // 2) Pick a sticker -> cm.focus() runs inside stickerClickFrame, keeping popover open for multi-pick
  const dhjGrid = customPop.children.find((c) => c.classList.contains("nsc-dhj-grid"));
  assert.ok(dhjGrid && dhjGrid.children.length > 0);
  const firstStickerBtn = dhjGrid.children[0];
  for (const fn of docListeners.get("pointerdown") || []) fn({ target: firstStickerBtn });
  firstStickerBtn.click();
  assert.match(cmText, /^!\[大黄鸡01\]/);
  assert.equal(cmFocused, true);
  assert.equal(customPop.classList.contains("cur-sticker-group-dhj"), true, "popover stays open during multi-pick");
  flushRafs();

  // 3) Clicking inside an external overlay dialog does NOT collapse popover
  for (const fn of docListeners.get("pointerdown") || []) fn({ target: extModalBtn });
  assert.equal(customPop.classList.contains("cur-sticker-group-dhj"), true);

  // 4) Returning and clicking editor content inside .nsc-newpost-modal[role="dialog"] MUST collapse 大黄鸡 popover
  for (const fn of docListeners.get("pointerdown") || []) fn({ target: cmContent });
  assert.equal(customPop.classList.contains("cur-sticker-group-null"), true, "dhj popover must collapse when clicking back in editor content");
  assert.equal(customPop.dataset.activeGroup, undefined);
  assert.equal(dhjTab.classList.contains("active"), false);

  // 5) CodeMirror mousedown fallback & setComposerVisibility(editor, false) also collapse open popover
  expr.dispatch("click", { target: dhjTab });
  assert.equal(customPop.classList.contains("cur-sticker-group-dhj"), true);
  cmEl.CodeMirror.fireCm("mousedown");
  assert.equal(customPop.classList.contains("cur-sticker-group-null"), true);

  expr.dispatch("click", { target: dhjTab });
  assert.equal(customPop.classList.contains("cur-sticker-group-dhj"), true);
  ctx.setComposerVisibility(editor, false);
  assert.equal(customPop.classList.contains("cur-sticker-group-null"), true);
});
