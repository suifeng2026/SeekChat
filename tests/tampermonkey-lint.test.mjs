import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { buildUserScript, collectCoreSourceFiles, readCoreModule } from "../build.mjs";

const ROOT = path.join(import.meta.dirname, "..");
const DIST_USER_JS = path.join(ROOT, "dist", "nodeseek-chat-ui.user.js");
const DIST_META_JS = path.join(ROOT, "dist", "nodeseek-chat-ui.meta.js");
const DIST_CORE_USER_JS = path.join(ROOT, "dist", "nodeseek-chat-ui.core.user.js");
const DIST_CORE_META_JS = path.join(ROOT, "dist", "nodeseek-chat-ui.core.meta.js");
const PKG_JSON = path.join(ROOT, "package.json");
const META_SRC = path.join(ROOT, "src", "00-meta.js");
const CFG_SRC = path.join(ROOT, "src", "01-config-icons.js");

function collectSrcFiles() {
  const out = [];
  const srcDir = path.join(ROOT, "src");
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (ent.isFile() && ent.name.endsWith(".js")) {
      out.push(path.join(srcDir, ent.name));
    } else if (ent.isDirectory()) {
      const sub = path.join(srcDir, ent.name);
      for (const f of fs.readdirSync(sub)) {
        if (f.endsWith(".js")) out.push(path.join(sub, f));
      }
    }
  }
  return out.sort();
}

/**
 * 轻量词法扫描：提取可执行代码片段（跳过注释、字符串、模板字面量文本，
 * 保留正则字面量列表）以便零依赖检测 Tampermonkey ESLint 高频告警。
 */
function scanJsLexemes(source) {
  const codeChunks = [];
  const regexLiterals = [];
  const newRegExpCalls = [];
  let i = 0;
  const n = source.length;
  let line = 1;
  let lastSig = "";

  const pushCode = (ch) => {
    codeChunks.push(ch);
    if (!/\s/.test(ch)) lastSig = ch;
  };

  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === "\n") {
      line++;
      pushCode("\n");
      i++;
      continue;
    }

    // 单行注释
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < n && source[i] !== "\n") i++;
      continue;
    }

    // 块注释
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") {
          line++;
          pushCode("\n");
        }
        i++;
      }
      i += 2;
      continue;
    }

    // 正则字面量判定（避免与除法混淆）
    const canBeRegex =
      lastSig === "" ||
      "(=[,;:!&|?{}+-~*%^<>!".includes(lastSig) ||
      /(?:return|throw|case|typeof|void|delete|in|of|new)$/.test(codeChunks.slice(-10).join("").trim());
    if (ch === "/" && next !== "/" && next !== "*" && canBeRegex) {
      const startLine = line;
      let j = i + 1;
      let inClass = false;
      let body = "";
      let closed = false;
      while (j < n) {
        const rc = source[j];
        if (rc === "\n") break;
        if (rc === "\\") {
          body += rc + (source[j + 1] || "");
          j += 2;
          continue;
        }
        if (rc === "[") inClass = true;
        else if (rc === "]" && inClass) inClass = false;
        else if (rc === "/" && !inClass) {
          closed = true;
          j++;
          while (j < n && /[a-z]/i.test(source[j])) j++;
          break;
        }
        body += rc;
        j++;
      }
      if (closed) {
        regexLiterals.push({ line: startLine, body });
        codeChunks.push(" /re/ ");
        lastSig = "/";
        i = j;
        continue;
      }
    }

    // 单/双引号字符串
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startLine = line;
      let strVal = "";
      let j = i + 1;
      while (j < n) {
        const sc = source[j];
        if (sc === "\n") {
          line++;
          break;
        }
        if (sc === "\\") {
          strVal += sc + (source[j + 1] || "");
          j += 2;
          continue;
        }
        if (sc === quote) {
          j++;
          break;
        }
        strVal += sc;
        j++;
      }
      const recent = codeChunks.slice(-24).join("");
      if (/new\s+RegExp\s*\(\s*$/.test(recent)) {
        newRegExpCalls.push({ line: startLine, pattern: strVal });
      }
      codeChunks.push(" '' ");
      lastSig = "'";
      i = j;
      continue;
    }

    // 模板字面量（保留 ${...} 内部表达式，跳过静态文本）
    if (ch === "`") {
      i++;
      let tplDepth = 0;
      const readTemplateSegment = () => {
        while (i < n) {
          const tc = source[i];
          if (tc === "\n") {
            line++;
            pushCode("\n");
            i++;
            continue;
          }
          if (tc === "\\") {
            i += 2;
            continue;
          }
          if (tc === "`") {
            i++;
            return;
          }
          if (tc === "$" && source[i + 1] === "{") {
            pushCode(" ");
            i += 2;
            tplDepth++;
            let brace = 1;
            while (i < n && brace > 0) {
              const ec = source[i];
              if (ec === "\n") line++;
              if (ec === '"' || ec === "'") {
                const q = ec;
                i++;
                while (i < n && source[i] !== q) {
                  if (source[i] === "\\") i += 2;
                  else i++;
                }
                i++;
                pushCode(" '' ");
                continue;
              }
              if (ec === "`") {
                readTemplateSegment();
                continue;
              }
              if (ec === "{") brace++;
              else if (ec === "}") {
                brace--;
                if (brace === 0) {
                  i++;
                  break;
                }
              }
              pushCode(ec);
              i++;
            }
            tplDepth--;
            pushCode(" ");
            continue;
          }
          i++;
        }
      };
      readTemplateSegment();
      codeChunks.push(" '' ");
      lastSig = "`";
      continue;
    }

    pushCode(ch);
    i++;
  }

  return {
    strippedCode: codeChunks.join(""),
    regexLiterals,
    newRegExpCalls,
  };
}

