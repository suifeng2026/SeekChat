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
