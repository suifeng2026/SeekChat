import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const sources = ["02-utils-api.js", "07-post-chat.js"].map((file) => new vm.Script(
  readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), { filename: file },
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

const fullPreviewSources = ["02-utils-api.js", "05-shell-composer.js", "07-post-chat.js"].map((file) => new vm.Script(
  readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), { filename: file },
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
  const styles = readFileSync(new URL("../src/03-styles.js", import.meta.url), "utf8");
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
  assert.ok(/\.nsc-composer-dock :is\(\.nsc-composer-box,\s*\.md-editor\):not\(\.fullscreen\):not\(\.is-fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\)\s*\{[^}]*height:\s*auto\s*!important;[^}]*display:\s*block\s*!important;/.test(styles), "dock editor must reset height/display when switching back to default");
  assert.ok(/\.nsc-newpost-modal:not\(\[data-nsc-screen\]\)\s*\.nsc-newpost-body/.test(styles), "newpost modal must restore default body/editor flex sizing when switching back to default");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\) #editor-body[^}]*\{[^}]*height:\s*auto\s*!important;[^}]*flex:\s*0 0 auto\s*!important;[^}]*display:\s*block\s*!important;/.test(styles), "dock default mode must override native #editor-body.fullscreen-editor 100vh height");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\):not\(\[data-nsc-screen="medium"\]\):not\(\[data-nsc-screen="wide"\]\) \.content-area[^}]*\{[^}]*flex:\s*0 0 auto\s*!important;[^}]*height:\s*auto\s*!important;/.test(styles), "dock default mode must reset .content-area flex: 1 1 0% sizing");
  assert.ok(/\.nsc-composer-dock \.md-editor\.fullscreen \.split-view-container[^}]*\{[^}]*flex-direction:\s*row\s*!important;/.test(styles), "medium/wide split-view-container must keep flex-direction: row over .content-area column rule");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\) \.split-view-container\s*\{[^}]*display:\s*flex\s*!important;[^}]*flex-direction:\s*row\s*!important;/.test(styles), "default split-view-container must enforce flex-direction: row");
  assert.ok(/\.nsc-composer-dock \.md-editor:not\(\.fullscreen\) #cm-editor-wrapper:not\(\[style\*="display: none"\]\)\s*\{[^}]*overflow:\s*hidden\s*!important;/.test(styles), "default split cm-editor-wrapper must clip long lines to 50% column width");
  assert.doesNotMatch(styles, /#nsc-composer-dock\[data-nsc-csize="(?:xs|sm|lg|xl)"\][^}]*\.nsc-u-preview(?!:not\(\.nsc-native-preview\))/, "csize rules must not clamp .nsc-native-preview height directly");
});