function findUselessCalls(source) {
  const { strippedCode } = scanJsLexemes(source);
  const hits = [];
  const re = /\.(call|apply)\s*\(\s*(undefined|null)\s*(?:,|\))/g;
  let m;
  while ((m = re.exec(strippedCode)) !== null) {
    const line = strippedCode.slice(0, m.index).split("\n").length;
    hits.push({ line, match: m[0] });
  }
  return hits;
}

function findControlRegexes(source) {
  const { regexLiterals, newRegExpCalls } = scanJsLexemes(source);
  const hits = [];
  const ctrlEscapeRe = /\\x[01][0-9a-f]|\\x7f|\\u00[01][0-9a-f]|\\u007f|\\u\{(?:0?[01]?[0-9a-f]|7f)\}/i;
  for (const r of regexLiterals) {
    if (ctrlEscapeRe.test(r.body)) {
      hits.push({ line: r.line, pattern: `/${r.body}/` });
    }
  }
  for (const r of newRegExpCalls) {
    if (ctrlEscapeRe.test(r.pattern)) {
      hits.push({ line: r.line, pattern: `new RegExp("${r.pattern}")` });
    }
  }
  return hits;
}

test("UserScript dist builds pass full JS syntax parse and metadata sync checks", () => {
  assert.ok(fs.existsSync(DIST_USER_JS), "dist/nodeseek-chat-ui.user.js must exist");
  assert.ok(fs.existsSync(DIST_META_JS), "dist/nodeseek-chat-ui.meta.js must exist");

  const distCode = fs.readFileSync(DIST_USER_JS, "utf8");
  const distMeta = fs.readFileSync(DIST_META_JS, "utf8");
  const pkg = JSON.parse(fs.readFileSync(PKG_JSON, "utf8"));
  const metaSrc = fs.readFileSync(META_SRC, "utf8");
  const cfgSrc = fs.readFileSync(CFG_SRC, "utf8");

  assert.doesNotThrow(() => new vm.Script(distCode, { filename: "dist/nodeseek-chat-ui.user.js" }));

  const vMatch = metaSrc.match(/^\/\/\s*@version\s+(\S+)/m);
  assert.ok(vMatch, "src/00-meta.js must define @version");
  const ver = vMatch[1];
  assert.equal(pkg.version, ver, "package.json version must match 00-meta.js");
  assert.ok(distMeta.includes(`@version      ${ver}`), "dist meta.js version must match");
  assert.ok(distCode.includes(`// @version      ${ver}`), "dist user.js version must match");
  assert.ok(cfgSrc.includes(`"${ver}"`), "01-config-icons.js fallback version must match");
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const development = fs.readFileSync(path.join(ROOT, "DEVELOPMENT.md"), "utf8");
  assert.equal(readme.match(/badge\/Version-v([\d.]+)-/)?.[1], ver, "README version badge must match");
  assert.equal(development.match(/当前基线\*\*：`v([\d.]+)`/)?.[1], ver, "DEVELOPMENT baseline must match");
  assert.ok(distCode.includes("// ==UserScript==") && distCode.includes("// ==/UserScript=="));
});

test("Core build profile excludes analytics/right-services plugins, retains workbench-base, and passes vm.Script + lint checks", () => {
  const coreBuild = buildUserScript({ core: true, dryRun: true });
  assert.equal(coreBuild.profile, "core");
  assert.equal(path.basename(coreBuild.outUserJs), "nodeseek-chat-ui.core.user.js");
  assert.equal(path.basename(coreBuild.outMetaJs), "nodeseek-chat-ui.core.meta.js");

  const pluginNames = coreBuild.pluginFiles.map((f) => path.basename(f.fullPath));
  assert.ok(pluginNames.includes("core-workbench-base.js"), "core build must retain core-workbench-base.js");
  assert.equal(pluginNames.includes("core-hub-analytics.js"), false, "core build must exclude core-hub-analytics.js");
  assert.equal(pluginNames.includes("core-right-services.js"), false, "core build must exclude core-right-services.js");

  assert.match(coreBuild.meta, /^\/\/\s*@name\s+SeekChat Core$/m);
  assert.match(coreBuild.meta, /^\/\/\s*@updateURL\s+.*\/dist\/nodeseek-chat-ui\.core\.meta\.js$/m);
  assert.match(coreBuild.meta, /^\/\/\s*@downloadURL\s+.*\/dist\/nodeseek-chat-ui\.core\.user\.js$/m);
  assert.match(
    coreBuild.output,
    /const NSC_BUILD_PROFILE = "core";\s*\n\s*const NSC_DISCOVERED_MODULES =/
  );
  assert.equal(coreBuild.output.includes("Module: plugins/core-hub-analytics.js"), false);
  assert.equal(coreBuild.output.includes("Module: plugins/core-right-services.js"), false);
  assert.ok(coreBuild.output.includes("Module: plugins/core-workbench-base.js"));

  assert.doesNotThrow(() => new vm.Script(coreBuild.output, { filename: "dist/nodeseek-chat-ui.core.user.js" }));
  assert.deepEqual(findUselessCalls(coreBuild.output), []);
  assert.deepEqual(findControlRegexes(coreBuild.output), []);

  const coreLocal = buildUserScript({ core: true, local: true, dryRun: true });
  assert.equal(path.basename(coreLocal.outUserJs), "nodeseek-chat-ui.core.local.user.js");
  assert.equal(coreLocal.outMetaJs, null);
  assert.match(coreLocal.meta, /^\/\/\s*@name\s+SeekChat Core \(Local\)$/m);
  assert.doesNotMatch(coreLocal.meta, /^\/\/\s*@(updateURL|downloadURL)\b/m);
  assert.doesNotThrow(() => new vm.Script(coreLocal.output, { filename: "dist/nodeseek-chat-ui.core.local.user.js" }));

  if (fs.existsSync(DIST_CORE_USER_JS) && fs.existsSync(DIST_CORE_META_JS)) {
    const distCoreCode = fs.readFileSync(DIST_CORE_USER_JS, "utf8");
    const distCoreMeta = fs.readFileSync(DIST_CORE_META_JS, "utf8");
    assert.doesNotThrow(() => new vm.Script(distCoreCode, { filename: "dist/nodeseek-chat-ui.core.user.js" }));
    assert.match(distCoreMeta, /^\/\/\s*@name\s+SeekChat Core$/m);
  }
});

test("Tampermonkey lint rule scanners catch bad patterns and pass on clean dist", () => {
  // Red-case verification for detectors
  assert.equal(findUselessCalls(`fn.call(undefined, a, b);`).length, 1);
  assert.equal(findUselessCalls(`fn.apply(null, args);`).length, 1);
  assert.equal(findControlRegexes(`const r = /[\\u0000-\\u001f]/g;`).length, 1);
  assert.equal(findControlRegexes(`const r = new RegExp("\\\\x1b");`).length, 1);

  // Green-case verification on dist & all src files
  const distCode = fs.readFileSync(DIST_USER_JS, "utf8");
  assert.deepEqual(findUselessCalls(distCode), [], "dist must have zero no-useless-call hits");
  assert.deepEqual(findControlRegexes(distCode), [], "dist must have zero no-control-regex hits");

  for (const file of collectSrcFiles()) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    assert.deepEqual(findUselessCalls(src), [], `${rel} must have zero no-useless-call hits`);
    assert.deepEqual(findControlRegexes(src), [], `${rel} must have zero no-control-regex hits`);
  }
});

test("Critical Tampermonkey runtime invariants: global helpers, no duplicate registerTheme keys, loop closure hygiene", () => {
  const utilsSrc = readCoreModule("02-utils-api");
  const nodeImageSrc = readCoreModule("04-nodeimage");
  const composerSrc = readCoreModule("05-shell-composer");
  const postChatSrc = readCoreModule("07-post-chat");

  // 确保 linkifyFloorReferences 引用的 findCachedUidByName 在 02-utils-api.js 已全局定义
  assert.match(utilsSrc, /\bfunction\s+findCachedUidByName\s*\(/);

  // 确保 registerTheme 对象字面量无重复 tokens/extraCss 键
  const regThemeMatch = utilsSrc.match(/function registerTheme[\s\S]*?\n  \}/);
  assert.ok(regThemeMatch);
  assert.equal((regThemeMatch[0].match(/\btokens\s*:/g) || []).length, 1);
  assert.equal((regThemeMatch[0].match(/\bextraCss\s*:/g) || []).length, 1);

  // 确保曾触发 Tampermonkey no-loop-func 的位置维持循环外解耦写法
  assert.match(nodeImageSrc, /\bconst\s+buildNiCard\s*=\s*\(im\)\s*=>/);
  assert.match(composerSrc, /\bconst\s+engageDockComposer\s*=\s*\(\)\s*=>/);
  assert.match(postChatSrc, /\bconst\s+onBadgeDone\s*=\s*\(\)\s*=>/);
  assert.match(postChatSrc, /\bconst\s+targetId\s*=\s*curId;/);
});

test("Single-Authority architectural lint: every LS.* key is declared in 01-config-icons.js", () => {
  const cfgSrc = fs.readFileSync(CFG_SRC, "utf8");
  const lsBlockMatch = cfgSrc.match(/const\s+LS\s*=\s*\{([\s\S]*?)\n  \};/);
  assert.ok(lsBlockMatch, "LS dictionary must exist in src/01-config-icons.js");
  const declaredKeys = new Set(
    Array.from(lsBlockMatch[1].matchAll(/^\s*([A-Z0-9_]+)\s*:/gm), (m) => m[1])
  );
  for (const file of collectSrcFiles()) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const m of src.matchAll(/\bLS\.([A-Z0-9_]+)\b/g)) {
      assert.ok(declaredKeys.has(m[1]), `${rel} references undeclared LS.${m[1]}`);
    }
    if (path.basename(file) !== "01-config-icons.js") {
      const rawLsHits = src.match(/["'`]nsc_v7_[a-z0-9_]+["'`]/gi) || [];
      assert.deepEqual(rawLsHits, [], `${rel} must reference LS.* instead of raw "nsc_v7_*" strings`);
    }
    const relNorm = rel.replace(/\\/g, "/");
    if (!relNorm.startsWith("src/02-utils-api")) {
      assert.equal(
        /\bfunction\s+(?:safeUrl|parseNodeSeekUrl|sanitizeExternalHttpUrl|parseFlexibleDate|formatChineseTime|resolveUidByUsername|resolveUidViaSpaceIframe|resolveUidByPostUrl|fetchPostPageDoc|parseSearchTerms|highlightSearchMatch|matchSpaceOrHubItem|sanitizePluginCss|sanitizePostHtml|sanitizeSignatureHtml|renderSimpleMarkdown|scanMarkdownFences|createKeyedInFlight|createLatestGuard|createActionLock|createSearchDispatcher|escHtml|gmRequestJson|hexToRgb|relLuminance|contrastRatio)\s*\(/.test(src),
        false,
        `${rel} must reuse single-authority helpers from 02-utils-api`
      );
      assert.equal(
        /\bnew\s+Function\s*\(|\beval\s*\(/.test(scanJsLexemes(src).strippedCode),
        false,
        `${rel} must not use eval or new Function`
      );
    }
  }

  const externalSrc = collectSrcFiles()
    .filter((file) => path.basename(file) !== "01-config-icons.js")
    .map((file) => fs.readFileSync(file, "utf8"))
    .join("\n");
  for (const key of declaredKeys) {
    assert.ok(
      new RegExp(`\\bLS\\.${key}\\b`).test(externalSrc),
      `LS.${key} declared in 01-config-icons.js has no external usage`
    );
  }

  const iconsBlockMatch = cfgSrc.match(/const\s+ICONS\s*=\s*Object\.freeze\(\{([\s\S]*?)\n  \}\);/);
  assert.ok(iconsBlockMatch, "ICONS dictionary must exist in src/01-config-icons.js");
  const declaredIcons = Array.from(iconsBlockMatch[1].matchAll(/^\s*([a-zA-Z0-9_]+)\s*:/gm), (m) => m[1]);
  const allSrc = collectSrcFiles().map((file) => fs.readFileSync(file, "utf8")).join("\n");
  for (const iconKey of declaredIcons) {
    assert.ok(
      new RegExp(`\\bICONS\\.${iconKey}\\b`).test(allSrc),
      `ICONS.${iconKey} declared in 01-config-icons.js has no usage in src/`
    );
  }
});

test("Cross-module top-level function uniqueness & no-dupe-keys / no-raw-nsc-temp-pid lint", () => {
  const topLevelFnOwners = new Map();
  const coreFiles = collectCoreSourceFiles();

  for (const file of coreFiles) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const m of src.matchAll(/^  (?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/gm)) {
      const fnName = m[1];
      if (topLevelFnOwners.has(fnName)) {
        assert.fail(`Duplicate top-level function "${fnName}" in ${rel} and ${topLevelFnOwners.get(fnName)}`);
      }
      topLevelFnOwners.set(fnName, rel);
    }
  }

  for (const file of collectSrcFiles()) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    if (path.basename(file) !== "01-config-icons.js") {
      assert.equal(
        src.includes('"nsc_temp_native_pid"') || src.includes("'nsc_temp_native_pid'"),
        false,
        `${rel} must use LS.TEMP_NATIVE_PID`
      );
    }
  }
});
